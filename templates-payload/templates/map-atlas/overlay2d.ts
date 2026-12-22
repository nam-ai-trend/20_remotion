import type { SubtitleCue } from "../../core/contract";
import { VIEW_H, VIEW_W, type FrameState } from "./engine";
import { clamp, easeOutCubic, formatCoord, lerp, smoothstep } from "./math";
import { getRoleColors } from "./theme";
import type { MapAtlasSceneSpec, MapAtlasTheme } from "./types";

const FONT_COND = '"AtlasBarlow", "AtlasPretendard", sans-serif';
const FONT_KR = '"AtlasPretendard", "AtlasBarlow", sans-serif';

/** User-approved subtle horizontal condensation for Pretendard Korean display/body */
const KR_SCALE_X = 0.90;

export interface OverlayOptions {
  credits?: string;
  showSubtitles?: boolean;
  showHud?: boolean;
  modeBadge?: string;
  subtitles?: SubtitleCue[];
}

const inSafeFrame = (x: number, y: number, padX = 76, padY = 58): boolean =>
  x >= padX && x <= VIEW_W - padX && y >= padY && y <= VIEW_H - padY;

/** Measure text with custom tracking (letter-spacing) and horizontal scaleX */
const measureTracked = (
  ctx: CanvasRenderingContext2D,
  text: string,
  trackingPx = 0,
  scaleX = 1
): number => {
  if (!text) return 0;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += ctx.measureText(text[i]).width;
    if (i < text.length - 1) w += trackingPx;
  }
  return w * scaleX;
};

/**
 * Draw crisp tracked text with optional scaleX condensation (used for Pretendard 0.90).
 * Respects ctx.textAlign ("left" | "center" | "right").
 */
const drawTracked = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  trackingPx = 0,
  scaleX = 1
): void => {
  if (!text) return;
  const totalW = measureTracked(ctx, text, trackingPx, scaleX);
  let startX = x;
  if (ctx.textAlign === "center") startX = x - totalW * 0.5;
  else if (ctx.textAlign === "right") startX = x - totalW;

  ctx.save();
  ctx.translate(startX, y);
  ctx.scale(scaleX, 1);
  ctx.textAlign = "left";
  let cx = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, cx, 0);
    cx += ctx.measureText(ch).width + trackingPx;
  }
  ctx.restore();
};

/** Check if string contains Hangul characters */
const hasHangul = (s: string): boolean => /[\uAC00-\uD7A3]/.test(s);

/** Cached deterministic film grain tile (subtle analog documentary texture) */
let grainPattern: CanvasPattern | null = null;
const getGrainPattern = (ctx: CanvasRenderingContext2D): CanvasPattern | null => {
  if (grainPattern) return grainPattern;
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 192;
  const g = c.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(192, 192);
  let seed = 13379;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(c, "repeat");
  return grainPattern;
};

