import type { KineticTypoSkinId, KineticTypoTheme } from "./types";

export const KINETIC_TYPO_THEMES: Record<KineticTypoSkinId, KineticTypoTheme> = {
  "swiss-obsidian": {
    id: "swiss-obsidian",
    name: "Swiss Obsidian",
    bg: "#090A0E",
    bgAlt: "#F2ECE0",
    ink: "#F2ECE0",
    inkAlt: "#0D0E12",
    muted: "#8C939E",
    accent: "#E63946",
    accentInk: "#F7F4EC",
    gridLine: "rgba(242, 236, 224, 0.065)",
    ruleLine: "rgba(242, 236, 224, 0.24)",
  },
  "editorial-cream": {
    id: "editorial-cream",
    name: "Editorial Cream",
    bg: "#F3EFE6",
    bgAlt: "#121316",
    ink: "#121316",
    inkAlt: "#F3EFE6",
    muted: "#6B675E",
    accent: "#D62828",
    accentInk: "#F7F4EC",
    gridLine: "rgba(18, 19, 22, 0.065)",
    ruleLine: "rgba(18, 19, 22, 0.22)",
  },
  "signal-yellow": {
    id: "signal-yellow",
    name: "Signal Yellow",
    bg: "#0A0A0C",
    bgAlt: "#FFC21A",
    ink: "#F6F3EC",
    inkAlt: "#0A0A0C",
    muted: "#94969E",
    accent: "#FFC21A",
    accentInk: "#0A0A0C",
    gridLine: "rgba(255, 194, 26, 0.075)",
    ruleLine: "rgba(255, 194, 26, 0.28)",
  },
  "emerald-noir": {
    id: "emerald-noir",
    name: "Emerald Noir",
    bg: "#071511",
    bgAlt: "#EFEAE0",
    ink: "#F2ECE0",
    inkAlt: "#081713",
    muted: "#7D9B90",
    accent: "#E4B45A",
    accentInk: "#081713",
    gridLine: "rgba(228, 180, 90, 0.07)",
    ruleLine: "rgba(242, 236, 224, 0.24)",
  },
};

export const getKineticTypoTheme = (skin: KineticTypoSkinId = "swiss-obsidian"): KineticTypoTheme =>
  KINETIC_TYPO_THEMES[skin] ?? KINETIC_TYPO_THEMES["swiss-obsidian"];

