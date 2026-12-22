import {
  bboxOf,
  catmullRomSpline,
  clamp,
  DEG2RAD,
  easeInOutCubic,
  easeOutCubic,
  hash2,
  lerp,
  mulberry32,
  noise1D,
  parseHex,
  pointAlongPolyline,
  polylineLength,
  resamplePolyline,
  rotatePoints,
  roughenPolygon,
  TAU,
  tracePolygon,
  translatePoints,
  valueNoise2D,
  wobblePolyline,
} from "./math";
import { drawUpgradedStylus, type StylusPose } from "./stylus";
import { evaluateCamera, worldToScreen, type CameraState } from "./transitions/camera";
import type {
  BlobOp,
  CameraKeyframe,
  DrawOp,
  FontRole,
  HighlightSweepOp,
  OccludeOp,
  PencilLayer,
  ShatterOp,
  StrokeOp,
  StylusSkinId,
  TabletSketchTheme,
  TextOp,
  Vec2,
} from "./types";

export const VIEW_W = 1920;
export const VIEW_H = 1080;
export const WORLD_X0 = -360;
export const WORLD_Y0 = -240;
export const WORLD_W = 2640;
export const WORLD_H = 1560;

interface CompiledStroke {
  kind: "stroke";
  op: StrokeOp;
  pts: Vec2[];
  pressures: number[];
  cumLen: number[];
  totalLen: number;
}

interface CompiledBlob {
  kind: "blob";
  op: BlobOp;
  outer: Vec2[];
  holes: Vec2[][];
  sweepPts: Vec2[];
  sweepWidth: number;
  cx: number;
  cy: number;
  rad: number;
}

interface CompiledShatter {
  kind: "shatter";
  op: ShatterOp;
  chips: Array<{
    ox: number;
    oy: number;
    vx: number;
    vy: number;
    rot0: number;
    vrot: number;
    size: number;
    color: string;
    delay: number;
    sides: number;
  }>;
}

type CompiledOp =
  | CompiledStroke
  | CompiledBlob
  | CompiledShatter
  | { kind: "occlude"; op: OccludeOp }
  | { kind: "text"; op: TextOp }
  | { kind: "highlight"; op: HighlightSweepOp };

const makeCanvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const getFontString = (role: FontRole = "note", size: number, weight?: number): string => {
  switch (role) {
    case "title":
      return `${weight ?? 700} ${size}px "GowunBatangSketch", "NotoSerifKR", Georgia, serif`;
    case "hand":
      return `${weight ?? 700} ${size}px "CaveatSketch", "GowunDodumSketch", cursive`;
    case "mono":
      return `${weight ?? 700} ${size}px "IBMPlexMonoSketch", monospace`;
    case "note":
    default:
      return `${weight ?? 400} ${size}px "GowunDodumSketch", "IBMPlexSansKR", sans-serif`;
  }
};

const scanlinePolygonX = (poly: Vec2[], y: number): number[] => {
  const xs: number[] = [];
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y)) {
      xs.push(xj + ((y - yj) * (xi - xj)) / (yi - yj));
    }
  }
  xs.sort((a, b) => a - b);
  return xs;
};

const buildBoustrophedon = (
  poly: Vec2[],
  angleDeg: number,
  spacing: number
): { pts: Vec2[]; cx: number; cy: number; rad: number } => {
  const [minX, minY, maxX, maxY] = bboxOf(poly);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rad = angleDeg * DEG2RAD;
  const rot = rotatePoints(poly, cx, cy, -rad);
  const [, ry0, , ry1] = bboxOf(rot);
  const pad = spacing * 0.28;
  const raw: Vec2[] = [];
  let dir = 1;
  for (let y = ry0 + spacing * 0.2; y <= ry1 - spacing * 0.1; y += spacing) {
    const xs = scanlinePolygonX(rot, y);
    if (xs.length < 2) continue;
    // Use outermost span clamped closely to the actual polygon so the stylus tip stays inside the shape
    const xL = xs[0] - pad;
    const xR = xs[xs.length - 1] + pad;
    raw.push([dir > 0 ? xL : xR, y], [dir > 0 ? xR : xL, y]);
    dir *= -1;
  }
  if (raw.length < 2) {
    const [rx0, , rx1] = bboxOf(rot);
    raw.push([rx0, (ry0 + ry1) / 2], [rx1, (ry0 + ry1) / 2]);
  }
  const back = rotatePoints(raw, cx, cy, rad);
  return { pts: resamplePolyline(back, 10), cx, cy, rad };
};

