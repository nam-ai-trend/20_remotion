/**
 * Exact Color Palette & Typography Lock for `comic-history` (lemo-opuscar STYLE.md)
 *
 * Rules:
 * - Zero translucency for patches, speech bubbles, tags, and caption cards.
 * - Accent red (#C8463A) is strictly reserved for scissors handles & localized emphasis text in speech bubbles.
 * - Numbers and years MUST use Old Standard TT (lining figures) rather than IM Fell English old-style figures.
 * - Map place names have NO outline, glow, or drop shadow.
 */

export const COMIC_PALETTE = {
  paper: "#F1E8D2",
  paperBack: "#FAF5E8",
  ink: "#2B2219",
  sea: "#A6CCD3",
  // Side A (e.g. Britain / France) — patch is one step deeper than printed map fill
  sideA: "#6E93D6",
  sideAPatch: "#5A80CC",
  // Side B (e.g. Qing / Germany) — patch is one step lighter than printed map fill
  sideB: "#5D6672",
  sideBPatch: "#7A8390",
  // Optional warm brick/crimson imperial coat & patch
  sideCrimson: "#B84C3E",
  sideCrimsonPatch: "#A33E31",
  // Low-saturation neighbour print fills (never compete with protagonists)
  neighborSand: "#E2B85A",
  neighborSage: "#8DB56F",
  neighborBrick: "#D9705F",
  // Strict accent red (scissors handles & speech bubble localized shout)
  accentRed: "#C8463A",
  // Brass split pins at every puppet joint
  brassPin: "#D9B158",
  brassPinRim: "#7A5B1F",
  // Pale yellow narration caption card
  captionCard: "#F5E9C4",
  // Warm grey textured table visible on pullback
  tableSurface: "#7B6A57",
  // Dark/serious panel grading (drops saturation & value rather than introducing new colors)
  darkOverlay: "rgba(22, 26, 32, 0.56)",
  darkPatch: "#434952",
  darkHand: "#2F343B",
} as const;

export const COMIC_FONTS = {
  placeName: '"IM Fell English SC", "Noto Serif KR", Georgia, serif',
  smallPrint: '"IM Fell English", "Noto Serif KR", Georgia, serif',
  liningNum: '"Old Standard TT", Georgia, serif',
  shoutEn: '"Lilita One", Impact, sans-serif',
  shoutKr: '"Jua", "Black Han Sans", "Apple SD Gothic Neo", sans-serif',
  captionKr: '"Noto Serif KR", "Apple SD Gothic Neo", serif',
  captionEn: '"IM Fell English", Georgia, serif',
} as const;

export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=IM+Fell+English+SC&family=IM+Fell+English:ital@0;1&family=Jua&family=Lilita+One&family=Noto+Serif+KR:wght@500;700&family=Old+Standard+TT:wght@400;700&display=swap";

