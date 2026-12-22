import type React from "react";

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  highlights?: string[];
}

export interface EpisodeAudio {
  narration?: string | null;
  bgm?: string | null;
  bgmVolume?: number;
}

export interface BaseEpisodeInput<TScene = unknown> {
  episodeId: string;
  title: string;
  subtitle?: string;
  genre: string;
  fps: number;
  width: number;
  height: number;
  scenes: TScene[];
  subtitles: SubtitleCue[];
  audio?: EpisodeAudio;
}

export interface TemplateManifest {
  id: string;
  name: string;
  description: string;
  version: string;
  genres: string[];
  secondaryGenres?: string[];
  keywords: string[];
  aspectRatio: "16:9" | "9:16" | "1:1";
  defaultFps: number;
  shotDurationRangeSec: [number, number];
  allowMixDefault: boolean;
  scenes: string[];
}

export interface TemplateProps<TScene = unknown> {
  episode: BaseEpisodeInput<TScene>;
}

export interface TemplateEntry<TScene = unknown> {
  manifest: TemplateManifest;
  component: React.FC<TemplateProps<TScene>>;
}

export interface ResolveTemplateQuery {
  /** "auto" for automatic genre/keyword matching, or an explicit template id */
  template: "auto" | string;
  genre?: string;
  keywords?: string[];
}

export interface ResolveTemplateResult {
  entry: TemplateEntry;
  mode: "manual" | "auto";
  score: number;
  reason: string;
}

