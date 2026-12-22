import type { BaseEpisodeInput } from "../../core/contract";

export type KineticTypoSkinId =
  | "swiss-obsidian"
  | "editorial-cream"
  | "signal-yellow"
  | "emerald-noir";

export interface KineticTypoTheme {
  id: KineticTypoSkinId;
  name: string;
  bg: string;
  bgAlt: string;
  ink: string;
  inkAlt: string;
  muted: string;
  accent: string;
  accentInk: string;
  gridLine: string;
  ruleLine: string;
}

export interface KineticPunchHeroScene {
  id: string;
  type: "punch_hero";
  durationSec: number;
  indexLabel?: string;
  kicker: string;
  /** Up to 3 bold lines; wrap emphasis words or use accentLineIndex */
  lines: string[];
  accentLineIndex?: number;
  subline?: string;
  /** Optional subtle Swiss geometric accent (circle / bar / cross) */
  motif?: "circle" | "bar" | "cross";
}

export interface KineticSplitContrastScene {
  id: string;
  type: "split_contrast";
  durationSec: number;
  leftKicker: string;
  leftTitle: string;
  leftSub?: string;
  rightKicker: string;
  rightTitle: string;
  rightSub?: string;
  /** Which side gets the accent highlight */
  highlightSide?: "left" | "right";
}

export interface KineticRhythmListScene {
  id: string;
  type: "rhythm_list";
  durationSec: number;
  kicker: string;
  items: Array<{
    num: string;
    word: string;
    desc: string;
    highlight?: boolean;
  }>;
}

export interface KineticMetricImpactScene {
  id: string;
  type: "metric_impact";
  durationSec: number;
  kicker: string;
  fromValue: number;
  toValue: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  headline: string;
  detail: string;
  barFraction?: number; // 0..1 visual comparison bar
  barLabel?: string;
}

export interface KineticChapterBridgeScene {
  id: string;
  type: "chapter_bridge";
  durationSec: number;
  watermarkNum?: string;
  kicker: string;
  title: string;
  subtitle?: string;
  footerTag?: string;
}

export interface KineticWordStompScene {
  id: string;
  type: "word_stomp";
  durationSec: number;
  marqueeText?: string;
  /** Rapid beat-synced full-screen word hits with optional color inversion */
  beats: Array<{
    word: string;
    sub?: string;
    atSec: number;
    mode?: "dark" | "light" | "accent";
  }>;
}

export interface KineticEditorialBarChartScene {
  id: string;
  type: "editorial_bar_chart";
  durationSec: number;
  kicker: string;
  headline: string;
  unit?: string;
  source?: string;
  bars: Array<{
    label: string;
    value: number;
    displayValue: string;
    highlight?: boolean;
  }>;
}

export type KineticTypoScene =
  | KineticWordStompScene
  | KineticPunchHeroScene
  | KineticSplitContrastScene
  | KineticRhythmListScene
  | KineticMetricImpactScene
  | KineticEditorialBarChartScene
  | KineticChapterBridgeScene;

export interface KineticTypoEpisode extends BaseEpisodeInput<KineticTypoScene> {
  themeSkin?: KineticTypoSkinId;
  showGrid?: boolean;
  showProgressBar?: boolean;
  showSubtitles?: boolean;
  enableSfx?: boolean;
}