/** Soft edge vignette + nearly invisible dark bottom floor for naked subtitles */
const drawAtmosphereVignette = (ctx: CanvasRenderingContext2D, t: number): void => {
  ctx.save();
  const rad = ctx.createRadialGradient(
    VIEW_W * 0.5,
    VIEW_H * 0.48,
    VIEW_H * 0.30,
    VIEW_W * 0.5,
    VIEW_H * 0.5,
    VIEW_W * 0.72
  );
  rad.addColorStop(0, "rgba(0,0,0,0)");
  rad.addColorStop(1, "rgba(3,5,9,0.46)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft bottom floor gradient so naked cream subtitles always read cleanly
  const bot = ctx.createLinearGradient(0, VIEW_H - 340, 0, VIEW_H);
  bot.addColorStop(0, "rgba(3,5,9,0)");
  bot.addColorStop(0.58, "rgba(3,5,9,0.42)");
  bot.addColorStop(1, "rgba(3,5,9,0.78)");
  ctx.fillStyle = bot;
  ctx.fillRect(0, VIEW_H - 340, VIEW_W, 340);

  // Subtle deterministic film grain (unifies 3D terrain & 2D typography)
  const pat = getGrainPattern(ctx);
  if (pat) {
    const ox = Math.floor((t * 30 * 53) % 192);
    const oy = Math.floor((t * 30 * 97) % 192);
    ctx.globalAlpha = 0.032;
    ctx.globalCompositeOperation = "overlay";
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pat;
    ctx.fillRect(ox, oy, VIEW_W + 192, VIEW_H + 192);
  }
  ctx.restore();
};

/**
 * Naked editorial map labels — ZERO boxes, ZERO borders, ZERO pills, ZERO drop shadows.
 * Contrast is solved purely by restrained ink color, wide tracking, and negative space.
 */
const drawLabels = (
  ctx: CanvasRenderingContext2D,
  scene: MapAtlasSceneSpec,
  fs: FrameState,
  theme: MapAtlasTheme
): void => {
  const { t, cam, projectLonLat } = fs;
  const dist = cam.distKm;
  const hasActivePillar = scene.pillars.some(
    (pl) => t >= pl.startSec + 0.1 && (pl.fadeOutSec === undefined || t <= pl.fadeOutSec + 0.4)
  );

  for (const lb of scene.labels) {
    if (lb.startSec !== undefined && t < lb.startSec - 0.1) continue;
    if (lb.endSec !== undefined && t > lb.endSec + 0.6) continue;

    const fadeIn = lb.startSec !== undefined ? smoothstep(lb.startSec, lb.startSec + 0.45, t) : 1;
    const fadeOut = lb.endSec !== undefined ? 1 - smoothstep(lb.endSec, lb.endSec + 0.55, t) : 1;

    let altAlpha = 1;
    if (lb.minDistKm !== undefined) altAlpha *= smoothstep(lb.minDistKm * 0.8, lb.minDistKm * 1.25, dist);
    if (lb.maxDistKm !== undefined) altAlpha *= 1 - smoothstep(lb.maxDistKm * 0.78, lb.maxDistKm * 1.18, dist);

    if (cam.globeWeight > 0.72 && lb.kind !== "chokepoint") {
      altAlpha *= 1 - smoothstep(0.5, 0.82, cam.globeWeight);
    }

    const alpha = fadeIn * fadeOut * altAlpha;
    if (alpha <= 0.02) continue;

    const pt = projectLonLat(lb.lon, lb.lat, lb.kind === "city" || lb.kind === "chokepoint" ? 1.2 : 0.4);
    if (!pt.visible || !inSafeFrame(pt.x, pt.y, 70, 56)) continue;

    // Keep clear of bottom-left subtitle zone
    if (pt.x < 1380 && pt.y > VIEW_H - 265 && lb.kind !== "chokepoint") continue;

    const [ox, oy] = lb.offsetPx ?? [0, 0];
    const tx = pt.x + ox;
    const ty = pt.y + oy;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textBaseline = "middle";

    if (lb.kind === "country") {
      if (hasActivePillar) continue;
      ctx.font = `600 40px ${FONT_COND}`;
      ctx.fillStyle = theme.textLand;
      ctx.textAlign = "center";
      ctx.globalAlpha = alpha * 0.64;
      drawTracked(ctx, lb.text.toUpperCase(), tx, ty, 10.5, 1);
      if (lb.subText) {
        ctx.font = `400 22px ${FONT_COND}`;
        ctx.fillStyle = theme.textMuted;
        ctx.globalAlpha = alpha * 0.44;
        drawTracked(ctx, lb.subText.toUpperCase(), tx, ty + 32, 5.2, 1);
      }
    } else if (lb.kind === "sea") {
      const kr = hasHangul(lb.text);
      ctx.font = kr ? `500 30px ${FONT_KR}` : `500 34px ${FONT_COND}`;
      ctx.fillStyle = theme.textSea;
      ctx.textAlign = "center";
      ctx.globalAlpha = alpha * 0.60;
      drawTracked(ctx, kr ? lb.text : lb.text.toUpperCase(), tx, ty, kr ? 5.0 : 7.5, kr ? KR_SCALE_X : 1);
      if (lb.subText) {
        ctx.font = `400 20px ${FONT_COND}`;
        ctx.globalAlpha = alpha * 0.40;
        drawTracked(ctx, lb.subText.toUpperCase(), tx, ty + 28, 4.6, 1);
      }
    } else if (lb.kind === "city") {
      const accent = lb.role ? getRoleColors(theme, lb.role).hex : theme.textPrimary;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();

      const kr = hasHangul(lb.text);
      const align = ox < 0 ? "right" : "left";
      const pad = ox < 0 ? -16 : 16;
      ctx.textAlign = align;
      ctx.font = kr ? `600 30px ${FONT_KR}` : `600 32px ${FONT_COND}`;
      ctx.fillStyle = theme.textPrimary;
      drawTracked(ctx, lb.text, tx + pad, ty, kr ? 2.4 : 3.2, kr ? KR_SCALE_X : 1);
      if (lb.subText) {
        ctx.font = `500 20px ${FONT_COND}`;
        ctx.fillStyle = theme.textMuted;
        ctx.globalAlpha = alpha * 0.72;
        drawTracked(ctx, lb.subText.toUpperCase(), tx + pad, ty + 28, 3.2, 1);
      }
    } else if (lb.kind === "chokepoint" || lb.kind === "callout") {
      const accent = getRoleColors(theme, lb.role ?? "primary").hex;
      // Thin single hairline leader line + tiny terminal pin (no box!)
      if (lb.leader !== false && (Math.abs(ox) > 8 || Math.abs(oy) > 8)) {
        ctx.strokeStyle = accent;
        ctx.globalAlpha = alpha * 0.78;
        ctx.lineWidth = 1.4;
        const elbowX = lerp(pt.x, tx, 0.42);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(elbowX, ty);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }

      const alignRight = ox < 0;
      const pad = alignRight ? -16 : 16;
      ctx.globalAlpha = alpha;
      ctx.textAlign = alignRight ? "right" : "left";
      ctx.textBaseline = "bottom";

      const kr = hasHangul(lb.text);
      ctx.font = kr ? `600 40px ${FONT_KR}` : `600 44px ${FONT_COND}`;
      ctx.fillStyle = theme.textPrimary;
      drawTracked(ctx, lb.text, tx + pad, ty - 4, kr ? 3.2 : 4.2, kr ? KR_SCALE_X : 1);

      if (lb.subText) {
        ctx.textBaseline = "top";
        ctx.font = `500 24px ${FONT_COND}`;
        ctx.fillStyle = accent;
        ctx.globalAlpha = alpha * 0.92;
        drawTracked(ctx, lb.subText.toUpperCase(), tx + pad, ty + 6, 3.6, 1);
      }
    }

    ctx.restore();
  }
};

/** Ultra-thin midpoint-outward measured hairline (zero glow, zero box) */
const drawRulers = (
  ctx: CanvasRenderingContext2D,
  scene: MapAtlasSceneSpec,
  fs: FrameState,
  theme: MapAtlasTheme
): void => {
  const { t, projectLonLat, cam } = fs;
  if (cam.globeWeight > 0.55) return;

  for (const r of scene.rulers) {
    if (t < r.startSec) continue;
    const fadeOut = r.fadeOutSec !== undefined ? 1 - smoothstep(r.fadeOutSec, r.fadeOutSec + 0.55, t) : 1;
    if (fadeOut <= 0.01) continue;

    const p0 = projectLonLat(r.from[0], r.from[1], 1.5);
    const p1 = projectLonLat(r.to[0], r.to[1], 1.5);
    if (!p0.visible || !p1.visible) continue;

    const prog = easeOutCubic((t - r.startSec) / Math.max(0.15, r.drawDurSec));
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    const ax = lerp(mx, p0.x, prog);
    const ay = lerp(my, p0.y, prog);
    const bx = lerp(mx, p1.x, prog);
    const by = lerp(my, p1.y, prog);

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const tick = 13 * smoothstep(0.65, 1.0, prog);

    const col = r.role ? getRoleColors(theme, r.role).hex : theme.ruler;

    ctx.save();
    ctx.globalAlpha = fadeOut * (1 - smoothstep(0.28, 0.55, cam.globeWeight));
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    if (tick > 0.5) {
      ctx.beginPath();
      ctx.moveTo(ax - nx * tick, ay - ny * tick);
      ctx.lineTo(ax + nx * tick, ay + ny * tick);
      ctx.moveTo(bx - nx * tick, by - ny * tick);
      ctx.lineTo(bx + nx * tick, by + ny * tick);
      ctx.stroke();
    }

    const labelAlpha = smoothstep(0.55, 0.95, prog);
    if (labelAlpha > 0.02) {
      ctx.globalAlpha *= labelAlpha;
      const lx = mx + nx * 38;
      const ly = my + ny * 38;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = `600 50px ${FONT_COND}`;
      ctx.fillStyle = theme.textPrimary;
      drawTracked(ctx, r.label.toUpperCase(), lx, ly, 3.2, 1);
      if (r.subLabel) {
        ctx.textBaseline = "top";
        ctx.font = `500 24px ${FONT_KR}`;
        ctx.fillStyle = theme.textMuted;
        drawTracked(ctx, r.subLabel, lx, ly + 4, 2.4, KR_SCALE_X);
      }
    }

    ctx.restore();
  }
};

/** Naked dramatic scale-jump numeric callouts floating above each stacked-slab pillar */
const drawPillarLabels = (
  ctx: CanvasRenderingContext2D,
  scene: MapAtlasSceneSpec,
  fs: FrameState,
  theme: MapAtlasTheme
): void => {
  const { t, projectLonLat, cam } = fs;
  if (cam.globeWeight > 0.65) return;

  for (const pl of scene.pillars) {
    if (t < pl.startSec + 0.15) continue;
    const fadeOut = pl.fadeOutSec !== undefined ? 1 - smoothstep(pl.fadeOutSec, pl.fadeOutSec + 0.55, t) : 1;
    const prog = easeOutCubic((t - pl.startSec) / Math.max(0.1, pl.growDurSec));
    const alpha = smoothstep(0.12, 0.45, prog) * fadeOut;
    if (alpha <= 0.02) continue;

    const topElevKm = 1.5 + pl.slabs * pl.slabHeightKm * prog + 10;
    const pt = projectLonLat(pl.lon, pl.lat, topElevKm);
    if (!pt.visible || pt.x < 40 || pt.x > VIEW_W - 40 || pt.y > VIEW_H - 40) continue;
    const drawY = Math.max(198, pt.y);

    const accent = getRoleColors(theme, pl.role).hex;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";

    // Delicate 1.4px vertical stem
    ctx.strokeStyle = accent;
    ctx.globalAlpha = alpha * 0.72;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pt.x, Math.max(drawY, pt.y));
    ctx.lineTo(pt.x, drawY - 22);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    const kr = hasHangul(pl.valueLabel);
    ctx.textBaseline = "bottom";
    ctx.font = kr ? `600 84px ${FONT_KR}` : `600 104px ${FONT_COND}`;
    ctx.fillStyle = accent;
    drawTracked(ctx, pl.valueLabel, pt.x, drawY - 52, kr ? 2.0 : 2.8, kr ? KR_SCALE_X : 1);

    ctx.font = `500 24px ${FONT_COND}`;
    ctx.fillStyle = theme.textPrimary;
    ctx.globalAlpha = alpha * 0.88;
    drawTracked(ctx, pl.unitLabel.toUpperCase(), pt.x, drawY - 26, 3.8, 1);

    if (pl.subLabel) {
      ctx.font = `500 24px ${FONT_KR}`;
      ctx.fillStyle = theme.textMuted;
      ctx.globalAlpha = alpha * 0.78;
      drawTracked(ctx, pl.subLabel, pt.x, drawY - 148, 2.8, KR_SCALE_X);
    }

    ctx.restore();
  }
};

