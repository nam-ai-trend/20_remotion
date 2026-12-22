import type { AmbientLoopScene, AmbientLoopTheme } from "./types";

export const AMB_W = 1920;
export const AMB_H = 1080;
const TAU = Math.PI * 2;

const seeded = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Scene 1 (No.146 inspired): Flat 2D silhouette lighthouse with volumetric fog rays,
 * warm point-light cottage windows, calm ocean reflections & twinkling stars.
 * Mathematically periodic over `loopSec`!
 */
const drawLighthouseSilhouette = (
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: AmbientLoopTheme
): void => {
  const [br, bg, bb] = theme.beamRgb;
  const [mr, mg, mb] = theme.mistRgb;
  const horizonY = 710;

  // 1. Deep nocturnal sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.58, theme.skyMid);
  sky.addColorStop(1, theme.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, AMB_W, horizonY);

  // 2. Calm ocean gradient
  const sea = ctx.createLinearGradient(0, horizonY, 0, AMB_H);
  sea.addColorStop(0, theme.waterTop);
  sea.addColorStop(1, theme.waterBot);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizonY, AMB_W, AMB_H - horizonY);

  // 3. Gently twinkling stars (periodic phase)
  for (let i = 0; i < 95; i++) {
    const sx = seeded(i * 3 + 1) * AMB_W;
    const sy = seeded(i * 3 + 2) * (horizonY - 120);
    const r = 0.8 + seeded(i * 3 + 3) * 1.6;
    const tw = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(phase * (1 + (i % 3)) + i * 1.9));
    ctx.fillStyle = `rgba(240, 244, 255, ${tw.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }

  // 4. Distant soft mountain headland silhouette
  ctx.fillStyle = theme.silhouetteFar;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(280, 610, 590, 665);
  ctx.quadraticCurveTo(960, 695, 1340, 640);
  ctx.quadraticCurveTo(1640, 590, AMB_W, 650);
  ctx.lineTo(AMB_W, horizonY + 4);
  ctx.lineTo(0, horizonY + 4);
  ctx.closePath();
  ctx.fill();

  // 5. Volumetric sweeping lighthouse beam (smooth periodic sway)
  const lampX = 1280;
  const lampY = 338;
  const sweepAng = Math.sin(phase) * 0.14;
  ctx.save();
  ctx.translate(lampX, lampY);
  ctx.rotate(sweepAng);
  ctx.globalCompositeOperation = "screen";

  // Wide atmospheric left ray
  const leftBeam = ctx.createLinearGradient(0, 0, -1350, 120);
  leftBeam.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.42)`);
  leftBeam.addColorStop(0.35, `rgba(${br}, ${bg}, ${bb}, 0.14)`);
  leftBeam.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
  ctx.fillStyle = leftBeam;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(-1420, -210);
  ctx.lineTo(-1420, 290);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.fill();

  // Counter right ray
  const rightBeam = ctx.createLinearGradient(0, 0, 760, 40);
  rightBeam.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.30)`);
  rightBeam.addColorStop(0.45, `rgba(${br}, ${bg}, ${bb}, 0.08)`);
  rightBeam.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
  ctx.fillStyle = rightBeam;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(780, -120);
  ctx.lineTo(780, 150);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 6. Drifting layered fog bands (periodic horizontal sine drift)
  for (let band = 0; band < 4; band++) {
    const by = horizonY - 55 + band * 34;
    const shift = Math.sin(phase + band * 1.4) * 90;
    const grad = ctx.createRadialGradient(960 + shift, by, 80, 960 + shift, by, 1080);
    grad.addColorStop(0, `rgba(${mr}, ${mg}, ${mb}, ${(0.12 - band * 0.018).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, by - 140, AMB_W, 280);
  }

  // 7. Foreground rocky cliff + lighthouse + keeper's cottage (flat 2D silhouette)
  ctx.fillStyle = theme.silhouetteNear;
  ctx.beginPath();
  ctx.moveTo(860, horizonY + 60);
  ctx.quadraticCurveTo(1060, 625, 1185, 615);
  ctx.lineTo(1380, 608);
  ctx.quadraticCurveTo(1560, 615, 1740, 668);
  ctx.lineTo(AMB_W, 710);
  ctx.lineTo(AMB_W, AMB_H);
  ctx.lineTo(740, AMB_H);
  ctx.quadraticCurveTo(810, 820, 860, horizonY + 60);
  ctx.closePath();
  ctx.fill();

  // Lighthouse tower silhouette
  ctx.beginPath();
  ctx.moveTo(1248, 615);
  ctx.lineTo(1262, 368);
  ctx.lineTo(1298, 368);
  ctx.lineTo(1312, 615);
  ctx.closePath();
  ctx.fill();

  // Gallery balcony & lantern cap
  ctx.fillRect(1254, 360, 52, 9);
  ctx.fillRect(1264, 318, 32, 42);
  ctx.beginPath();
  ctx.moveTo(1258, 320);
  ctx.quadraticCurveTo(1280, 290, 1302, 320);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1278, 282, 4, 18);

  // Keeper's cottage silhouette
  ctx.fillRect(1345, 558, 128, 62);
  ctx.beginPath();
  ctx.moveTo(1335, 560);
  ctx.lineTo(1409, 514);
  ctx.lineTo(1483, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1442, 512, 16, 32);

  // 8. Warm point-light glows (lantern + cottage windows)
  const drawWarmLight = (x: number, y: number, r: number, coreW: number, coreH: number, pulse: number) => {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r * pulse);
    glow.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.95)`);
    glow.addColorStop(0.28, `rgba(${br}, ${bg}, ${bb}, 0.34)`);
    glow.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * pulse, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = theme.pointLight;
    ctx.fillRect(x - coreW * 0.5, y - coreH * 0.5, coreW, coreH);
  };

  const lanternPulse = 0.94 + 0.08 * Math.sin(phase * 2);
  drawWarmLight(lampX, lampY, 150, 20, 24, lanternPulse);
  drawWarmLight(1386, 586, 62, 16, 18, 0.97 + 0.03 * Math.sin(phase * 3 + 1));
  drawWarmLight(1432, 586, 56, 16, 18, 0.97 + 0.03 * Math.cos(phase * 2 + 2));

  // 9. Shimmering warm reflection ripples on dark ocean
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 26; i++) {
    const ry = horizonY + 18 + i * 13;
    const spread = 16 + i * 3.8;
    const rx = 520 + Math.sin(phase * 2 + i * 0.7) * 34 + (i % 3) * 140;
    const a = (1 - i / 28) * 0.14 * (0.6 + 0.4 * Math.sin(phase + i));
    ctx.fillStyle = `rgba(${br}, ${bg}, ${bb}, ${a.toFixed(3)})`;
    ctx.fillRect(rx - spread, ry, spread * 2, 2.2);
  }
  ctx.restore();
};

/**
 * Scene 2 (No.113 inspired): Luminous particles gently breathing into a sacred floral mandala.
 */
const drawParticleBloom = (
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: AmbientLoopTheme
): void => {
  const [pr, pg, pb] = theme.particleRgb;
  const [br, bg, bb] = theme.beamRgb;

  const bgGrad = ctx.createRadialGradient(AMB_W * 0.5, AMB_H * 0.5, 40, AMB_W * 0.5, AMB_H * 0.5, 1100);
  bgGrad.addColorStop(0, theme.skyHorizon);
  bgGrad.addColorStop(0.55, theme.skyMid);
  bgGrad.addColorStop(1, theme.skyTop);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, AMB_W, AMB_H);

  // Breathing factor 0..1 smoothly periodic
  const breathe = 0.5 + 0.5 * Math.sin(phase - Math.PI * 0.5);
  const count = 420;

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < count; i++) {
    const frac = i / count;
    const petal = 6;
    const theta = frac * TAU * 8 + phase * 0.25;
    const roseR = 110 + 270 * Math.abs(Math.cos(theta * (petal * 0.5))) * (0.45 + 0.55 * frac);

    // Scattered starfield position vs gathered floral position
    const scatterAng = seeded(i * 5 + 1) * TAU + phase * 0.1;
    const scatterR = 260 + seeded(i * 5 + 2) * 520;

    const mix = 0.25 + 0.72 * breathe;
    const r = scatterR * (1 - mix) + roseR * mix;
    const ang = scatterAng * (1 - mix) + theta * mix;

    const x = AMB_W * 0.5 + Math.cos(ang) * r;
    const y = AMB_H * 0.5 + Math.sin(ang) * r * 0.86;
    const size = 1.4 + seeded(i * 5 + 3) * 2.8;
    const alpha = (0.28 + 0.58 * breathe) * (0.5 + 0.5 * Math.sin(phase * 2 + i));

    const isWarm = i % 5 === 0;
    ctx.fillStyle = isWarm
      ? `rgba(${br}, ${bg}, ${bb}, ${alpha.toFixed(3)})`
      : `rgba(${pr}, ${pg}, ${pb}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

/**
 * Scene 3 (No.155 inspired): Minimalist breathing sumi-e ink brush ribbon morphing smoothly.
 */
const drawInkBreath = (
  ctx: CanvasRenderingContext2D,
  phase: number,
  theme: AmbientLoopTheme
): void => {
  const [br, bg, bb] = theme.beamRgb;
  const bgGrad = ctx.createRadialGradient(AMB_W * 0.5, AMB_H * 0.5, 60, AMB_W * 0.5, AMB_H * 0.5, 1100);
  bgGrad.addColorStop(0, theme.skyMid);
  bgGrad.addColorStop(1, theme.skyTop);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, AMB_W, AMB_H);

  // Soft breathing halo
  const haloR = 320 + Math.sin(phase) * 45;
  const halo = ctx.createRadialGradient(AMB_W * 0.5, AMB_H * 0.5, 20, AMB_W * 0.5, AMB_H * 0.5, haloR);
  halo.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.14)`);
  halo.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, AMB_W, AMB_H);

  // Morph smoothly between calm horizon wave (0) and meditative Zen ensō circle (1)
  const morph = 0.5 + 0.5 * Math.sin(phase - Math.PI * 0.5);
  const segs = 120;

  ctx.save();
  ctx.lineCap = "round";
  for (let pass = 0; pass < 3; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      // Wave point
      const wx = 320 + u * 1280;
      const wy = AMB_H * 0.5 + Math.sin(u * TAU * 1.5 + phase) * 95 + (pass - 1) * 6;
      // Ensō circle point (open slightly at end)
      const ang = -Math.PI * 0.5 + u * TAU * 0.92;
      const rad = 250 + Math.sin(u * Math.PI * 4) * 6 + (pass - 1) * 4;
      const cx = AMB_W * 0.5 + Math.cos(ang) * rad;
      const cy = AMB_H * 0.5 + Math.sin(ang) * rad;

      const x = wx * (1 - morph) + cx * morph;
      const y = wy * (1 - morph) + cy * morph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = pass === 0 ? 0.78 : 0.22;
    ctx.lineWidth = pass === 0 ? 7.5 : 18 + pass * 10;
    ctx.stroke();
  }
  ctx.restore();
};

/**
 * Illustrated Atmospheric Overlay (v2):
 * Draws real-time mathematically periodic volumetric fog beams, drifting mist,
 * twinkling stars, golden fireflies, and shimmering water reflections on top of
 * a high-craft Flow CLI painterly illustration!
 */
export const renderIllustratedAmbient = (
  ctx: CanvasRenderingContext2D,
  scene: AmbientLoopScene,
  localT: number,
  theme: AmbientLoopTheme,
  img: HTMLImageElement | null
): void => {
  const period = scene.loopPeriodSec ?? 12.0;
  const phase = ((localT % period) / period) * TAU;
  const [br, bg, bb] = theme.beamRgb;
  const [mr, mg, mb] = theme.mistRgb;

  // 1. Slow seamless breathing parallax of the painterly artwork
  ctx.fillStyle = theme.skyTop;
  ctx.fillRect(0, 0, AMB_W, AMB_H);
  if (img && img.naturalWidth > 0) {
    const scale = 1.035 + Math.sin(phase) * 0.015;
    const dx = Math.sin(phase) * 14;
    const dy = Math.cos(phase) * 7;
    const drawW = AMB_W * scale;
    const drawH = AMB_H * scale;
    ctx.drawImage(img, (AMB_W - drawW) * 0.5 + dx, (AMB_H - drawH) * 0.5 + dy, drawW, drawH);
  }

  const lx = (scene.lightPos?.[0] ?? 0.62) * AMB_W;
  const ly = (scene.lightPos?.[1] ?? 0.36) * AMB_H;

  // 2. Subtle twinkling upper-sky stars
  for (let i = 0; i < 60; i++) {
    const sx = seeded(i * 7 + 1) * AMB_W;
    const sy = seeded(i * 7 + 2) * (AMB_H * 0.45);
    const r = 0.7 + seeded(i * 7 + 3) * 1.4;
    const tw = 0.12 + 0.48 * (0.5 + 0.5 * Math.sin(phase * (1 + (i % 3)) + i * 2.1));
    ctx.fillStyle = `rgba(245, 248, 255, ${tw.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }

  // 3. Atmospheric FX overlay
  if (scene.fxOverlay === "lighthouse_beam") {
    // Sweeping volumetric lighthouse fog ray
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(Math.sin(phase) * 0.13);
    ctx.globalCompositeOperation = "screen";

    const rayL = ctx.createLinearGradient(0, 0, -1350, 90);
    rayL.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.44)`);
    rayL.addColorStop(0.32, `rgba(${br}, ${bg}, ${bb}, 0.14)`);
    rayL.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = rayL;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-1400, -210);
    ctx.lineTo(-1400, 260);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();

    const rayR = ctx.createLinearGradient(0, 0, 820, 40);
    rayR.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.30)`);
    rayR.addColorStop(0.45, `rgba(${br}, ${bg}, ${bb}, 0.08)`);
    rayR.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = rayR;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(820, -120);
    ctx.lineTo(820, 150);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    // Breathing lantern halo
    const rPulse = 140 + Math.sin(phase * 2) * 18;
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, rPulse);
    halo.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.85)`);
    halo.addColorStop(0.35, `rgba(${br}, ${bg}, ${bb}, 0.25)`);
    halo.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rPulse, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else if (scene.fxOverlay === "embers_snow") {
    // Cozy nocturnal mountain cabin: rising warm hearth embers + gentle periodic snowfall + subtle aurora ribbon
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Subtle breathing aurora veil across upper sky
    const aurGrad = ctx.createLinearGradient(0, 0, AMB_W, AMB_H * 0.42);
    const aurAlpha = 0.08 + 0.05 * Math.sin(phase);
    aurGrad.addColorStop(0, "rgba(70, 195, 175, 0)");
    aurGrad.addColorStop(0.35, `rgba(70, 195, 175, ${aurAlpha.toFixed(3)})`);
    aurGrad.addColorStop(0.68, `rgba(115, 165, 225, ${(aurAlpha * 0.85).toFixed(3)})`);
    aurGrad.addColorStop(1, "rgba(70, 195, 175, 0)");
    ctx.fillStyle = aurGrad;
    ctx.beginPath();
    ctx.moveTo(0, AMB_H * 0.12);
    for (let x = 0; x <= AMB_W; x += 120) {
      const y = AMB_H * 0.14 + Math.sin(x * 0.003 + phase) * 32 + Math.cos(x * 0.006 - phase) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(AMB_W, AMB_H * 0.36);
    ctx.lineTo(0, AMB_H * 0.36);
    ctx.closePath();
    ctx.fill();

    // Warm window / chimney pulse halo
    const wx = lx;
    const wy = ly;
    const wPulse = 140 + 22 * Math.sin(phase * 2);
    const wg = ctx.createRadialGradient(wx, wy, 8, wx, wy, wPulse);
    wg.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.42)`);
    wg.addColorStop(0.45, `rgba(${br}, ${bg}, ${bb}, 0.14)`);
    wg.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(wx, wy, wPulse, 0, TAU);
    ctx.fill();

    // 26 rising warm hearth embers (modulo-wrapped for 100% seamless loop)
    const uLoop = (localT % period) / period;
    for (let i = 0; i < 26; i++) {
      const seedA = seeded(i * 19 + 3);
      const seedB = seeded(i * 19 + 7);
      const life = (uLoop + seedA) % 1;
      const ex = wx + (seedB - 0.5) * 340 + Math.sin(phase * 2 + i * 1.7) * 28;
      const ey = wy + 40 - life * 480;
      const alpha = Math.sin(life * Math.PI) * 0.78;
      const er = 2.2 + seeded(i * 19 + 11) * 4.2;
      const eg = ctx.createRadialGradient(ex, ey, 0.3, ex, ey, er * 2.4);
      eg.addColorStop(0, `rgba(255, 224, 150, ${alpha.toFixed(3)})`);
      eg.addColorStop(0.4, `rgba(255, 168, 72, ${(alpha * 0.45).toFixed(3)})`);
      eg.addColorStop(1, "rgba(255, 168, 72, 0)");
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, er * 2.4, 0, TAU);
      ctx.fill();
    }

    // 48 gentle drifting snow / stardust flakes (seamless modulo Y)
    for (let i = 0; i < 48; i++) {
      const sx0 = seeded(i * 23 + 1) * AMB_W;
      const sy0 = seeded(i * 23 + 2);
      const fall = (sy0 + uLoop * (1 + (i % 2))) % 1;
      const sx = (sx0 + Math.sin(phase + i * 1.1) * 38 + AMB_W) % AMB_W;
      const sy = fall * AMB_H;
      const sr = 1.6 + seeded(i * 23 + 5) * 3.2;
      const sa = (0.25 + 0.45 * seeded(i * 23 + 9)) * Math.sin(fall * Math.PI);
      ctx.fillStyle = `rgba(225, 238, 255, ${sa.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else if (scene.fxOverlay === "rain_ripples") {
    // Gentle diagonal night rain + concentric water ripples (100% seamless loop)
    const uLoop = (localT % period) / period;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.strokeStyle = "rgba(195, 220, 245, 0.22)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 65; i++) {
      const rx0 = seeded(i * 17 + 1) * AMB_W;
      const ry0 = (seeded(i * 17 + 2) + uLoop * 3) % 1;
      const rx = (rx0 - ry0 * 140 + AMB_W) % AMB_W;
      const ry = ry0 * AMB_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 34);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const cx = seeded(i * 31 + 4) * AMB_W;
      const cy = AMB_H * (0.68 + seeded(i * 31 + 5) * 0.26);
      const rip = (uLoop * 2 + seeded(i * 31 + 6)) % 1;
      const rad = 8 + rip * 62;
      const ra = (1 - rip) * 0.35;
      ctx.strokeStyle = `rgba(210, 232, 250, ${ra.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad, rad * 0.28, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Golden floating fireflies + soft lantern shimmer on water
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 42; i++) {
      const bx = seeded(i * 11 + 1) * AMB_W;
      const by = AMB_H * 0.38 + seeded(i * 11 + 2) * AMB_H * 0.52;
      const x = bx + Math.sin(phase + i * 1.3) * 44;
      const y = by + Math.cos(phase * 2 + i * 0.9) * 26;
      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(phase * (1 + (i % 2)) + i * 2.4));
      const r = 6 + seeded(i * 11 + 3) * 14;
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, r);
      g.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, ${(0.82 * pulse).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(${br}, ${bg}, ${bb}, ${(0.24 * pulse).toFixed(3)})`);
      g.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Drifting translucent mist veils near horizon (elliptical radial falloff — zero hard rect edge)
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let b = 0; b < 3; b++) {
    const my = AMB_H * 0.62 + b * 48;
    const mx = AMB_W * 0.5 + Math.sin(phase + b * 1.9) * 140;
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(1, 0.22);
    const mgGrad = ctx.createRadialGradient(0, 0, 40, 0, 0, 920);
    mgGrad.addColorStop(0, `rgba(${mr}, ${mg}, ${mb}, ${(0.12 - b * 0.025).toFixed(3)})`);
    mgGrad.addColorStop(0.55, `rgba(${mr}, ${mg}, ${mb}, ${(0.045 - b * 0.01).toFixed(3)})`);
    mgGrad.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, 0)`);
    ctx.fillStyle = mgGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 920, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 5. Soft cinematic vignette + bottom subtitle floor
  const vig = ctx.createRadialGradient(AMB_W * 0.5, AMB_H * 0.48, AMB_H * 0.30, AMB_W * 0.5, AMB_H * 0.5, AMB_W * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(2,4,8,0.58)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, AMB_W, AMB_H);

  const bot = ctx.createLinearGradient(0, AMB_H - 260, 0, AMB_H);
  bot.addColorStop(0, "rgba(2,4,8,0)");
  bot.addColorStop(1, "rgba(2,4,8,0.72)");
  ctx.fillStyle = bot;
  ctx.fillRect(0, AMB_H - 260, AMB_W, 260);
};

export const renderAmbientScene = (
  ctx: CanvasRenderingContext2D,
  scene: AmbientLoopScene,
  localT: number,
  theme: AmbientLoopTheme,
  img: HTMLImageElement | null = null
): void => {
  if (scene.type === "illustrated_ambient" || scene.bgImageSrc) {
    renderIllustratedAmbient(ctx, scene, localT, theme, img);
    return;
  }
  const period = scene.loopPeriodSec ?? 12.0;
  const phase = ((localT % period) / period) * TAU;

  if (scene.type === "particle_bloom") {
    drawParticleBloom(ctx, phase, theme);
  } else if (scene.type === "ink_breath") {
    drawInkBreath(ctx, phase, theme);
  } else {
    drawLighthouseSilhouette(ctx, phase, theme);
  }

  // Soft edge vignette
  const vig = ctx.createRadialGradient(AMB_W * 0.5, AMB_H * 0.5, AMB_H * 0.34, AMB_W * 0.5, AMB_H * 0.5, AMB_W * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(2,4,8,0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, AMB_W, AMB_H);
};

