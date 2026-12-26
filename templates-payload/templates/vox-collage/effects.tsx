import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SubtitleCue } from "../../core/contract";
import { VOX_COLLAGE_THEME as T } from "./theme";
import type { CollageBgTone, CutoutPlacement, PopColor } from "./types";

export const popHex = (c: PopColor): string => T[c];

/**
 * Stepped stop-motion frame index for tactile paper jitter / wobble.
 */
export const useStep = (stepFps = 6): number => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return Math.floor(frame / Math.max(1, fps / stepFps));
};

/**
 * Tactile crumpled paper background with gentle 2.5fps micro-shift
 * (NO jarring 180-degree flips!). Uses subtle vignette for editorial depth.
 */
export const CrumpledPaperBg: React.FC<{ tone: CollageBgTone; seed?: string }> = ({
  tone,
  seed = "bg",
}) => {
  const step = useStep(2.5);
  // Subtle micro-drift (±14px, ±0.35deg) — feels like real paper under a rostrum camera
  const baseX = (random(`${seed}-bx`) - 0.5) * 40;
  const baseY = (random(`${seed}-by`) - 0.5) * 30;
  const dx = baseX + (random(`${seed}-x-${step}`) - 0.5) * 28;
  const dy = baseY + (random(`${seed}-y-${step}`) - 0.5) * 24;
  const dr = (random(`${seed}-r-${step}`) - 0.5) * 0.7;

  const isCharcoal = tone === "charcoal";
  const src =
    tone === "green" ? "shared/vox-diorama/paper_green.jpg" : "shared/vox-diorama/paper_cream.jpg";

  return (
    <AbsoluteFill
      style={{
        backgroundColor: tone === "green" ? T.green : isCharcoal ? T.charcoal : T.cream,
        overflow: "hidden",
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          inset: -60,
          width: "calc(100% + 120px)",
          height: "calc(100% + 120px)",
          objectFit: "cover",
          transform: `translate(${dx}px, ${dy}px) rotate(${dr}deg)`,
          filter: isCharcoal
            ? "invert(1) contrast(1.35) brightness(0.85)"
            : tone === "green"
              ? "contrast(1.06) brightness(0.92)"
              : "contrast(0.96) brightness(1.02)",
          opacity: isCharcoal ? 0.14 : 0.94,
          mixBlendMode: isCharcoal ? "screen" : "normal",
        }}
      />
      {/* Subtle editorial vignette to frame focus */}
      <AbsoluteFill
        style={{
          background: isCharcoal
            ? "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.48) 100%)"
            : "radial-gradient(ellipse at center, transparent 58%, rgba(16,16,18,0.16) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Deterministic jagged torn-paper clip-path polygon.
 */
export const tornClip = (seed: string, jitterPct = 1.8, steps = 26): string => {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 100;
    const y = i === 0 || i === steps ? 1 : random(`${seed}-t-${i}`) * jitterPct;
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  for (let i = 1; i <= steps; i++) {
    const y = (i / steps) * 100;
    const x = 100 - (i === steps ? 1 : random(`${seed}-r-${i}`) * jitterPct);
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const x = (i / steps) * 100;
    const y = 100 - (i === 0 ? 1 : random(`${seed}-b-${i}`) * jitterPct);
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  for (let i = steps - 1; i >= 1; i--) {
    const y = (i / steps) * 100;
    const x = random(`${seed}-l-${i}`) * jitterPct;
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${pts.join(", ")})`;
};

/**
 * True transparent PNG cutout with baked off-white scissor-cut rim,
 * crisp 12fps stepped-spring entrance (overshoot + settle), and gentle 4fps wobble.
 */
export const CutoutProp: React.FC<{ item: CutoutPlacement }> = ({ item }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(4);
  const delay = item.delayFrames ?? 0;
  const local = frame - delay;
  if (local < 0) return null;

  // Quantize spring to ~12fps for tactile stop-motion snap without harsh 3-frame jerk
  const steppedLocal = Math.floor(local / 2.5) * 2.5;
  const spr = spring({
    frame: steppedLocal,
    fps,
    config: { damping: 14, stiffness: 210, mass: 0.7 },
  });
  const popScale = interpolate(spr, [0, 1], [0.76, 1.0]);
  const slideY = interpolate(spr, [0, 1], [32, 0]);
  const alpha = interpolate(local, [0, 3], [0, 1], { extrapolateRight: "clamp" });

  // Gentle 4fps hand-placed micro-wobble
  const wobbleAmp = item.wobbleDeg ?? 0.85;
  const jx = (random(`${item.id}-x-${step}`) - 0.5) * 4.5;
  const jy = (random(`${item.id}-y-${step}`) - 0.5) * 4.5;
  const jr = (random(`${item.id}-r-${step}`) - 0.5) * 2 * wobbleAmp;

  const baseRot = item.rotate ?? 0;
  const flip = item.flipX ? -1 : 1;

  return (
    <div
      style={{
        position: "absolute",
        left: item.x,
        top: item.y,
        width: item.size,
        height: item.size,
        zIndex: item.zIndex ?? 5,
        opacity: alpha,
        transform: `translate(-50%, -50%) translate(${jx}px, ${jy + slideY}px) rotate(${baseRot + jr}deg) scale(${popScale * flip}, ${popScale})`,
        filter: "drop-shadow(10px 14px 16px rgba(10, 10, 12, 0.34))",
        pointerEvents: "none",
      }}
    >
      <Img
        src={staticFile(item.src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />
    </div>
  );
};

/**
 * Rough organic paintbrush highlighter stroke behind bold serif/sans words.
 */
export const BrushSplash: React.FC<{
  color?: string;
  rotate?: number;
  widthPct?: number;
  heightPct?: number;
  progress?: number;
}> = ({ color = T.yellow, rotate = -1.6, widthPct = 112, heightPct = 114, progress = 1 }) => {
  const p = Math.min(1, Math.max(0, progress));
  return (
    <svg
      viewBox="0 0 400 110"
      preserveAspectRatio="none"
      style={{
        position: "absolute",
        left: `${(100 - widthPct) / 2}%`,
        top: `${(100 - heightPct) / 2}%`,
        width: `${widthPct}%`,
        height: `${heightPct}%`,
        transform: `rotate(${rotate}deg) scaleX(${p})`,
        transformOrigin: "left center",
        pointerEvents: "none",
        zIndex: 0,
      }}
    >
      <path
        d="M 10 24 Q 90 12, 195 16 T 390 18 L 396 44 Q 382 62, 392 88 Q 290 96, 185 94 T 6 86 Q 16 58, 8 32 Z"
        fill={color}
      />
    </svg>
  );
};

/**
 * Hand-drawn red/black zigzag doodle (subtle 4fps jitter).
 */
export const DoodleZigzag: React.FC<{
  color?: string;
  width?: number;
  style?: React.CSSProperties;
}> = ({ color = T.red, width = 190, style }) => {
  const step = useStep(4);
  const jr = (random(`zig-${step}`) - 0.5) * 1.8;
  return (
    <svg
      width={width}
      height={width * 0.26}
      viewBox="0 0 220 60"
      style={{
        position: "absolute",
        transform: `rotate(${jr}deg)`,
        pointerEvents: "none",
        ...style,
      }}
    >
      <polyline
        points="8,44 38,14 68,46 98,12 128,46 158,14 188,44 212,20"
        fill="none"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const DoodleCircle: React.FC<{
  color?: string;
  size?: number;
  style?: React.CSSProperties;
}> = ({ color = T.yellow, size = 180, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 180 180"
    style={{ position: "absolute", pointerEvents: "none", ...style }}
  >
    <path
      d="M 92 14 C 142 12, 170 50, 166 96 C 162 142, 124 168, 78 164 C 32 160, 12 122, 18 76 C 24 34, 58 18, 108 20"
      fill="none"
      stroke={color}
      strokeWidth="5"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Vintage torn newsprint strip.
 * Note: drop-shadow sits on the outer wrapper so `clipPath` does not clip the shadow!
 */
export const NewsprintStrip: React.FC<{
  seed: string;
  width: number;
  height: number;
  rotate?: number;
  style?: React.CSSProperties;
}> = ({ seed, width, height, rotate = -4, style }) => {
  return (
    <div
      style={{
        position: "absolute",
        width,
        height,
        transform: `rotate(${rotate}deg)`,
        filter: "drop-shadow(6px 10px 14px rgba(10,10,12,0.22))",
        pointerEvents: "none",
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#E4DDD0",
          clipPath: tornClip(seed, 2.8, 22),
          padding: "14px 18px",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontFamily: T.fonts.serif,
            fontSize: 12.5,
            lineHeight: 1.55,
            color: "rgba(16,16,18,0.44)",
            columnCount: 2,
            columnGap: 14,
            textAlign: "justify",
          }}
        >
          SPECIAL REPORT · MARKET BRIEF · DAILY EDITION · CONSUMERS PAY FOR ATMOSPHERE,
          REAL ESTATE, AND LABOR RATHER THAN RAW COMMODITIES ALONE. URBAN RETAIL RENTALS
          HAVE STEADILY OUTPACED BEAN WHOLESALE INDEXES OVER THE PAST DECADE. COFFEE ECONOMY
          BREAKDOWN SHOWS FIXED OVERHEAD DOMINATING EVERY CUP SOLD ON MAIN STREET.
        </div>
      </div>
    </div>
  );
};

/**
 * Clean Vox editorial subtitle bar with smart tail-hold and crisp highlight markers.
 */
export const CollageSubtitleLayer: React.FC<{ subtitles: SubtitleCue[] }> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  let active: SubtitleCue | null = null;
  let heldEnd = 0;

  for (let i = 0; i < subtitles.length; i++) {
    const cue = subtitles[i];
    const next = subtitles[i + 1];
    const gap = next ? next.startSec - cue.endSec : 99;
    const end = next && gap <= 1.2 ? Math.max(cue.endSec, next.startSec - 0.03) : cue.endSec + 0.4;
    if (nowSec >= cue.startSec && nowSec <= end) {
      active = cue;
      heldEnd = end;
      break;
    }
  }
  if (!active) return null;

  const alpha = Math.min(
    interpolate(nowSec, [active.startSec, active.startSec + 0.08], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
    interpolate(nowSec, [heldEnd - 0.08, heldEnd], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  const renderText = (text: string, highlights?: string[]) => {
    if (!highlights?.length) return text;
    const escaped = highlights.filter(Boolean).map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!escaped.length) return text;
    return text.split(new RegExp(`(${escaped.join("|")})`, "g")).map((part, i) =>
      highlights.includes(part) ? (
        <span
          key={i}
          style={{
            backgroundColor: T.yellow,
            color: T.ink,
            fontWeight: 800,
            padding: "0 8px",
            margin: "0 1px",
          }}
        >
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 34,
        pointerEvents: "none",
        zIndex: 60,
      }}
    >
      <div
        style={{
          opacity: alpha,
          backgroundColor: "rgba(17, 18, 20, 0.92)",
          color: T.white,
          borderLeft: `6px solid ${T.yellow}`,
          boxShadow: "0 10px 28px rgba(0, 0, 0, 0.38)",
          fontFamily: T.fonts.sans,
          fontSize: 40,
          fontWeight: 700,
          lineHeight: 1.38,
          letterSpacing: "-0.02em",
          padding: "11px 28px",
          maxWidth: 1620,
          textAlign: "center",
        }}
      >
        {renderText(active.text, active.highlights)}
      </div>
    </AbsoluteFill>
  );
};
