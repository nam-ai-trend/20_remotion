import type { BaseEpisodeInput } from "../../core/contract";

export interface Vec2 {
  x: number;
  y: number;
}

export type ComicPanelKind =
  | "comic_map_panel"
  | "comic_civilian_panel"
  | "comic_dark_panel"
  | "comic_title_panel";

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
    | "celebrate_stamps";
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
  /** Optional Flow CLI cutout building/prop for civilian panels */
  backdropProp?: {
    src: string;
    x: number;
    y: number;
    scale: number;
  };
  actors?: PuppetActorSpec[];
  actions?: Record<string, PuppetActionKeyframe[]>;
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

