import type { BaseEpisodeInput } from "../../core/contract";

export interface WashOrigin {
  /** Normalized 0..1 */
  x: number;
  /** Normalized 0..1 */
  y: number;
  /** Delay in seconds relative to scene start */
  delaySec?: number;
  /** Radius multiplier */
  scale?: number;
}

export interface WashRevealScene {
  id: string;
  type: "wash_reveal";
  durationSec: number;
  lineImage: string;
  colorImage: string;
  title?: string;
  subtitle?: string;
  fieldNote?: string;
  fieldNotePos?: { x: number; y: number };
  washOrigin?: WashOrigin;
  extraBlooms?: WashOrigin[];
  showPaperPlane?: boolean;
  planeStart?: { x: number; y: number };
  planeEnd?: { x: number; y: number };
}

export interface MapWaypoint {
  id: string;
  label: string;
  /** Normalized 0..1 */
  x: number;
  /** Normalized 0..1 */
  y: number;
  /** Optional subtitle under label */
  note?: string;
  color?: string;
}

export interface MapRouteScene {
  id: string;
  type: "map_route";
  durationSec: number;
  lineImage: string;
  colorImage: string;
  mapTitle?: string;
  fieldNote?: string;
  waypoints: MapWaypoint[];
}

export interface FieldNoteScene {
  id: string;
  type: "field_note";
  durationSec: number;
  lineImage: string;
  colorImage: string;
  kicker?: string;
  quote: string;
  highlightWord?: string;
  caption?: string;
  stampText?: string;
  stampSub?: string;
  fieldNote?: string;
}

export interface ParallaxPanScene {
  id: string;
  type: "parallax_pan";
  durationSec: number;
  colorImage: string;
  endTitle?: string;
  endSubtitle?: string;
  endCredit?: string;
  endCardStartSec?: number;
  showPaperPlane?: boolean;
  panFrom?: { x: number; y: number; scale: number };
  panTo?: { x: number; y: number; scale: number };
}

export type PenAndWashScene =
  | WashRevealScene
  | MapRouteScene
  | FieldNoteScene
  | ParallaxPanScene;

export type PenAndWashEpisode = BaseEpisodeInput<PenAndWashScene>;

