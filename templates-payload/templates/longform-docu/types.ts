export interface SubtitleCard {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
  sceneId?: string;
}

export type KineticStageType =
  | "kino_montage"
  | "newsreel"
  | "archive_lighttable"
  | "halftone_dossier"
  | "data_physical"
  | "spreadsheet"
  | "art_deco"
  | "spotlight_bridge"
  | "visual_investigation"
  | "telestrator"
  | "news_package"
  | "city_symphony"
  | "engraving"
  | "risograph"
  | "silkscreen_poster"
  | "scratchboard"
  | "swiss_motion"
  | "bauhaus_shapes"
  | "spy_titles"
  | "scale_zoom"
  | "blueprint"
  | "pen_plotter"
  | "assembly_line"
  | "teardown"
  | "instruction_manual"
  | "silent_film"
  | "double_exposure"
  | "ascii_crt"
  | "scratch_film"
  | "dark_keynote"
  | "one_bit_dither"
  | "flow_field"
  | "oscilloscope"
  | "circuit_board"
  | "radar_sweep"
  | "briefing_board"
  | "satellite_briefing"
  | "microscope"
  | "security_xray"
  | "white_model"
  | "transit_map"
  | "dataviz_pencil"
  | "map_explainer"
  | "before_after_wipe"
  | "vertical_timeline"
  | "ticker_tape";

export type SfxKind = "whoosh" | "tick" | "click" | "impact" | "riser" | "pop" | "glass" | "cinematic_impact";

export interface SfxCue {
  offsetSec: number;
  kind: SfxKind;
  volume?: number;
}

export interface FullShotSpec {
  id: string;
  sceneId: string;
  chapterNum: string;
  chapterTitle: string;
  startSec: number;
  endSec: number;
  stage: KineticStageType;
  kicker: string;
  headline: string;
  highlightWord?: string;
  subline?: string;
  bgImage?: string;
  bgVideo?: string;
  bgLabel?: string;
  sourceNote: string;
  sfx?: SfxCue[];
  flapRows?: Array<{
    label: string;
    tag: string;
    text: string;
    barPct: number;
    delaySec: number;
    alert?: boolean;
  }>;
  splitCells?: Array<{
    chip: string;
    year: string;
    caption: string;
    img: string;
    video?: string;
    alert?: boolean;
    openAtSec: number;
  }>;
  docQuote?: {
    quote: string;
    highlightPhrase: string;
    meta: string;
    docImage: string;
    docBadge: string;
    timeline: Array<{ yr: string; sub: string; alert?: boolean }>;
  };
  stackLayers?: Array<{
    num: string;
    tag: string;
    title: string;
    detail: string;
    img: string;
  }>;
  panels?: Array<{
    tag?: string;
    title: string;
    sub?: string;
    metric?: string;
    img?: string;
    color?: string;
  }>;
  networkNodes?: Array<{
    id: string;
    label: string;
    sub: string;
    x: number;
    y: number;
    alert?: boolean;
    activateAtSec: number;
  }>;
  networkEdges?: Array<[number, number]>;
  chartBars?: Array<{
    label: string;
    value: number;
    display: string;
    alert?: boolean;
    delaySec: number;
  }>;
  chartNote?: string;
  stampText?: string;
  newsBanner?: {
    paper: string;
    date: string;
    title: string;
    strip: string;
    img: string;
  };
  sheetData?: {
    formula: string;
    colA: string;
    colB: string;
    colHidden: string;
    colD: string;
    rows: Array<{
      metric: string;
      b: string;
      hidden: string;
      d: string;
      alert?: boolean;
    }>;
  };
}

export interface LongformDocuEpisode {
  title: string;
  narrationSrc?: string;
  bgmSrc?: string;
  bgmVolume?: number;
  sfxEnabled?: boolean;
  shots: FullShotSpec[];
  subtitles: SubtitleCard[];
}

