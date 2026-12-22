import { COMIC_FONTS, COMIC_PALETTE } from "../theme";
import type { ComicMapConfig, PaperPatchAction, SpeechBubbleEvent, TitleCardSpec, Vec2, YearTagSpec } from "../types";
import { clamp, createRng, easeOutBack, lerp, polygonCentroid, springOvershoot } from "./math";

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

const tracePoly = (ctx: CanvasRenderingContext2D, pts: Vec2[], w: number, h: number): void => {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * w, pts[i].y * h);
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

/** Top-left printed year tag (lining figures Old Standard TT) + optional tilted treaty slip */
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
  ctx.translate(28, 24);
  ctx.scale(pop, pop);

  const fontSize = Math.round(w * 0.032);
  ctx.font = `700 ${fontSize}px ${COMIC_FONTS.liningNum}`;
  const textW = ctx.measureText(tag.year).width;
  const boxW = Math.max(106, textW + 34);
  const boxH = fontSize + 24;

  // Opaque cream tag card with tight paper shadow
  ctx.shadowColor = "rgba(26, 20, 14, 0.28)";
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 4;
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(0, 0, boxW, boxH);
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(0, 0, boxW, boxH);

  // Lining-figure year + thin printed horizontal rule underneath
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tag.year, boxW * 0.5, boxH * 0.45);

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, boxH - 10);
  ctx.lineTo(boxW - 14, boxH - 10);
  ctx.stroke();

  // Optional slightly tilted treaty slip pasted underneath
  if (tag.treatySlip && tSec >= tag.treatySlip.tPaste) {
    const su = clamp((tSec - tag.treatySlip.tPaste) / 0.24);
    const spop = easeOutBack(su, 1.2);
    ctx.save();
    ctx.translate(6, boxH + 10);
    ctx.rotate(((tag.treatySlip.tiltDeg ?? -2.2) * Math.PI) / 180);
    ctx.scale(spop, spop);
    ctx.font = `italic 400 ${Math.round(w * 0.0145)}px ${COMIC_FONTS.smallPrint}`;
    const sw = ctx.measureText(tag.treatySlip.text).width + 26;
    const sh = 34;
    ctx.shadowColor = "rgba(26, 20, 14, 0.24)";
    ctx.shadowOffsetX = 2.5;
    ctx.shadowOffsetY = 3.5;
    ctx.shadowBlur = 3;
    ctx.fillStyle = COMIC_PALETTE.paperBack;
    ctx.fillRect(0, 0, sw, sh);
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(0, 0, sw, sh);
    ctx.fillStyle = COMIC_PALETTE.ink;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tag.treatySlip.text, 13, sh * 0.5);
    ctx.restore();
  }

  ctx.restore();
};

/** Opaque cream/white speech bubble (jagged card for shouts), Lilita One EN + #C8463A KR */
export const drawSpeechBubble = (
  ctx: CanvasRenderingContext2D,
  bubble: SpeechBubbleEvent,
  anchor: Vec2,
  tSec: number
): void => {
  if (tSec < bubble.tStart || tSec > bubble.tEnd) return;
  const enter = easeOutBack(clamp((tSec - bubble.tStart) / 0.18), 1.5);
  const exit = bubble.tEnd - tSec < 0.14 ? clamp((bubble.tEnd - tSec) / 0.14) : 1;
  const s = enter * exit;
  if (s <= 0.02) return;

  const bx = anchor.x + (bubble.offset?.x ?? 0);
  const by = anchor.y + (bubble.offset?.y ?? -135);

  ctx.save();
  ctx.font = `400 30px ${COMIC_FONTS.shoutEn}`;
  const wEn = ctx.measureText(bubble.textEn).width;
  ctx.font = `400 24px ${COMIC_FONTS.shoutKr}`;
  const wKr = bubble.textKr ? ctx.measureText(bubble.textKr).width : 0;

  const padX = 24;
  const bw = Math.max(130, Math.max(wEn, wKr) + padX * 2);
  const bh = bubble.textKr ? 82 : 54;

  ctx.translate(bx, by);
  ctx.scale(s, s);

  ctx.shadowColor = "rgba(26, 20, 14, 0.28)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 5;

  ctx.fillStyle = COMIC_PALETTE.paperBack;
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.2;

  if (bubble.jagged) {
    // Jagged-edged paper shout card
    const spikes = 14;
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
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 16);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
  }

  // Tail growing cleanly from bubble edge toward speaker's mouth
  ctx.fillStyle = COMIC_PALETTE.paperBack;
  ctx.beginPath();
  ctx.moveTo(-10, bh * 0.45);
  ctx.lineTo(12, bh * 0.45);
  ctx.lineTo(-4, bh * 0.45 + 24);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10, bh * 0.48);
  ctx.lineTo(-4, bh * 0.45 + 24);
  ctx.lineTo(12, bh * 0.48);
  ctx.stroke();

  // Shout English line (#2B2219)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COMIC_PALETTE.ink;
  ctx.font = `400 30px ${COMIC_FONTS.shoutEn}`;
  ctx.fillText(bubble.textEn, 0, bubble.textKr ? -14 : 2);

  // Localized Korean shout underneath in strict accent red (#C8463A)
  if (bubble.textKr) {
    ctx.fillStyle = COMIC_PALETTE.accentRed;
    ctx.font = `400 23px ${COMIC_FONTS.shoutKr}`;
    ctx.fillText(bubble.textKr, 0, 19);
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
 * Strictly opaque with crisp ink border. Supports Korean-only single line (default)
 * or optional bilingual Korean + English.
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
  ctx.font = `700 33px ${COMIC_FONTS.captionKr}`;
  const wKr = ctx.measureText(textKr).width;
  ctx.font = `400 24px ${COMIC_FONTS.captionEn}`;
  const wEn = hasEn && textEn ? ctx.measureText(textEn).width : 0;

  const boxW = Math.min(w - 120, Math.max(wKr, wEn) + 76);
  const boxH = hasEn ? 104 : 72;
  const x = (w - boxW) * 0.5;
  const y = h - boxH - 36;

  ctx.shadowColor = "rgba(26, 20, 14, 0.32)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.shadowBlur = 8;
  ctx.fillStyle = COMIC_PALETTE.captionCard;
  ctx.fillRect(x, y, boxW, boxH);
  ctx.shadowColor = "transparent";

  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(x, y, boxW, boxH);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COMIC_PALETTE.ink;

  ctx.font = `700 33px ${COMIC_FONTS.captionKr}`;
  ctx.fillText(textKr, w * 0.5, hasEn ? y + 36 : y + boxH * 0.5 + 1);

  if (hasEn && textEn) {
    ctx.font = `400 23px ${COMIC_FONTS.captionEn}`;
    ctx.fillText(textEn, w * 0.5, y + 74);
  }

  ctx.restore();
};

