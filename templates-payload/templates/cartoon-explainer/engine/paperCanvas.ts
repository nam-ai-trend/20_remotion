import { COMIC_FONTS, COMIC_PALETTE } from "../theme";
import type {
  ComicFxEvent,
  ComicMapConfig,
  ComicPropSpec,
  ComicSceneBackdropPreset,
  PaperPatchAction,
  SpeechBubbleEvent,
  TitleCardSpec,
  Vec2,
  YearTagSpec,
} from "../types";
import { clamp, createRng, easeInOutCubic, easeOutBack, lerp, polygonCentroid, springOvershoot } from "./math";

let cachedGrainCanvas: HTMLCanvasElement | null = null;

/**
 * Procedural paper texture: mottle + paper fibres + fine grain.
 * Overlaid across panels at ~55% soft-light/multiply feel.
 */
export const getPaperGrainCanvas = (w = 512, h = 512): HTMLCanvasElement => {
  if (cachedGrainCanvas && cachedGrainCanvas.width === w && cachedGrainCanvas.height === h) {
    return cachedGrainCanvas;
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const rng = createRng(18421997);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, w, h);

  // Warm mottle blotches
  for (let i = 0; i < 65; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 28 + rng() * 90;
    const warm = rng() > 0.5;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, warm ? "rgba(182, 164, 134, 0.22)" : "rgba(112, 100, 84, 0.16)");
    grad.addColorStop(1, "rgba(128, 128, 128, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine paper fibres
  ctx.lineWidth = 0.85;
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 4 + rng() * 14;
    const ang = rng() * Math.PI * 2;
    ctx.strokeStyle = rng() > 0.45 ? "rgba(65, 50, 35, 0.18)" : "rgba(250, 244, 230, 0.24)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Fine print grain speckles
  for (let i = 0; i < 2400; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const alpha = 0.05 + rng() * 0.12;
    ctx.fillStyle = rng() > 0.5 ? `rgba(43, 34, 25, ${alpha})` : `rgba(255, 250, 240, ${alpha})`;
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  cachedGrainCanvas = canvas;
  return canvas;
};

/** Warm grey textured table visible when camera pulls back to whole comic page */
export const drawTableSurface = (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  ctx.fillStyle = COMIC_PALETTE.tableSurface;
  ctx.fillRect(0, 0, w, h);

  const rng = createRng(7711);
  ctx.save();
  for (let i = 0; i < 45; i++) {
    const y = (i / 45) * h + (rng() - 0.5) * 18;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(43, 34, 25, 0.08)" : "rgba(241, 232, 210, 0.05)";
    ctx.lineWidth = 2 + rng() * 6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + (rng() - 0.5) * 14, w * 0.66, y + (rng() - 0.5) * 14, w, y);
    ctx.stroke();
  }
  ctx.restore();
};

const isCanvasEdgePt = (p: Vec2): boolean =>
  p.x <= 0.002 || p.x >= 0.998 || p.y <= 0.002 || p.y >= 0.998;

/**
 * Smooth organic coastline tracing (midpoint quadratic smoothing on interior coast vertices,
 * preserving crisp straight corners on panel borders).
 */
const tracePoly = (ctx: CanvasRenderingContext2D, pts: Vec2[], w: number, h: number): void => {
  const n = pts.length;
  if (n < 3) return;
  const px = (i: number) => pts[(i + n) % n].x * w;
  const py = (i: number) => pts[(i + n) % n].y * h;

  ctx.beginPath();
  const startMidX = (px(n - 1) + px(0)) * 0.5;
  const startMidY = (py(n - 1) + py(0)) * 0.5;
  ctx.moveTo(isCanvasEdgePt(pts[0]) ? px(0) : startMidX, isCanvasEdgePt(pts[0]) ? py(0) : startMidY);

  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    if (isCanvasEdgePt(cur) || isCanvasEdgePt(next)) {
      ctx.lineTo(px(i), py(i));
      ctx.lineTo(px(i + 1), py(i + 1));
    } else {
      const midX = (px(i) + px(i + 1)) * 0.5;
      const midY = (py(i) + py(i + 1)) * 0.5;
      ctx.quadraticCurveTo(px(i), py(i), midX, midY);
    }
  }
  ctx.closePath();
};

/**
 * 19th-Century Printed Atlas Map Renderer:
 * - Engraved sea (#A6CCD3) with 6 concentric ripple lines outside coastlines
 * - Dashed graticule grid
 * - Flat printed fills with ~20% lighter inner rim
 * - Compass rose + km scale bar + outline-free IM Fell English SC place names
 */