export class TabletSketchEngine {
  private readonly scale: number;
  private readonly bw: number;
  private readonly bh: number;
  private readonly theme: TabletSketchTheme;
  private readonly stylusSkin: StylusSkinId;
  private readonly compiled: CompiledOp[];

  private readonly paperCanvas: HTMLCanvasElement;
  private readonly cacheFill: HTMLCanvasElement;
  private readonly cacheFillCtx: CanvasRenderingContext2D;
  private readonly cachePencil: HTMLCanvasElement;
  private readonly cachePencilCtx: CanvasRenderingContext2D;

  private readonly workFill: HTMLCanvasElement;
  private readonly workFillCtx: CanvasRenderingContext2D;
  private readonly workPencil: HTMLCanvasElement;
  private readonly workPencilCtx: CanvasRenderingContext2D;
  private readonly compositeCanvas: HTMLCanvasElement;
  private readonly compositeCtx: CanvasRenderingContext2D;
  private readonly tmpBlob: HTMLCanvasElement;
  private readonly tmpBlobCtx: CanvasRenderingContext2D;

  private readonly grainPattern: CanvasPattern | null;
  private readonly hatchPattern: CanvasPattern | null;

  private cachedDone: Uint8Array;
  private lastT = -1;

  constructor(
    ops: DrawOp[],
    theme: TabletSketchTheme,
    stylusSkin: StylusSkinId,
    bufferScale = 1.5
  ) {
    this.scale = clamp(bufferScale, 1.0, 2.0);
    this.bw = Math.round(WORLD_W * this.scale);
    this.bh = Math.round(WORLD_H * this.scale);
    this.theme = theme;
    this.stylusSkin = stylusSkin;

    this.paperCanvas = this.buildPaperTexture();
    this.grainPattern = this.buildGrainMaskPattern();
    this.hatchPattern = this.buildHatchPattern();

    this.cacheFill = makeCanvas(this.bw, this.bh);
    this.cacheFillCtx = this.cacheFill.getContext("2d")!;
    this.cachePencil = makeCanvas(this.bw, this.bh);
    this.cachePencilCtx = this.cachePencil.getContext("2d")!;

    this.workFill = makeCanvas(this.bw, this.bh);
    this.workFillCtx = this.workFill.getContext("2d")!;
    this.workPencil = makeCanvas(this.bw, this.bh);
    this.workPencilCtx = this.workPencil.getContext("2d")!;
    this.compositeCanvas = makeCanvas(this.bw, this.bh);
    this.compositeCtx = this.compositeCanvas.getContext("2d")!;
    this.tmpBlob = makeCanvas(this.bw, this.bh);
    this.tmpBlobCtx = this.tmpBlob.getContext("2d")!;

    // Sort deterministically by t0 while keeping authoring order for ties
    const indexed = ops.map((op, idx) => ({ op, idx }));
    indexed.sort((a, b) => a.op.t0 - b.op.t0 || a.idx - b.idx);
    this.compiled = indexed.map(({ op, idx }) => this.compileOp(op, idx));
    this.cachedDone = new Uint8Array(this.compiled.length);
  }

  private px(x: number): number {
    return (x - WORLD_X0) * this.scale;
  }

  private py(y: number): number {
    return (y - WORLD_Y0) * this.scale;
  }

  private layerColor(layer: PencilLayer = "graphite", override?: string): string {
    if (override) return override;
    switch (layer) {
      case "light":
        return this.theme.lightGraphite;
      case "accent":
        return this.theme.accent;
      case "accent2":
        return this.theme.accent2;
      case "graphite":
      default:
        return this.theme.graphite;
    }
  }

  private layerAlpha(layer: PencilLayer = "graphite", override?: number): number {
    if (override !== undefined) return override;
    return layer === "light" ? 0.5 : 0.94;
  }

