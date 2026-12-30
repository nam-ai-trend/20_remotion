import React from "react";
import { interpolate, spring } from "remotion";
import { TYPOGRAPHY } from "../theme";
import type { SubtitleCard } from "../types";

/**
 * Station 01 Dark Journalism + Physical Stage Color Lock
 * - Single main accent: Honey Gold (#FFC21A)
 * - Warning / drop only: Signal Red (#FF4A3D)
 * - 0px border-radius sharp editorial framing
 */
export const KINETIC_PALETTE = {
  bg: "#0A0C10",
  panel: "#12151C",
  panelDark: "#0D1016",
  border: "rgba(244, 241, 234, 0.18)",
  borderStrong: "rgba(244, 241, 234, 0.34)",
  ink: "#F5F2EA",
  muted: "#8B929E",
  accent: "#FFC21A",
  accentDark: "#0E0E0C",
  alert: "#FF4A3D",
  glassBorder: "rgba(255, 194, 26, 0.55)",
} as const;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

const FLAP_POOL = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ%−.·월화수목금폭락위기은행";

/**
 * Mechanical Split-Flap (Solari Board) Row
 * Inspired by physical departure/ticker boards: each character flips rapidly
 * through mechanical glyphs with a center split hinge before locking in.
 */
export const SplitFlapRow: React.FC<{
  text: string;
  frame: number;
  startFrame: number;
  cellWidth?: number;
  cellHeight?: number;
  fontSize?: number;
  accentIndices?: number[];
  alertIndices?: number[];
}> = ({
  text,
  frame,
  startFrame,
  cellWidth = 58,
  cellHeight = 76,
  fontSize = 44,
  accentIndices = [],
  alertIndices = [],
}) => {
  const chars = Array.from(text);

  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      {chars.map((targetChar, i) => {
        const charStart = startFrame + i * 2;
        const flipDuration = 12;
        const local = frame - charStart;
        const locked = local >= flipDuration;
        const active = local >= 0;

        let displayChar = " ";
        let flipAngle = 0;
        if (active) {
          if (locked || targetChar === " ") {
            displayChar = targetChar;
            flipAngle = 0;
          } else {
            const step = Math.floor(local / 2);
            const idx = (i * 7 + step * 5 + targetChar.charCodeAt(0)) % FLAP_POOL.length;
            displayChar = FLAP_POOL[idx];
            flipAngle = ((local % 2) / 2) * 28;
          }
        }

        const isAlert = alertIndices.includes(i);
        const isAccent = accentIndices.includes(i);
        const fgColor = isAlert
          ? KINETIC_PALETTE.alert
          : isAccent
          ? KINETIC_PALETTE.accent
          : KINETIC_PALETTE.ink;

        if (targetChar === " ") {
          return <div key={i} style={{ width: Math.round(cellWidth * 0.42), height: cellHeight }} />;
        }

        return (
          <div
            key={i}
            style={{
              position: "relative",
              width: cellWidth,
              height: cellHeight,
              background: "linear-gradient(180deg, #1A1E27 0%, #12151C 49%, #0D1015 51%, #171B24 100%)",
              border: `1px solid ${locked && (isAlert || isAccent) ? fgColor : "rgba(255,255,255,0.16)"}`,
              boxShadow: "0 8px 18px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              transform: `perspective(400px) rotateX(${flipAngle}deg)`,
            }}
          >
            <span
              style={{
                fontFamily: TYPOGRAPHY.mono,
                fontSize,
                fontWeight: 800,
                color: fgColor,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
                textShadow: isAlert || isAccent ? `0 0 16px ${fgColor}55` : "none",
              }}
            >
              {displayChar}
            </span>
            {/* Mechanical center split hinge */}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                height: 2,
                background: "rgba(0,0,0,0.78)",
                boxShadow: "0 1px 0 rgba(255,255,255,0.08)",
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/**
 * Left-to-right keyword highlight block (caption-news style)
 */
export const KeywordBlock: React.FC<{
  children: React.ReactNode;
  progress: number;
  color?: string;
  textColor?: string;
  padding?: string;
}> = ({
  children,
  progress,
  color = KINETIC_PALETTE.accent,
  textColor = KINETIC_PALETTE.accentDark,
  padding = "4px 14px",
}) => {
  const p = easeOutCubic(progress);
  return (
    <span style={{ position: "relative", display: "inline-block", padding }}>
      <span
        style={{
          position: "absolute",
          inset: 0,
          background: color,
          transformOrigin: "left center",
          transform: `scaleX(${p})`,
        }}
      />
      <span style={{ position: "relative", color: p > 0.65 ? textColor : KINETIC_PALETTE.ink }}>
        {children}
      </span>
    </span>
  );
};

/**
 * Sharp-cornered corner bracket overlay (for freeze-frame / evidence focus)
 */
export const CornerBrackets: React.FC<{
  color?: string;
  size?: number;
  thickness?: number;
  opacity?: number;
}> = ({ color = KINETIC_PALETTE.accent, size = 22, thickness = 3, opacity = 1 }) => {
  const base: React.CSSProperties = {
    position: "absolute",
    width: size,
    height: size,
    opacity,
    pointerEvents: "none",
  };
  return (
    <>
      <div style={{ ...base, top: -2, left: -2, borderTop: `${thickness}px solid ${color}`, borderLeft: `${thickness}px solid ${color}` }} />
      <div style={{ ...base, top: -2, right: -2, borderTop: `${thickness}px solid ${color}`, borderRight: `${thickness}px solid ${color}` }} />
      <div style={{ ...base, bottom: -2, left: -2, borderBottom: `${thickness}px solid ${color}`, borderLeft: `${thickness}px solid ${color}` }} />
      <div style={{ ...base, bottom: -2, right: -2, borderBottom: `${thickness}px solid ${color}`, borderRight: `${thickness}px solid ${color}` }} />
    </>
  );
};

/**
 * Integrated Station 01 Editorial Subtitle Layer
 * - 0px border-radius, crisp left accent bar, inline keyword highlight
 */
const HIGHLIGHT_KEYWORDS = [
  "1929년 10월",
  "이틀 연속",
  "약 13퍼센트",
  "약 12퍼센트",
  "381포인트",
  "여섯 배",
  "검은 월요일",
  "검은 화요일",
  "거의 절반",
  "대공황",
  "은행 위기",
  "금융 시스템",
  "준비금",
  "뉴욕 연방준비은행",
  "재할인율",
  "1,350개",
  "2,293개",
  "2,298개",
  "1,360개",
  "약 5,500개",
  "콜드웰 앤 컴퍼니",
  "영업정지",
  "영구 폐업",
  "은행 휴일",
  "긴급은행법",
  "에프디아이씨",
  "2,500달러",
  "예금보험",
  "평범한 사람들",
  "몇 년",
  "하루 만에",
  "잃은 신뢰",
];

export const EditorialSubtitle: React.FC<{
  subtitles: SubtitleCard[];
  timeSec: number;
  fps: number;
}> = ({ subtitles, timeSec, fps }) => {
  // Smart Tail-Hold: prevents subtitles from vanishing mid-syllable due to Whisper early endSec
  // - If next subtitle arrives within 1.2s, hold seamlessly until 0.03s before next.startSec
  // - Otherwise hold +0.55s tail (clamped before next.startSec - 0.12s) for natural reading comfort
  const activeIdx = subtitles.findIndex((c, idx) => {
    const next = subtitles[idx + 1];
    const gapToNext = next ? next.startSec - c.endSec : 99;
    const effectiveEnd =
      next && gapToNext <= 1.2
        ? Math.max(c.endSec, next.startSec - 0.03)
        : Math.min(c.endSec + 0.55, next ? next.startSec - 0.12 : c.endSec + 0.55);
    return timeSec >= c.startSec && timeSec <= effectiveEnd;
  });
  if (activeIdx === -1) return null;
  const active = subtitles[activeIdx];

  const localFrame = Math.max(0, Math.round((timeSec - active.startSec) * fps));
  const slam = spring({ frame: localFrame, fps, config: { damping: 18, stiffness: 260, mass: 0.65 } });
  const wipe = clamp01(localFrame / 5);

  // Split active text by first matching keyword for clean accent highlight
  const match = HIGHLIGHT_KEYWORDS.find((kw) => active.text.includes(kw));
  let parts: React.ReactNode = active.text;
  if (match) {
    const [before, ...rest] = active.text.split(match);
    const after = rest.join(match);
    parts = (
      <>
        {before}
        <KeywordBlock progress={wipe} padding="2px 10px">
          {match}
        </KeywordBlock>
        {after}
      </>
    );
  }

  const longestLine = Math.max(
    ...active.text.split("\n").map((l) => l.trim().length),
    1
  );
  const subFontSize =
    longestLine <= 26 ? 54 : longestLine <= 34 ? 46 : 40;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 36,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 50,
      }}
    >
      <div
        style={{
          background: "rgba(10, 12, 16, 0.92)",
          borderLeft: `7px solid ${KINETIC_PALETTE.accent}`,
          borderTop: "1px solid rgba(255,255,255,0.14)",
          borderRight: "1px solid rgba(255,255,255,0.14)",
          borderBottom: "1px solid rgba(255,255,255,0.14)",
          padding: "16px 34px",
          maxWidth: "90%",
          textAlign: "center",
          transform: `translateY(${interpolate(slam, [0, 1], [14, 0])}px) scale(${interpolate(slam, [0, 1], [1.04, 1])})`,
          boxShadow: "0 16px 40px rgba(0,0,0,0.7)",
        }}
      >
        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontSize: subFontSize,
            fontWeight: 800,
            letterSpacing: "-0.025em",
            lineHeight: 1.28,
            color: KINETIC_PALETTE.ink,
            whiteSpace: "pre-line",
            wordBreak: "keep-all",
            overflowWrap: "break-word",
          }}
        >
          {parts}
        </span>
      </div>
    </div>
  );
};

