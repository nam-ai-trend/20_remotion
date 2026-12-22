import type { TabletSketchTheme, ThemeSkinId } from "./types";

export const TABLET_SKETCH_THEMES: Record<ThemeSkinId, TabletSketchTheme> = {
  "atelier-warm": {
    id: "atelier-warm",
    label: "Atelier Warm",
    paper: "#F7F3EC",
    paperMottle: "#EFE8DC",
    paperFiber: "#D8CEC0",
    vignette: "rgba(58, 46, 34, 0.14)",
    graphite: "#23262B",
    lightGraphite: "#9B9388",
    accent: "#D45034", // Vermilion terracotta
    accent2: "#3A6382", // Muted slate blue
    highlight: "#E9B44C", // Antique ochre gold
    subtitleBg: "rgba(250, 247, 241, 0.94)",
    subtitleBorder: "rgba(35, 38, 43, 0.14)",
    subtitleText: "#1F2227",
    subtitleAccent: "#C8462B",
    swatches: {
      green: "#7EA67B",
      greenDark: "#4B754E",
      yellow: "#E9BE52",
      yellowDark: "#C69028",
      orange: "#DF7F41",
      red: "#C94838",
      redDark: "#8F2B21",
      blue: "#5E86A3",
      blueDark: "#385B75",
      brown: "#8C684B",
      cream: "#F2DFB6",
    },
  },
  "botanical-ivory": {
    id: "botanical-ivory",
    label: "Botanical Ivory",
    paper: "#F6F4EE",
    paperMottle: "#EAE6DA",
    paperFiber: "#CFCAB9",
    vignette: "rgba(44, 38, 34, 0.13)",
    graphite: "#2C2622",
    lightGraphite: "#9C9286",
    accent: "#C87236", // Copper amber
    accent2: "#3A5F7D", // Prussian blue
    highlight: "#E5C158",
    subtitleBg: "rgba(249, 247, 242, 0.94)",
    subtitleBorder: "rgba(44, 38, 34, 0.14)",
    subtitleText: "#26201C",
    subtitleAccent: "#B35E24",
    swatches: {
      green: "#6D9473",
      greenDark: "#3F6748",
      yellow: "#E3C05B",
      yellowDark: "#B8912B",
      orange: "#D48445",
      red: "#B84A3E",
      redDark: "#7E2E26",
      blue: "#547B97",
      blueDark: "#32526B",
      brown: "#7E5E46",
      cream: "#EFE2C4",
    },
  },
  "blueprint-slate": {
    id: "blueprint-slate",
    label: "Blueprint Slate",
    paper: "#F0F3F6",
    paperMottle: "#E2E8EE",
    paperFiber: "#C2CDD8",
    vignette: "rgba(25, 38, 56, 0.14)",
    graphite: "#1E2A3A",
    lightGraphite: "#8392A4",
    accent: "#E0523C", // Signal coral
    accent2: "#2E5EA8", // Cobalt blue
    highlight: "#E2C16B",
    subtitleBg: "rgba(244, 247, 250, 0.95)",
    subtitleBorder: "rgba(30, 42, 58, 0.15)",
    subtitleText: "#182230",
    subtitleAccent: "#D0422C",
    swatches: {
      green: "#689B8B",
      greenDark: "#3D6D60",
      yellow: "#E4C05E",
      yellowDark: "#BA9330",
      orange: "#DF7F47",
      red: "#D95040",
      redDark: "#992E23",
      blue: "#4A7EC2",
      blueDark: "#2A548E",
      brown: "#7C6B5C",
      cream: "#E8DEC8",
    },
  },
};

export const getTabletSketchTheme = (skin: ThemeSkinId = "atelier-warm"): TabletSketchTheme =>
  TABLET_SKETCH_THEMES[skin] ?? TABLET_SKETCH_THEMES["atelier-warm"];

