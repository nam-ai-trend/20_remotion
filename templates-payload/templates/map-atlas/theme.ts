import type { DataRole, MapAtlasSkinId, MapAtlasTheme } from "./types";

export const MAP_ATLAS_THEMES: Record<MapAtlasSkinId, MapAtlasTheme> = {
  /**
   * 1. Obsidian × Champagne Gold (Default — v3 Editorial Minimal)
   * Deep filmic obsidian-navy bathymetry, warm dark-graded satellite relief,
   * restrained champagne gold (#E4B45A) & muted crimson (#D9534F), warm cream ink (#F2ECE0).
   */
  "obsidian-gold": {
    id: "obsidian-gold",
    name: "Obsidian Gold",
    spaceBg: "#05070B",
    fog: "#1A222C",
    atmosphere: "#7C9BC4",
    dissolveFlashRgb: [236, 218, 182],

    seaDeep: "#0A1522",
    seaMid: "#102436",
    seaShallow: "#1F4F57",
    coastRim: "#6E8E96",

    landLow: "#262520",
    landMid: "#473F33",
    landPeak: "#8A7A62",
    satColorMix: 0.78,
    contourLand: "#A89878",
    contourSea: "#3B6275",
    graticule: "#41546B",

    primaryGlow: "#E8A63C",
    primaryCore: "#FFE4A8",
    primaryHex: "#E4B45A",

    secondaryGlow: "#3BA8B8",
    secondaryCore: "#AEEBF2",
    secondaryHex: "#62C2CF",

    alertGlow: "#D4483B",
    alertCore: "#FFB0A6",
    alertHex: "#E06358",

    traffic: "#F4E8D1",
    ruler: "#F2ECE0",
    casing: "#0C0E12",

    textPrimary: "#F2ECE0",
    textMuted: "#A8B0BA",
    textSea: "#B6D2E0",
    textLand: "#DDD4C4",

    subtitleBg: "rgba(6, 9, 14, 0.0)",
    subtitleBorder: "rgba(228, 180, 90, 0.0)",
    subtitleText: "#F2ECE0",
    subtitleHighlight: "#E4B45A",

    bloomStrength: 0.28,
    bloomThreshold: 0.90,
    bloomRadius: 0.44,
    exposure: 1.14,
  },

  /**
   * 2. Midnight Indigo × Copper & Ice Cyan
   */
  "midnight-copper": {
    id: "midnight-copper",
    name: "Midnight Copper",
    spaceBg: "#050710",
    fog: "#182036",
    atmosphere: "#8098D4",
    dissolveFlashRgb: [238, 192, 162],

    seaDeep: "#091124",
    seaMid: "#112142",
    seaShallow: "#214466",
    coastRim: "#6D8EB0",

    landLow: "#262128",
    landMid: "#4A3A3A",
    landPeak: "#8C6F60",
    satColorMix: 0.72,
    contourLand: "#A88472",
    contourSea: "#3E6185",
    graticule: "#41557D",

    primaryGlow: "#DE764B",
    primaryCore: "#FFD0B8",
    primaryHex: "#E68D67",

    secondaryGlow: "#38B5C2",
    secondaryCore: "#B5F4FA",
    secondaryHex: "#66CED9",

    alertGlow: "#CF3E57",
    alertCore: "#FFACB9",
    alertHex: "#E06378",

    traffic: "#F7E9DB",
    ruler: "#F2ECE6",
    casing: "#0A0C14",

    textPrimary: "#F4EFEA",
    textMuted: "#A8B2C4",
    textSea: "#B4CCE3",
    textLand: "#DED1C8",

    subtitleBg: "rgba(0,0,0,0)",
    subtitleBorder: "rgba(0,0,0,0)",
    subtitleText: "#F4EFEA",
    subtitleHighlight: "#E68D67",

    bloomStrength: 0.28,
    bloomThreshold: 0.90,
    bloomRadius: 0.44,
    exposure: 1.15,
  },

  /**
   * 3. Abyssal Emerald × Warm Gold
   */
  "abyssal-emerald": {
    id: "abyssal-emerald",
    name: "Abyssal Emerald",
    spaceBg: "#040807",
    fog: "#142420",
    atmosphere: "#62A894",
    dissolveFlashRgb: [164, 224, 200],

    seaDeep: "#071210",
    seaMid: "#0E2420",
    seaShallow: "#1C4A42",
    coastRim: "#5E9489",

    landLow: "#1F2623",
    landMid: "#36453E",
    landPeak: "#677D72",
    satColorMix: 0.66,
    contourLand: "#7A9E90",
    contourSea: "#2E6156",
    graticule: "#33544C",

    primaryGlow: "#28B580",
    primaryCore: "#B0F7DC",
    primaryHex: "#48C998",

    secondaryGlow: "#DBA02A",
    secondaryCore: "#FFE49E",
    secondaryHex: "#E6B44E",

    alertGlow: "#D44D4A",
    alertCore: "#FFB0AD",
    alertHex: "#E36D6A",

    traffic: "#E6F7F0",
    ruler: "#ECF5F1",
    casing: "#070C0B",

    textPrimary: "#EEF5F2",
    textMuted: "#9DB5AC",
    textSea: "#9EC9BF",
    textLand: "#CCDAD4",

    subtitleBg: "rgba(0,0,0,0)",
    subtitleBorder: "rgba(0,0,0,0)",
    subtitleText: "#EEF5F2",
    subtitleHighlight: "#48C998",

    bloomStrength: 0.28,
    bloomThreshold: 0.90,
    bloomRadius: 0.44,
    exposure: 1.14,
  },

  /**
   * 4. Noir Crimson × Warm Ivory
   */
  "noir-crimson": {
    id: "noir-crimson",
    name: "Noir Crimson",
    spaceBg: "#060608",
    fog: "#1B1D22",
    atmosphere: "#969CA8",
    dissolveFlashRgb: [228, 148, 152],

    seaDeep: "#0B0C10",
    seaMid: "#14161C",
    seaShallow: "#242830",
    coastRim: "#6D727E",

    landLow: "#24252A",
    landMid: "#3E4148",
    landPeak: "#747782",
    satColorMix: 0.34,
    contourLand: "#8E9099",
    contourSea: "#404550",
    graticule: "#444852",

    primaryGlow: "#CC3340",
    primaryCore: "#FFA8AF",
    primaryHex: "#DB525E",

    secondaryGlow: "#CFC6B4",
    secondaryCore: "#F7F3EA",
    secondaryHex: "#E8E1D3",

    alertGlow: "#E89A2C",
    alertCore: "#FFE0A8",
    alertHex: "#F0B04E",

    traffic: "#F5F5F7",
    ruler: "#EDE8DD",
    casing: "#070709",

    textPrimary: "#F2F0EC",
    textMuted: "#A5A8B3",
    textSea: "#B0B5C0",
    textLand: "#D5D4D0",

    subtitleBg: "rgba(0,0,0,0)",
    subtitleBorder: "rgba(0,0,0,0)",
    subtitleText: "#F2F0EC",
    subtitleHighlight: "#DB525E",

    bloomStrength: 0.28,
    bloomThreshold: 0.90,
    bloomRadius: 0.42,
    exposure: 1.12,
  },
};

export const getMapAtlasTheme = (skin: MapAtlasSkinId = "obsidian-gold"): MapAtlasTheme =>
  MAP_ATLAS_THEMES[skin] ?? MAP_ATLAS_THEMES["obsidian-gold"];

export const getRoleColors = (
  theme: MapAtlasTheme,
  role: DataRole
): { glow: string; core: string; hex: string } => {
  if (role === "secondary") {
    return { glow: theme.secondaryGlow, core: theme.secondaryCore, hex: theme.secondaryHex };
  }
  if (role === "alert") {
    return { glow: theme.alertGlow, core: theme.alertCore, hex: theme.alertHex };
  }
  return { glow: theme.primaryGlow, core: theme.primaryCore, hex: theme.primaryHex };
};
