import type { BaseEpisodeInput } from "../../core/contract";

export type MapAtlasSkinId =
  | "obsidian-gold"
  | "midnight-copper"
  | "abyssal-emerald"
  | "noir-crimson";

export type DataRole = "primary" | "secondary" | "alert";

export type TerrainMode = "tiles" | "procedural";

export type LonLat = [number, number];

export interface MapAtlasTheme {
  id: MapAtlasSkinId;
  name: string;
  /** Backdrop / deep space void */
  spaceBg: string;
  /** Fog / horizon atmospheric haze */
  fog: string;
  /** Globe Fresnel atmosphere rim */
  atmosphere: string;
  /** Dissolve flash color between globe and flat map (rgb triplet) */
  dissolveFlashRgb: [number, number, number];

  /** Bathymetric sea ramp */
  seaDeep: string;
  seaMid: string;
  seaShallow: string;
  coastRim: string;

  /** Relief land tint ramp (blended with desaturated satellite albedo) */
  landLow: string;
  landMid: string;
  landPeak: string;
  /** How much of the raw satellite color warmth/detail to retain (0..1) */
  satColorMix: number;
  /** Topographic & bathymetric contour line color */
  contourLand: string;
  contourSea: string;
  /** Subtle lat/lon graticule line */
  graticule: string;

  /** Emissive data colors (glow = halo, core = bright HDR center for selective bloom) */
  primaryGlow: string;
  primaryCore: string;
  primaryHex: string;

  secondaryGlow: string;
  secondaryCore: string;
  secondaryHex: string;

  alertGlow: string;
  alertCore: string;
  alertHex: string;

  /** Ships / traffic glyphs & ruler lines */
  traffic: string;
  ruler: string;
  casing: string;

  /** Typography */
  textPrimary: string;
  textMuted: string;
  textSea: string;
  textLand: string;

  /** Editorial subtitle shelf */
  subtitleBg: string;
  subtitleBorder: string;
  subtitleText: string;
  subtitleHighlight: string;

  /** Post-processing tuning */
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  exposure: number;
}

export interface TerrainRegionMeta {
  lonMin: number;
  latMin: number;
  lonMax: number;
  latMax: number;
  centerLon: number;
  centerLat: number;
  widthKm: number;
  heightKm: number;
  gridW: number;
  gridH: number;
  minElevM: number;
  maxElevM: number;
  files: {
    height: string;
    albedo: string;
    shadow: string;
    coast: string;
  };
}

export interface TerrainPackageMeta {
  schemaVersion: number;
  credits: string;
  fine: TerrainRegionMeta;
  wide?: TerrainRegionMeta;
  world?: {
    albedo: string;
    mask: string;
  };
}

export interface CameraKeyframe {
  t: number;
  lon: number;
  lat: number;
  /** Distance from target point in km (interpolated in log-space) */
  distKm: number;
  /** Pitch angle from horizontal: 90 = straight down, 15 = low aerial */
  pitchDeg: number;
  /** Compass bearing in degrees: 0 = looking north, 90 = looking east */
  bearingDeg: number;
  fovDeg?: number;
  /** Optional explicit override 0 (flat map) .. 1 (globe). If omitted, auto-computed from distKm. */
  globeWeight?: number;
  /** If true, cuts instantaneously from previous keyframe instead of interpolating */
  hardCut?: boolean;
}

export interface EvaluatedCamera {
  lon: number;
  lat: number;
  distKm: number;
  pitchDeg: number;
  bearingDeg: number;
  fovDeg: number;
  globeWeight: number;
}

export interface RouteSpec {
  id: string;
  points: LonLat[];
  role: DataRole;
  widthKm: number;
  minPx?: number;
  dashed?: boolean;
  /** Dark casing beneath glowing line (ideal for overland pipelines / corridors) */
  cased?: boolean;
  startSec: number;
  drawDurSec: number;
  fadeOutSec?: number;
  pulseSpeed?: number;
  /** Number of animated ship/vessel glyphs traveling along the route */
  trafficCount?: number;
  /** Slight vertical lift above sea/terrain in km */
  liftKm?: number;
}