/**
 * Museum-grade printed engineering elevation cutaway.
 * Zero cartoon boat, zero boxes — muted taupe/charcoal striated rock,
 * soft warm-sand seabed rim, hairline depth contours, and dashed vertical sounding lines.
 */
const drawCutawayAnnotations = (
  ctx: CanvasRenderingContext2D,
  fs: FrameState,
  theme: MapAtlasTheme
): void => {
  const cw = fs.activeCutaway;
  if (!cw || cw.opacity <= 0.02) return;

  const { spec, profile, openT, opacity, leftPt, rightPt, bottomLeftPt, bottomRightPt } = cw;
  const maxDepthM = spec.maxDepthM ?? 120;
  const waterFrac = 0.62;
  const a = smoothstep(0.12, 0.55, openT) * opacity;
  if (a <= 0.02) return;

  const quadPt = (u: number, v: number): [number, number] => {
    const tx = lerp(leftPt.x, rightPt.x, u);
    const ty = lerp(leftPt.y, rightPt.y, u);
    const bx = lerp(bottomLeftPt.x, bottomRightPt.x, u);
    const by = lerp(bottomLeftPt.y, bottomRightPt.y, u);
    return [lerp(tx, bx, v), lerp(ty, by, v)];
  };

  ctx.save();
  ctx.globalAlpha = opacity;

  if (leftPt.visible && rightPt.visible && bottomLeftPt.visible && bottomRightPt.visible) {
    const rev = clamp(openT, 0, 1);
    const [tlx, tly] = quadPt(0, 0);
    const [trx, try_] = quadPt(rev, 0);
    const [blx, bly] = quadPt(0, 1);
    const [brx, bry] = quadPt(rev, 1);

    const topY = Math.min(tly, try_);
    const botY = Math.max(bly, bry);
    const n = profile.length;
    const bedPts: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (u > rev + 0.002) break;
      const cu = Math.min(u, rev);
      bedPts.push(quadPt(cu, profile[i] * waterFrac));
    }

    if (bedPts.length >= 2) {
      // 1a. Muted taupe/charcoal horizontally striated rock strata
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bedPts[0][0], bedPts[0][1]);
      for (let i = 1; i < bedPts.length; i++) ctx.lineTo(bedPts[i][0], bedPts[i][1]);
      ctx.lineTo(brx, bry);
      ctx.lineTo(blx, bly);
      ctx.closePath();

      const rockGrad = ctx.createLinearGradient(0, topY, 0, botY);
      rockGrad.addColorStop(0, "rgba(44, 42, 40, 0.96)");
      rockGrad.addColorStop(0.55, "rgba(25, 25, 27, 0.97)");
      rockGrad.addColorStop(1, "rgba(10, 12, 16, 0.08)");
      ctx.fillStyle = rockGrad;
      ctx.fill();

      ctx.clip();
      for (let s = 0; s < 28; s++) {
        const baseV = 0.04 + s * 0.036;
        ctx.beginPath();
        for (let i = 0; i <= 36; i++) {
          const u = (i / 36) * rev;
          const wave = Math.sin(u * 12 + s * 0.55) * 0.006;
          const [px, py] = quadPt(u, baseV + wave);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = s % 4 === 0 ? "rgba(218, 202, 178, 0.075)" : "rgba(190, 195, 205, 0.035)";
        ctx.lineWidth = s % 4 === 0 ? 1.1 : 0.7;
        ctx.stroke();
      }
      ctx.restore();

      // 1b. Calm slate-teal water column fading into deep navy-black
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tlx, tly);
      ctx.lineTo(trx, try_);
      for (let i = bedPts.length - 1; i >= 0; i--) ctx.lineTo(bedPts[i][0], bedPts[i][1]);
      ctx.closePath();

      const waterGrad = ctx.createLinearGradient(0, topY, 0, lerp(topY, botY, waterFrac));
      waterGrad.addColorStop(0, "rgba(28, 76, 86, 0.86)");
      waterGrad.addColorStop(0.55, "rgba(14, 38, 52, 0.90)");
      waterGrad.addColorStop(1, "rgba(7, 16, 26, 0.95)");
      ctx.fillStyle = waterGrad;
      ctx.fill();
      ctx.clip();

      // Razor-thin horizontal 25m contour hairlines
      ctx.strokeStyle = "rgba(215, 232, 240, 0.20)";
      ctx.lineWidth = 0.85;
      for (const d of spec.depthMarkers) {
        if (d <= 0) continue;
        const fv = (d / maxDepthM) * waterFrac;
        const [a0x, a0y] = quadPt(0, fv);
        const [a1x, a1y] = quadPt(rev, fv);
        ctx.beginPath();
        ctx.moveTo(a0x, a0y);
        ctx.lineTo(a1x, a1y);
        ctx.stroke();
      }

      // Subtle dashed warm-amber/crimson keel draft reference hairline (no cartoon boat)
      if (spec.shipDraftM && spec.shipDraftM > 0) {
        const dv = (spec.shipDraftM / maxDepthM) * waterFrac;
        const [d0x, d0y] = quadPt(0.18, dv);
        const [d1x, d1y] = quadPt(Math.min(rev, 0.82), dv);
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = "rgba(224, 99, 88, 0.78)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(d0x, d0y);
        ctx.lineTo(d1x, d1y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // 1c. Delicate vertical dashed sounding lines dropping from shipping lane to seabed
      if (rev > 0.62) {
        const midIdx = Math.floor((n - 1) * 0.5);
        const midBedV = profile[midIdx] * waterFrac;
        const draftV = spec.shipDraftM ? (spec.shipDraftM / maxDepthM) * waterFrac : 0;

        // Sounding line 1: channel depth (~25m)
        const [s0x, s0y] = quadPt(0.46, 0);
        const [s1x, s1y] = quadPt(0.46, midBedV);
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = "rgba(242, 236, 224, 0.65)";
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(s0x, s0y);
        ctx.lineTo(s1x, s1y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = theme.primaryHex;
        ctx.beginPath();
        ctx.arc(s1x, s1y, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `500 26px ${FONT_COND}`;
        ctx.fillStyle = theme.textPrimary;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        drawTracked(ctx, "CHANNEL", s0x - 14, s0y - 12, 3.6, 1);

        ctx.font = `600 44px ${FONT_COND}`;
        ctx.fillStyle = theme.primaryHex;
        ctx.textBaseline = "top";
        drawTracked(ctx, `≈ ${spec.channelDepthM ?? 25} M`, s1x - 14, s1y + 14, 2.8, 1);

        // Sounding line 2: VLCC draft (-20m)
        if (spec.shipDraftM) {
          const [k0x, k0y] = quadPt(0.55, 0);
          const [k1x, k1y] = quadPt(0.55, draftV);
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = "rgba(224, 99, 88, 0.82)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(k0x, k0y);
          ctx.lineTo(k1x, k1y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = theme.alertHex;
          ctx.beginPath();
          ctx.arc(k1x, k1y, 3.8, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = `500 26px ${FONT_COND}`;
          ctx.fillStyle = theme.textPrimary;
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          drawTracked(ctx, "VLCC DRAFT", k0x + 14, k0y - 12, 3.6, 1);

          ctx.font = `600 44px ${FONT_COND}`;
          ctx.fillStyle = theme.alertHex;
          ctx.textBaseline = "top";
          drawTracked(ctx, `${spec.shipDraftM} M`, k1x + 14, Math.max(k1y + 14, s1y + 14), 2.8, 1);
        }
        ctx.restore();
      }

      // 1d. Soft continuous warm-sand seabed rim
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bedPts[0][0], bedPts[0][1]);
      for (let i = 1; i < bedPts.length; i++) ctx.lineTo(bedPts[i][0], bedPts[i][1]);
      ctx.strokeStyle = "#D8C3A0";
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();

      // 1e. Crisp bright sea-surface hairline
      ctx.strokeStyle = "rgba(242, 236, 224, 0.88)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tlx, tly);
      ctx.lineTo(trx, try_);
      ctx.stroke();
    }
  }

  // 2. Delicate vertical depth axis ticks on the right edge (zero box)
  ctx.globalAlpha = a;
  if (rightPt.visible && bottomRightPt.visible) {
    ctx.font = `500 24px ${FONT_COND}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const d of spec.depthMarkers) {
      const f = clamp((d / maxDepthM) * waterFrac, 0, 1);
      const x = lerp(rightPt.x, bottomRightPt.x, f);
      const y = lerp(rightPt.y, bottomRightPt.y, f);
      ctx.strokeStyle = "rgba(242, 236, 224, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 16, y);
      ctx.stroke();

      ctx.fillStyle = d === spec.channelDepthM ? theme.primaryHex : theme.textMuted;
      drawTracked(ctx, `${d} M`, x + 24, y, 2.8, 1);
    }
  }

  // 3. Naked top-left engineering caption (zero box, 1px hairline rule)
  const cx = 86;
  const cy = 68;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `500 26px ${FONT_COND}`;
  ctx.fillStyle = theme.primaryHex;
  drawTracked(ctx, "SECTION · NARROWEST LINE", cx, cy, 6.2, 1);

  ctx.font = `600 60px ${FONT_KR}`;
  ctx.fillStyle = theme.textPrimary;
  drawTracked(ctx, spec.title, cx, cy + 38, 3.8, KR_SCALE_X);

  ctx.fillStyle = "rgba(242, 236, 224, 0.34)";
  ctx.fillRect(cx, cy + 116, 600, 1.2);

  ctx.font = `400 28px ${FONT_KR}`;
  ctx.fillStyle = theme.textMuted;
  drawTracked(ctx, spec.subtitle, cx, cy + 134, 2.0, KR_SCALE_X);

  ctx.restore();
};

/**
 * Attached-image style opening & closing title block:
 * Tall condensed Barlow Condensed uppercase -> tracked Pretendard (scaleX 0.90) Korean ->
 * whisper-thin 1px horizontal hairline rule -> muted champagne gold descriptor.
 * Zero box, zero backdrop, zero drop shadow.
 */
const drawTitleCards = (
  ctx: CanvasRenderingContext2D,
  scene: MapAtlasSceneSpec,
  fs: FrameState,
  theme: MapAtlasTheme
): void => {
  const { t } = fs;
  for (const tc of scene.titleCards) {
    if (t < tc.startSec || t > tc.endSec) continue;
    const fadeIn = smoothstep(tc.startSec, tc.startSec + 0.65, t);
    const fadeOut = 1 - smoothstep(tc.endSec - 0.7, tc.endSec, t);
    const a = fadeIn * fadeOut;
    if (a <= 0.01) continue;

    const slide = (1 - easeOutCubic(fadeIn)) * 18;
    const align = tc.align ?? "left";
    const x = align === "right" ? VIEW_W - 110 : align === "center" ? VIEW_W * 0.5 : 108;
    const y = 260 + slide;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = align;
    ctx.textBaseline = "top";

    if (tc.showNorthArrow) {
      const nx = align === "right" ? x - 12 : x + 10;
      const ny = y - 48;
      ctx.fillStyle = theme.primaryHex;
      ctx.beginPath();
      ctx.moveTo(nx, ny - 15);
      ctx.lineTo(nx + 5, ny + 6);
      ctx.lineTo(nx, ny + 1);
      ctx.lineTo(nx - 5, ny + 6);
      ctx.closePath();
      ctx.fill();
      ctx.font = `500 12px ${FONT_COND}`;
      ctx.textAlign = "center";
      ctx.fillStyle = theme.textPrimary;
      drawTracked(ctx, "N", nx, ny - 32, 0, 1);
      ctx.textAlign = align;
    }

    // 1. Tall condensed uppercase English line (like "STRAIT OF HORMUZ")
    ctx.font = `600 96px ${FONT_COND}`;
    ctx.fillStyle = theme.textPrimary;
    const enTitle = tc.kicker.toUpperCase();
    const enW = measureTracked(ctx, enTitle, 10.5, 1);
    drawTracked(ctx, enTitle, x, y, 10.5, 1);

    // 2. Clean Pretendard Korean line right underneath (scaleX 0.90, wide tracking, warm cream)
    ctx.font = `500 82px ${FONT_KR}`;
    ctx.fillStyle = theme.textPrimary;
    const krW = measureTracked(ctx, tc.title, 9.0, KR_SCALE_X);
    drawTracked(ctx, tc.title, x, y + 124, 9.0, KR_SCALE_X);

    // 3. Whisper-thin horizontal hairline rule
    const ruleW = Math.min(VIEW_W - 220, Math.max(enW, krW, 560));
    const ruleX = align === "right" ? x - ruleW : align === "center" ? x - ruleW * 0.5 : x;
    ctx.fillStyle = "rgba(242, 236, 224, 0.34)";
    ctx.fillRect(ruleX, y + 234, ruleW, 1.4);

    // 4. Muted champagne gold descriptor line
    if (tc.subtitle) {
      ctx.font = `500 34px ${FONT_KR}`;
      ctx.fillStyle = theme.primaryHex;
      drawTracked(ctx, tc.subtitle, x, y + 264, 3.0, KR_SCALE_X);
    }

    // 5. Optional quiet inline stats on closing card
    if (tc.stats && tc.stats.length > 0) {
      const sy = y + 344;
      tc.stats.forEach((st, i) => {
        const sx = align === "right" ? x - i * 265 : x + i * 265;
        ctx.font = `600 58px ${FONT_COND}`;
        ctx.fillStyle = theme.textPrimary;
        drawTracked(ctx, st.value.toUpperCase(), sx, sy, 2.8, 1);
        ctx.font = `500 20px ${FONT_COND}`;
        ctx.fillStyle = theme.textMuted;
        drawTracked(ctx, st.label.toUpperCase(), sx, sy + 64, 3.8, 1);
      });
    }

    ctx.restore();
  }
};

/** Optional ultra-quiet top-left coordinate readout (OFF by default in v3 minimal) */
const drawMinimalHud = (
  ctx: CanvasRenderingContext2D,
  fs: FrameState,
  theme: MapAtlasTheme,
  modeBadge?: string
): void => {
  const { cam } = fs;
  ctx.save();
  ctx.globalAlpha = 0.52;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `400 22px ${FONT_COND}`;
  ctx.fillStyle = theme.textMuted;
  drawTracked(
    ctx,
    `${formatCoord(cam.lat, "N", "S")}  ${formatCoord(cam.lon, "E", "W")}  ·  ${Math.round(cam.distKm)} KM`,
    64,
    46,
    2.6,
    1
  );
  if (modeBadge) {
    ctx.textAlign = "right";
    drawTracked(ctx, modeBadge.toUpperCase(), VIEW_W - 64, 46, 2.8, 1);
  }
  ctx.restore();
};

/**
 * Naked bottom-left "map-legend shelf" subtitle:
 * ZERO box, ZERO border — just a razor-thin 1.5px vertical gold rule on the left,
 * Pretendard (scaleX 0.90) warm cream text resting on the soft dark floor gradient.
 */
const drawSubtitleShelf = (
  ctx: CanvasRenderingContext2D,
  subtitles: SubtitleCue[],
  t: number,
  theme: MapAtlasTheme
): void => {
  const cue = subtitles.find((c) => t >= c.startSec && t < c.endSec);
  if (!cue) return;

  const fadeIn = smoothstep(cue.startSec, cue.startSec + 0.24, t);
  const fadeOut = 1 - smoothstep(cue.endSec - 0.24, cue.endSec, t);
  const a = fadeIn * fadeOut;
  if (a <= 0.01) return;

  const x = 84;
  const lines = cue.text.split("\n");
  const fontSize = 56;
  const lineH = 74;
  const totalH = lines.length * lineH;
  const topY = VIEW_H - 64 - totalH + (1 - fadeIn) * 6;

  ctx.save();
  ctx.globalAlpha = a;

  // Crisp vertical champagne-gold rule
  ctx.fillStyle = theme.primaryHex;
  ctx.fillRect(x, topY + 6, 3.0, totalH - 12);

  ctx.font = `500 ${fontSize}px ${FONT_KR}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const highlights = (cue.highlights ?? []).filter(Boolean);
  const tracking = 1.2;

  lines.forEach((line, li) => {
    const ly = topY + li * lineH;
    let cx = x + 30;
    if (highlights.length === 0) {
      ctx.fillStyle = theme.subtitleText;
      drawTracked(ctx, line, cx, ly, tracking, KR_SCALE_X);
      return;
    }
    const escaped = highlights.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const parts = line.split(new RegExp(`(${escaped.join("|")})`, "g"));
    for (const part of parts) {
      if (!part) continue;
      ctx.fillStyle = highlights.includes(part) ? theme.subtitleHighlight : theme.subtitleText;
      drawTracked(ctx, part, cx, ly, tracking, KR_SCALE_X);
      cx += measureTracked(ctx, part, tracking, KR_SCALE_X);
    }
  });

  ctx.restore();
};

const drawCredits = (
  ctx: CanvasRenderingContext2D,
  credits: string | undefined,
  theme: MapAtlasTheme
): void => {
  if (!credits) return;
  ctx.save();
  ctx.font = `400 18px ${FONT_COND}`;
  ctx.fillStyle = theme.textMuted;
  ctx.globalAlpha = 0.42;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  drawTracked(ctx, credits.toUpperCase(), VIEW_W - 56, VIEW_H - 32, 1.6, 1);
  ctx.restore();
};

export const renderMapAtlasOverlay = (
  ctx: CanvasRenderingContext2D,
  scene: MapAtlasSceneSpec,
  fs: FrameState,
  theme: MapAtlasTheme,
  opts: OverlayOptions
): void => {
  drawAtmosphereVignette(ctx, fs.t);
  drawLabels(ctx, scene, fs, theme);
  drawRulers(ctx, scene, fs, theme);
  drawPillarLabels(ctx, scene, fs, theme);
  drawCutawayAnnotations(ctx, fs, theme);
  drawTitleCards(ctx, scene, fs, theme);

  if (opts.showHud === true) {
    drawMinimalHud(ctx, fs, theme, opts.modeBadge);
  }
  if (opts.showSubtitles !== false && opts.subtitles) {
    drawSubtitleShelf(ctx, opts.subtitles, fs.t, theme);
  }
  drawCredits(ctx, opts.credits, theme);
};
