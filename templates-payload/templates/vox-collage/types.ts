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

export type DioramaEnterStyle =
  | "pop"
  | "pop-overshoot"
  | "slap"
  | "stamp-drop"
  | "slide-up"
  | "slide-left"
  | "slide-right"
  | "drop"
  | "fade";
export type DioramaLoopMotion =
  | "none"
  | "bob"
  | "sway"
  | "walk"
  | "pulse"
  | "shake"
  | "grab"
  | "breathe-act"
  | "drawer-pop"
  | "flicker";
export type DioramaMoveEasing = "cubic" | "overshoot" | "snap-anticipation";

export interface DioramaKeyframe {
  frame: number;
  x?: number;
  y?: number;
  rotate?: number;
  scale?: number;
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
  /** Optional frame at which this layer exits (pop/fade out) */
  exitFrame?: number;
  /** Entrance animation style (default "pop") */
  enterStyle?: DioramaEnterStyle;
  /** Continuous 12fps stop-motion choreography loop (default "none") */
  motion?: DioramaLoopMotion;
  /** Motion amplitude multiplier (default 1.0) */
  motionAmp?: number;
  /** Optional frame window [motionStartFrame..motionEndFrame] during which `motion` is active; outside it holds still! */
  motionStartFrame?: number;
  motionEndFrame?: number;
  /** Optional target X/Y to travel toward in 12fps stop-motion steps */
  moveToX?: number;
  moveToY?: number;
  moveStartFrame?: number;
  moveDurationFrames?: number;
  /** Optional parabolic arc peak height in px (positive = arches upward) during moveToX/Y travel */
  moveArcHeightPx?: number;
  /** Easing profile for moveToX/Y and rotateTo (default "overshoot" for tactile stop-motion craft) */
  moveEasing?: DioramaMoveEasing;
  /** Multi-stage stop-motion keyframes for real acting (e.g. reach -> grab -> yank away) */
  keyframes?: DioramaKeyframe[];
  /** Optional target rotation in degrees (e.g. balance scale tilt, arm wave) */
  rotateTo?: number;
  rotateStartFrame?: number;
  rotateDurationFrames?: number;
  /** Optional transform-origin (e.g. "50% 80%" for standing puppet or "50% 50%" for scale beam) */
  origin?: string;
  /** Normalized 3D pivot offset [ox, oy] in [-0.5..0.5] (e.g. [0, -0.48] = feet pivot, [-0.45, 0] = shoulder/arm pivot) */
  pivotOffset?: [number, number];
  /** Stop-motion cadence in fps (12 = standard craft, 6 = punchy hold/snap) */
  stepFps?: 6 | 12;
  /** Squash & stretch intensity on entrance, walk, and keyframe hits (default 0.08) */
  squashAmp?: number;
  /** Horizontal mirror */
  flipX?: boolean;
  /** Drop shadow depth (default "deep") */
  shadow?: "soft" | "deep" | "none";
  /** 12fps paper flutter intensity (0 = static, 1 = subtle, 2 = lively) */
  flutter?: number;
  /** 2.5D parallax multiplier relative to camera drift */
  parallax?: number;
  zIndex?: number;
  rotate?: number;
  /** Optional 3D depth in world units when scene uses `use3dStage: true` (-2 = back wall, 0 = stage center, +1.5 = foreground) */
  z3d?: number;
  /** Optional 3D perspective tilt in degrees (X/Y axis) */
  tiltXDeg?: number;
  tiltYDeg?: number;
  /** Optional 3D Y-axis hinge reveal (vault door, drawer, book cover, iron gate opening/closing around pivotOffset) */
  hingeYFromDeg?: number;
  hingeYToDeg?: number;
  hingeStartFrame?: number;
  hingeDurationFrames?: number;
}

export interface DioramaScaleRig {
  /** Stationary central cardboard pillar & base PNG */
  baseSrc: string;
  /** Pivoting horizontal cardboard beam PNG */
  beamSrc: string;
  /** Hanging scale pan PNG (reused on both left & right sides) */
  panSrc: string;
  /** Center X/Y in 1920x1080 pixels */
  x?: number;
  y?: number;
  z3d?: number;
  /** Total distance between left & right pan attachment points in px (default 640) */
  armSpanPx?: number;
  /** Fulcrum height offset above center in px (default 215) */
  fulcrumOffsetYPx?: number;
  /** Overall uniform scale multiplier for the scale structure (default 1.0) */
  scale?: number;
  fromDeg?: number;
  toDeg?: number;
  tiltStartFrame?: number;
  tiltDurationFrames?: number;
  /** Cutout props resting inside the left pan (local x/y offset in px) */
  leftItems?: DioramaLayer[];
  /** Cutout props resting inside the right pan (local x/y offset in px) */
  rightItems?: DioramaLayer[];
}

/**
 * Dense clustered ground/tabletop scatter of small props that stay alive at 12fps
 * and react (hop, wobble, roll) on an optional impactFrame (e.g. when a scale thuds down).
 */
export interface DioramaScatterCluster {
  id: string;
  /** Pool of reusable cutout PNG paths to pick from deterministically */
  srcs: string[];
  /** Number of clustered pieces (e.g. 16-30) */
  count: number;
  /** Bounding box in 1920x1080 pixels: [minX, maxX] and [minY, maxY] */
  xRange: [number, number];
  yRange: [number, number];
  /** Optional Z depth range in 3D world units */
  zRange?: [number, number];
  /** Size range in pixels [minSizePx, maxSizePx] for strong large-medium-small contrast */
  sizeRange: [number, number];
  /** Optional frame when a shockwave makes all pieces hop & roll slightly */
  impactFrame?: number;
  /** Ambient 12fps live motion intensity (0 = still, 1 = lively stop-motion wiggle/roll) */
  liveAmp?: number;
  seed?: number;
}

