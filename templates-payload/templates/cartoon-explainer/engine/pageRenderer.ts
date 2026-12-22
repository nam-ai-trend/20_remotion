import { COMIC_PALETTE } from "../theme";
import type {
  CameraKeyframe,
  CameraShakeEvent,
  ComicHistoryEpisodeInput,
  ComicPanelSpec,
  Vec2,
} from "../types";
import {
  clamp,
  createRng,
  easeInOutCubic,
  easeWhip,
  lerp,
  polygonCentroid,
  quantizeTwos,
  springOvershoot,
} from "./math";
import {
  drawCaptionCard,
  drawDarkPaperHand,
  drawIdCardAndStamp,
  drawMapPin,
  drawOpaquePaperPatch,
  drawPrintedMap,
  drawScissorsCut,
  drawSpeechBubble,
  drawTableSurface,
  drawTitleCard,
  drawYearTag,
  getPaperGrainCanvas,
} from "./paperCanvas";
import { drawPaperPuppet, evaluatePuppetState } from "./puppetRig";

export interface CameraState {
  cx: number;
  cy: number;
  zoom: number;
  tilt25d: number;
  shakeX: number;
  shakeY: number;
  speedLineAlpha: number;
}

/**
 * Evaluate smooth 24fps ("on ones") comic-page camera state + camera shakes + whip speed lines.
 */
export const evaluatePageCamera = (
  track: CameraKeyframe[],
  shakes: CameraShakeEvent[],
  tSec: number
): CameraState => {
  if (track.length === 0) {
    return { cx: 1920, cy: 1080, zoom: 1, tilt25d: 0, shakeX: 0, shakeY: 0, speedLineAlpha: 0 };
  }

  let cx = track[0].cx;
  let cy = track[0].cy;
  let zoom = track[0].zoom;
  let tilt25d = track[0].tilt25d ?? 0;
  let speedLineAlpha = 0;

  if (tSec >= track[track.length - 1].tSec) {
    const last = track[track.length - 1];
    cx = last.cx;
    cy = last.cy;
    zoom = last.zoom;
    tilt25d = last.tilt25d ?? 0;
  } else {
    for (let i = 0; i < track.length - 1; i++) {
      const a = track[i];
      const b = track[i + 1];
      if (tSec >= a.tSec && tSec <= b.tSec) {
        const rawU = clamp((tSec - a.tSec) / Math.max(0.001, b.tSec - a.tSec));
        let u = rawU;
        if (b.easing === "whip") u = easeWhip(rawU);
        else if (b.easing === "spring") u = springOvershoot(rawU, 6, 10);
        else if (b.easing === "linear") u = rawU;
        else u = easeInOutCubic(rawU);

        cx = lerp(a.cx, b.cx, u);
        cy = lerp(a.cy, b.cy, u);
        zoom = lerp(a.zoom, b.zoom, u);
        tilt25d = lerp(a.tilt25d ?? 0, b.tilt25d ?? 0, u);
        if (b.speedLines) {
          speedLineAlpha = Math.sin(rawU * Math.PI);
        }
        break;
      }
    }
  }

  // Camera shakes (small for foot stamp, large for slap, heavy for THUNK)
  let shakeX = 0;
  let shakeY = 0;
  for (const sh of shakes) {
    if (tSec >= sh.tSec && tSec <= sh.tSec + sh.durationSec) {
      const u = clamp((tSec - sh.tSec) / Math.max(0.001, sh.durationSec));
      const decay = (1 - u) * (1 - u);
      const amp = sh.magnitude === "heavy" ? 26 : sh.magnitude === "large" ? 16 : 7.5;
      shakeX += Math.sin(tSec * 92 + sh.tSec * 17) * amp * decay;
      shakeY += Math.cos(tSec * 114 + sh.tSec * 29) * amp * decay;
    }
  }

  return { cx, cy, zoom, tilt25d, shakeX, shakeY, speedLineAlpha };
};

/** Bursting ink lines + flying paper scraps on slap/thunk impact */
const drawImpactBurst = (
  ctx: CanvasRenderingContext2D,
  center: Vec2,
  progress: number,
  seed: number
): void => {
  const u = clamp(progress);
  if (u <= 0 || u >= 1) return;
  const rng = createRng(seed);

  ctx.save();
  ctx.translate(center.x, center.y);

  // Bursting ink radial lines
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 3.2 * (1 - u);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + rng() * 0.25;
    const r0 = 26 + u * 54;
    const r1 = r0 + 28 * (1 - u);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Flying opaque paper scraps
  for (let i = 0; i < 7; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = 35 + u * (110 + rng() * 65);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist + u * u * 35;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang + u * 5);
    ctx.fillStyle = i % 2 === 0 ? COMIC_PALETTE.paper : COMIC_PALETTE.paperBack;
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-7, -5, 14, 10);
    ctx.strokeRect(-7, -5, 14, 10);
    ctx.restore();
  }
  ctx.restore();
};

