import type { BaseEpisodeInput } from "../../core/contract";

export type AmbientLoopSkinId = "midnight-lighthouse" | "deep-indigo-mist" | "warm-hanji-zen";

export interface AmbientLoopTheme {
  id: AmbientLoopSkinId;
  name: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  silhouetteNear: string;
  silhouetteMid: string;
  silhouetteFar: string;
  waterTop: string;
  waterBot: string;
  pointLight: string;
  beamRgb: [number, number, number];
  mistRgb: [number, number, number];
  particleRgb: [number, number, number];
  inkStroke: string;
  textPrimary: string;
  textMuted: string;
}

export interface AmbientLoopScene {
  id: string;
  type: "silhouette_lighthouse" | "particle_bloom" | "ink_breath" | "illustrated_ambient";
  durationSec: number;
  /** Seamless mathematical loop period in seconds (frame 0 === frame loopPeriodSec*fps) */
  loopPeriodSec?: number;
  /** High-craft Flow CLI painterly 16:9 illustration under public/ */
  bgImageSrc?: string;
  /** Normalized [x, y] (0..1) focal point for volumetric light beam or lantern glow */
  lightPos?: [number, number];
  /** Atmospheric periodic Canvas 2D overlay effect */
  fxOverlay?: "lighthouse_beam" | "fireflies_mist" | "embers_snow" | "rain_ripples";
  title?: string;
  subtitle?: string;
}

export interface AmbientLoopEpisode extends BaseEpisodeInput<AmbientLoopScene> {
  themeSkin?: AmbientLoopSkinId;
  showSubtitles?: boolean;
  /** Slow crossfade duration in seconds between ambient scenes (default 1.5s) */
  crossfadeSec?: number;
}

