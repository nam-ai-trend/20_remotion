import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useStep } from "../effects";
import { PaperAccentSticker, PinnedTornNote } from "../scrapbookKit";
import type { CollageDioramaScene, DioramaLayer } from "../types";

/**
 * Individual 2.5D cutout layer with 12fps stop-motion popping & gentle paper flutter
 * (subtle 3D perspective tilt + micro-jitter).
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

  const stepped = Math.floor(local / 2.5) * 2.5;
  const spr = spring({
    frame: stepped,
    fps,
    config: { damping: 13, stiffness: 210, mass: 0.65 },
  });
  const popScale = interpolate(spr, [0, 1], [0.78, 1.0]);
  const slideY = interpolate(spr, [0, 1], [36, 0]);
  const alpha = interpolate(local, [0, 2.5], [0, 1], { extrapolateRight: "clamp" });

  const amp = layer.flutter ?? 1.0;
  const jx = (random(`${layer.id}-lx-${step}`) - 0.5) * 5 * amp;
  const jy = (random(`${layer.id}-ly-${step}`) - 0.5) * 5 * amp;
  const rz = (layer.rotate ?? 0) + (random(`${layer.id}-rz-${step}`) - 0.5) * 2.0 * amp;
  const rx = (random(`${layer.id}-rx-${step}`) - 0.5) * 5.0 * amp;
  const ry = (random(`${layer.id}-ry-${step}`) - 0.5) * 5.0 * amp;

  const px = (layer.parallax ?? 1.45) * basePanX * camProgress;
  const py = (layer.parallax ?? 1.45) * basePanY * camProgress;

  const isPositioned = layer.x !== undefined || layer.y !== undefined;

  return (
    <div
      style={{
        position: "absolute",
        left: isPositioned ? (layer.x ?? 960) : "50%",
        top: isPositioned ? (layer.y ?? 540) : "50%",
        width: layer.width ?? "104%",
        height: layer.height ?? "104%",
        zIndex: layer.zIndex ?? 10,
        opacity: alpha,
        transform: `translate(-50%, -50%) translate(${jx + px}px, ${jy + py + slideY}px) perspective(950px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${popScale})`,
        filter: "drop-shadow(12px 18px 22px rgba(0, 0, 0, 0.44))",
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
 * CollageDiorama:
 * Full-frame handcrafted paper-cutout / cardboard diorama storytelling scene.
 * - NO giant PPT cards or cluttering headline boxes — the scene itself tells the story.
 * - 12fps stepped stop-motion camera drift + subtle paper-flutter micro-popping.
 * - Optional 2.5D separated foreground layers, 1 small pinned torn note, and 0-2 SVG accents.
 */
export const CollageDiorama: React.FC<{ scene: CollageDioramaScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step12 = useStep(12);

  const hasVideo = Boolean(scene.bgVideoSrc);

  // Quantize motion to 12fps for authentic stop-motion paper-craft feel
  const steppedSec = step12 / 12;
  const progress = Math.min(1, Math.max(0, steppedSec / Math.max(0.1, scene.durationSec)));

  const zoomTo = hasVideo ? 1.0 : (scene.zoomTo ?? 1.045);
  const panX = hasVideo ? 0 : (scene.panX ?? 18);
  const panY = hasVideo ? 0 : (scene.panY ?? -8);

  const scale = interpolate(progress, [0, 1], [hasVideo ? 1.0 : 1.01, zoomTo]);
  const tx = interpolate(progress, [0, 1], [-panX * 0.5, panX * 0.5]);
  const ty = interpolate(progress, [0, 1], [-panY * 0.5, panY * 0.5]);

  // Subtle 12fps breathing paper jitter for static images (disabled when bgVideoSrc drives motion)
  const microR = hasVideo ? 0 : (random(`${scene.id}-br-${step12}`) - 0.5) * 0.45;
  const microS = hasVideo ? 1 : 1 + (random(`${scene.id}-bs-${step12}`) - 0.5) * 0.004;

  // Brief paper-slap pop on scene start
  const enterSpr = spring({
    frame: Math.floor(frame / 2.5) * 2.5,
    fps,
    config: { damping: 16, stiffness: 200, mass: 0.7 },
  });
  const enterScale = interpolate(enterSpr, [0, 1], [1.04, 1.0]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#14161A", overflow: "hidden" }}>
      {/* Full-frame Diorama Base (animated stop-motion video or static still) */}
      <AbsoluteFill
        style={{
          transform: `translate(${tx}px, ${ty}px) rotate(${microR}deg) scale(${scale * microS * enterScale})`,
          transformOrigin: "center center",
        }}
      >
        {scene.bgVideoSrc ? (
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
      </AbsoluteFill>

      {/* Optional 2.5D separated foreground layers */}
      {scene.fgLayers?.map((layer) => (
        <FlutterLayer
          key={layer.id}
          layer={layer}
          camProgress={progress - 0.5}
          basePanX={panX}
          basePanY={panY}
        />
      ))}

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
            "radial-gradient(ellipse at center, transparent 58%, rgba(12,12,14,0.28) 100%), linear-gradient(to top, rgba(10,10,12,0.48) 0%, rgba(10,10,12,0) 24%)",
          pointerEvents: "none",
          zIndex: 40,
        }}
      />
    </AbsoluteFill>
  );
};