export const drawPrintedMap = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  map: ComicMapConfig
): void => {
  ctx.save();

  // Optional internal map zoom (e.g. 2.2x close-up for dark serious panel)
  if (map.mapZoom && map.mapZoom !== 1) {
    const fx = (map.mapFocus?.x ?? 0.5) * w;
    const fy = (map.mapFocus?.y ?? 0.5) * h;
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(map.mapZoom, map.mapZoom);
    ctx.translate(-fx, -fy);
  }

  // Sea base
  ctx.fillStyle = COMIC_PALETTE.sea;
  ctx.fillRect(-w, -h, w * 3, h * 3);

  // Dashed engraved graticule grid
  ctx.save();
  ctx.strokeStyle = "rgba(43, 34, 25, 0.16)";
  ctx.lineWidth = 1.1;
  ctx.setLineDash([6, 6]);
  const cols = 10;
  const rows = 6;
  for (let c = 1; c < cols; c++) {
    const x = (c / cols) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = (r / rows) * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // 6 engraved concentric coastal ripple lines outside each landmass
  for (const region of map.regions) {
    for (let ring = 6; ring >= 1; ring--) {
      ctx.save();
      tracePoly(ctx, region.points, w, h);
      ctx.lineJoin = "round";
      ctx.strokeStyle = `rgba(43, 34, 25, ${0.06 + (7 - ring) * 0.022})`;
      ctx.lineWidth = ring * 8.5;
      ctx.stroke();
      ctx.strokeStyle = COMIC_PALETTE.sea;
      ctx.lineWidth = Math.max(1, ring * 8.5 - 2.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Printed landmass fills with ~20% lighter inner rim + crisp ink coastline
  for (const region of map.regions) {
    ctx.save();
    tracePoly(ctx, region.points, w, h);
    ctx.fillStyle = region.fill;
    ctx.fill();

    // Inner ~20% lighter plate-inking rim
    ctx.clip();
    tracePoly(ctx, region.points, w, h);
    ctx.strokeStyle = "rgba(255, 250, 238, 0.24)";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();

    // Crisp engraved ink border
    ctx.save();
    tracePoly(ctx, region.points, w, h);
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // Place names: IM FELL English SC, pure ink #2B2219, NO outline/glow/drop shadow
  ctx.save();
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const region of map.regions) {
    if (!region.label) continue;
    const pos = region.labelPos ?? polygonCentroid(region.points);
    const fontSize = region.isMainland ? Math.round(w * 0.024) : Math.round(w * 0.017);
    ctx.font = `400 ${fontSize}px ${COMIC_FONTS.placeName}`;
    ctx.fillText(region.label.toUpperCase(), pos.x * w, pos.y * h);
  }
  ctx.restore();

  // Compass rose (top-right or custom)
  const cPos = map.compassPos ?? { x: 0.9, y: 0.16 };
  drawCompassRose(ctx, cPos.x * w, cPos.y * h, Math.min(w, h) * 0.048);

  // Scale bar (bottom-left, well above caption card band)
  if (map.scaleLabel) {
    drawScaleBar(ctx, w * 0.06, h * 0.77, w * 0.11, map.scaleLabel);
  }

  ctx.restore();
};

const drawCompassRose = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.18, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(-r * 0.18, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.font = `400 ${Math.round(r * 0.45)}px ${COMIC_FONTS.placeName}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("N", 0, -r * 1.12);
  ctx.restore();
};

const drawScaleBar = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  label: string
): void => {
  ctx.save();
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 1.6;

  const h = 6;
  const segs = 4;
  const sw = width / segs;
  for (let i = 0; i < segs; i++) {
    if (i % 2 === 0) {
      ctx.fillRect(x + i * sw, y, sw, h);
    } else {
      ctx.fillStyle = COMIC_PALETTE.paper;
      ctx.fillRect(x + i * sw, y, sw, h);
      ctx.fillStyle = COMIC_PALETTE.ink;
    }
    ctx.strokeRect(x + i * sw, y, sw, h);
  }
  ctx.font = `700 13px ${COMIC_FONTS.liningNum}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText("0", x, y - 4);
  ctx.textAlign = "right";
  ctx.fillText(label, x + width, y - 4);
  ctx.restore();
};

/**
 * Draw an opaque cut-paper patch with cream card rim, inner dashed line,
 * height-proportional cast shadow (3px flat -> 42px airborne), and optional torn/curled corner.
 */
export const drawOpaquePaperPatch = (
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  w: number,
  h: number,
  opts: {
    fill: string;
    label?: string;
    height01?: number; // 0 = slapped flat (3px shadow), 1 = high in air (42px shadow)
    offsetX?: number;
    offsetY?: number;
    rotationRad?: number;
    scale?: number;
    tornEdge?: boolean;
    curlProgress?: number; // 0..1 corner peel exposing pale paper back
    tilt25d?: number;
    stackLevel?: number;
  }
): void => {
  const {
    fill,
    label,
    height01 = 0,
    offsetX = 0,
    offsetY = 0,
    rotationRad = 0,
    scale = 1,
    tornEdge = false,
    curlProgress = 0,
    tilt25d = 0,
    stackLevel = 0,
  } = opts;

  const c = polygonCentroid(pts);
  const cx = c.x * w;
  const cy = c.y * h;

  // Stack vertical lift becomes clearly visible when tilted into 2.5D tabletop view
  const stackLiftY = -stackLevel * (2.2 + tilt25d * 11.5);
  const stackShiftX = stackLevel * (0.9 + tilt25d * 2.4);

  ctx.save();
  ctx.translate(cx + offsetX + stackShiftX, cy + offsetY + stackLiftY);
  ctx.rotate(rotationRad);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  // Height is Shadow: 3-4px tight when flat, 30-45px soft when airborne
  const shadowOff = lerp(3.5, 38, clamp(height01));
  const shadowBlur = lerp(3, 22, clamp(height01));
  const shadowAlpha = lerp(0.36, 0.22, clamp(height01));

  // If 2.5D tilted, draw visible physical paper card thickness rim underneath
  if (tilt25d > 0.05 && height01 < 0.05) {
    const thickness = 3 + tilt25d * 7.5;
    ctx.save();
    ctx.translate(0, thickness);
    tracePoly(ctx, pts, w, h);
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.fill();
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  }

  // Cast shadow + cream paper card edge
  ctx.save();
  ctx.shadowColor = `rgba(26, 20, 14, ${shadowAlpha})`;
  ctx.shadowOffsetX = shadowOff * 0.7;
  ctx.shadowOffsetY = shadowOff;
  ctx.shadowBlur = shadowBlur;
  tracePoly(ctx, pts, w, h);
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.lineJoin = "round";
  ctx.lineWidth = 9;
  ctx.strokeStyle = COMIC_PALETTE.paper;
  ctx.stroke();
  ctx.fill();
  ctx.restore();

  // Opaque printed patch fill (zero translucency)
  ctx.save();
  tracePoly(ctx, pts, w, h);
  ctx.fillStyle = fill;
  ctx.fill();

  // Dashed cut line printed inside the patch edge
  ctx.clip();
  tracePoly(ctx, pts, w, h);
  ctx.strokeStyle = "rgba(43, 34, 25, 0.52)";
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Crisp outer ink rim
  ctx.save();
  tracePoly(ctx, pts, w, h);
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();

  // Torn white jagged paper fibres along one edge
  if (tornEdge && pts.length >= 2) {
    ctx.save();
    ctx.strokeStyle = COMIC_PALETTE.paperBack;
    ctx.lineWidth = 5;
    ctx.beginPath();
    const p0 = pts[0];
    const p1 = pts[1];
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const j = i % 2 === 0 ? -5 : 5;
      const px = lerp(p0.x * w, p1.x * w, u) + j;
      const py = lerp(p0.y * h, p1.y * h, u) + j * 0.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Peeled / curled corner showing the pale paper back (#FAF5E8)
  if (curlProgress > 0.01 && pts.length >= 3) {
    const corner = pts[Math.floor(pts.length / 2)];
    const x = corner.x * w;
    const y = corner.y * h;
    const foldSize = lerp(0, Math.min(w, h) * 0.085, clamp(curlProgress));

    ctx.save();
    // Dark shadow underneath peeled corner
    ctx.fillStyle = "rgba(20, 16, 12, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - foldSize * 1.05, y + foldSize * 0.25);
    ctx.lineTo(x - foldSize * 0.2, y - foldSize * 1.05);
    ctx.closePath();
    ctx.fill();

    // Pale back of folded paper
    ctx.fillStyle = COMIC_PALETTE.paperBack;
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x - foldSize, y);
    ctx.lineTo(x, y - foldSize);
    ctx.lineTo(x - foldSize * 0.85, y - foldSize * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Printed territory label on patch
  if (label) {
    ctx.save();
    ctx.fillStyle = COMIC_PALETTE.ink;
    ctx.font = `400 ${Math.round(w * 0.0165)}px ${COMIC_FONTS.placeName}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label.toUpperCase(), cx, cy);
    ctx.restore();
  }

  ctx.restore();
};

/**
 * Draw scissors with strict accent red handles (#C8463A) & brass pivot pin,
 * snipping along the dashed perimeter of the target territory.
 */
export const drawScissorsCut = (
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  w: number,
  h: number,
  progress: number
): void => {
  if (pts.length < 3) return;
  const u = clamp(progress);

  // Dashed cut line printed progressively around target polygon
  ctx.save();
  tracePoly(ctx, pts, w, h);
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // After 65% cut, hatch the cut land in muted grey
  if (u > 0.65) {
    const hatchAlpha = clamp((u - 0.65) / 0.35);
    ctx.save();
    tracePoly(ctx, pts, w, h);
    ctx.fillStyle = `rgba(140, 145, 152, ${0.42 * hatchAlpha})`;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = `rgba(43, 34, 25, ${0.38 * hatchAlpha})`;
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (u >= 0.98) return;

  // Position scissors along polygon edge
  const totalSegs = pts.length;
  const scaled = u * totalSegs;
  const idx = Math.floor(scaled) % totalSegs;
  const frac = scaled - Math.floor(scaled);
  const a = pts[idx];
  const b = pts[(idx + 1) % totalSegs];
  const sx = lerp(a.x * w, b.x * w, frac);
  const sy = lerp(a.y * h, b.y * h, frac);
  const ang = Math.atan2((b.y - a.y) * h, (b.x - a.x) * w);

  // 4 distinct snips across the cut duration
  const snipCycle = Math.abs(Math.sin(u * Math.PI * 4));
  const bladeSpread = lerp(0.08, 0.42, snipCycle);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ang);
  ctx.shadowColor = "rgba(26, 20, 14, 0.28)";
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 10;
  ctx.shadowBlur = 8;

  // Two metal blades
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * bladeSpread);
    ctx.fillStyle = "#D4D7DC";
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(44, dir * 5);
    ctx.lineTo(48, 0);
    ctx.lineTo(-10, -dir * 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent Red handles (#C8463A)
    ctx.strokeStyle = COMIC_PALETTE.accentRed;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.ellipse(-26, dir * 13, 13, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Brass pivot pin
  ctx.fillStyle = COMIC_PALETTE.brassPin;
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
};

/** Faceless dark paper hand pressing down a patch in a serious dark panel */
export const drawDarkPaperHand = (
  ctx: CanvasRenderingContext2D,
  target: Vec2,
  w: number,
  h: number,
  progress: number
): void => {
  const u = clamp(progress);
  // 0..0.35 enter, 0.35..0.68 press firmly, 0.68..1.0 withdraw
  let reach = 0;
  if (u < 0.35) reach = easeOutBack(u / 0.35, 0.4);
  else if (u < 0.68) reach = 1;
  else reach = 1 - clamp((u - 0.68) / 0.32);

  if (reach <= 0.01) return;

  const tx = target.x * w;
  const ty = target.y * h;
  const startX = w * 1.15;
  const startY = ty - h * 0.22;
  const hx = lerp(startX, tx, reach);
  const hy = lerp(startY, ty, reach);
  const height01 = u >= 0.32 && u <= 0.7 ? 0.05 : 0.75;

  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.22);
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowOffsetX = lerp(4, 28, height01);
  ctx.shadowOffsetY = lerp(5, 32, height01);
  ctx.shadowBlur = lerp(4, 18, height01);

  // Dark cuff + faceless flat paper palm + fingers
  ctx.fillStyle = COMIC_PALETTE.darkHand;
  ctx.strokeStyle = "#181B20";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-24, -22, 190, 44, 12);
  ctx.fill();
  ctx.stroke();

  // Four flat paper fingers
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(-58, -20 + i * 11, 38, 9, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
};

/** Labelled map pin dropping onto real map coordinates */
export const drawMapPin = (
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  label: string,
  w: number,
  h: number,
  progress: number
): void => {
  const u = clamp(progress);
  if (u <= 0) return;
  const drop = springOvershoot(u, 6, 12);
  const px = pos.x * w;
  const py = pos.y * h;
  const liftY = (1 - Math.min(1, drop)) * -120;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = "rgba(26, 20, 14, 0.32)";
  ctx.beginPath();
  ctx.ellipse(px + 6, py + 4, lerp(16, 7, clamp(u * 2)), lerp(8, 3.5, clamp(u * 2)), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(px, py + liftY);
  // Needle
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -46);
  ctx.stroke();

  // Red pinhead
  ctx.fillStyle = COMIC_PALETTE.accentRed;
  ctx.beginPath();
  ctx.arc(0, -50, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Opaque cream label flag
  ctx.font = `400 18px ${COMIC_FONTS.placeName}`;
  const tw = ctx.measureText(label.toUpperCase()).width + 26;
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(10, -64, tw, 28);
  ctx.strokeRect(10, -64, tw, 28);
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase(), 22, -50);
  ctx.restore();
};

/** Top-left printed year tag (lining figures Old Standard TT) + optional inline/tilted treaty slip */
export const drawYearTag = (
  ctx: CanvasRenderingContext2D,
  tag: YearTagSpec,
  tSec: number,
  w: number
): void => {
  if (tSec < tag.tDrop) return;
  const u = clamp((tSec - tag.tDrop) / 0.28);
  const pop = easeOutBack(u, 1.3);

  ctx.save();
  ctx.translate(34, 28);
  ctx.scale(pop, pop);

  const fontSize = Math.max(58, Math.round(w * 0.042));
  ctx.font = `700 ${fontSize}px ${COMIC_FONTS.liningNum}`;
  const textW = ctx.measureText(tag.year).width;
  const subFontSize = Math.max(22, Math.round(w * 0.0175));
  let subW = 0;
  const showInlineSub = Boolean(tag.treatySlip && tSec >= tag.treatySlip.tPaste);
  if (showInlineSub && tag.treatySlip) {
    ctx.font = `italic 400 ${subFontSize}px ${COMIC_FONTS.smallPrint}`;
    subW = ctx.measureText(tag.treatySlip.text).width;
  }

  const boxW = Math.max(150, Math.max(textW, subW) + 52);
  const boxH = showInlineSub ? fontSize + subFontSize + 44 : fontSize + 32;

  ctx.shadowColor = "rgba(26, 20, 14, 0.30)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 5;
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(0, 0, boxW, boxH);
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(0, 0, boxW, boxH);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(6, 6, boxW - 12, boxH - 12);

  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.font = `700 ${fontSize}px ${COMIC_FONTS.liningNum}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(tag.year, 24, 16);

  const ruleY = 16 + fontSize + 4;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(20, ruleY);
  ctx.lineTo(boxW - 20, ruleY);
  ctx.stroke();

  if (showInlineSub && tag.treatySlip) {
    ctx.font = `italic 400 ${subFontSize}px ${COMIC_FONTS.smallPrint}`;
    ctx.fillStyle = COMIC_PALETTE.ink;
    ctx.fillText(tag.treatySlip.text, 24, ruleY + 8);
  }

  ctx.restore();
};

/** Opaque cream/white speech bubble (reference 24s large bold scale: ~56px main + ~38px red KR) */
export const drawSpeechBubble = (
  ctx: CanvasRenderingContext2D,
  bubble: SpeechBubbleEvent,
  anchor: Vec2,
  tSec: number,
  panelW = 1920
): void => {
  if (tSec < bubble.tStart || tSec > bubble.tEnd) return;
  const enter = easeOutBack(clamp((tSec - bubble.tStart) / 0.18), 1.45);
  const exit = bubble.tEnd - tSec < 0.14 ? clamp((bubble.tEnd - tSec) / 0.14) : 1;
  const s = enter * exit;
  if (s <= 0.02) return;

  const fs = bubble.fontScale ?? 1.0;
  const mainPx = Math.round(56 * fs);
  const subPx = Math.round(38 * fs);

  ctx.save();
  ctx.font = `700 ${mainPx}px ${COMIC_FONTS.shoutEn}, ${COMIC_FONTS.shoutKr}`;
  const wEn = ctx.measureText(bubble.textEn).width;
  ctx.font = `700 ${subPx}px ${COMIC_FONTS.shoutKr}`;
  const wKr = bubble.textKr ? ctx.measureText(bubble.textKr).width : 0;

  const padX = Math.round(42 * fs);
  const bw = Math.max(240 * fs, Math.max(wEn, wKr) + padX * 2);
  const bh = bubble.textKr ? Math.round(148 * fs) : Math.round(96 * fs);

  const rawBx = anchor.x + (bubble.offset?.x ?? (anchor.x < panelW * 0.48 ? 220 : -140));
  let bx = clamp(rawBx, bw * 0.5 + 24, panelW - bw * 0.5 - 24);
  const by = Math.max(bh * 0.5 + 24, anchor.y + (bubble.offset?.y ?? -120));
  // Auto-avoid top-left year tag safe zone (x < 560, y < 220)
  if (by - bh * 0.5 < 210 && bx - bw * 0.5 < 560) {
    bx = Math.min(panelW - bw * 0.5 - 24, 560 + bw * 0.5 + 24);
  }

  ctx.translate(bx, by);
  ctx.scale(s, s);

  ctx.shadowColor = "rgba(26, 20, 14, 0.30)";
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 8;
  ctx.shadowBlur = 7;

  ctx.fillStyle = COMIC_PALETTE.paperBack;
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 4.6;

  if (bubble.jagged) {
    const spikes = 16;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      const rScale = i % 2 === 0 ? 1.12 : 0.94;
      const px = Math.cos(ang) * (bw * 0.54) * rScale;
      const py = Math.sin(ang) * (bh * 0.58) * rScale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 26);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
  }

  const tailDx = clamp(anchor.x - bx, -bw * 0.36, bw * 0.36);
  const tailTipX = clamp(anchor.x - bx, -bw * 0.55, bw * 0.55);
  ctx.fillStyle = COMIC_PALETTE.paperBack;
  ctx.beginPath();
  ctx.moveTo(tailDx - 20, bh * 0.45);
  ctx.lineTo(tailDx + 22, bh * 0.45);
  ctx.lineTo(tailTipX, bh * 0.5 + 48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tailDx - 20, bh * 0.49);
  ctx.lineTo(tailTipX, bh * 0.5 + 48);
  ctx.lineTo(tailDx + 22, bh * 0.49);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.font = `700 ${mainPx}px ${COMIC_FONTS.shoutEn}, ${COMIC_FONTS.shoutKr}`;
  ctx.fillText(bubble.textEn, 0, bubble.textKr ? -bh * 0.18 : 2);

  if (bubble.textKr) {
    ctx.fillStyle = COMIC_PALETTE.accentRed;
    ctx.font = `700 ${subPx}px ${COMIC_FONTS.shoutKr}`;
    ctx.fillText(bubble.textKr, 0, bh * 0.22);
  }

  ctx.restore();
};

/** Civilian identity/permit card + descending rubber stamp action */
export const drawIdCardAndStamp = (
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  action: PaperPatchAction,
  tSec: number
): void => {
  const stamped = tSec >= action.tStart + (action.tEnd - action.tStart) * 0.42;
  const stampU = clamp((tSec - action.tStart) / Math.max(0.01, action.tEnd - action.tStart));

  ctx.save();
  ctx.translate(center.x, center.y);

  // Opaque cream ID document card
  const cw = 156;
  const ch = 104;
  ctx.shadowColor = "rgba(26, 20, 14, 0.25)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 5;
  ctx.fillStyle = COMIC_PALETTE.paperBack;
  ctx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-cw * 0.5, -ch * 0.5, cw, ch);

  // Header line
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.font = `400 13px ${COMIC_FONTS.placeName}`;
  ctx.textAlign = "center";
  ctx.fillText("HARBOR PERMIT", 0, -28);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-cw * 0.38, -18);
  ctx.lineTo(cw * 0.38, -18);
  ctx.stroke();

  // Original text or stamped replacement
  if (!stamped) {
    ctx.font = `italic 400 22px ${COMIC_FONTS.smallPrint}`;
    ctx.fillText(action.beforeText ?? "大清 · QING", 0, 12);
  } else {
    ctx.save();
    ctx.rotate(-0.11);
    ctx.strokeStyle = COMIC_PALETTE.accentRed;
    ctx.fillStyle = COMIC_PALETTE.accentRed;
    ctx.lineWidth = 3;
    ctx.strokeRect(-58, -6, 116, 36);
    ctx.font = `400 23px ${COMIC_FONTS.shoutEn}`;
    ctx.fillText(action.afterText ?? "BRITISH", 0, 15);
    ctx.restore();
  }

  // Descending wooden rubber stamp animation
  if (stampU > 0.05 && stampU < 0.88) {
    let lift = 0;
    if (stampU < 0.42) lift = lerp(-240, 0, clamp(stampU / 0.42) ** 2);
    else if (stampU < 0.58) lift = 0;
    else lift = lerp(0, -260, clamp((stampU - 0.58) / 0.3));

    ctx.save();
    ctx.translate(0, lift - 18);
    ctx.fillStyle = "#5B4030";
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.6;
    // Wooden handle
    ctx.beginPath();
    ctx.roundRect(-16, -90, 32, 62, 10);
    ctx.fill();
    ctx.stroke();
    // Base block
    ctx.fillStyle = "#7D5942";
    ctx.fillRect(-62, -30, 124, 26);
    ctx.strokeRect(-62, -30, 124, 26);
    // Red rubber pad
    ctx.fillStyle = COMIC_PALETTE.accentRed;
    ctx.fillRect(-58, -4, 116, 8);
    ctx.strokeRect(-58, -4, 116, 8);
    ctx.restore();
  }

  ctx.restore();
};

/** End Title Card slapped into the final narrow panel */
export const drawTitleCard = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  card: TitleCardSpec,
  tSec: number
): void => {
  if (tSec < card.tSlap) return;
  const u = clamp((tSec - card.tSlap) / 0.25);
  const scale = lerp(1.22, 1.0, springOvershoot(u, 6, 12));
  const height01 = 1 - clamp(u * 1.4);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(scale, scale);

  const cw = w * 0.84;
  const ch = h * 0.86;
  ctx.shadowColor = `rgba(26, 20, 14, ${lerp(0.32, 0.2, height01)})`;
  ctx.shadowOffsetX = lerp(4, 34, height01);
  ctx.shadowOffsetY = lerp(5, 38, height01);
  ctx.shadowBlur = lerp(5, 22, height01);

  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(-cw * 0.5, -ch * 0.5, cw, ch);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-cw * 0.5 + 12, -ch * 0.5 + 12, cw - 24, ch - 24);

  // Top ornament rule
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `400 ${Math.round(cw * 0.084)}px ${COMIC_FONTS.placeName}`;
  ctx.fillText(card.titleEn.toUpperCase(), 0, -ch * 0.17);

  ctx.fillStyle = COMIC_PALETTE.accentRed;
  ctx.font = `700 ${Math.round(cw * 0.105)}px ${COMIC_FONTS.captionKr}`;
  ctx.fillText(card.titleKr, 0, ch * 0.01);

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-cw * 0.28, ch * 0.12);
  ctx.lineTo(cw * 0.28, ch * 0.12);
  ctx.stroke();

  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.font = `italic 400 ${Math.round(cw * 0.068)}px ${COMIC_FONTS.smallPrint}`;
  ctx.fillText(card.subtitle, 0, ch * 0.21);

  ctx.font = `700 ${Math.round(cw * 0.08)}px ${COMIC_FONTS.liningNum}`;
  ctx.fillText(card.years, 0, ch * 0.31);

  ctx.restore();
};

/**
 * Bottom-center pale yellow narration caption card (#F5E9C4).
 * Strictly opaque with crisp ink border. Scaled 1.5x (50px KR) for effortless 16:9 legibility.
 */
export const drawCaptionCard = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  textKr: string,
  textEn?: string
): void => {
  const hasEn = Boolean(textEn && textEn.trim().length > 0);
  ctx.save();

  let krPx = 50;
  ctx.font = `700 ${krPx}px ${COMIC_FONTS.captionKr}`;
  let wKr = ctx.measureText(textKr).width;
  const maxTextW = w - 160;
  if (wKr > maxTextW) {
    krPx = Math.max(36, Math.floor((krPx * maxTextW) / wKr));
    ctx.font = `700 ${krPx}px ${COMIC_FONTS.captionKr}`;
    wKr = ctx.measureText(textKr).width;
  }

  const enPx = 32;
  ctx.font = `400 ${enPx}px ${COMIC_FONTS.captionEn}`;
  const wEn = hasEn && textEn ? ctx.measureText(textEn).width : 0;

  const boxW = Math.min(w - 72, Math.max(wKr, wEn) + 96);
  const boxH = hasEn ? 142 : 98;
  const x = (w - boxW) * 0.5;
  const y = h - boxH - 34;

  ctx.shadowColor = "rgba(26, 20, 14, 0.34)";
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 7;
  ctx.shadowBlur = 9;
  ctx.fillStyle = COMIC_PALETTE.captionCard;
  ctx.fillRect(x, y, boxW, boxH);
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.8;
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COMIC_PALETTE.ink;

  ctx.font = `700 ${krPx}px ${COMIC_FONTS.captionKr}`;
  ctx.fillText(textKr, w * 0.5, hasEn ? y + 48 : y + boxH * 0.5 + 1);

  if (hasEn && textEn) {
    ctx.font = `400 ${enPx}px ${COMIC_FONTS.captionEn}`;
    ctx.fillText(textEn, w * 0.5, y + 104);
  }

  ctx.restore();
};

/**
 * Non-map 19th-century paper-craft scene backdrops so panels match the episode's actual topic
 * (instead of defaulting to a map on every beat).
 */
export const drawSceneBackdrop = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: ComicSceneBackdropPreset
): void => {
  ctx.save();
  if (preset === "parliament_hall") {
    ctx.fillStyle = "#E6D7BA";
    ctx.fillRect(0, 0, w, h * 0.72);
    ctx.fillStyle = "#7D5B3E";
    ctx.fillRect(0, h * 0.52, w, h * 0.22);
    ctx.fillStyle = "#5B785A";
    ctx.fillRect(0, h * 0.74, w, h * 0.26);
    for (let i = 0; i < 3; i++) {
      const wx = w * (0.16 + i * 0.34);
      ctx.fillStyle = "#B7D1D6";
      ctx.beginPath();
      ctx.arc(wx, h * 0.24, w * 0.08, Math.PI, 0);
      ctx.lineTo(wx + w * 0.08, h * 0.48);
      ctx.lineTo(wx - w * 0.08, h * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#5B4431";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (preset === "harbor_dock") {
    ctx.fillStyle = "#EFE2C4";
    ctx.fillRect(0, 0, w, h * 0.48);
    ctx.fillStyle = "#CBB78E";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.48);
    ctx.quadraticCurveTo(w * 0.28, h * 0.32, w * 0.56, h * 0.44);
    ctx.quadraticCurveTo(w * 0.82, h * 0.34, w, h * 0.46);
    ctx.lineTo(w, h * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COMIC_PALETTE.sea;
    ctx.fillRect(0, h * 0.48, w, h * 0.26);
    ctx.fillStyle = "#A4815A";
    ctx.fillRect(0, h * 0.74, w, h * 0.26);
    ctx.strokeStyle = "rgba(43, 34, 25, 0.26)";
    ctx.lineWidth = 2;
    for (let px = 0; px < w; px += 96) {
      ctx.beginPath();
      ctx.moveTo(px, h * 0.74);
      ctx.lineTo(px - 24, h);
      ctx.stroke();
    }
  } else if (preset === "treaty_desk") {
    ctx.fillStyle = "#DDD0B2";
    ctx.fillRect(0, 0, w, h * 0.62);
    ctx.fillStyle = "#6E4A32";
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = "#486856";
    ctx.fillRect(w * 0.14, h * 0.67, w * 0.72, h * 0.26);
    ctx.strokeStyle = "#D9B158";
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.15, h * 0.68, w * 0.7, h * 0.24);
  } else if (preset === "factory_street") {
    ctx.fillStyle = "#DFD4BE";
    ctx.fillRect(0, 0, w, h * 0.7);
    ctx.fillStyle = "#9C614D";
    ctx.fillRect(w * 0.04, h * 0.26, w * 0.26, h * 0.44);
    ctx.fillRect(w * 0.68, h * 0.2, w * 0.28, h * 0.5);
    ctx.fillStyle = "#70665C";
    ctx.fillRect(w * 0.12, h * 0.08, w * 0.05, h * 0.2);
    ctx.fillRect(w * 0.78, h * 0.05, w * 0.055, h * 0.17);
    ctx.fillStyle = "#B8A98E";
    ctx.fillRect(0, h * 0.7, w, h * 0.3);
  } else if (preset === "battlefield_sky") {
    ctx.fillStyle = "#D8C9AA";
    ctx.fillRect(0, 0, w, h * 0.64);
    ctx.fillStyle = "#8C986F";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.64);
    ctx.quadraticCurveTo(w * 0.35, h * 0.54, w * 0.68, h * 0.63);
    ctx.quadraticCurveTo(w * 0.88, h * 0.58, w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#EFE5CE";
    ctx.fillRect(0, 0, w, h * 0.72);
    ctx.fillStyle = "rgba(43, 34, 25, 0.04)";
    for (let sx = 0; sx < w; sx += 56) {
      ctx.fillRect(sx, 0, 22, h * 0.72);
    }
    ctx.fillStyle = "#C7B28E";
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w, h * 0.72);
    ctx.stroke();
  }
  ctx.restore();
};

