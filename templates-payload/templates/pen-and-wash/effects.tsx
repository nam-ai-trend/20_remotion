import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { SubtitleCue } from "../../core/contract";
import { PEN_AND_WASH_THEME as T } from "./theme";

/**
 * Shared SVG filters for the Pen & Wash cartridge.
 * - pw-line-boil: 10fps stepped gentle hand-drawn jitter.
 * - pw-wash-edge: Organic turbulent displacement for watercolor mask edges.
 * - pw-wash-rim: Slightly tighter edge distortion for wet-on-wet backrun pigment rim.
 * - pw-hand-drawn: Subtle wobble for callout arrows, circles, and underlines.
 */
export const WatercolorFilterDefs: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Step at ~10fps cycling 4 seeds for living-ink feel without frantic flickering
  const boilStep = Math.floor(frame / Math.max(1, Math.round(fps / 10)));
  const boilSeed = (boilStep % 4) + 1;

  return (
    <svg
      width={0}
      height={0}
      style={{ position: "absolute", pointerEvents: "none" }}
      aria-hidden="true"
    >
      <defs>
        <filter id="pw-line-boil" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.025"
            numOctaves={2}
            seed={boilSeed}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={2.2}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="pw-wash-edge" x="-25%" y="-25%" width="150%" height="150%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.011 0.014"
            numOctaves={4}
            seed={17}
            result="turb"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="turb"
            scale={95}
            xChannelSelector="R"
            yChannelSelector="G"
            result="disp"
          />
          <feGaussianBlur in="disp" stdDeviation="10" />
        </filter>

        <filter id="pw-wash-rim" x="-25%" y="-25%" width="150%" height="150%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.011 0.014"
            numOctaves={4}
            seed={17}
            result="turb"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="turb"
            scale={95}
            xChannelSelector="R"
            yChannelSelector="G"
            result="disp"
          />
          <feGaussianBlur in="disp" stdDeviation="4.5" />
        </filter>

        <filter id="pw-hand-drawn" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.04"
            numOctaves={2}
            seed={boilSeed + 10}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={1.8}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter id="pw-paper-grain" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.68"
            numOctaves={4}
            seed={3}
            stitchTiles="stitch"
            result="grain"
          />
          <feColorMatrix
            type="matrix"
            values="0.33 0.33 0.33 0 0
                    0.31 0.31 0.31 0 0
                    0.26 0.26 0.26 0 0
                    0    0    0    0.11 0"
          />
        </filter>
      </defs>
    </svg>
  );
};

/**
 * Cold-pressed watercolor paper grain layer.
 * Accepts optional world-space translate/scale so the paper moves WITH the camera
 * instead of sliding like a dirty lens.
 */
export const PaperGrainOverlay: React.FC<{
  offsetX?: number;
  offsetY?: number;
  scale?: number;
  opacity?: number;
}> = ({ offsetX = 0, offsetY = 0, scale = 1, opacity = 0.75 }) => {
  return (
    <div
      style={{
        position: "absolute",
        inset: -160,
        pointerEvents: "none",
        mixBlendMode: "multiply",
        opacity,
        transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
        transformOrigin: "center center",
      }}
    >
      <svg width="100%" height="100%">
        <rect width="100%" height="100%" filter="url(#pw-paper-grain)" />
      </svg>
      {/* Subtle organic mottling */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 18% 22%, rgba(212,201,172,0.22), transparent 52%), radial-gradient(circle at 82% 76%, rgba(196,182,148,0.20), transparent 55%)",
        }}
      />
    </div>
  );
};

/**
 * Gentle watercolor paper airplane icon for storytelling accents.
 */
