export const VOX_COLLAGE_THEME = {
  // Refined editorial print / Vox-inspired palette
  cream: "#F0EAE0",
  green: "#1E3A24",
  charcoal: "#121316",
  ink: "#111214",
  white: "#FAF7F0",
  yellow: "#FFDE17", // Classic Vox editorial yellow
  orange: "#FF5A1F",
  red: "#D92323",
  blue: "#1D4ED8",
  lime: "#C4F82A",
  /**
   * Free OFL Google Fonts bundled locally in `public/fonts/vox/`
   * mimicking Vox's signature Harriet Display (serif) + Balto (grotesque sans) pairing.
   */
  fonts: {
    display:
      '"VoxSpaceGrotesk", "VoxNotoSansKR", "VoxIBMPlexSansKR", -apple-system, sans-serif',
    serif:
      '"VoxPlayfair", "VoxNotoSerifKR", Georgia, serif',
    sans:
      '"VoxIBMPlexSansKR", "VoxNotoSansKR", -apple-system, sans-serif',
    mono:
      '"VoxIBMPlexMono", "SFMono-Regular", Menlo, monospace',
  },
} as const;