  private compileOp(op: DrawOp, idx: number): CompiledOp {
    const seed = ("seed" in op && op.seed !== undefined ? op.seed : idx * 97 + 13) | 0;
    if (op.kind === "stroke") {
      const base = op.smooth === false ? op.points : catmullRomSpline(op.points, 3);
      const resampled = resamplePolyline(base, 2.2);
      const pts = wobblePolyline(resampled, op.wobble ?? 0.95, seed);
      const cumLen: number[] = [0];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        cumLen.push(total);
      }
      const ta = op.taperIn ?? 0.08;
      const tb = op.taperOut ?? 0.1;
      const pressures = pts.map((_, i) => {
        const u = total > 0 ? cumLen[i] / total : 0;
        const tIn = ta > 0 ? clamp(u / ta) : 1;
        const tOut = tb > 0 ? clamp((1 - u) / tb) : 1;
        const taper = Math.sin((Math.min(tIn, tOut) * Math.PI) / 2);
        const organic = 0.78 + 0.36 * noise1D(cumLen[i] * 0.045, seed + 5);
        return clamp(taper * organic, 0.12, 1.15);
      });
      return { kind: "stroke", op, pts, pressures, cumLen, totalLen: total };
    }
    if (op.kind === "blob") {
      const dx = op.dx ?? 6;
      const dy = op.dy ?? 7;
      const rough = op.roughness ?? 1.7;
      const outer = roughenPolygon(translatePoints(op.polygon, dx, dy), rough, seed);
      const holes = (op.holes ?? []).map((h, hi) =>
        roughenPolygon(translatePoints(h, dx * 0.85, dy * 0.85), rough * 0.75, seed + hi * 31)
      );
      const spacing = op.spacing ?? 15;
      const sweep = buildBoustrophedon(outer, op.angleDeg ?? -32, spacing);
      return {
        kind: "blob",
        op,
        outer,
        holes,
        sweepPts: sweep.pts,
        sweepWidth: spacing * 1.85,
        cx: sweep.cx,
        cy: sweep.cy,
        rad: sweep.rad,
      };
    }
    if (op.kind === "shatter") {
      const rng = mulberry32(seed);
      const chips = Array.from({ length: op.count }, () => {
        const a = rng() * TAU;
        const rr = Math.sqrt(rng()) * op.radius;
        const spread = 0.45 + rng() * 1.15;
        return {
          ox: op.origin[0] + Math.cos(a) * rr,
          oy: op.origin[1] + Math.sin(a) * rr,
          vx: op.drift[0] * spread + (rng() - 0.5) * 160,
          vy: op.drift[1] * spread + (rng() - 0.5) * 140,
          rot0: rng() * TAU,
          vrot: (rng() - 0.5) * 9,
          size: 3.5 + rng() * 7.5,
          color: op.colors[Math.floor(rng() * op.colors.length)],
          delay: rng() * 0.28,
          sides: 4 + Math.floor(rng() * 3),
        };
      });
      return { kind: "shatter", op, chips };
    }
    if (op.kind === "occlude") return { kind: "occlude", op };
    if (op.kind === "text") return { kind: "text", op };
    return { kind: "highlight", op };
  }

  private buildPaperTexture(): HTMLCanvasElement {
    // Generate paper at 1/2 buffer resolution and scale up smoothly for soft cotton grain
    const pw = Math.ceil(this.bw / 2);
    const ph = Math.ceil(this.bh / 2);
    const small = makeCanvas(pw, ph);
    const sctx = small.getContext("2d")!;
    const img = sctx.createImageData(pw, ph);
    const data = img.data;
    const [pr, pg, pb] = parseHex(this.theme.paper);
    const [mr, mg, mb] = parseHex(this.theme.paperMottle);

    for (let y = 0; y < ph; y++) {
      for (let x = 0; x < pw; x++) {
        const i = (y * pw + x) * 4;
        const mottle = valueNoise2D(x / 110, y / 110) * 0.65 + valueNoise2D(x / 32, y / 32) * 0.35;
        const fine = hash2(x * 3 + 7, y * 5 + 13);
        const mix = clamp((mottle - 0.32) * 0.72, 0, 0.55);
        const tooth = 0.982 + fine * 0.032;
        data[i] = clamp(lerp(pr, mr, mix) * tooth, 0, 255);
        data[i + 1] = clamp(lerp(pg, mg, mix) * tooth, 0, 255);
        data[i + 2] = clamp(lerp(pb, mb, mix) * tooth, 0, 255);
        data[i + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);

    const full = makeCanvas(this.bw, this.bh);
    const fctx = full.getContext("2d")!;
    fctx.imageSmoothingEnabled = true;
    fctx.drawImage(small, 0, 0, this.bw, this.bh);

    // Subtle cotton paper fibers anchored in world space
    const rng = mulberry32(42071);
    fctx.strokeStyle = this.theme.paperFiber;
    fctx.lineWidth = 0.9 * this.scale;
    fctx.lineCap = "round";
    for (let k = 0; k < 420; k++) {
      const x = rng() * this.bw;
      const y = rng() * this.bh;
      const len = (4 + rng() * 14) * this.scale;
      const a = rng() * TAU;
      const bend = (rng() - 0.5) * 4 * this.scale;
      fctx.globalAlpha = 0.08 + rng() * 0.14;
      fctx.beginPath();
      fctx.moveTo(x, y);
      fctx.quadraticCurveTo(
        x + Math.cos(a) * len * 0.5 - Math.sin(a) * bend,
        y + Math.sin(a) * len * 0.5 + Math.cos(a) * bend,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len
      );
      fctx.stroke();
    }
    fctx.globalAlpha = 1;
    return full;
  }

  private buildGrainMaskPattern(): CanvasPattern | null {
    const sz = 256;
    const c = makeCanvas(sz, sz);
    const gctx = c.getContext("2d")!;
    const img = gctx.createImageData(sz, sz);
    const d = img.data;
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const i = (y * sz + x) * 4;
        // Seamless-ish periodic value mix
        const n1 = hash2((x % 128) * 7 + 1, (y % 128) * 11 + 3);
        const n2 = valueNoise2D((x % 64) / 3.2, (y % 64) / 2.6);
        const g = n1 * 0.55 + n2 * 0.45;
        // High grain value = paper valley -> carves out graphite via destination-out
        const carve = clamp((g - 0.46) * 1.45, 0, 0.72);
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = Math.round(carve * 255);
      }
    }
    gctx.putImageData(img, 0, 0);
    return gctx.createPattern(c, "repeat");
  }

  private buildHatchPattern(): CanvasPattern | null {
    const sz = 64;
    const c = makeCanvas(sz, sz);
    const hctx = c.getContext("2d")!;
    hctx.strokeStyle = "rgba(0, 0, 0, 0.16)";
    hctx.lineWidth = 1.2;
    for (let i = -sz; i < sz * 2; i += 6) {
      hctx.beginPath();
      hctx.moveTo(i, 0);
      hctx.lineTo(i - sz, sz);
      hctx.stroke();
    }
    return hctx.createPattern(c, "repeat");
  }

  private resetCache(): void {
    this.cacheFillCtx.clearRect(0, 0, this.bw, this.bh);
    this.cachePencilCtx.clearRect(0, 0, this.bw, this.bh);
    this.cachedDone.fill(0);
  }

  private drawStroke(ctx: CanvasRenderingContext2D, c: CompiledStroke, prog: number): void {
    const u = clamp(prog);
    if (u <= 0 || c.pts.length < 2) return;
    const targetLen = c.totalLen * u;
    const color = this.layerColor(c.op.layer, c.op.color);
    const baseAlpha = this.layerAlpha(c.op.layer, c.op.opacity);
    const baseW = (c.op.width ?? 2.8) * this.scale;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw overlapping tapered segments for authentic graphite pressure variation
    for (let i = 1; i < c.pts.length; i++) {
      const l0 = c.cumLen[i - 1];
      const l1 = c.cumLen[i];
      if (l0 >= targetLen) break;
      const segFrac = l1 > l0 ? clamp((targetLen - l0) / (l1 - l0)) : 1;
      const p0 = c.pts[i - 1];
      const p1 = c.pts[i];
      const ex = lerp(p0[0], p1[0], segFrac);
      const ey = lerp(p0[1], p1[1], segFrac);
      const press = (c.pressures[i - 1] + c.pressures[i]) * 0.5;

      ctx.globalAlpha = clamp(baseAlpha * (0.55 + 0.5 * press), 0.1, 0.96);
      ctx.lineWidth = Math.max(0.7, baseW * press);
      ctx.beginPath();
      ctx.moveTo(this.px(p0[0]), this.py(p0[1]));
      ctx.lineTo(this.px(ex), this.py(ey));
      ctx.stroke();

      // Subtle split-tooth secondary fiber line on firmer strokes
      if (press > 0.72 && i % 2 === 0) {
        const jx = (hash2(i, 19) - 0.5) * baseW * 0.55;
        const jy = (hash2(i, 43) - 0.5) * baseW * 0.55;
        ctx.globalAlpha = baseAlpha * 0.24;
        ctx.lineWidth = Math.max(0.5, baseW * 0.36);
        ctx.beginPath();
        ctx.moveTo(this.px(p0[0]) + jx, this.py(p0[1]) + jy);
        ctx.lineTo(this.px(ex) + jx, this.py(ey) + jy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawBlob(ctx: CanvasRenderingContext2D, c: CompiledBlob, prog: number): void {
    const stop = c.op.stop ?? 1;
    const u = clamp(prog) * stop;
    if (u <= 0 || c.outer.length < 3) return;

    const tctx = this.tmpBlobCtx;
    tctx.clearRect(0, 0, this.bw, this.bh);
    tctx.save();

    // 1. Clip to ragged outer polygon with cutout holes
    tctx.beginPath();
    tracePolygon(tctx, c.outer, this.scale, WORLD_X0, WORLD_Y0, true);
    for (const h of c.holes) {
      tracePolygon(tctx, h, this.scale, WORLD_X0, WORLD_Y0, true);
    }
    tctx.clip("evenodd");

    // 2. Reveal via back-and-forth (boustrophedon) marker/pencil strokes
    tctx.strokeStyle = c.op.color;
    tctx.lineWidth = c.sweepWidth * this.scale;
    tctx.lineCap = "round";
    tctx.lineJoin = "round";

    const totalPts = c.sweepPts.length;
    const maxIdx = Math.max(1, u * (totalPts - 1));
    const whole = Math.floor(maxIdx);
    const frac = maxIdx - whole;

    tctx.beginPath();
    tctx.moveTo(this.px(c.sweepPts[0][0]), this.py(c.sweepPts[0][1]));
    for (let i = 1; i <= whole && i < totalPts; i++) {
      tctx.lineTo(this.px(c.sweepPts[i][0]), this.py(c.sweepPts[i][1]));
    }
    if (whole + 1 < totalPts && frac > 0.01) {
      const a = c.sweepPts[whole];
      const b = c.sweepPts[whole + 1];
      tctx.lineTo(this.px(lerp(a[0], b[0], frac)), this.py(lerp(a[1], b[1], frac)));
    }
    tctx.stroke();

    // 3. Optional subtle risograph/marker hatching
    if (c.op.hatch && this.hatchPattern) {
      tctx.globalCompositeOperation = "multiply";
      tctx.fillStyle = this.hatchPattern;
      tctx.fillRect(0, 0, this.bw, this.bh);
    }

    tctx.restore();

    // 4. Composite onto fill layer (if replace=true, softly erase underlying fill first)
    ctx.save();
    if (c.op.replace) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(this.tmpBlob, -2, -2);
      ctx.drawImage(this.tmpBlob, 2, 2);
      ctx.drawImage(this.tmpBlob, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    } else {
      ctx.globalCompositeOperation = "multiply";
    }
    ctx.globalAlpha = c.op.opacity ?? 0.86;
    ctx.drawImage(this.tmpBlob, 0, 0);
    ctx.restore();
  }

  private drawHighlight(ctx: CanvasRenderingContext2D, op: HighlightSweepOp, prog: number): void {
    const u = clamp(prog);
    if (u <= 0) return;
    ctx.save();
    ctx.translate(this.px(op.x), this.py(op.y));
    ctx.rotate((op.deg ?? -0.8) * DEG2RAD);
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = op.opacity ?? 0.72;
    ctx.fillStyle = op.color;
    const w = op.w * easeOutCubic(u) * this.scale;
    const h = op.h * this.scale;
    // Slightly imperfect hand-swiped highlighter trapezoid
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.48);
    ctx.lineTo(w, -h * 0.54);
    ctx.lineTo(w + 5 * this.scale, h * 0.46);
    ctx.lineTo(-3 * this.scale, h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawOcclude(
    fillCtx: CanvasRenderingContext2D,
    pencilCtx: CanvasRenderingContext2D,
    op: OccludeOp
  ): void {
    if (op.clearFills !== false) {
      fillCtx.save();
      fillCtx.globalCompositeOperation = "destination-out";
      fillCtx.beginPath();
      tracePolygon(fillCtx, op.polygon, this.scale, WORLD_X0, WORLD_Y0, true);
      fillCtx.fill();
      fillCtx.restore();
    }
    if (op.clearLines !== false) {
      pencilCtx.save();
      pencilCtx.globalCompositeOperation = "destination-out";
      pencilCtx.beginPath();
      tracePolygon(pencilCtx, op.polygon, this.scale, WORLD_X0, WORLD_Y0, true);
      pencilCtx.fill();
      pencilCtx.restore();
    }
  }

  private drawText(
    fillCtx: CanvasRenderingContext2D,
    pencilCtx: CanvasRenderingContext2D,
    op: TextOp,
    prog: number
  ): void {
    const u = clamp(prog);
    if (u <= 0) return;

    pencilCtx.save();
    pencilCtx.translate(this.px(op.x), this.py(op.y));
    pencilCtx.rotate((op.deg ?? 0) * DEG2RAD);
    pencilCtx.font = getFontString(op.role, op.size * this.scale, op.weight);
    pencilCtx.textAlign = op.align ?? "left";
    pencilCtx.textBaseline = op.baseline ?? "alphabetic";
    if (op.letterSpacing !== undefined) {
      (pencilCtx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${
        op.letterSpacing * this.scale
      }px`;
    }

    const metrics = pencilCtx.measureText(op.text);
    const tw = Math.max(metrics.width, op.size * this.scale * 0.5);
    const th = op.size * this.scale * 1.45;
    const align = op.align ?? "left";
    const startX = align === "center" ? -tw / 2 : align === "right" ? -tw : 0;

    // Optional highlighter sweep behind text
    if (op.highlightColor) {
      const padX = (op.highlightPadX ?? 12) * this.scale;
      const padY = (op.highlightPadY ?? 6) * this.scale;
      fillCtx.save();
      fillCtx.translate(this.px(op.x), this.py(op.y));
      fillCtx.rotate(((op.deg ?? 0) - 0.6) * DEG2RAD);
      fillCtx.globalCompositeOperation = "multiply";
      fillCtx.globalAlpha = 0.68;
      fillCtx.fillStyle = op.highlightColor;
      const hw = (tw + padX * 2) * easeOutCubic(clamp(u * 1.25));
      fillCtx.fillRect(startX - padX, -op.size * this.scale * 0.72 - padY, hw, op.size * this.scale * 0.98 + padY);
      fillCtx.restore();
    }

    // Diagonal left-to-right writing clip mask
    const revealW = (tw + 30 * this.scale) * u;
    const slant = 16 * this.scale;
    pencilCtx.beginPath();
    pencilCtx.moveTo(startX - 18 * this.scale, -th);
    pencilCtx.lineTo(startX - 10 * this.scale + revealW + slant, -th);
    pencilCtx.lineTo(startX - 10 * this.scale + revealW - slant, th);
    pencilCtx.lineTo(startX - 18 * this.scale, th);
    pencilCtx.closePath();
    pencilCtx.clip();

    pencilCtx.fillStyle = this.layerColor(op.layer, op.color);
    pencilCtx.globalAlpha = this.layerAlpha(op.layer);
    pencilCtx.fillText(op.text, 0, 0);
    pencilCtx.restore();
  }

  private drawShatter(ctx: CanvasRenderingContext2D, c: CompiledShatter, t: number): void {
    const local = (t - c.op.t0) / Math.max(0.001, c.op.dur);
    if (local <= 0) return;
    const fade = c.op.fadeOut && local > 0.72 ? clamp(1 - (local - 0.72) / 0.28) : 1;
    if (fade <= 0) return;

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (const ch of c.chips) {
      const u = clamp((local - ch.delay) / (1 - ch.delay));
      if (u <= 0) continue;
      const e = easeOutCubic(u);
      const x = this.px(ch.ox + ch.vx * e);
      const y = this.py(ch.oy + ch.vy * e + Math.sin(u * Math.PI) * -28);
      const r = ch.size * this.scale * (c.op.fadeOut ? lerp(1, 0.45, u) : 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ch.rot0 + ch.vrot * e);
      ctx.globalAlpha = 0.85 * fade * clamp(u * 4);
      ctx.fillStyle = ch.color;
      ctx.beginPath();
      for (let s = 0; s < ch.sides; s++) {
        const a = (s / ch.sides) * TAU;
        const rad = r * (0.72 + 0.38 * hash2(s, Math.round(ch.ox)));
        if (s === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private nibForOp(c: CompiledOp, u: number): { pos: Vec2; color: string; isColoring: boolean } | null {
    const frac = clamp(u);
    if (c.kind === "stroke" && !c.op.noStylus) {
      return {
        pos: pointAlongPolyline(c.pts, frac),
        color: this.layerColor(c.op.layer, c.op.color),
        isColoring: false,
      };
    }
    if (c.kind === "blob" && !c.op.noStylus) {
      const stop = c.op.stop ?? 1;
      return {
        pos: pointAlongPolyline(c.sweepPts, frac * stop),
        color: c.op.color,
        isColoring: true,
      };
    }
    if (c.kind === "highlight" && !c.op.noStylus) {
      const rad = (c.op.deg ?? -0.8) * DEG2RAD;
      const dist = c.op.w * easeOutCubic(frac);
      return {
        pos: [c.op.x + Math.cos(rad) * dist, c.op.y + Math.sin(rad) * dist],
        color: c.op.color,
        isColoring: true,
      };
    }
    if (c.kind === "text" && !c.op.noStylus) {
      // Approximate width (works reliably for both CJK and Latin handwriting)
      let units = 0;
      for (const ch of c.op.text) units += ch.charCodeAt(0) > 255 ? 0.96 : 0.48;
      const approxW = units * c.op.size;
      const align = c.op.align ?? "left";
      const startX = align === "center" ? -approxW / 2 : align === "right" ? -approxW : 0;
      const lx = startX + approxW * frac;
      const ly = -c.op.size * 0.25 + Math.sin(frac * c.op.text.length * 4.5) * c.op.size * 0.14;
      const rad = (c.op.deg ?? 0) * DEG2RAD;
      return {
        pos: [
          c.op.x + lx * Math.cos(rad) - ly * Math.sin(rad),
          c.op.y + lx * Math.sin(rad) + ly * Math.cos(rad),
        ],
        color: this.layerColor(c.op.layer, c.op.color),
        isColoring: false,
      };
    }
    return null;
  }

  private computeStylus(cam: CameraState, t: number): StylusPose | null {
    const off: Vec2 = [VIEW_W + 180, VIEW_H + 160];
    let active: { c: CompiledOp; t0: number; dur: number } | null = null;
    let prev: { c: CompiledOp; end: number } | null = null;
    let next: { c: CompiledOp; start: number } | null = null;

    for (const c of this.compiled) {
      if (c.kind === "occlude" || c.kind === "shatter") continue;
      if (c.op.noStylus) continue;
      const t0 = c.op.t0;
      const dur = Math.max(0.02, c.op.dur);
      const end = t0 + dur;
      if (t >= t0 && t < end) {
        active = { c, t0, dur };
      } else if (end <= t) {
        if (!prev || end >= prev.end) prev = { c, end };
      } else if (t0 > t) {
        if (!next || t0 < next.start) next = { c, start: t0 };
      }
    }

    if (active) {
      const u = (t - active.t0) / active.dur;
      const u2 = clamp(u + 0.025);
      const n1 = this.nibForOp(active.c, u);
      const n2 = this.nibForOp(active.c, u2);
      if (!n1) return null;
      const s1 = worldToScreen(cam, n1.pos[0], n1.pos[1]);
      const s2 = n2 ? worldToScreen(cam, n2.pos[0], n2.pos[1]) : s1;
      return {
        tip: s1,
        lift: 0,
        lean: clamp((s2[0] - s1[0]) * 0.045, -1, 1),
        activeColor: n1.color,
        isColoring: n1.isColoring,
      };
    }

    const ta = prev ? prev.end : -99;
    const tb = next ? next.start : 9999;
    const gap = tb - ta;
    const paNib = prev ? this.nibForOp(prev.c, 1) : null;
    const pbNib = next ? this.nibForOp(next.c, 0) : null;
    const pa = paNib ? worldToScreen(cam, paNib.pos[0], paNib.pos[1]) : off;
    const pb = pbNib ? worldToScreen(cam, pbNib.pos[0], pbNib.pos[1]) : off;

    if (gap > 1.25 || !prev || !next) {
      if (prev && t - ta < 0.48) {
        const u = easeInOutCubic((t - ta) / 0.48);
        return {
          tip: [lerp(pa[0], off[0], u), lerp(pa[1], off[1], u)],
          lift: clamp(u * 1.8),
          lean: 0.4,
          activeColor: paNib?.color ?? this.theme.graphite,
          isColoring: false,
        };
      }
      if (next && tb - t < 0.48) {
        const u = easeInOutCubic(1 - (tb - t) / 0.48);
        return {
          tip: [lerp(off[0], pb[0], u), lerp(off[1], pb[1], u)],
          lift: clamp((1 - u) * 1.8),
          lean: -0.35,
          activeColor: pbNib?.color ?? this.theme.graphite,
          isColoring: false,
        };
      }
      return null;
    }

    const u = clamp((t - ta) / gap);
    const eu = easeInOutCubic(u);
    const tip: Vec2 = [lerp(pa[0], pb[0], eu), lerp(pa[1], pb[1], eu)];
    const lift = Math.sin(Math.PI * u) * clamp(gap / 0.28, 0.24, 1);
    return {
      tip,
      lift,
      lean: clamp((pb[0] - pa[0]) * 0.0025, -0.8, 0.8),
      activeColor: (u > 0.5 ? pbNib?.color : paNib?.color) ?? this.theme.graphite,
      isColoring: u > 0.5 ? !!pbNib?.isColoring : !!paNib?.isColoring,
    };
  }

  public renderFrame(
    outCtx: CanvasRenderingContext2D,
    cameraKeys: CameraKeyframe[],
    t: number,
    options: { showStylus?: boolean } = {}
  ): void {
    // Handle random seek backwards deterministically
    if (t < this.lastT) {
      this.resetCache();
    }
    this.lastT = t;

    // 1. Bake newly finished ops into persistent cache
    for (let i = 0; i < this.compiled.length; i++) {
      if (this.cachedDone[i]) continue;
      const c = this.compiled[i];
      if (c.kind === "shatter") continue; // Dynamic particles are drawn live
      const end = c.kind === "occlude" ? c.op.t0 : c.op.t0 + Math.max(0.001, c.op.dur);
      if (t >= end) {
        this.applyOp(this.cacheFillCtx, this.cachePencilCtx, c, 1);
        this.cachedDone[i] = 1;
      }
    }

    // 2. Copy cache to working buffers
    this.workFillCtx.clearRect(0, 0, this.bw, this.bh);
    this.workFillCtx.drawImage(this.cacheFill, 0, 0);
    this.workPencilCtx.clearRect(0, 0, this.bw, this.bh);
    this.workPencilCtx.drawImage(this.cachePencil, 0, 0);

    // 3. Draw currently active (in-progress) ops
    for (let i = 0; i < this.compiled.length; i++) {
      if (this.cachedDone[i]) continue;
      const c = this.compiled[i];
      if (c.kind === "shatter") continue;
      if (c.kind === "occlude") continue;
      const dur = Math.max(0.001, c.op.dur);
      if (t >= c.op.t0 && t < c.op.t0 + dur) {
        this.applyOp(this.workFillCtx, this.workPencilCtx, c, (t - c.op.t0) / dur);
      }
    }

    // 4. Carve paper-tooth grain out of the pencil/text layer (world-space anchored!)
    if (this.grainPattern) {
      this.workPencilCtx.save();
      this.workPencilCtx.globalCompositeOperation = "destination-out";
      this.workPencilCtx.fillStyle = this.grainPattern;
      this.workPencilCtx.fillRect(0, 0, this.bw, this.bh);
      this.workPencilCtx.restore();
    }

    // 5. Composite: paper -> colour blocks (multiply) -> pencil (multiply) -> dynamic shatter
    const cc = this.compositeCtx;
    cc.globalCompositeOperation = "source-over";
    cc.globalAlpha = 1;
    cc.drawImage(this.paperCanvas, 0, 0);

    cc.globalCompositeOperation = "multiply";
    cc.drawImage(this.workFill, 0, 0);
    cc.drawImage(this.workPencil, 0, 0);

    for (const c of this.compiled) {
      if (c.kind === "shatter" && t >= c.op.t0) {
        this.drawShatter(cc, c, t);
      }
    }
    cc.globalCompositeOperation = "source-over";

    // 6. Apply two-finger camera gesture transform onto output viewport
    const cam = evaluateCamera(cameraKeys, t);
    outCtx.save();
    outCtx.fillStyle = this.theme.paper;
    outCtx.fillRect(0, 0, VIEW_W, VIEW_H);

    outCtx.translate(VIEW_W / 2, VIEW_H / 2);
    outCtx.rotate(cam.rad);
    outCtx.scale(cam.z / this.scale, cam.z / this.scale);
    outCtx.translate(-this.px(cam.x), -this.py(cam.y));
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(this.compositeCanvas, 0, 0);
    outCtx.restore();

    // 7. Gentle screen-space corner vignette
    outCtx.save();
    const vig = outCtx.createRadialGradient(
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_W * 0.34,
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_W * 0.68
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, this.theme.vignette);
    outCtx.fillStyle = vig;
    outCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    outCtx.restore();

    // 8. Upgraded stylus riding the active mark
    if (options.showStylus !== false) {
      const pose = this.computeStylus(cam, t);
      if (pose) {
        drawUpgradedStylus(outCtx, pose, this.stylusSkin);
      }
    }
  }

  private applyOp(
    fillCtx: CanvasRenderingContext2D,
    pencilCtx: CanvasRenderingContext2D,
    c: CompiledOp,
    prog: number
  ): void {
    switch (c.kind) {
      case "stroke":
        this.drawStroke(pencilCtx, c, prog);
        break;
      case "blob":
        this.drawBlob(fillCtx, c, prog);
        break;
      case "highlight":
        this.drawHighlight(fillCtx, c.op, prog);
        break;
      case "occlude":
        this.drawOcclude(fillCtx, pencilCtx, c.op);
        break;
      case "text":
        this.drawText(fillCtx, pencilCtx, c.op, prog);
        break;
      case "shatter":
        break;
    }
  }
}

export { polylineLength };
