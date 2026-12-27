import type { BaseEpisodeInput } from "../../core/contract";

export interface Vec2 {
  x: number;
  y: number;
}

export type ComicPanelKind =
  | "comic_map_panel"
  | "comic_scene_panel"
  | "comic_civilian_panel"
  | "comic_dark_panel"
  | "comic_title_panel";

export type ComicSceneBackdropPreset =
  | "parchment_study"
  | "parliament_hall"
  | "harbor_dock"
  | "factory_street"
  | "treaty_desk"
  | "battlefield_sky"
  | "civilian_facade";

export type MotionEasing = "linear" | "smooth" | "spring" | "snap";

export interface ComicPropKeyframe {
  /** Time in seconds (panel timeline) */
  t: number;
  /** Normalized 0..1 coordinates inside panel */
  x?: number;
  y?: number;
  scale?: number;
  rotationDeg?: number;
  opacity?: number;
  /** Paper height above stage in px (drives cast shadow offset & blur) */
  lift?: number;
  easing?: MotionEasing;
}

export interface ComicPropSpec {
  id: string;
  /** Flow CLI / BYOA transparent PNG path relative to public/ */
  src: string;
  tStart: number;
  tEnd?: number;
  /** Start normalized position (0..1) inside panel */
  x: number;
  y: number;
  /** Optional end normalized position for legacy slide_in / fly_across */
  toX?: number;
  toY?: number;
  scale?: number;
  rotationDeg?: number;
  enterEffect?: "drop_slap" | "slide_in" | "pop_spin" | "float_bob" | "fly_across";
  /** Storyboard-authored multi-stage motion keyframes (preferred over fixed presets) */
  keyframes?: ComicPropKeyframe[];
  /** Render in front of actors when true (default false = behind actors) */
  foreground?: boolean;
}

export interface ComicFxEvent {
  id: string;
  kind:
    | "exclaim_pop"
    | "anger_vein"
    | "sparkle_burst"
    | "stamp_slam"
    | "paper_confetti"
    | "speed_lines";
  tStart: number;
  tEnd: number;
  /** Normalized 0..1 position inside panel */
  x: number;
  y: number;
  /** Text for exclaim_pop ("!", "?!", "쾅!") or stamp_slam ("조약 체결", "거부") */
  text?: string;
  color?: string;
  scale?: number;
}

export interface MapRegionPolygon {
  id: string;
  label?: string;
  labelPos?: Vec2;
  /** Normalized 0..1 coordinates inside panel */
  points: Vec2[];
  fill: string;
  isMainland?: boolean;
  isTargetTerritory?: boolean;
}

export interface ComicMapConfig {
  regions: MapRegionPolygon[];
  /** Target territory polygon that receives scissors/patches/tears/stacks */
  targetPolygon: Vec2[];
  targetLabel?: string;
  targetLabelPos?: Vec2;
  scaleLabel?: string;
  compassPos?: Vec2;
  /** Zoom inside the map panel (e.g. 2.2 for dark close-up) */
  mapZoom?: number;
  mapFocus?: Vec2;
}

export interface PuppetPartAssets {
  headNeutral?: string;
  headAlt?: string;
  headShock?: string;
  hat?: string;
  torso?: string;
  upperArm?: string;
  forearm?: string;
  leg?: string;
}

export type PuppetExpression = "neutral" | "alt" | "shock";

export interface PuppetActorSpec {
  id: string;
  name: string;
  parts: PuppetPartAssets;
  /** Facing direction: 1 = right, -1 = left */
  facing: 1 | -1;
  /** Scale multiplier (1.0 = standard general, 0.72 = child) */
  scale?: number;
  coatColor: string;
  pantsColor: string;
  bootColor: string;
  skinColor?: string;
  /** Base standing position in panel normalized coordinates (0..1) */
  homePos: Vec2;
}

/**
 * Storyboard-authored freeform puppet pose keyframe (12fps stop-motion interpolated).
 * Lets the LLM choreograph any situation-specific acting without being locked to presets.
 */
export interface PuppetPoseKeyframe {
  /** Time in seconds */
  t: number;
  /** Normalized 0..1 standing position inside panel */
  pos?: Vec2;
  /** Upper-body lean in radians (+ = lean right, - = lean left) */
  bodyLean?: number;
  /** Head tilt in radians */
  headAngle?: number;
  /** Vertical squat/bounce offset in px (+ = down, - = jump up) */
  squatY?: number;
  /** Leg swing angles in radians */
  leftLegAngle?: number;
  rightLegAngle?: number;
  /** Normalized 0..1 panel target for front hand 2-bone IK */
  frontHand?: Vec2;
  /** Normalized 0..1 panel target for back hand 2-bone IK */
  backHand?: Vec2;
  /** Hat pop/fly offset in px & tilt in radians */
  hatOffset?: Vec2;
  hatAngle?: number;
  expression?: PuppetExpression;
  /** Whole-body tumble/fall rotation in radians */
  bodyFallAngle?: number;
  /** Carry a small colored paper patch in front hand */
  carryPatchColor?: string;
  easing?: MotionEasing;
}

