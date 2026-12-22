export const VIDEO_SPEC = {
  width: 1920,
  height: 1080,
  fps: 30,
  maxDeadFrameSec: 5.0,
  targetBeatMinSec: 2.0,
  targetBeatMaxSec: 4.0,
} as const;

export const DOCU_PALETTE = {
  bgDeep: "#0D1016",
  bgSurface: "#151A24",
  bgPaper: "#F3EFE6",
  inkPrimary: "#F4F1EA",
  inkMuted: "#A4ADBC",
  inkDark: "#1B1D22",
  accentAmber: "#E5A93B",
  accentCrimson: "#D9433B",
  accentCyan: "#4CC3D9",
  accentIvory: "#F7F3E8",
  gridLine: "rgba(244, 241, 234, 0.12)",
  borderSubtle: "rgba(244, 241, 234, 0.22)",
} as const;

export const TYPOGRAPHY = {
  sans: '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", -apple-system, sans-serif',
  serif: '"Noto Serif KR", "AppleMyungjo", Georgia, serif',
  mono: '"JetBrains Mono", "SFMono-Regular", Menlo, monospace',
} as const;

