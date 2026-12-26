import type { BaseEpisodeInput } from "../../core/contract";

export type CollageBgTone = "cream" | "green" | "charcoal";
export type PopColor = "yellow" | "orange" | "red" | "blue" | "lime";

export interface CutoutPlacement {
  id: string;
  src: string;
  /** Center X/Y in pixels on 1920x1080 */
  x: number;
  y: number;
  size: number;
  rotate?: number;
  delayFrames?: number;
  flipX?: boolean;
  zIndex?: number;
  wobbleDeg?: number;
}

export interface CollageHeroScene {
  id: string;
  type: "collage_hero";
  durationSec: number;
  bg: CollageBgTone;
  circleColor: PopColor;
  circlePos?: { x: number; y: number; size: number };
  kicker?: string;
  titleBrush: string;
  titleSub?: string;
  titleBig?: string;
  cutouts: CutoutPlacement[];
  showDoodles?: boolean;
  source?: string;
}

export interface CollageBoardScene {
  id: string;
  type: "collage_board";
  durationSec: number;
  bg: CollageBgTone;
  accent: PopColor;
  headline: string;
  highlightText: string;
  bodyText: string;
  bigStickerValue: string;
  bigStickerLabel: string;
  cutouts: CutoutPlacement[];
  source?: string;
}

export interface CollageSplitScene {
  id: string;
  type: "collage_split";
  durationSec: number;
  leftBg: CollageBgTone;
  rightBg: CollageBgTone;
  leftAccent: PopColor;
  rightAccent: PopColor;
  leftTag: string;
  leftValue: string;
  leftLabel: string;
  rightTag: string;
  rightValue: string;
  rightLabel: string;
  leftCutout: CutoutPlacement;
  rightCutout: CutoutPlacement;
  extraCutouts?: CutoutPlacement[];
  centerStamp?: string;
  source?: string;
}

export interface CollageBarItem {
  label: string;
  value: number;
  display: string;
  percent: number;
  color: PopColor | "charcoal" | "cream";
  iconSrc?: string;
}

export interface CollageChartScene {
  id: string;
  type: "collage_chart";
  durationSec: number;
  bg: CollageBgTone;
  title: string;
  kicker: string;
  maxValue: number;
  items: CollageBarItem[];
  stickerValue: string;
  stickerLabel: string;
  stickerColor: PopColor;
  cutouts?: CutoutPlacement[];
  source?: string;
}

export interface DioramaLayer {
  id: string;
  src: string;
  /** Optional center X/Y in pixels on 1920x1080 (defaults to full-frame 960,540) */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  delayFrames?: number;
  /** 12fps paper flutter intensity (0 = static, 1 = subtle, 2 = lively) */
  flutter?: number;
  /** 2.5D parallax multiplier relative to camera drift */
  parallax?: number;
  zIndex?: number;
  rotate?: number;
}

export interface DioramaPinNote {
  kicker?: string;
  title: string;
  corner?: "top-right" | "top-left";
  rotate?: number;
  delayFrames?: number;
}

export interface DioramaAccent {
  kind: "lightning" | "burst" | "arrow";
  x: number;
  y: number;
  size?: number;
  color?: PopColor;
  rotate?: number;
  delayFrames?: number;
}

export interface CollageDioramaScene {
  id: string;
  type: "collage_diorama";
  durationSec: number;
  /** Full-frame 16:9 handcrafted paper-cutout diorama image (fallback / poster) */
  bgSrc: string;
  /** 16:9 animated stop-motion video clip (Flow i2v, mandatory for 100% of diorama scenes) */
  bgVideoSrc?: string;
  /** Optional clip length in seconds for seamless looping when scene > clip (default 7.8) */
  bgVideoDurationSec?: number;
  /** Optional playback rate for bgVideoSrc (default 1) */
  bgVideoPlaybackRate?: number;
  /** Optional start offset in seconds for bgVideoSrc (default 0) */
  bgVideoStartFromSec?: number;
  /** Optional separated foreground cutout layers for 2.5D stop-motion flutter */
  fgLayers?: DioramaLayer[];
  /** Optional single small pinned torn-paper note (no giant PPT cards!) */
  pinNote?: DioramaPinNote;
  /** Optional reusable scrapbook kit SVG accents (0-2 recommended) */
  accents?: DioramaAccent[];
  /** Subtle 12fps camera pan direction in pixels */
  panX?: number;
  panY?: number;
  /** Zoom factor over the scene (default 1.04) */
  zoomTo?: number;
  /** Use layered paper stack transition (default true) */
  stackTransition?: boolean;
  source?: string;
}

export type VoxCollageScene =
  | CollageHeroScene
  | CollageBoardScene
  | CollageSplitScene
  | CollageChartScene
  | CollageDioramaScene;

export interface VoxCollageEpisode extends BaseEpisodeInput<VoxCollageScene> {
  /** If true, omit narration track and tell the story purely via visuals, subtitles, BGM & SFX */
  silentNarrative?: boolean;
  /** Show top-left minimal scene badge like "Scene 1" */
  showSceneBadge?: boolean;
}