/** Render animated paper props (freeform storyboard `keyframes` preferred, or legacy `enterEffect`) */
export const drawComicProps = (
  ctx: CanvasRenderingContext2D,
  props: ComicPropSpec[] | undefined,
  images: Record<string, HTMLImageElement>,
  tSec: number,
  w: number,
  h: number,
  foregroundOnly: boolean
): void => {
  if (!props || props.length === 0) return;
  for (const prop of props) {
    if (Boolean(prop.foreground) !== foregroundOnly) continue;
    if (tSec < prop.tStart) continue;
    if (prop.tEnd !== undefined && tSec > prop.tEnd) continue;

    const img = images[prop.src];
    if (!img || !img.complete || img.naturalWidth === 0) continue;

    let px = prop.x * w;
    let py = prop.y * h;
    let sc = prop.scale ?? 1.0;
    let rot = ((prop.rotationDeg ?? 0) * Math.PI) / 180;
    let alpha = 1.0;
    let shadowLift = 8;

    if (prop.keyframes && prop.keyframes.length > 0) {
      const sorted = [...prop.keyframes].sort((a, b) => a.t - b.t);
      const applyKf = (kf: (typeof sorted)[number]) => {
        if (kf.x !== undefined) px = kf.x * w;
        if (kf.y !== undefined) py = kf.y * h;
        if (kf.scale !== undefined) sc = kf.scale;
        if (kf.rotationDeg !== undefined) rot = (kf.rotationDeg * Math.PI) / 180;
        if (kf.opacity !== undefined) alpha = clamp(kf.opacity);
        if (kf.lift !== undefined) {
          py -= kf.lift;
          shadowLift = 8 + Math.max(0, kf.lift) * 0.16;
        }
      };
      if (tSec <= sorted[0].t) {
        applyKf(sorted[0]);
      } else if (tSec >= sorted[sorted.length - 1].t) {
        applyKf(sorted[sorted.length - 1]);
      } else {
        for (let i = 0; i < sorted.length - 1; i++) {
          const a = sorted[i];
          const b = sorted[i + 1];
          if (tSec >= a.t && tSec <= b.t) {
            const rawU = clamp((tSec - a.t) / Math.max(0.001, b.t - a.t));
            const u =
              b.easing === "linear"
                ? rawU
                : b.easing === "spring"
                  ? springOvershoot(rawU, 5.5, 11)
                  : b.easing === "snap"
                    ? rawU < 0.2
                      ? 0
                      : Math.min(1, Math.pow((rawU - 0.2) / 0.8, 0.35))
                    : easeInOutCubic(rawU);
            const ax = a.x ?? prop.x;
            const ay = a.y ?? prop.y;
            const bx = b.x ?? ax;
            const by = b.y ?? ay;
            px = lerp(ax, bx, u) * w;
            py = lerp(ay, by, u) * h;
            sc = lerp(a.scale ?? prop.scale ?? 1.0, b.scale ?? a.scale ?? prop.scale ?? 1.0, u);
            const rotDeg = lerp(
              a.rotationDeg ?? prop.rotationDeg ?? 0,
              b.rotationDeg ?? a.rotationDeg ?? prop.rotationDeg ?? 0,
              u
            );
            rot = (rotDeg * Math.PI) / 180;
            alpha = clamp(lerp(a.opacity ?? 1.0, b.opacity ?? a.opacity ?? 1.0, u));
            const lift = lerp(a.lift ?? 0, b.lift ?? a.lift ?? 0, u);
            py -= lift;
            shadowLift = 8 + Math.max(0, lift) * 0.16;
            break;
          }
        }
      }
    } else {
      const age = tSec - prop.tStart;
      const effect = prop.enterEffect ?? "drop_slap";
      if (effect === "drop_slap") {
        const u = clamp(age / 0.34);
        const lift = (1 - Math.pow(u, 2.2)) * 160;
        py -= lift;
        sc *= lerp(1.18, 1.0, easeOutBack(u, 1.3));
        shadowLift = 8 + lift * 0.14;
      } else if (effect === "slide_in") {
        const u = easeOutBack(clamp(age / 0.42), 1.15);
        const tx = (prop.toX ?? prop.x) * w;
        const ty = (prop.toY ?? prop.y) * h;
        px = lerp(px, tx, u);
        py = lerp(py, ty, u);
      } else if (effect === "pop_spin") {
        const u = clamp(age / 0.32);
        sc *= easeOutBack(u, 1.5);
        rot += (1 - u) * -0.45;
      } else if (effect === "float_bob") {
        py += Math.sin(age * 2.8 + prop.x * 6) * 14;
        rot += Math.sin(age * 2.0) * 0.05;
      } else if (effect === "fly_across") {
        const dur = Math.max(0.5, (prop.tEnd ?? prop.tStart + 3.0) - prop.tStart);
        const u = clamp(age / dur);
        const tx = (prop.toX ?? prop.x + 0.5) * w;
        const ty = (prop.toY ?? prop.y) * h;
        px = lerp(px, tx, u);
        py = lerp(py, ty, u) - Math.sin(u * Math.PI) * 55;
        shadowLift = 18;
      }
    }

    if (alpha <= 0.01) continue;
    const drawW = img.naturalWidth * sc;
    const drawH = img.naturalHeight * sc;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.shadowColor = "rgba(26, 20, 14, 0.28)";
    ctx.shadowOffsetX = shadowLift * 0.65;
    ctx.shadowOffsetY = shadowLift;
    ctx.shadowBlur = shadowLift * 0.85;
    ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }
};

