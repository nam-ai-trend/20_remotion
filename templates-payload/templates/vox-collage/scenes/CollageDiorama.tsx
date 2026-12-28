import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { tornClip, useStep } from "../effects";
import { PaperAccentSticker, PinnedTornNote } from "../scrapbookKit";
import type { CollageDioramaScene, DioramaLayer } from "../types";
import { DioramaStage3D } from "./DioramaStage3D";

/**
 * Quantize a frame number to a tactile 12fps stop-motion cadence (on a 30fps timeline = step 2.5).
 */
const quantize12fps = (frame: number, fps: number): number => {
  const stepSize = Math.max(1, fps / 12);
  return Math.floor(frame / stepSize) * stepSize;
};

/**
 * Individual 2.5D cutout layer with pure-code 12fps stop-motion choreography:
 * - Entrance styles (pop, slide-up/left/right, drop, fade) + optional exitFrame
 * - Stepped keyframe travel (moveToX / moveToY) and pivot rotation (rotateTo)
 * - Continuous stop-motion loops (walk, sway, bob, pulse, shake)
 * - Organic paper boil (micro-jitter + subtle 3D tilt) & 2.5D parallax
 */
const FlutterLayer: React.FC<{
  layer: DioramaLayer;
  camProgress: number;
  basePanX: number;
  basePanY: number;
}> = ({ layer, camProgress, basePanX, basePanY }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);
  const delay = layer.delayFrames ?? 4;
  const local = frame - delay;
  if (local < 0) return null;

  // Optional exit fade/pop out
  let exitAlpha = 1;
  let exitScale = 1;
  if (layer.exitFrame !== undefined && frame >= layer.exitFrame) {
    const exitLocal = frame - layer.exitFrame;
    exitAlpha = interpolate(exitLocal, [0, 6], [1, 0], { extrapolateRight: "clamp" });
    exitScale = interpolate(exitLocal, [0, 6], [1, 0.85], { extrapolateRight: "clamp" });
    if (exitAlpha <= 0.01) return null;
  }

  const steppedLocal = quantize12fps(local, fps);
  const spr = spring({
    frame: steppedLocal,
    fps,
    config: { damping: 13, stiffness: 210, mass: 0.65 },
  });

  // Entrance transform by style
  const enterStyle = layer.enterStyle ?? "pop";
  let enterX = 0;
  let enterY = 0;
  let enterScale = 1;
  if (enterStyle === "pop") {
    enterScale = interpolate(spr, [0, 1], [0.72, 1.0]);
    enterY = interpolate(spr, [0, 1], [28, 0]);
  } else if (enterStyle === "slide-up") {
    enterY = interpolate(spr, [0, 1], [220, 0]);
  } else if (enterStyle === "slide-left") {
    enterX = interpolate(spr, [0, 1], [260, 0]);
  } else if (enterStyle === "slide-right") {
    enterX = interpolate(spr, [0, 1], [-260, 0]);
  } else if (enterStyle === "drop") {
    enterY = interpolate(spr, [0, 1], [-260, 0]);
  }
  const alpha = interpolate(local, [0, 3], [0, 1], { extrapolateRight: "clamp" }) * exitAlpha;

  // Optional stepped keyframe travel (moveToX / moveToY)
  const baseX = layer.x ?? 960;
  const baseY = layer.y ?? 540;
  const moveStart = layer.moveStartFrame ?? delay;
  const moveDur = Math.max(1, layer.moveDurationFrames ?? 45);
  const moveStepped = quantize12fps(Math.max(0, frame - moveStart), fps);
  const moveT = interpolate(moveStepped, [0, moveDur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const curX = layer.moveToX !== undefined ? interpolate(moveT, [0, 1], [baseX, layer.moveToX]) : baseX;
  const curY = layer.moveToY !== undefined ? interpolate(moveT, [0, 1], [baseY, layer.moveToY]) : baseY;

  // Optional stepped pivot rotation (rotate -> rotateTo)
  const baseRot = layer.rotate ?? 0;
  const rotStart = layer.rotateStartFrame ?? delay;
  const rotDur = Math.max(1, layer.rotateDurationFrames ?? 45);
  const rotStepped = quantize12fps(Math.max(0, frame - rotStart), fps);
  const rotT = interpolate(rotStepped, [0, rotDur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const curRot = layer.rotateTo !== undefined ? interpolate(rotT, [0, 1], [baseRot, layer.rotateTo]) : baseRot;

  // Continuous 12fps loop choreography
  const motion = layer.motion ?? "none";
  const mAmp = layer.motionAmp ?? 1.0;
  let loopX = 0;
  let loopY = 0;
  let loopR = 0;
  let loopScale = 1;
  const phase = step * 0.65;
  if (motion === "walk") {
    // Tactile paper-puppet waddle + bounce
    loopY = -Math.abs(Math.sin(phase * 1.15)) * 16 * mAmp;
    loopR = Math.sin(phase * 1.15) * 4.5 * mAmp;
  } else if (motion === "sway") {
    loopR = Math.sin(phase * 0.7) * 5.5 * mAmp;
  } else if (motion === "bob") {
    loopY = Math.sin(phase * 0.8) * 11 * mAmp;
  } else if (motion === "pulse") {
    loopScale = 1 + Math.sin(phase * 1.1) * 0.055 * mAmp;
  } else if (motion === "shake") {
    loopX = (random(`${layer.id}-shx-${step}`) - 0.5) * 14 * mAmp;
    loopY = (random(`${layer.id}-shy-${step}`) - 0.5) * 14 * mAmp;
    loopR = (random(`${layer.id}-shr-${step}`) - 0.5) * 5.0 * mAmp;
  }

  // Subtle 12fps paper boil / tactile flutter
  const amp = layer.flutter ?? 0.65;
  const jx = (random(`${layer.id}-lx-${step}`) - 0.5) * 4.5 * amp;
  const jy = (random(`${layer.id}-ly-${step}`) - 0.5) * 4.5 * amp;
  const rz = curRot + loopR + (random(`${layer.id}-rz-${step}`) - 0.5) * 1.6 * amp;
  const rx = (random(`${layer.id}-rx-${step}`) - 0.5) * 3.5 * amp;
  const ry = (random(`${layer.id}-ry-${step}`) - 0.5) * 3.5 * amp;

  const px = (layer.parallax ?? 1.35) * basePanX * camProgress;
  const py = (layer.parallax ?? 1.35) * basePanY * camProgress;

  const isPositioned = layer.x !== undefined || layer.y !== undefined;
  const flipScaleX = layer.flipX ? -1 : 1;
  const shadowCss =
    layer.shadow === "none"
      ? "none"
      : layer.shadow === "soft"
        ? "drop-shadow(6px 10px 14px rgba(0, 0, 0, 0.28))"
        : "drop-shadow(12px 18px 22px rgba(0, 0, 0, 0.44))";

  return (
    <div
      style={{
        position: "absolute",
        left: isPositioned ? curX : "50%",
        top: isPositioned ? curY : "50%",
        width: layer.width ?? "104%",
        height: layer.height ?? "104%",
        zIndex: layer.zIndex ?? 10,
        opacity: alpha,
        transformOrigin: layer.origin ?? "center center",
        transform: `translate(-50%, -50%) translate(${jx + px + enterX + loopX}px, ${jy + py + enterY + loopY}px) perspective(950px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${enterScale * exitScale * loopScale * flipScaleX}, ${enterScale * exitScale * loopScale})`,
        filter: shadowCss,
        pointerEvents: "none",
      }}
    >
      <Img
        src={staticFile(layer.src)}
        style={{ width: "100%", height: "100%", objectFit: isPositioned ? "contain" : "cover" }}
      />
    </div>
  );
};

/**
 * Optional layered torn-paper proscenium frame (gives miniature cardboard theater depth
 * on shared paper backgrounds without generating a full-frame scene image).
 */
const TornStageFrame: React.FC<{ id: string }> = ({ id }) => {
  const leftOuter = tornClip(`sf-lo-${id}`, 12, 16);
  const leftInner = tornClip(`sf-li-${id}`, 12, 16);
  const rightOuter = tornClip(`sf-ro-${id}`, 12, 16);
  const rightInner = tornClip(`sf-ri-${id}`, 12, 16);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 24 }}>
      {/* Left inner terracotta paper wing */}
      <div
        style={{
          position: "absolute",
          left: -40,
          top: -20,
          width: 240,
          height: 1120,
          backgroundColor: "#C94D22",
          clipPath: leftInner,
          filter: "drop-shadow(10px 0 18px rgba(0,0,0,0.42))",
        }}
      />
      {/* Left outer kraft cardboard wing */}
      <div
        style={{
          position: "absolute",
          left: -50,
          top: -20,
          width: 155,
          height: 1120,
          backgroundColor: "#A68058",
          clipPath: leftOuter,
          filter: "drop-shadow(12px 0 18px rgba(0,0,0,0.5))",
        }}
      />
      {/* Right inner terracotta paper wing */}
      <div
        style={{
          position: "absolute",
          right: -40,
          top: -20,
          width: 240,
          height: 1120,
          backgroundColor: "#C94D22",
          clipPath: rightInner,
          filter: "drop-shadow(-10px 0 18px rgba(0,0,0,0.42))",
        }}
      />
      {/* Right outer kraft cardboard wing */}
      <div
        style={{
          position: "absolute",
          right: -50,
          top: -20,
          width: 155,
          height: 1120,
          backgroundColor: "#A68058",
          clipPath: rightOuter,
          filter: "drop-shadow(-12px 0 18px rgba(0,0,0,0.5))",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * CollageDiorama:
 * Pure-code 2.5D handcrafted paper-cutout / cardboard diorama storytelling scene.
 * - Composes reusable shared backgrounds + transparent cutout layers (`fgLayers`)
 *   with 12fps stop-motion choreography (walk, sway, move, tilt, pop, drop).
 * - Optional `bgVideoSrc` supported for special cases, but code-driven layers are the default.
 * - NO giant PPT cards — storytelling via physical paper stage + subtitles + optional 1 pinNote.
 */
export const CollageDiorama: React.FC<{ scene: CollageDioramaScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const hasVideo = Boolean(scene.bgVideoSrc);

  const smoothSec = frame / Math.max(1, fps);
  const progress = Math.min(1, Math.max(0, smoothSec / Math.max(0.1, scene.durationSec)));

  const zoomTo = hasVideo ? 1.0 : (scene.zoomTo ?? 1.04);
  const panX = hasVideo ? 0 : (scene.panX ?? 16);
  const panY = hasVideo ? 0 : (scene.panY ?? -6);

  const scale = interpolate(progress, [0, 1], [hasVideo ? 1.0 : 1.01, zoomTo]);
  const tx = interpolate(progress, [0, 1], [-panX * 0.5, panX * 0.5]);
  const ty = interpolate(progress, [0, 1], [-panY * 0.5, panY * 0.5]);

  // Brief paper-slap pop on scene start
  const enterSpr = spring({
    frame: quantize12fps(frame, fps),
    fps,
    config: { damping: 16, stiffness: 200, mass: 0.7 },
  });
  const enterScale = interpolate(enterSpr, [0, 1], [1.025, 1.0]);

  const videoLoopFrames = Math.max(
    1,
    Math.round(((scene.bgVideoDurationSec ?? 7.8) / (scene.bgVideoPlaybackRate ?? 1)) * fps),
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#14161A", overflow: "hidden" }}>
      {/* Shared Paper / Cardboard Backdrop */}
      <AbsoluteFill
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${scale * enterScale})`,
          transformOrigin: "center center",
        }}
      >
        {scene.bgVideoSrc ? (
          <Loop durationInFrames={videoLoopFrames}>
            <OffthreadVideo
              src={staticFile(scene.bgVideoSrc)}
              muted
              playbackRate={scene.bgVideoPlaybackRate ?? 1}
              startFrom={Math.round((scene.bgVideoStartFromSec ?? 0) * fps)}
              style={{
                position: "absolute",
                inset: -8,
                width: "calc(100% + 16px)",
                height: "calc(100% + 16px)",
                objectFit: "cover",
              }}
            />
          </Loop>
        ) : (
          <Img
            src={staticFile(scene.bgSrc)}
            style={{
              position: "absolute",
              inset: -36,
              width: "calc(100% + 72px)",
              height: "calc(100% + 72px)",
              objectFit: "cover",
            }}
          />
        )}
        {scene.bgTint && (
          <AbsoluteFill
            style={{
              backgroundColor: scene.bgTint,
              mixBlendMode: "multiply",
              pointerEvents: "none",
            }}
          />
        )}
      </AbsoluteFill>

      {/* Reusable 2.5D/3D transparent cutout layers animated in pure code */}
      {scene.use3dStage ? (
        <DioramaStage3D
          layers={scene.fgLayers ?? []}
          scaleRig={scene.scaleRig}
          scatterClusters={scene.scatterClusters}
          physicsSpills={scene.physicsSpills}
          stackBuilds={scene.stackBuilds}
          arcTransfers={scene.arcTransfers}
          spotlightReveal={scene.spotlightReveal}
          lightingPreset={scene.lightingPreset}
          floorY={scene.floorY}
          backWallZ={scene.backWallZ}
          camProgress={progress}
          panX={panX}
          panY={panY}
          zoomTo={zoomTo}
        />
      ) : (
        scene.fgLayers?.map((layer) => (
          <FlutterLayer
            key={layer.id}
            layer={layer}
            camProgress={progress - 0.5}
            basePanX={panX}
            basePanY={panY}
          />
        ))
      )}

      {/* Optional torn-paper proscenium stage frame */}
      {scene.stageFrame && <TornStageFrame id={scene.id} />}

      {/* Optional reusable scrapbook kit SVG accents */}
      {scene.accents?.map((acc, i) => (
        <PaperAccentSticker key={`${scene.id}-acc-${i}`} id={`${scene.id}-${i}`} {...acc} />
      ))}

      {/* Optional single small pinned torn-paper note */}
      {scene.pinNote && <PinnedTornNote id={scene.id} {...scene.pinNote} />}

      {/* Subtle warm editorial vignette + bottom legibility scrim for subtitles */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 58%, rgba(12,12,14,0.28) 100%), linear-gradient(to top, rgba(10,10,12,0.50) 0%, rgba(10,10,12,0) 24%)",
          pointerEvents: "none",
          zIndex: 40,
        }}
      />
    </AbsoluteFill>
  );
};
