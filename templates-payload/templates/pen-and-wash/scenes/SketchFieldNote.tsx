import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { MaskingTape, PaperGrainOverlay } from "../effects";
import { PEN_AND_WASH_THEME as T } from "../theme";
import type { FieldNoteScene } from "../types";

/**
 * S3: SketchFieldNote
 * Two-page open sketchbook spread:
 * - Left: Masking-taped illustration transitioning from lineart to warm watercolor.
 * - Right: Editorial field notes, hand-drawn leader arrow, circled/underlined quote,
 *   and inked postal/date stamp.
 */
export const SketchFieldNote: React.FC<{ scene: FieldNoteScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;
  const totalSec = scene.durationSec;

  // Entry glide (0.43s)
  const cardIn = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.9 },
  });
  const cardY = interpolate(cardIn, [0, 1], [48, 0]);
  const cardRotate = interpolate(sec, [0, totalSec], [-2.1, -1.2]);

  // Inside-frame watercolor reveal
  const washP = interpolate(sec, [0.55, 3.2], [0, 1], {
    easing: Easing.bezier(0.24, 0.72, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const maskId = `pw-note-mask-${scene.id}`;

  // Right-side elements staggered reveal
  const arrowDraw = interpolate(sec, [0.9, 1.65], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const quoteOpacity = interpolate(sec, [1.25, 1.9], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const quoteY = interpolate(sec, [1.25, 1.9], [18, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const highlightSweep = interpolate(sec, [2.4, 3.2], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stampPop = spring({
    frame: frame - Math.round(3.1 * fps),
    fps,
    config: { damping: 12, stiffness: 220, mass: 0.6 },
  });

  const renderQuote = () => {
    const hw = scene.highlightWord;
    if (!hw || !scene.quote.includes(hw)) return scene.quote;
    const parts = scene.quote.split(hw);
    return (
      <>
        {parts[0]}
        <span style={{ position: "relative", display: "inline-block" }}>
          <span
            style={{
              position: "absolute",
              left: -6,
              right: -6,
              bottom: 4,
              height: 22,
              backgroundColor: T.accentGoldWash,
              transform: `scaleX(${highlightSweep}) rotate(-1deg)`,
              transformOrigin: "left center",
              filter: "url(#pw-hand-drawn)",
            }}
          />
          <span style={{ position: "relative", color: T.ink, fontWeight: 700 }}>{hw}</span>
        </span>
        {parts.slice(1).join(hw)}
      </>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: T.paper,
        overflow: "hidden",
      }}
    >
      {/* Subtle sketchbook ruled/dot margin feel & center spine fold */}
      <div
        style={{
          position: "absolute",
          inset: 42,
          border: `1.5px solid ${T.inkFaint}`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: "54%",
          width: 90,
          transform: "translateX(-50%)",
          background:
            "linear-gradient(90deg, transparent 0%, rgba(46,38,30,0.06) 46%, rgba(46,38,30,0.11) 50%, rgba(46,38,30,0.05) 54%, transparent 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Left Page: Masking-Taped Illustration Card */}
      <div
        style={{
          position: "absolute",
          left: 105,
          top: 155,
          width: 890,
          height: 610,
          transform: `translateY(${cardY}px) rotate(${cardRotate}deg)`,
          opacity: cardIn,
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            backgroundColor: "#FBF8F0",
            padding: 18,
            paddingBottom: 62,
            border: `2px solid ${T.ink}`,
            boxShadow: "10px 14px 28px rgba(46, 38, 30, 0.18)",
          }}
        >
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
            <Img
              src={staticFile(scene.lineImage)}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                filter: "url(#pw-line-boil)",
              }}
            />
            <svg
              width={860}
              height={540}
              viewBox="0 0 860 540"
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <defs>
                <mask id={maskId}>
                  <rect width={860} height={540} fill="black" />
                  <g filter="url(#pw-wash-edge)">
                    <circle cx={430} cy={270} r={washP * 680} fill="white" />
                  </g>
                </mask>
              </defs>
            </svg>
            <div
              style={{
                position: "absolute",
                inset: 0,
                mask: `url(#${maskId})`,
                WebkitMask: `url(#${maskId})`,
              }}
            >
              <Img
                src={staticFile(scene.colorImage)}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>
          {scene.caption && (
            <div
              style={{
                position: "absolute",
                left: 24,
                bottom: 14,
                fontFamily: T.fonts.hand,
                fontSize: 28,
                color: T.inkSoft,
              }}
            >
              {scene.caption}
            </div>
          )}
        </div>

        {/* Two semi-transparent masking tape strips */}
        <MaskingTape width={160} height={40} rotate={-26} style={{ top: -16, left: -34 }} />
        <MaskingTape width={150} height={38} rotate={24} style={{ top: -14, right: -28 }} />
      </div>

      {/* Hand-drawn curved leader arrow pointing from illustration to quote */}
      <svg
        width={1920}
        height={1080}
        viewBox="0 0 1920 1080"
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <path
          d="M 960 440 C 1020 390, 1055 360, 1110 355"
          fill="none"
          stroke={T.accentTerracotta}
          strokeWidth={3.5}
          strokeLinecap="round"
          pathLength={1}
          strokeDashoffset={1 - arrowDraw}
          filter="url(#pw-hand-drawn)"
        />
        {arrowDraw > 0.85 && (
          <path
            d="M 1094 344 L 1112 355 L 1096 368"
            fill="none"
            stroke={T.accentTerracotta}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#pw-hand-drawn)"
          />
        )}
      </svg>

      {/* Right Page: Handwritten Field Note & Letter Quote */}
      <div
        style={{
          position: "absolute",
          left: 1130,
          top: 215,
          right: 110,
          opacity: quoteOpacity,
          transform: `translateY(${quoteY}px)`,
        }}
      >
        {scene.kicker && (
          <div
            style={{
              fontFamily: T.fonts.stamp,
              fontSize: 18,
              letterSpacing: "0.18em",
              color: T.accentTerracotta,
              marginBottom: 22,
              textTransform: "uppercase",
            }}
          >
            {scene.kicker}
          </div>
        )}

        {/* Opening decorative quotation mark */}
        <div
          style={{
            fontFamily: T.fonts.display,
            fontSize: 82,
            lineHeight: 0.9,
            color: T.accentGold,
            opacity: 0.65,
            marginTop: 10,
            marginBottom: -12,
            marginLeft: -8,
          }}
        >
          “
        </div>

        <blockquote
          style={{
            margin: 0,
            fontFamily: T.fonts.display,
            fontSize: 48,
            lineHeight: 1.5,
            color: T.ink,
            letterSpacing: "-0.015em",
            wordBreak: "keep-all",
          }}
        >
          {renderQuote()}
        </blockquote>

        {/* Subtle hand-drawn horizontal divider */}
        <svg
          width={240}
          height={18}
          viewBox="0 0 240 18"
          style={{ marginTop: 34, filter: "url(#pw-hand-drawn)" }}
        >
          <path d="M 2 9 Q 120 3 238 10" fill="none" stroke={T.inkSoft} strokeWidth="2" />
        </svg>

        {scene.fieldNote && (
          <div
            style={{
              marginTop: 18,
              fontFamily: T.fonts.hand,
              fontSize: 30,
              color: T.inkSoft,
              lineHeight: 1.35,
            }}
          >
            {scene.fieldNote}
          </div>
        )}
      </div>

      {/* Postal / Date Ink Stamp (Bottom-Right of notebook) */}
      {scene.stampText && stampPop > 0.01 && (
        <div
          style={{
            position: "absolute",
            right: 135,
            bottom: 205,
            width: 158,
            height: 158,
            borderRadius: "50%",
            border: `4px double ${T.accentTerracotta}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: T.accentTerracotta,
            opacity: 0.78 * stampPop,
            transform: `scale(${interpolate(stampPop, [0, 1], [1.45, 1])}) rotate(-14deg)`,
            mixBlendMode: "multiply",
            filter: "url(#pw-hand-drawn)",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              fontFamily: T.fonts.stamp,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textAlign: "center",
              padding: "0 10px",
              lineHeight: 1.2,
            }}
          >
            {scene.stampText}
          </div>
          <div style={{ width: 92, height: 1.5, backgroundColor: T.accentTerracotta, margin: "6px 0" }} />
          {scene.stampSub && (
            <div style={{ fontFamily: T.fonts.stamp, fontSize: 22, fontWeight: 700, letterSpacing: "0.08em" }}>
              {scene.stampSub}
            </div>
          )}
        </div>
      )}

      {/* World Paper Grain */}
      <PaperGrainOverlay opacity={0.78} />
    </AbsoluteFill>
  );
};