/**
 * Deterministic 2D physics spill emitter (gravity + velocity + floor/wall bounce + friction + spin)
 * quantized to 12fps stop-motion so 30-50 coins, receipts & paper scraps cascade and pile naturally.
 */
export interface DioramaPhysicsSpill {
  id: string;
  /** Pool of reusable cutout PNG paths to emit */
  srcs: string[];
  /** Number of cascading pieces (e.g. 30-50) */
  count: number;
  /** Emission origin area in 1920x1080 pixels */
  originX: number;
  originY: number;
  spreadX?: number;
  spreadY?: number;
  /** Initial velocity range in px/sec */
  vxRange: [number, number];
  vyRange: [number, number];
  /** Gravity in px/sec^2 (default 920) */
  gravity?: number;
  /** Floor Y in px where pieces bounce and pile up (default 930) */
  floorYPx?: number;
  /** Right boundary X in px (default 1740) */
  maxXPx?: number;
  /** Size range in pixels [minSizePx, maxSizePx] */
  sizeRange: [number, number];
  /** Frame when emission begins and duration over which pieces spawn */
  startFrame?: number;
  emitDurationFrames?: number;
  /** Z depth range in 3D world units */
  zRange?: [number, number];
  seed?: number;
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

export interface DioramaStackBuildItem {
  src: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  z3d?: number;
  rotate?: number;
}

/** Sequential 1->2->3->4 rising/stacking build (cardboard bars, coin towers, buildings, gold bars) */
export interface DioramaStackBuild {
  id: string;
  items: DioramaStackBuildItem[];
  startFrame?: number;
  staggerFrames?: number;
  risePx?: number;
}

/** 12fps stop-motion parabolic transfer from A to B (cash, cards, cups, documents flowing into vault/bank) */
export interface DioramaArcTransfer {
  id: string;
  src: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  count?: number;
  sizePx?: number;
  arcHeightPx?: number;
  startFrame?: number;
  staggerFrames?: number;
  travelFrames?: number;
  z3d?: number;
  fadeOutAtEnd?: boolean;
}

/** Studio spotlight sweeping to highlight a key object on beat */
export interface DioramaSpotlightReveal {
  startFrame?: number;
  durationFrames?: number;
  fromX?: number;
  fromY?: number;
  targetX: number;
  targetY: number;
  intensity?: number;
  color?: string;
}

export interface CollageDioramaScene {
  id: string;
  type: "collage_diorama";
  durationSec: number;
  /** Shared paper/cardboard/tabletop background image (or custom scene backdrop) */
  bgSrc: string;
  /** Optional background color wash tint over bgSrc */
  bgTint?: string;
  /** Optional torn terracotta/kraft paper proscenium stage frame on left/right edges */
  stageFrame?: boolean;
  /** Optional 16:9 animated stop-motion video clip (legacy option; pure-code 3D stage is the default) */
  bgVideoSrc?: string;
  /** Optional clip length in seconds for seamless looping when scene > clip (default 7.8) */
  bgVideoDurationSec?: number;
  /** Optional playback rate for bgVideoSrc (default 1) */
  bgVideoPlaybackRate?: number;
  /** Optional start offset in seconds for bgVideoSrc (default 0) */
  bgVideoStartFromSec?: number;
  /** Reusable transparent cutout layers animated in pure Remotion 12fps stop-motion */
  fgLayers?: DioramaLayer[];
  /** Enable Three.js 3D shadow-casting miniature stage (physical studio lighting + silhouette cast shadows) */
  use3dStage?: boolean;
  /** Three.js studio lighting mood preset */
  lightingPreset?: "warm-theater" | "moody-studio" | "topdown-desk" | "night-lamp";
  /** Shadow-catching floor height in 3D world units (default -2.35) */
  floorY?: number;
  /** Shadow-catching back wall depth in 3D world units (default -1.65) */
  backWallZ?: number;
  /** Optional articulated 3D balance scale rig (stationary base + pivoting beam + level-staying pans) */
  scaleRig?: DioramaScaleRig;
  /** Optional dense ground/tabletop clusters with 12fps live motion & shockwave reaction */
  scatterClusters?: DioramaScatterCluster[];
  /** Optional deterministic 2D physics spill emitters (30-50 cascading coins, papers, receipts) */
  physicsSpills?: DioramaPhysicsSpill[];
  /** Optional sequential rising/stacking builds (bars, coins, buildings) */
  stackBuilds?: DioramaStackBuild[];
  /** Optional 12fps parabolic item transfers (money, cards, cups moving from A to B) */
  arcTransfers?: DioramaArcTransfer[];
  /** Optional sweeping studio spotlight highlight */
  spotlightReveal?: DioramaSpotlightReveal;
  /** Optional single small pinned torn-paper note (no giant PPT cards!) */
  pinNote?: DioramaPinNote;
  /** Optional reusable scrapbook kit SVG accents (0-2 recommended) */
  accents?: DioramaAccent[];
  /** Subtle camera pan direction in pixels */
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