/**
 * Render an individual panel at its native 1:1 resolution onto an offscreen canvas.
 */
const renderPanelToCanvas = (
  panel: ComicPanelSpec,
  tSec: number,
  tTwos: number,
  tilt25d: number,
  images: Record<string, HTMLImageElement>,
  panelCanvas: HTMLCanvasElement
): void => {
  const w = panel.rect.w;
  const h = panel.rect.h;
  if (panelCanvas.width !== w || panelCanvas.height !== h) {
    panelCanvas.width = w;
    panelCanvas.height = h;
  }
  const ctx = panelCanvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // 1. Base paper background
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(0, 0, w, h);

  // 2. Panel Kind Content
  if (panel.kind === "comic_title_panel") {
    // Subtle vintage frame background inside final panel until title card slaps down
    ctx.fillStyle = "#E6DBC2";
    ctx.fillRect(0, 0, w, h);
    if (panel.titleCard) {
      drawTitleCard(ctx, w, h, panel.titleCard, tSec);
    }
  } else if (panel.kind === "comic_civilian_panel") {
    // Warm cream street/harbor floor + Flow CLI architectural prop
    ctx.fillStyle = "#E9DFC8";
    ctx.fillRect(0, 0, w, h * 0.68);
    ctx.fillStyle = "#D8CCA9";
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.lineTo(w, h * 0.68);
    ctx.stroke();

    if (panel.backdropProp) {
      const bImg = images[panel.backdropProp.src];
      if (bImg && bImg.complete && bImg.naturalWidth > 0) {
        const bw = bImg.naturalWidth * panel.backdropProp.scale;
        const bh = bImg.naturalHeight * panel.backdropProp.scale;
        ctx.save();
        ctx.shadowColor = "rgba(26, 20, 14, 0.25)";
        ctx.shadowOffsetX = 6;
        ctx.shadowOffsetY = 8;
        ctx.shadowBlur = 7;
        ctx.drawImage(
          bImg,
          panel.backdropProp.x * w - bw * 0.5,
          panel.backdropProp.y * h - bh * 0.5,
          bw,
          bh
        );
        ctx.restore();
      }
    }
  } else if (panel.map) {
    // Printed 19th-century atlas map
    drawPrintedMap(ctx, w, h, panel.map);

    // Apply internal map zoom context if panel is zoomed (e.g., dark 1941 closeup)
    ctx.save();
    if (panel.map.mapZoom && panel.map.mapZoom !== 1) {
      const fx = (panel.map.mapFocus?.x ?? 0.5) * w;
      const fy = (panel.map.mapFocus?.y ?? 0.5) * h;
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(panel.map.mapZoom, panel.map.mapZoom);
      ctx.translate(-fx, -fy);
    }

    const targetPoly = panel.map.targetPolygon;
    const targetCenter = polygonCentroid(targetPoly);
    const localTilt = panel.id === "panel_5" ? tilt25d : 0;

    // Initial accumulated paper patches already on the map
    const baseLayers = panel.initialStackColors ?? [];
    for (let i = 0; i < baseLayers.length; i++) {
      // Check if an active tear removes the top base layer
      const tearAct = panel.paperActions?.find((a) => a.kind === "tear_patch");
      if (tearAct && i === baseLayers.length - 1 && tSec >= tearAct.tStart) {
        continue;
      }
      drawOpaquePaperPatch(ctx, targetPoly, w, h, {
        fill: baseLayers[i],
        height01: 0,
        tilt25d: localTilt,
        stackLevel: i,
        curlProgress:
          panel.id === "panel_5" && i === baseLayers.length - 1 && tSec < 36.2 ? 0.78 : 0,
      });
    }

    // Native Paper Actions
    for (const act of panel.paperActions ?? []) {
      const dur = Math.max(0.01, act.tEnd - act.tStart);
      if (act.kind === "scissors_cut" && tSec >= act.tStart) {
        const u = clamp((tSec - act.tStart) / dur);
        drawScissorsCut(ctx, targetPoly, w, h, u);
      }

      if ((act.kind === "slap_patch" || act.kind === "stack_patch") && tSec >= act.tStart) {
        const u = clamp((tSec - act.tStart) / dur);
        // Drops from air (height01: 1 -> 0) and slaps flat with overshoot
        const landU = clamp(u / 0.35);
        const height01 = 1 - Math.pow(landU, 2.2);
        const liftY = -height01 * 115;
        const scale = lerp(1.16, 1.0, springOvershoot(landU, 6, 12));
        const stackIdx = act.stackIndex ?? baseLayers.length;

        drawOpaquePaperPatch(ctx, targetPoly, w, h, {
          fill: act.color ?? COMIC_PALETTE.sideAPatch,
          label: landU > 0.9 ? act.label : undefined,
          height01,
          offsetY: liftY,
          scale,
          tilt25d: localTilt,
          stackLevel: stackIdx,
        });

        // Impact burst right on slap
        if (u >= 0.3 && u <= 0.75) {
          drawImpactBurst(
            ctx,
            { x: targetCenter.x * w, y: targetCenter.y * h },
            (u - 0.3) / 0.45,
            stackIdx * 97 + 13
          );
        }
      }

      if (act.kind === "tear_patch" && tSec >= act.tStart) {
        const u = clamp((tSec - act.tStart) / dur);
        // Leftover ragged white shreds on map
        ctx.save();
        ctx.fillStyle = COMIC_PALETTE.paperBack;
        ctx.strokeStyle = COMIC_PALETTE.ink;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const sx = targetCenter.x * w + (k - 1.5) * 24;
          const sy = targetCenter.y * h + (k % 2 === 0 ? -12 : 14);
          ctx.fillRect(sx, sy, 14, 7);
          ctx.strokeRect(sx, sy, 14, 7);
        }
        ctx.restore();

        // Torn patch flies off toward rival's face
        if (u < 0.96) {
          const flingTo = act.flingTo ?? { x: 0.82, y: 0.35 };
          const fx = lerp(0, (flingTo.x - targetCenter.x) * w, u);
          const fy = lerp(0, (flingTo.y - targetCenter.y) * h, u) - Math.sin(u * Math.PI) * 140;
          drawOpaquePaperPatch(ctx, targetPoly, w, h, {
            fill: act.color ?? COMIC_PALETTE.sideBPatch,
            height01: 0.95,
            offsetX: fx,
            offsetY: fy,
            rotationRad: u * 4.4,
            scale: lerp(1.0, 0.72, u),
            tornEdge: true,
          });
        }
      }

      if (act.kind === "dark_hand_press" && tSec >= act.tStart) {
        const u = clamp((tSec - act.tStart) / dur);
        // Patch pressed flat while hand is down, then corner slowly peels up
        const curlU = u > 0.62 ? clamp((u - 0.62) / 0.38) : 0;
        drawOpaquePaperPatch(ctx, targetPoly, w, h, {
          fill: act.color ?? COMIC_PALETTE.darkPatch,
          height01: u < 0.25 ? 1 - u / 0.25 : 0,
          curlProgress: easeInOutCubic(curlU),
        });
        drawDarkPaperHand(ctx, targetCenter, w, h, u);
      }

      if (act.kind === "map_pin" && tSec >= act.tStart) {
        const u = clamp((tSec - act.tStart) / dur);
        const pPos = act.pinPos ?? targetCenter;
        drawMapPin(ctx, pPos, act.pinLabel ?? "HONG KONG", w, h, u);
      }
    }

    ctx.restore(); // end map zoom context
  }

  // 3. Paper Puppets (animated on twos: 12fps)
  const actorHeadAnchors: Record<string, Vec2> = {};
  for (const actor of panel.actors ?? []) {
    const pState = evaluatePuppetState(actor, panel.actions?.[actor.id], tTwos, w, h);
    actorHeadAnchors[actor.id] = drawPaperPuppet(ctx, actor, pState, images);
  }

  // 4. Civilian ID Card & Rubber Stamp (on top of puppet hands)
  for (const act of panel.paperActions ?? []) {
    if (act.kind === "rubber_stamp") {
      drawIdCardAndStamp(ctx, { x: w * 0.56, y: h * 0.58 }, act, tSec);
    }
  }

  // 5. Speech Bubbles (strictly upper half, opaque card, never two at once)
  for (const b of panel.speechBubbles ?? []) {
    const anchor = actorHeadAnchors[b.actorId];
    if (anchor) {
      drawSpeechBubble(ctx, b, anchor, tSec);
    }
  }

  // 6. Year Tag & Tilted Treaty Slip (top-left)
  if (panel.yearTag) {
    drawYearTag(ctx, panel.yearTag, tSec, w);
  }

  // 7. Serious/Dark Panel Grading (drops saturation & value, never introduces loud colors)
  if (panel.tone === "dark") {
    ctx.save();
    ctx.fillStyle = COMIC_PALETTE.darkOverlay;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 8. Procedural Paper Texture Overlay (~55% feel)
  const grain = getPaperGrainCanvas(512, 512);
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = 0.55;
  const pat = ctx.createPattern(grain, "repeat");
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 9. Crisp Comic Panel Ink Border
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, w - 7, h - 7);

  ctx.restore();
};