/** Render comic 2D FX bursts (exclaim_pop, anger_vein, sparkle_burst, stamp_slam, paper_confetti, speed_lines) */
export const drawComicFxEvents = (
  ctx: CanvasRenderingContext2D,
  events: ComicFxEvent[] | undefined,
  tSec: number,
  w: number,
  h: number
): void => {
  if (!events || events.length === 0) return;
  for (const ev of events) {
    if (tSec < ev.tStart || tSec > ev.tEnd) continue;
    const dur = Math.max(0.05, ev.tEnd - ev.tStart);
    const u = clamp((tSec - ev.tStart) / dur);
    const px = ev.x * w;
    const py = ev.y * h;
    const sc = ev.scale ?? 1.0;

    ctx.save();
    if (ev.kind === "exclaim_pop") {
      const pop = easeOutBack(clamp(u / 0.22), 1.7) * (u > 0.85 ? clamp((1 - u) / 0.15) : 1);
      ctx.translate(px, py);
      ctx.scale(pop * sc, pop * sc);
      ctx.font = `700 84px ${COMIC_FONTS.shoutEn}, ${COMIC_FONTS.shoutKr}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const txt = ev.text || "!";
      ctx.lineWidth = 10;
      ctx.strokeStyle = COMIC_PALETTE.paperBack;
      ctx.strokeText(txt, 0, 0);
      ctx.lineWidth = 4;
      ctx.strokeStyle = COMIC_PALETTE.ink;
      ctx.strokeText(txt, 0, 0);
      ctx.fillStyle = ev.color ?? COMIC_PALETTE.accentRed;
      ctx.fillText(txt, 0, 0);
    } else if (ev.kind === "anger_vein") {
      const pulse = (1 + Math.sin(u * Math.PI * 6) * 0.16) * sc;
      ctx.translate(px, py);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = ev.color ?? COMIC_PALETTE.accentRed;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      for (let q = 0; q < 4; q++) {
        ctx.save();
        ctx.rotate((q * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(8, 22);
        ctx.quadraticCurveTo(10, 10, 22, 8);
        ctx.stroke();
        ctx.restore();
      }
    } else if (ev.kind === "sparkle_burst") {
      ctx.translate(px, py);
      const count = 6;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + u * 0.8;
        const dist = (32 + u * 88) * sc;
        const r = 18 * Math.sin(u * Math.PI) * sc;
        if (r <= 1) continue;
        ctx.save();
        ctx.translate(Math.cos(ang) * dist, Math.sin(ang) * dist);
        ctx.fillStyle = ev.color ?? COMIC_PALETTE.brassPin;
        ctx.strokeStyle = COMIC_PALETTE.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const rad = k % 2 === 0 ? r : r * 0.35;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (ev.kind === "stamp_slam") {
      const slamU = clamp(u / 0.18);
      const slamScale = lerp(2.2, 1.0, easeOutBack(slamU, 1.2)) * sc;
      const txt = ev.text || "APPROVED";
      ctx.translate(px, py);
      ctx.rotate(-0.14);
      ctx.scale(slamScale, slamScale);
      ctx.font = `700 58px ${COMIC_FONTS.shoutKr}, ${COMIC_FONTS.shoutEn}`;
      const tw = ctx.measureText(txt).width + 54;
      const th = 92;
      ctx.globalAlpha = clamp(u / 0.1) * 0.92;
      ctx.strokeStyle = ev.color ?? COMIC_PALETTE.accentRed;
      ctx.lineWidth = 6.5;
      ctx.strokeRect(-tw * 0.5, -th * 0.5, tw, th);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-tw * 0.5 + 8, -th * 0.5 + 8, tw - 16, th - 16);
      ctx.fillStyle = ev.color ?? COMIC_PALETTE.accentRed;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, 0, 2);
    } else if (ev.kind === "paper_confetti") {
      const rng = createRng(Math.round(ev.tStart * 100) + 41);
      const colors = [COMIC_PALETTE.paperBack, COMIC_PALETTE.brassPin, COMIC_PALETTE.sideA, COMIC_PALETTE.accentRed];
      for (let i = 0; i < 18; i++) {
        const sx = px + (rng() - 0.5) * w * 0.55;
        const sy = py - h * 0.2 + u * h * (0.45 + rng() * 0.35);
        const sway = Math.sin(u * 8 + i) * 28;
        ctx.save();
        ctx.translate(sx + sway, sy);
        ctx.rotate(u * 6 + i * 0.7);
        ctx.fillStyle = colors[i % colors.length];
        ctx.strokeStyle = COMIC_PALETTE.ink;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-10 * sc, -6 * sc, 20 * sc, 12 * sc);
        ctx.strokeRect(-10 * sc, -6 * sc, 20 * sc, 12 * sc);
        ctx.restore();
      }
    } else if (ev.kind === "speed_lines") {
      const alpha = Math.sin(u * Math.PI) * 0.42;
      ctx.strokeStyle = `rgba(43, 34, 25, ${alpha})`;
      ctx.lineWidth = 3.2;
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const r0 = Math.min(w, h) * 0.36;
        const r1 = Math.max(w, h) * 0.8;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ang) * r0, py + Math.sin(ang) * r0);
        ctx.lineTo(px + Math.cos(ang) * r1, py + Math.sin(ang) * r1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
};

