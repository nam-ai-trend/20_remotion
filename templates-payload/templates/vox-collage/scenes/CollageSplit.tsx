import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BrushSplash,
  CrumpledPaperBg,
  CutoutProp,
  popHex,
  tornClip,
} from "../effects";
import { VOX_COLLAGE_THEME as T } from "../theme";
import type { CollageSplitScene } from "../types";

/**
 * CollageSplit:
 * Two contrasting crumpled-paper halves separated by a jagged torn edge.
 * Each side pairs a tight display stat with an anchored pop circle & unique cutout.
 */
export const CollageSplit: React.FC<{ scene: CollageSplitScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const slideSpr = spring({
    frame: Math.max(0, Math.floor((frame - 6) / 2.5) * 2.5),
    fps,
    config: { damping: 16, stiffness: 170, mass: 0.85 },
  });
  const rightSlide = frame < 6 ? 980 : interpolate(slideSpr, [0, 1], [980, 0]);

  const stampSpr = spring({
    frame: Math.max(0, Math.floor((frame - 16) / 2.5) * 2.5),
    fps,
    config: { damping: 12, stiffness: 230, mass: 0.6 },
  });
  const stampScale = frame < 16 ? 0 : stampSpr;

  const brushP = interpolate(sec, [0.42, 0.98], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const leftDark = scene.leftBg !== "cream";
  const rightDark = scene.rightBg !== "cream";
  const tornRight = tornClip(`split-r-${scene.id}`, 2.0, 28);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* Left Half */}
      <AbsoluteFill>
        <CrumpledPaperBg tone={scene.leftBg} seed={`${scene.id}-l`} />
        {/* Circle anchored right behind the left cutout */}
        <div
          style={{
            position: "absolute",
            left: scene.leftCutout.x - 210,
            top: scene.leftCutout.y - 210,
            width: 420,
            height: 420,
            borderRadius: "50%",
            backgroundColor: popHex(scene.leftAccent),
            opacity: 0.92,
          }}
        />
        <CutoutProp item={scene.leftCutout} />
        <div
          style={{
            position: "absolute",
            left: 110,
            top: 108,
            zIndex: 18,
          }}
        >
          <div
            style={{
              display: "inline-block",
              backgroundColor: leftDark ? T.yellow : T.ink,
              color: leftDark ? T.ink : popHex(scene.leftAccent),
              fontFamily: T.fonts.mono,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.1em",
              padding: "6px 16px",
              marginBottom: 14,
            }}
          >
            {scene.leftTag}
          </div>
          <div
            style={{
              fontFamily: T.fonts.display,
              fontSize: 120,
              fontWeight: 900,
              letterSpacing: "-0.045em",
              lineHeight: 0.96,
              color: leftDark ? T.white : T.ink,
              textShadow: leftDark ? "0 6px 20px rgba(0,0,0,0.48)" : "none",
            }}
          >
            {scene.leftValue}
          </div>
          <div
            style={{
              fontFamily: T.fonts.serif,
              fontSize: 34,
              fontWeight: 900,
              fontStyle: "italic",
              color: leftDark ? "rgba(250,247,240,0.9)" : "#252629",
              marginTop: 10,
            }}
          >
            {scene.leftLabel}
          </div>
        </div>
      </AbsoluteFill>

      {/* Right Half (Torn Paper Overlap) */}
      <AbsoluteFill
        style={{
          left: "48%",
          top: -28,
          width: "56%",
          height: "calc(100% + 56px)",
          transform: `translateX(${rightSlide}px)`,
          filter: "drop-shadow(-14px 0 22px rgba(0,0,0,0.45))",
          zIndex: 12,
        }}
      >
        <AbsoluteFill style={{ clipPath: tornRight }}>
          <CrumpledPaperBg tone={scene.rightBg} seed={`${scene.id}-r`} />
          {/* Circle anchored right behind the right cutout */}
          <div
            style={{
              position: "absolute",
              left: scene.rightCutout.x - 225,
              top: scene.rightCutout.y - 225,
              width: 450,
              height: 450,
              borderRadius: "50%",
              backgroundColor: popHex(scene.rightAccent),
              opacity: 0.92,
            }}
          />
          <CutoutProp item={scene.rightCutout} />
          <div
            style={{
              position: "absolute",
              right: 128,
              top: 132,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              textAlign: "right",
              zIndex: 18,
            }}
          >
            <div
              style={{
                display: "inline-block",
                backgroundColor: rightDark ? T.yellow : T.ink,
                color: rightDark ? T.ink : popHex(scene.rightAccent),
                fontFamily: T.fonts.mono,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: "0.1em",
                padding: "6px 16px",
                marginBottom: 14,
              }}
            >
              {scene.rightTag}
            </div>
            <div style={{ position: "relative", display: "inline-block" }}>
              <BrushSplash
                color={popHex(scene.rightAccent)}
                progress={brushP}
                widthPct={112}
                heightPct={112}
              />
              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  fontFamily: T.fonts.display,
                  fontSize: 122,
                  fontWeight: 900,
                  letterSpacing: "-0.045em",
                  lineHeight: 0.96,
                  color: scene.rightAccent === "red" || scene.rightAccent === "blue" ? T.white : T.ink,
                  padding: "0 12px",
                }}
              >
                {scene.rightValue}
              </div>
            </div>
            <div
              style={{
                fontFamily: T.fonts.serif,
                fontSize: 34,
                fontWeight: 900,
                fontStyle: "italic",
                color: rightDark ? "rgba(250,247,240,0.9)" : "#252629",
                marginTop: 12,
              }}
            >
              {scene.rightLabel}
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>

      {/* Extra floating unique cutouts (if any) */}
      {scene.extraCutouts?.map((c) => (
        <CutoutProp key={c.id} item={c} />
      ))}

      {/* Center VS Stamp */}
      {stampScale > 0 && (
        <div
          style={{
            position: "absolute",
            left: "49%",
            top: "44%",
            width: 118,
            height: 118,
            borderRadius: "50%",
            backgroundColor: T.yellow,
            border: `4px solid ${T.ink}`,
            color: T.ink,
            fontFamily: T.fonts.display,
            fontSize: 44,
            fontWeight: 900,
            letterSpacing: "-0.03em",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `translate(-50%, -50%) rotate(-8deg) scale(${stampScale})`,
            boxShadow: "0 10px 22px rgba(0,0,0,0.4)",
            zIndex: 30,
          }}
        >
          {scene.centerStamp ?? "VS"}
        </div>
      )}
    </AbsoluteFill>
  );
};