export interface PuppetActionKeyframe {
  tStart: number;
  tEnd: number;
  type:
    | "idle"
    | "hop_in"
    | "hop_to"
    | "windup_slap"
    | "stamp_foot"
    | "hat_pop"
    | "tear_fling"
    | "tug_fall"
    | "hold_id_card"
    | "celebrate_stamps"
    | "hands_on_hips"
    | "cross_arms"
    | "point_declare"
    | "cheer_wave"
    | "shake_head"
    | "shock_recoil"
    | "walk_march"
    | "bow_present";
  fromPos?: Vec2;
  toPos?: Vec2;
  /** Optional target point in panel normalized coords for 2-bone IK hand */
  ikTarget?: Vec2;
  expression?: PuppetExpression;
  /** Carry a small paper patch in hand */
  carryPatchColor?: string;
}

export interface SpeechBubbleEvent {
  id: string;
  actorId: string;
  tStart: number;
  tEnd: number;
  textEn: string;
  textKr?: string;
  /** Jagged-edged card for shouts */
  jagged?: boolean;
  /** Offset from actor head in panel px */
  offset?: Vec2;
  /** Optional scale multiplier (default 1.0 = large reference-matched comic bubble) */
  fontScale?: number;
}

export interface PaperPatchAction {
  id: string;
  kind:
    | "scissors_cut"
    | "slap_patch"
    | "tear_patch"
    | "dark_hand_press"
    | "stack_patch"
    | "rubber_stamp"
    | "map_pin";
  tStart: number;
  tEnd: number;
  /** Patch fill color (must be 1 step lighter/deeper than printed map) */
  color?: string;
  label?: string;
  /** For tear_patch: target point where torn scrap is flung */
  flingTo?: Vec2;
  /** For rubber_stamp: before & after text on ID card */
  beforeText?: string;
  afterText?: string;
  /** For map_pin: normalized position on panel */
  pinPos?: Vec2;
  pinLabel?: string;
  /** Stack layer index for 2.5D thickness visualization */
  stackIndex?: number;
}

export interface YearTagSpec {
  year: string;
  tDrop: number;
  treatySlip?: {
    text: string;
    tPaste: number;
    tiltDeg?: number;
  };
}

export interface TitleCardSpec {
  tSlap: number;
  titleEn: string;
  titleKr: string;
  subtitle: string;
  years: string;
}

export interface ComicPanelSpec {
  id: string;
  kind: ComicPanelKind;
  /** Layout rectangle on the master comic page (in page pixels, e.g. 3840x2160) */
  rect: { x: number; y: number; w: number; h: number };
  tone: "light" | "dark";
  /** Time when panel becomes active (used for dark gutter shadow / reveals) */
  activeFromSec: number;
  map?: ComicMapConfig;
  /** Full-bleed topic-matched background illustration (Flow CLI / BYOA PNG/JPG relative to public/) */
  bgImageSrc?: string;
  /** Built-in 19th-century non-map paper stage backdrop preset (for comic_scene_panel) */
  sceneBackdrop?: ComicSceneBackdropPreset;
  /** Optional Flow CLI cutout building/prop for civilian panels */
  backdropProp?: {
    src: string;
    x: number;
    y: number;
    scale: number;
  };
  /** Animated paper props (documents, ships, coins, flags, newspapers, etc.) */
  props?: ComicPropSpec[];
  /** Comic 2D paper FX bursts (exclaim pops, stamp slams, confetti, speed lines, sparkles) */
  fxEvents?: ComicFxEvent[];
  actors?: PuppetActorSpec[];
  /** Legacy preset action list (optional shortcuts) */
  actions?: Record<string, PuppetActionKeyframe[]>;
  /** Storyboard-authored freeform puppet pose keyframes per actorId (preferred) */
  poseKeyframes?: Record<string, PuppetPoseKeyframe[]>;
  speechBubbles?: SpeechBubbleEvent[];
  paperActions?: PaperPatchAction[];
  yearTag?: YearTagSpec;
  titleCard?: TitleCardSpec;
  /** Base layers already present on the target territory when this panel opens */
  initialStackColors?: string[];
}

export interface CameraKeyframe {
  tSec: number;
  /** Focus point in comic-page pixels */
  cx: number;
  cy: number;
  /** 1.0 = wide panel fills screen; 0.65 = full page reveal; 1.85 = tabletop closeup */
  zoom: number;
  /** 0 = flat overhead comic page; 1 = 2.5D tabletop tilt-down showing stacked paper thickness */
  tilt25d?: number;
  easing?: "smooth" | "whip" | "linear" | "spring";
  speedLines?: boolean;
}

export interface CameraShakeEvent {
  tSec: number;
  durationSec: number;
  magnitude: "small" | "large" | "heavy";
}

export interface BilingualCaption {
  id: string;
  startSec: number;
  endSec: number;
  textKr: string;
  textEn?: string;
}

export interface ComicHistoryEpisodeInput extends BaseEpisodeInput<ComicPanelSpec> {
  pageWidth: number;
  pageHeight: number;
  cameraTrack: CameraKeyframe[];
  cameraShakes: CameraShakeEvent[];
  captions: BilingualCaption[];
}

