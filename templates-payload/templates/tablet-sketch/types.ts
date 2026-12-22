import type { BaseEpisodeInput } from "../../core/contract";

export type Vec2 = [number, number];

export type ThemeSkinId = "atelier-warm" | "botanical-ivory" | "blueprint-slate";
export type StylusSkinId = "apple-stylus" | "brass-drafting" | "wood-pencil";
export type PencilLayer = "light" | "graphite" | "accent" | "accent2";
export type FontRole = "title" | "hand" | "note" | "mono";

export interface TabletSketchTheme {
  id: ThemeSkinId;
  label: string;
  paper: string;
  paperMottle: string;
  paperFiber: string;
  vignette: string;
  graphite: string;
  lightGraphite: string;
  accent: string;
  accent2: string;
  highlight: string;
  subtitleBg: string;
  subtitleBorder: string;
  subtitleText: string;
  subtitleAccent: string;
  /** Default subject palette suggestions (override per episode/element as needed) */
  swatches: {
    green: string;
    greenDark: string;
    yellow: string;
    yellowDark: string;
    orange: string;
    red: string;
    redDark: string;
    blue: string;
    blueDark: string;
    brown: string;
    cream: string;
  };
}

export interface CameraKeyframe {
  /** Time in seconds */
  t: number;
  /** World-space focus X (0..1920 centered) */
  x: number;
  /** World-space focus Y (0..1080 centered) */
  y: number;
  /** Zoom factor (1 = whole 1920x1080 page) */
  z: number;
  /** Rotation in degrees (subtle two-finger tilt, e.g. -6..6) */
  deg?: number;
  /** Interpolation mode FROM previous keyframe to this one */
  ease?: "gesture" | "push" | "pull" | "cut" | "linear";
}

export interface BaseOpTiming {
  t0: number;
  dur: number;
  /** If true, stylus will not chase this mark (e.g. subtle ambient marks) */
  noStylus?: boolean;
}

export interface StrokeOp extends BaseOpTiming {
  kind: "stroke";
  points: Vec2[];
  layer?: PencilLayer;
  /** Override stroke color (uses layer color if omitted) */
  color?: string;
  width?: number;
  opacity?: number;
  /** Taper in/out fraction (0..0.45) */
  taperIn?: number;
  taperOut?: number;
  /** Low-frequency hand wobble amplitude */
  wobble?: number;
  /** Whether to smooth via Catmull-Rom spline */
  smooth?: boolean;
  /** Deterministic seed */
  seed?: number;
}

export interface BlobOp extends BaseOpTiming {
  kind: "blob";
  polygon: Vec2[];
  /** Cutout holes inside polygon (for cross-sections, highlights) */
  holes?: Vec2[][];
  color: string;
  opacity?: number;
  /** Off-register shift in world pixels */
  dx?: number;
  dy?: number;
  /** Edge roughen amplitude */
  roughness?: number;
  /** Colouring stroke angle in degrees (boustrophedon sweep) */
  angleDeg?: number;
  /** Spacing between back-and-forth colouring sweeps */
  spacing?: number;
  /** Stop fraction (0..1) — set <1 for "still drawing / half-coloured" look */
  stop?: number;
  /** Erase underlying colour slightly wider before painting (re-register) */
  replace?: boolean;
  /** Optional subtle diagonal hatching/grain streak */
  hatch?: boolean;
  /** Deterministic seed */
  seed?: number;
}

export interface OccludeOp {
  kind: "occlude";
  t0: number;
  polygon: Vec2[];
  /** Clear pencil layers behind this object */
  clearLines?: boolean;
  /** Clear colour fills behind this object */
  clearFills?: boolean;
}

export interface TextOp extends BaseOpTiming {
  kind: "text";
  text: string;
  x: number;
  y: number;
  size: number;
  role?: FontRole;
  weight?: number;
  layer?: PencilLayer;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  deg?: number;
  letterSpacing?: number;
  /** Optional highlighter block drawn behind text slightly before */
  highlightColor?: string;
  /** Highlight specific substring range? For simplicity, full or padded */
  highlightPadX?: number;
  highlightPadY?: number;
}

export interface ShatterOp {
  kind: "shatter";
  t0: number;
  dur: number;
  origin: Vec2;
  radius: number;
  colors: string[];
  count: number;
  /** Drift direction vector (world px over dur) */
  drift: Vec2;
  seed?: number;
  /** If set, fades out gently at the end */
  fadeOut?: boolean;
}

export interface HighlightSweepOp extends BaseOpTiming {
  kind: "highlight";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  opacity?: number;
  deg?: number;
  seed?: number;
}

export type DrawOp =
  | StrokeOp
  | BlobOp
  | OccludeOp
  | TextOp
  | ShatterOp
  | HighlightSweepOp;

export interface TabletSketchPageScene {
  id: string;
  kind: "single_canvas_page";
  durationSec: number;
  camera: CameraKeyframe[];
  ops: DrawOp[];
}

export interface TabletSketchEpisode extends BaseEpisodeInput<TabletSketchPageScene> {
  templateId: "tablet-sketch";
  themeSkin?: ThemeSkinId;
  stylusSkin?: StylusSkinId;
  /** Hide stylus & subtitles for clean styleframe inspection */
  cleanMode?: boolean;
  /** Show subtle subtitle paper strip */
  showSubtitles?: boolean;
  /** Hide the stylus cursor completely */
  hideStylus?: boolean;
  /** Optional offscreen buffer resolution multiplier (default 1.5) */
  bufferScale?: number;
}

