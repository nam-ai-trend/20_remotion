import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BrushSplash,
  CrumpledPaperBg,
  CutoutProp,
  fitStickerFontSize,
  popHex,
  tornClip,
} from "../effects";
import { VOX_COLLAGE_THEME as T } from "../theme";
import type { CollageBarItem, CollageChartScene } from "../types";

const barHex = (c: CollageBarItem["color"]) => {
  if (c === "charcoal") return T.ink;
  if (c === "cream") return "#D9D0BD";
  return popHex(c);
};

/**
 * CollageChart:
 * Tactile torn-construction-paper horizontal bar chart on crumpled paper.
 * Shadows are applied via outer `filter: drop-shadow` so `clipPath` keeps depth.
 */
export const CollageChart: React.FC<{ scene: CollageChartScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const isDark = scene.bg !== "cream";
  const textColor = isDark ? T.white : T.ink;
  const brushP = interpolate(sec, [0.15, 0.7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stickerSpr = spring({
    frame: Math.max(0, Math.floor((frame - 28) / 2.5) * 2.5),
    fps,
    config: { damping: 12, stiffness: 210, mass: 0.65 },
  });
  const stickerScale = frame < 28 ? 0 : stickerSpr;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <CrumpledPaperBg tone={scene.bg} seed={scene.id} />

      {/* Header */}
      <div style={{ position: "absolute", left: 100, top: 72, zIndex: 15 }}>
        <div
          style={{
            display: "inline-block",
            backgroundColor: isDark ? T.yellow : T.ink,
            color: isDark ? T.ink : T.yellow,
            fontFamily: T.fonts.mono,
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: "0.12em",
            padding: "6px 16px",
            marginBottom: 12,
          }}
        >
          {scene.kicker}
        </div>
        <div style={{ position: "relative", display: "inline-block", marginLeft: 18 }}>
          <BrushSplash color={T.yellow} progress={brushP} widthPct={108} heightPct={114} />
          <h2
            style={{
              position: "relative",
              zIndex: 2,
              margin: 0,
              fontFamily: T.fonts.display,
              fontSize: 64,
              fontWeight: 900,
              letterSpacing: "-0.04em",
              color: T.ink,
              padding: "0 14px",
            }}
          >
            {scene.title}
          </h2>
        </div>
      </div>

      {/* Torn-Paper Horizontal Bars */}
      <div
        style={{
          position: "absolute",
          left: 100,
          top: 230,
          width: 1220,
          display: "flex",
          flexDirection: "column",
          gap: scene.items.length > 4 ? 26 : 44,
          zIndex: 14,
        }}
      >
        {scene.items.map((item, idx) => {
          const delay = 0.25 + idx * 0.14;
          const steppedSec = Math.floor(sec * 12) / 12;
          const rawP = interpolate(steppedSec, [delay, delay + 0.6], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const p = 1 - Math.pow(1 - rawP, 2.2);
          const wPx = Math.max(20, (item.value / scene.maxValue) * 800 * p);
          const clip = tornClip(`bar-${scene.id}-${idx}`, 3.2, 22);
          const tilt = idx % 2 === 0 ? -0.6 : 0.6;
          const h = scene.items.length > 4 ? 70 : 104;

          return (
            <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <div
                style={{
                  width: 210,
                  textAlign: "right",
                  fontFamily: T.fonts.sans,
                  fontSize: scene.items.length > 4 ? 30 : 36,
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: textColor,
                }}
              >
                {item.label}
              </div>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    transform: `rotate(${tilt}deg)`,
                    filter: "drop-shadow(5px 8px 10px rgba(10,10,12,0.3))",
                  }}
                >
                  <div
                    style={{
                      width: wPx,
                      height: h,
                      backgroundColor: barHex(item.color),
                      clipPath: clip,
                    }}
                  />
                </div>
                {item.iconSrc && p > 0.35 && (
                  <div
                    style={{
                      width: h + 18,
                      height: h + 18,
                      marginLeft: -18,
                      transform: `rotate(${idx % 2 === 0 ? 6 : -6}deg)`,
                      filter: "drop-shadow(4px 6px 8px rgba(0,0,0,0.38))",
                    }}
                  >
                    <Img
                      src={staticFile(item.iconSrc)}
                      style={{ width: "100%", height: "100%", objectFit: "contain" }}
                    />
                  </div>
                )}
                <div
                  style={{
                    marginLeft: 18,
                    backgroundColor: T.ink,
                    color: T.white,
                    fontFamily: T.fonts.mono,
                    fontSize: 24,
                    fontWeight: 700,
                    padding: "6px 14px",
                    opacity: p,
                    whiteSpace: "nowrap",
                    boxShadow: "0 4px 10px rgba(0,0,0,0.22)",
                  }}
                >
                  {item.display} ({item.percent}%)
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Unique scene cutout props */}
      {scene.cutouts?.map((c) => (
        <CutoutProp key={c.id} item={c} />
      ))}

      {/* Giant Round Sticker Takeaway */}
      {stickerScale > 0 && (
        <div
          style={{
            position: "absolute",
            right: 118,
            top: 245,
            width: 280,
            height: 280,
            borderRadius: "50%",
            backgroundColor: popHex(scene.stickerColor),
            border: `4px solid ${T.ink}`,
            boxShadow: "0 14px 28px rgba(10,10,12,0.38)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: 20,
            transform: `rotate(-6deg) scale(${stickerScale})`,
            zIndex: 24,
          }}
        >
          <div
            style={{
              fontFamily: T.fonts.mono,
              fontSize: 17,
              fontWeight: 700,
              color: scene.stickerColor === "red" ? T.white : T.ink,
              letterSpacing: "0.08em",
              marginBottom: 6,
            }}
          >
            {scene.stickerLabel}
          </div>
          <div
            style={{
              fontFamily: T.fonts.display,
              fontSize: fitStickerFontSize(scene.stickerValue, 84, 30),
              fontWeight: 900,
              letterSpacing: "-0.04em",
              lineHeight: 0.98,
              maxWidth: "90%",
              wordBreak: "keep-all",
              color: scene.stickerColor === "red" ? T.white : T.ink,
            }}
          >
            {scene.stickerValue}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
