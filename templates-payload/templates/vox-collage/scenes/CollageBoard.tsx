import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BrushSplash,
  CrumpledPaperBg,
  CutoutProp,
  DoodleCircle,
  fitStickerFontSize,
  NewsprintStrip,
  popHex,
  tornClip,
} from "../effects";
import { VOX_COLLAGE_THEME as T } from "../theme";
import type { CollageBoardScene } from "../types";

/**
 * CollageBoard:
 * Clean mixed-media editorial clipping spread:
 * - Outer wrapper holds `filter: drop-shadow` so `clipPath` torn edges cast real paper shadows
 * - Harriet-style serif headline + crisp IBM Plex Sans KR body + Vox highlighter brush
 * - 2–3 unique, scene-specific cutout objects balanced around the card
 */
export const CollageBoard: React.FC<{ scene: CollageBoardScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const accentHex = popHex(scene.accent);
  const cardSpr = spring({
    frame: Math.floor(frame / 2.5) * 2.5,
    fps,
    config: { damping: 16, stiffness: 190, mass: 0.75 },
  });
  const cardIn = interpolate(cardSpr, [0, 1], [0.9, 1.0]);

  const brushP = interpolate(sec, [0.85, 1.75], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stickerSpr = spring({
    frame: Math.max(0, Math.floor((frame - 22) / 2.5) * 2.5),
    fps,
    config: { damping: 12, stiffness: 220, mass: 0.6 },
  });
  const stickerScale = frame < 22 ? 0 : stickerSpr;

  const noteClip = tornClip(`board-note-${scene.id}`, 1.8, 26);
  const camScale = interpolate(sec, [0, scene.durationSec], [1.0, 1.03]);

  const parts = scene.bodyText.split(scene.highlightText);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <CrumpledPaperBg tone={scene.bg} seed={scene.id} />

      <AbsoluteFill style={{ transform: `scale(${camScale})`, transformOrigin: "center center" }}>
        {/* Background newsprint scraps */}
        <NewsprintStrip
          seed={`bnp1-${scene.id}`}
          width={560}
          height={250}
          rotate={5}
          style={{ left: 260, top: 82, opacity: 0.55, zIndex: 1 }}
        />
        <NewsprintStrip
          seed={`bnp2-${scene.id}`}
          width={520}
          height={220}
          rotate={-6}
          style={{ right: 240, bottom: 135, opacity: 0.5, zIndex: 1 }}
        />

        {/* Pop-color backing shapes */}
        <div
          style={{
            position: "absolute",
            left: 150,
            bottom: 130,
            width: 340,
            height: 340,
            borderRadius: "50%",
            backgroundColor: accentHex,
            opacity: 0.92,
            zIndex: 2,
          }}
        />
        <DoodleCircle
          color={scene.accent === "yellow" ? T.orange : T.yellow}
          size={240}
          style={{ right: 175, top: 95, zIndex: 2, opacity: 0.85 }}
        />

        {/* Unique scene-specific cutout props */}
        {scene.cutouts.map((c) => (
          <CutoutProp key={c.id} item={c} />
        ))}

        {/* Center Torn Paper Clipping Card (shadow on wrapper so clipPath doesn't clip it) */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "45%",
            width: 900,
            transform: `translate(-50%, -50%) rotate(-1.1deg) scale(${cardIn})`,
            filter: "drop-shadow(0 18px 28px rgba(10,10,12,0.42))",
            zIndex: 18,
          }}
        >
          <div
            style={{
              backgroundColor: T.white,
              clipPath: noteClip,
              padding: "50px 58px",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                fontFamily: T.fonts.mono,
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: T.red,
                marginBottom: 14,
              }}
            >
              VOX BRIEF · CLIPPING
            </div>
            <h2
              style={{
                margin: "0 0 22px 0",
                fontFamily: T.fonts.serif,
                fontSize: 54,
                fontWeight: 900,
                lineHeight: 1.16,
                letterSpacing: "-0.025em",
                color: T.ink,
                wordBreak: "keep-all",
              }}
            >
              {scene.headline}
            </h2>
            <p
              style={{
                margin: 0,
                fontFamily: T.fonts.sans,
                fontSize: 33,
                fontWeight: 600,
                lineHeight: 1.62,
                letterSpacing: "-0.015em",
                color: "#222428",
                wordBreak: "keep-all",
              }}
            >
              {parts[0]}
              <span style={{ position: "relative", display: "inline-block", padding: "0 6px" }}>
                <BrushSplash color={accentHex} widthPct={106} heightPct={108} progress={brushP} />
                <span
                  style={{
                    position: "relative",
                    zIndex: 2,
                    fontWeight: 800,
                    color: scene.accent === "red" ? T.white : T.ink,
                  }}
                >
                  {scene.highlightText}
                </span>
              </span>
              {parts.slice(1).join(scene.highlightText)}
            </p>
          </div>
        </div>

        {/* Crisp Pop-Color Round Sticker Stamp */}
        {stickerScale > 0 && (
          <div
            style={{
              position: "absolute",
              right: 265,
              bottom: 185,
              width: 235,
              height: 235,
              borderRadius: "50%",
              backgroundColor: accentHex,
              border: `4px solid ${T.ink}`,
              boxShadow: "0 12px 24px rgba(10,10,12,0.42)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              transform: `rotate(8deg) scale(${stickerScale})`,
              zIndex: 25,
            }}
          >
            <div
              style={{
                fontFamily: T.fonts.mono,
                fontSize: 15,
                fontWeight: 700,
                color: scene.accent === "red" ? T.white : T.ink,
                letterSpacing: "0.08em",
                marginBottom: 4,
              }}
            >
              {scene.bigStickerLabel}
            </div>
            <div
              style={{
                fontFamily: T.fonts.display,
                fontSize: fitStickerFontSize(scene.bigStickerValue, 66, 26),
                fontWeight: 900,
                letterSpacing: "-0.04em",
                lineHeight: 1.0,
                maxWidth: "90%",
                textAlign: "center",
                wordBreak: "keep-all",
                color: scene.accent === "red" ? T.white : T.ink,
              }}
            >
              {scene.bigStickerValue}
            </div>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
