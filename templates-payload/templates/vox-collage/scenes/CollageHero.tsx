import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BrushSplash,
  CrumpledPaperBg,
  CutoutProp,
  DoodleZigzag,
  NewsprintStrip,
  popHex,
} from "../effects";
import { VOX_COLLAGE_THEME as T } from "../theme";
import type { CollageHeroScene } from "../types";

/**
 * CollageHero:
 * Editorial Vox poster layout with generous breathing room:
 * - Subtle 2.5fps crumpled paper texture (no dizzying flips)
 * - Bold geometric pop circle anchoring overlapping unique cutouts
 * - High-contrast Harriet-style serif italic + Balto-style heavy grotesque title
 */
export const CollageHero: React.FC<{ scene: CollageHeroScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const circle = scene.circlePos ?? { x: 1350, y: 470, size: 590 };
  const circleHex = popHex(scene.circleColor);
  const circleSpr = spring({
    frame: Math.floor(frame / 2.5) * 2.5,
    fps,
    config: { damping: 16, stiffness: 180, mass: 0.8 },
  });
  const circleScale = interpolate(circleSpr, [0, 1], [0.55, 1.0]);

  const brushP = interpolate(sec, [0.22, 0.72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isDark = scene.bg === "charcoal" || scene.bg === "green";
  const textColor = isDark ? T.white : T.ink;

  // Gentle 30fps editorial camera push-in
  const camScale = interpolate(sec, [0, scene.durationSec], [1.0, 1.03]);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <CrumpledPaperBg tone={scene.bg} seed={scene.id} />

      <AbsoluteFill style={{ transform: `scale(${camScale})`, transformOrigin: "center center" }}>
        {/* Restrained torn newsprint accent */}
        <NewsprintStrip
          seed={`np1-${scene.id}`}
          width={520}
          height={210}
          rotate={-8}
          style={{ left: -45, top: 55, opacity: isDark ? 0.18 : 0.65, zIndex: 1 }}
        />
        <NewsprintStrip
          seed={`np2-${scene.id}`}
          width={480}
          height={195}
          rotate={6}
          style={{ right: -35, bottom: 120, opacity: isDark ? 0.2 : 0.68, zIndex: 1 }}
        />

        {/* Giant pop-color geometric circle */}
        <div
          style={{
            position: "absolute",
            left: circle.x - circle.size / 2,
            top: circle.y - circle.size / 2,
            width: circle.size,
            height: circle.size,
            borderRadius: "50%",
            backgroundColor: circleHex,
            transform: `scale(${circleScale})`,
            boxShadow: "0 18px 40px rgba(16,16,18,0.22)",
            zIndex: 2,
          }}
        />

        {/* Unique transparent cutout props */}
        {scene.cutouts.map((c) => (
          <CutoutProp key={c.id} item={c} />
        ))}

        {/* Single restrained hand-drawn accent */}
        {scene.showDoodles !== false && (
          <DoodleZigzag
            color={scene.circleColor === "red" ? T.yellow : T.red}
            width={185}
            style={{ left: 108, top: 148, zIndex: 12, opacity: 0.9 }}
          />
        )}

        {/* Editorial Typography Block */}
        <div
          style={{
            position: "absolute",
            left: 112,
            top: 225,
            maxWidth: 860,
            zIndex: 20,
          }}
        >
          {scene.kicker && (
            <div
              style={{
                display: "inline-block",
                backgroundColor: isDark ? T.yellow : T.ink,
                color: isDark ? T.ink : T.yellow,
                fontFamily: T.fonts.mono,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: "0.14em",
                padding: "7px 16px",
                marginBottom: 26,
              }}
            >
              {scene.kicker}
            </div>
          )}

          {scene.titleSub && (
            <div
              style={{
                fontFamily: T.fonts.serif,
                fontSize: 52,
                fontWeight: 900,
                fontStyle: "italic",
                color: textColor,
                marginBottom: 14,
                lineHeight: 1.18,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.titleSub}
            </div>
          )}

          {/* Vox yellow brush splash behind heavy display phrase */}
          <div style={{ position: "relative", display: "inline-block", margin: "6px 0 14px 0" }}>
            <BrushSplash
              color={scene.circleColor === "yellow" ? T.orange : T.yellow}
              rotate={-1.5}
              widthPct={112}
              heightPct={118}
              progress={brushP}
            />
            <span
              style={{
                position: "relative",
                zIndex: 2,
                fontFamily: T.fonts.display,
                fontSize: 122,
                fontWeight: 900,
                lineHeight: 1.02,
                color: T.ink,
                letterSpacing: "-0.045em",
                padding: "0 14px",
              }}
            >
              {scene.titleBrush}
            </span>
          </div>

          {scene.titleBig && (
            <div
              style={{
                fontFamily: T.fonts.display,
                fontSize: 96,
                fontWeight: 900,
                lineHeight: 1.06,
                color: textColor,
                letterSpacing: "-0.045em",
                textShadow: isDark ? "0 6px 20px rgba(0,0,0,0.45)" : "none",
              }}
            >
              {scene.titleBig}
            </div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
