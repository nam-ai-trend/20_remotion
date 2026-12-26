import React from "react";
import { interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { popHex, tornClip, useStep } from "./effects";
import { VOX_COLLAGE_THEME as T } from "./theme";
import type { PopColor } from "./types";

/**
 * Reusable zero-cost Scrapbook UI Kit (pure SVG/CSS).
 * Allowed to repeat across episodes as structural UI garnish (NOT subject cutouts).
 */

export const Pushpin: React.FC<{ color?: string; size?: number; style?: React.CSSProperties }> = ({
  color = "#D92323",
  size = 44,
  style,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 60 60"
    style={{
      position: "absolute",
      filter: "drop-shadow(4px 7px 6px rgba(0,0,0,0.48))",
      pointerEvents: "none",
      ...style,
    }}
  >
    {/* Metal needle */}
    <path d="M29 36 L22 52 L26 53 L33 38 Z" fill="#B8BEC6" stroke="#222" strokeWidth="1.5" />
    {/* Pin base */}
    <ellipse cx="32" cy="34" rx="14" ry="8" fill={color} stroke="#1B1B1E" strokeWidth="2" transform="rotate(-18 32 34)" />
    {/* Stem */}
    <path d="M27 30 L32 16 L41 19 L36 33 Z" fill={color} stroke="#1B1B1E" strokeWidth="2" />
    {/* Top cap */}
    <ellipse cx="38" cy="15" rx="12" ry="7" fill={color} stroke="#1B1B1E" strokeWidth="2" transform="rotate(-18 38 15)" />
    {/* Specular highlight */}
    <ellipse cx="36" cy="13" rx="5" ry="2.2" fill="rgba(255,255,255,0.42)" transform="rotate(-18 36 13)" />
  </svg>
);

export const MaskingTape: React.FC<{
  width?: number;
  height?: number;
  rotate?: number;
  style?: React.CSSProperties;
}> = ({ width = 120, height = 30, rotate = -12, style }) => (
  <div
    style={{
      position: "absolute",
      width,
      height,
      backgroundColor: "rgba(232, 214, 178, 0.78)",
      clipPath: tornClip(`tape-${width}-${rotate}`, 8, 12),
      transform: `rotate(${rotate}deg)`,
      boxShadow: "0 2px 6px rgba(0,0,0,0.18)",
      pointerEvents: "none",
      ...style,
    }}
  />
);

export const PinnedTornNote: React.FC<{
  id: string;
  kicker?: string;
  title: string;
  corner?: "top-right" | "top-left";
  rotate?: number;
  delayFrames?: number;
}> = ({ id, kicker, title, corner = "top-right", rotate = 4, delayFrames = 8 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);
  const local = frame - delayFrames;
  if (local < 0) return null;

  const stepped = Math.floor(local / 2.5) * 2.5;
  const spr = spring({ frame: stepped, fps, config: { damping: 12, stiffness: 230, mass: 0.55 } });
  const scale = interpolate(spr, [0, 1], [0.68, 1.0]);
  const flutterR = (random(`note-${id}-${step}`) - 0.5) * 1.4;
  const clip = tornClip(`pin-note-${id}`, 3.2, 20);

  return (
    <div
      style={{
        position: "absolute",
        top: 44,
        ...(corner === "top-right" ? { right: 48 } : { left: 48 }),
        zIndex: 35,
        transform: `rotate(${rotate + flutterR}deg) scale(${scale})`,
        transformOrigin: "top center",
        filter: "drop-shadow(10px 16px 22px rgba(0,0,0,0.46))",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          backgroundColor: "#F3EDE1",
          clipPath: clip,
          padding: "42px 48px 36px 48px",
          minWidth: 380,
          maxWidth: 680,
          textAlign: "center",
        }}
      >
        {kicker && (
          <div
            style={{
              fontFamily: T.fonts.mono,
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: "0.14em",
              color: T.red,
              marginBottom: 10,
            }}
          >
            {kicker}
          </div>
        )}
        <div
          style={{
            fontFamily: T.fonts.display,
            fontSize: 56,
            fontWeight: 900,
            lineHeight: 1.15,
            letterSpacing: "-0.03em",
            color: T.ink,
            wordBreak: "keep-all",
          }}
        >
          {title}
        </div>
      </div>
      <Pushpin size={72} style={{ top: -24, left: "50%", transform: "translateX(-50%)" }} />
    </div>
  );
};

export const PaperAccentSticker: React.FC<{
  id: string;
  kind: "lightning" | "burst" | "arrow";
  x: number;
  y: number;
  size?: number;
  color?: PopColor;
  rotate?: number;
  delayFrames?: number;
}> = ({ id, kind, x, y, size = 96, color = "yellow", rotate = 0, delayFrames = 6 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);
  const local = frame - delayFrames;
  if (local < 0) return null;

  const spr = spring({
    frame: Math.floor(local / 2.5) * 2.5,
    fps,
    config: { damping: 11, stiffness: 250, mass: 0.5 },
  });
  const pop = interpolate(spr, [0, 1], [0.2, 1.0]);
  const jitR = (random(`acc-r-${id}-${step}`) - 0.5) * 4.5;
  const jitS = 1 + (random(`acc-s-${id}-${step}`) - 0.5) * 0.06;
  const fill = popHex(color);

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        zIndex: 28,
        transform: `translate(-50%, -50%) rotate(${rotate + jitR}deg) scale(${pop * jitS})`,
        filter: "drop-shadow(5px 8px 10px rgba(0,0,0,0.42))",
        pointerEvents: "none",
      }}
    >
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        {kind === "lightning" && (
          <polygon
            points="58,4 18,56 46,56 36,96 82,42 54,42"
            fill={fill}
            stroke="#FAF7F0"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        )}
        {kind === "burst" && (
          <polygon
            points="50,4 61,28 88,18 76,42 98,56 72,66 78,94 52,78 28,95 32,68 4,58 26,42 14,16 40,28"
            fill={fill}
            stroke="#FAF7F0"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        )}
        {kind === "arrow" && (
          <polygon
            points="8,36 58,36 58,16 94,50 58,84 58,64 8,64"
            fill={fill}
            stroke="#FAF7F0"
            strokeWidth="5"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
};