export interface PillarSpec {
  id: string;
  lon: number;
  lat: number;
  role: DataRole;
  slabs: number;
  slabHeightKm: number;
  widthKm: number;
  startSec: number;
  growDurSec: number;
  fadeOutSec?: number;
  valueLabel: string;
  unitLabel: string;
  subLabel?: string;
}

export interface MarkerSpec {
  id: string;
  lon: number;
  lat: number;
  role: DataRole;
  style: "pin" | "radar" | "chokepoint";
  radiusKm?: number;
  startSec: number;
  fadeOutSec?: number;
}

export interface RulerSpec {
  id: string;
  from: LonLat;
  to: LonLat;
  role?: DataRole;
  startSec: number;
  drawDurSec: number;
  fadeOutSec?: number;
  label: string;
  subLabel?: string;
}

export interface CutawaySpec {
  id: string;
  /** Center of the cross-section cut line */
  center: LonLat;
  /** Total length of the cross-section in km */
  lengthKm: number;
  /** Angle of the cut line in degrees (0 = W-E, 90 = S-N) */
  angleDeg: number;
  startSec: number;
  openDurSec: number;
  closeSec?: number;
  /** Vertical exaggeration for water depth in the wall (default 180) */
  depthExag?: number;
  /** Max display depth in meters (default 120) */
  maxDepthM?: number;
  /** Minimum/narrowest channel depth in meters for profile shaping */
  channelDepthM?: number;
  title: string;
  subtitle: string;
  depthMarkers: number[];
  shipDraftM?: number;
  shipLabel?: string;
  noteLabel?: string;
}

export interface LabelSpec {
  id: string;
  lon: number;
  lat: number;
  text: string;
  subText?: string;
  kind: "country" | "sea" | "city" | "chokepoint" | "callout";
  role?: DataRole;
  minDistKm?: number;
  maxDistKm?: number;
  startSec?: number;
  endSec?: number;
  offsetPx?: [number, number];
  leader?: boolean;
}

export interface TitleCardSpec {
  startSec: number;
  endSec: number;
  kicker: string;
  title: string;
  subtitle?: string;
  align?: "left" | "right" | "center";
  showNorthArrow?: boolean;
  stats?: Array<{ label: string; value: string }>;
}

export interface MapAtlasSceneSpec {
  id: string;
  durationSec: number;
  /** Reference center for local km projection */
  refLon: number;
  refLat: number;
  /** Vertical exaggeration for land elevation (default 3.4) */
  landExaggeration?: number;
  /** Distance km range where flat map dissolves into globe [start, end] */
  globeDissolveRangeKm?: [number, number];
  /** Procedural preset ID when terrainMode === "procedural" */
  proceduralPreset?: "malacca" | "generic";
  /** Optional glowing port/city night-light clusters on the 3D map */
  nightLights?: Array<{ lon: number; lat: number; radiusKm: number; intensity?: number }>;
  /** Optional 3D curved great-circle trade arcs displayed on the globe */
  globeArcs?: Array<{ from: LonLat; to: LonLat; role?: DataRole; altitudeKm?: number }>;
  camera: CameraKeyframe[];
  routes: RouteSpec[];
  pillars: PillarSpec[];
  markers: MarkerSpec[];
  rulers: RulerSpec[];
  cutaways: CutawaySpec[];
  labels: LabelSpec[];
  titleCards: TitleCardSpec[];
}

export interface MapAtlasEpisode extends BaseEpisodeInput<MapAtlasSceneSpec> {
  terrainMode: TerrainMode;
  /** Folder under public/ containing meta.json + height.bin + textures (used when terrainMode === "tiles") */
  terrainDir?: string;
  themeSkin?: MapAtlasSkinId;
  credits?: string;
  showSubtitles?: boolean;
  showHud?: boolean;
  /** Optional debug/badge label shown subtly in top-right (e.g. "DEM + SENTINEL-2" vs "PROCEDURAL") */
  modeBadge?: string;
  cleanMode?: boolean;
}