/**
 * Master Frame Renderer:
 * Composes the entire multi-panel comic page on the `#7B6A57` table surface,
 * applies the 24fps page camera (zoom, pan, shake, 2.5D tilt-down, whip speed lines),
 * and stamps the bottom-center `#F5E9C4` narration caption card on top.
 */
export const renderComicHistoryFrame = (
  mainCanvas: HTMLCanvasElement,
  episode: ComicHistoryEpisodeInput,
  tSec: number,
  images: Record<string, HTMLImageElement>,
  panelBuffers: Record<string, HTMLCanvasElement>
): void => {
  const ctx = mainCanvas.getContext("2d");
  if (!ctx) return;
  const outW = mainCanvas.width;
  const outH = mainCanvas.height;

  // Dual-cadence timing: camera & shadows on ones (24fps), puppets on twos (12fps)
  const tTwos = quantizeTwos(tSec, 12);
  const cam = evaluatePageCamera(episode.cameraTrack, episode.cameraShakes, tSec);

  ctx.save();

  // 1. Warm grey textured table surface (#7B6A57)
  drawTableSurface(ctx, outW, outH);

  // 2. Apply Page Camera transform (center screen -> zoom -> 2.5D tabletop tilt -> camera focus)
  ctx.save();
  ctx.translate(outW * 0.5 + cam.shakeX, outH * 0.5 + cam.shakeY);
  // Subtle tabletop foreshortening when tilting down into 2.5D stacked paper view
  const squashY = lerp(1.0, 0.84, clamp(cam.tilt25d));
  ctx.scale(cam.zoom, cam.zoom * squashY);
  ctx.translate(-cam.cx, -cam.cy);

  // 3. The physical Comic Page sheet resting on the table with cast shadow
  ctx.save();
  ctx.shadowColor = "rgba(20, 14, 10, 0.45)";
  ctx.shadowOffsetX = 16;
  ctx.shadowOffsetY = 22;
  ctx.shadowBlur = 28;
  ctx.fillStyle = COMIC_PALETTE.paper;
  ctx.fillRect(0, 0, episode.pageWidth, episode.pageHeight);
  ctx.restore();

  // Subtle cream gutter paper border
  ctx.strokeStyle = COMIC_PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, episode.pageWidth, episode.pageHeight);

  // 4. Render each comic panel onto its own 1:1 buffer and composite into the page
  for (const panel of episode.scenes) {
    let buf = panelBuffers[panel.id];
    if (!buf) {
      buf = document.createElement("canvas");
      panelBuffers[panel.id] = buf;
    }
    renderPanelToCanvas(panel, tSec, tTwos, cam.tilt25d, images, buf);

    // Dark panel casts shadow across the gutter onto adjacent lit panel
    if (panel.tone === "dark" && tSec >= panel.activeFromSec - 0.5) {
      ctx.save();
      ctx.shadowColor = "rgba(12, 16, 22, 0.55)";
      ctx.shadowOffsetX = -22;
      ctx.shadowOffsetY = 12;
      ctx.shadowBlur = 32;
      ctx.drawImage(buf, panel.rect.x, panel.rect.y, panel.rect.w, panel.rect.h);
      ctx.restore();
    } else {
      ctx.drawImage(buf, panel.rect.x, panel.rect.y, panel.rect.w, panel.rect.h);
    }
  }

  ctx.restore(); // end camera transform

  // 5. Diagonal Whip-Pan Speed Lines across gutter transitions
  if (cam.speedLineAlpha > 0.04) {
    ctx.save();
    ctx.globalAlpha = cam.speedLineAlpha * 0.48;
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 3.5;
    const rng = createRng(Math.floor(tSec * 24) + 55);
    for (let i = 0; i < 28; i++) {
      const y = rng() * outH;
      const x = rng() * outW;
      const len = 180 + rng() * 380;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Bottom-Center Pale Yellow Narration Caption Card (#F5E9C4)
  const activeCaption = episode.captions.find((c) => tSec >= c.startSec && tSec <= c.endSec);
  if (activeCaption) {
    drawCaptionCard(ctx, outW, outH, activeCaption.textKr, activeCaption.textEn);
  }

  ctx.restore();
};