export const PaperAirplane: React.FC<{
  size?: number;
  rotationDeg?: number;
  opacity?: number;
}> = ({ size = 76, rotationDeg = 0, opacity = 1 }) => {
  return (
    <svg
      width={size}
      height={size * 0.65}
      viewBox="0 0 120 78"
      style={{
        transform: `rotate(${rotationDeg}deg)`,
        opacity,
        filter: "url(#pw-hand-drawn) drop-shadow(0 6px 8px rgba(46,38,30,0.22))",
        overflow: "visible",
      }}
    >
      {/* Upper wing */}
      <polygon
        points="6,46 114,12 44,50"
        fill="#F3CA63"
        stroke={T.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Inner shaded fold */}
      <polygon
        points="44,50 114,12 52,66"
        fill="#C9922E"
        stroke={T.ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Lower wing */}
      <polygon
        points="52,66 114,12 72,56"
        fill="#E5B64C"
        stroke={T.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Crease overshoot detail */}
      <line
        x1="41"
        y1="51"
        x2="117"
        y2="11"
        stroke={T.ink}
        strokeWidth="1.6"
        opacity={0.7}
      />
    </svg>
  );
};

/**
 * Masking tape strip for pinned sketchbook illustrations.
 */
export const MaskingTape: React.FC<{
  width?: number;
  height?: number;
  rotate?: number;
  style?: React.CSSProperties;
}> = ({ width = 148, height = 38, rotate = -28, style }) => {
  return (
    <div
      style={{
        position: "absolute",
        width,
        height,
        backgroundColor: T.tape,
        borderTop: `1px dashed ${T.tapeBorder}`,
        borderBottom: `1px dashed ${T.tapeBorder}`,
        boxShadow: "0 2px 5px rgba(46,38,30,0.12)",
        transform: `rotate(${rotate}deg)`,
        clipPath:
          "polygon(2% 0%, 98% 2%, 100% 24%, 97% 52%, 100% 80%, 98% 100%, 3% 98%, 0% 72%, 2% 40%, 0% 14%)",
        pointerEvents: "none",
        ...style,
      }}
    />
  );
};

/**
 * Warm dark-sepia editorial subtitle bar tailored for bright watercolor paper.
 * Includes Smart Tail-Hold (keeps cue visible up to next.startSec - 0.03s if gap <= 1.2s).
 */
export const SketchSubtitleLayer: React.FC<{
  subtitles: SubtitleCue[];
}> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  let activeCue: SubtitleCue | null = null;
  let effectiveEnd = 0;

  for (let i = 0; i < subtitles.length; i++) {
    const cue = subtitles[i];
    const next = subtitles[i + 1];
    const gap = next ? next.startSec - cue.endSec : 99;
    const heldEnd =
      next && gap <= 1.2 ? Math.max(cue.endSec, next.startSec - 0.03) : cue.endSec + 0.35;

    if (nowSec >= cue.startSec && nowSec <= heldEnd) {
      activeCue = cue;
      effectiveEnd = heldEnd;
      break;
    }
  }

  if (!activeCue) return null;

  const fadeIn = interpolate(nowSec, [activeCue.startSec, activeCue.startSec + 0.16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(nowSec, [effectiveEnd - 0.16, effectiveEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const riseY = interpolate(nowSec, [activeCue.startSec, activeCue.startSec + 0.18], [8, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const renderText = (text: string, highlights?: string[]) => {
    if (!highlights || highlights.length === 0) return text;
    const escaped = highlights
      .filter(Boolean)
      .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (escaped.length === 0) return text;
    const regex = new RegExp(`(${escaped.join("|")})`, "g");
    const parts = text.split(regex);
    return parts.map((part, idx) =>
      highlights.includes(part) ? (
        <span
          key={idx}
          style={{
            color: T.subtitleHighlight,
            fontWeight: 700,
          }}
        >
          {part}
        </span>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 42,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity: Math.min(fadeIn, fadeOut),
          transform: `translateY(${riseY}px)`,
          backgroundColor: T.subtitleBg,
          borderLeft: `6px solid ${T.subtitleBorder}`,
          color: T.subtitleText,
          fontFamily: T.fonts.display,
          fontSize: 40,
          lineHeight: 1.42,
          letterSpacing: "-0.01em",
          padding: "16px 34px",
          maxWidth: 1520,
          textAlign: "center",
          boxShadow: "0 12px 28px rgba(32, 24, 16, 0.28)",
          backdropFilter: "blur(4px)",
        }}
      >
        {renderText(activeCue.text, activeCue.highlights)}
      </div>
    </AbsoluteFill>
  );
};

