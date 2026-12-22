import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { UnifiedGradeOverlay } from "./components/UnifiedGradeOverlay";
import { EditorialSubtitle, KINETIC_PALETTE } from "./components/KineticKit";
import {
  StageArchiveLightTable,
  StageArtDeco,
  StageDataPhysical,
  StageHalftoneDossier,
  StageKinoMontage,
  StageNewsreel,
  StageSpotlightBridge,
  StageSpreadsheet,
} from "./components/ArchetypeStages";
import {
  StageAssemblyLine,
  StageBauhausShapes,
  StageBlueprint,
  StageCitySymphony,
  StageEngraving,
  StageInstructionManual,
  StageNewsPackage,
  StagePenPlotter,
  StageRisograph,
  StageScaleZoom,
  StageScratchboard,
  StageSilkscreenPoster,
  StageSpyTitles,
  StageSwissMotion,
  StageTeardown,
  StageTelestrator,
  StageVisualInvestigation,
  type StageProps,
} from "./components/ExtendedArchetypesA";
import {
  StageAsciiCrt,
  StageBeforeAfterWipe,
  StageBriefingBoard,
  StageCircuitBoard,
  StageDarkKeynote,
  StageDatavizPencil,
  StageDoubleExposure,
  StageFlowField,
  StageMapExplainer,
  StageMicroscope,
  StageOneBitDither,
  StageOscilloscope,
  StageRadarSweep,
  StageSatelliteBriefing,
  StageScratchFilm,
  StageSecurityXray,
  StageSilentFilm,
  StageTickerTape,
  StageTransitMap,
  StageVerticalTimeline,
  StageWhiteModel,
} from "./components/ExtendedArchetypesB";
import { TYPOGRAPHY } from "./theme";
import type { KineticStageType, LongformDocuEpisode, SfxKind } from "./types";

const P = KINETIC_PALETTE;

const SFX_FILE_MAP: Record<SfxKind, string> = {
  whoosh: "sfx/whoosh.wav",
  tick: "sfx/tick.wav",
  click: "sfx/click.wav",
  impact: "sfx/impact.wav",
  riser: "sfx/riser.wav",
  pop: "sfx/pop.wav",
  glass: "sfx/glass.wav",
  cinematic_impact: "sfx/cinematic_impact.wav",
};

const EXTENDED_STAGE_MAP: Partial<Record<KineticStageType, React.FC<StageProps>>> = {
  visual_investigation: StageVisualInvestigation,
  telestrator: StageTelestrator,
  news_package: StageNewsPackage,
  city_symphony: StageCitySymphony,
  engraving: StageEngraving,
  risograph: StageRisograph,
  silkscreen_poster: StageSilkscreenPoster,
  scratchboard: StageScratchboard,
  swiss_motion: StageSwissMotion,
  bauhaus_shapes: StageBauhausShapes,
  spy_titles: StageSpyTitles,
  scale_zoom: StageScaleZoom,
  blueprint: StageBlueprint,
  pen_plotter: StagePenPlotter,
  assembly_line: StageAssemblyLine,
  teardown: StageTeardown,
  instruction_manual: StageInstructionManual,
  silent_film: StageSilentFilm,
  double_exposure: StageDoubleExposure,
  ascii_crt: StageAsciiCrt,
  scratch_film: StageScratchFilm,
  dark_keynote: StageDarkKeynote,
  one_bit_dither: StageOneBitDither,
  flow_field: StageFlowField,
  oscilloscope: StageOscilloscope,
  circuit_board: StageCircuitBoard,
  radar_sweep: StageRadarSweep,
  briefing_board: StageBriefingBoard,
  satellite_briefing: StageSatelliteBriefing,
  microscope: StageMicroscope,
  security_xray: StageSecurityXray,
  white_model: StageWhiteModel,
  transit_map: StageTransitMap,
  dataviz_pencil: StageDatavizPencil,
  map_explainer: StageMapExplainer,
  before_after_wipe: StageBeforeAfterWipe,
  vertical_timeline: StageVerticalTimeline,
  ticker_tape: StageTickerTape,
};

export const LongformDocuTemplate: React.FC<{ episode: LongformDocuEpisode }> = ({ episode }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const shot =
    episode.shots.find((s) => time >= s.startSec && time < s.endSec) ??
    episode.shots[episode.shots.length - 1];

  if (!shot) {
    return <AbsoluteFill style={{ background: P.bg }} />;
  }

  const localSec = Math.max(0, time - shot.startSec);
  const shotDur = Math.max(0.5, shot.endSec - shot.startSec);
  const localFrame = Math.max(0, Math.round(localSec * fps));

  const mm = String(Math.floor(time / 60)).padStart(2, "0");
  const ss = String(Math.floor(time % 60)).padStart(2, "0");
  const ff = String(Math.floor((time % 1) * 10)).padStart(1, "0");

  const ExtComp = EXTENDED_STAGE_MAP[shot.stage];

  return (
    <AbsoluteFill style={{ background: P.bg, color: P.ink, overflow: "hidden" }}>
      {episode.narrationSrc ? <Audio src={staticFile(episode.narrationSrc)} volume={1.0} /> : null}
      {episode.bgmSrc ? <Audio src={staticFile(episode.bgmSrc)} volume={episode.bgmVolume ?? 0.14} loop /> : null}

      {episode.sfxEnabled !== false &&
        episode.shots.map((s) =>
          (s.sfx ?? []).map((cue, ci) => {
            const fromFrame = Math.max(0, Math.round((s.startSec + cue.offsetSec) * fps));
            return (
              <Sequence key={`${s.id}-sfx-${ci}`} from={fromFrame} durationInFrames={90}>
                <Audio src={staticFile(SFX_FILE_MAP[cue.kind])} volume={cue.volume ?? 0.18} />
              </Sequence>
            );
          })
        )}

      {shot.stage === "kino_montage" && <StageKinoMontage shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} fps={fps} />}
      {shot.stage === "newsreel" && <StageNewsreel shot={shot} t={localSec} localFrame={localFrame} fps={fps} />}
      {shot.stage === "archive_lighttable" && <StageArchiveLightTable shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} fps={fps} />}
      {shot.stage === "halftone_dossier" && <StageHalftoneDossier shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} fps={fps} />}
      {shot.stage === "data_physical" && <StageDataPhysical shot={shot} t={localSec} localFrame={localFrame} fps={fps} />}
      {shot.stage === "spreadsheet" && <StageSpreadsheet shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} />}
      {shot.stage === "art_deco" && <StageArtDeco shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} fps={fps} />}
      {shot.stage === "spotlight_bridge" && <StageSpotlightBridge shot={shot} t={localSec} localFrame={localFrame} fps={fps} />}
      {ExtComp ? <ExtComp shot={shot} t={localSec} dur={shotDur} localFrame={localFrame} fps={fps} /> : null}

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          top: 32,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: TYPOGRAPHY.mono,
          fontSize: 17,
          letterSpacing: 2,
          zIndex: 40,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "rgba(10,12,16,0.86)",
            padding: "4px 12px 4px 4px",
            border: "1px solid rgba(244,241,234,0.16)",
          }}
        >
          <span style={{ background: P.accent, color: P.accentDark, fontWeight: 900, padding: "2px 8px" }}>
            CH {shot.chapterNum}
          </span>
          <span style={{ color: P.ink, fontFamily: TYPOGRAPHY.sans, fontWeight: 700, letterSpacing: 0 }}>
            {shot.chapterTitle}
          </span>
        </div>
        <div
          style={{
            color: P.ink,
            background: "rgba(10,12,16,0.86)",
            padding: "4px 12px",
            border: "1px solid rgba(244,241,234,0.16)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          TC {mm}:{ss}.{ff} // {shot.id} · {shot.stage.toUpperCase()}
        </div>
      </div>

      {shot.sourceNote ? (
        <div
          style={{
            position: "absolute",
            left: 96,
            bottom: 152,
            fontFamily: TYPOGRAPHY.mono,
            fontSize: 14,
            color: "rgba(245,242,234,0.86)",
            background: "rgba(10,12,16,0.78)",
            padding: "3px 10px",
            zIndex: 40,
          }}
        >
          SOURCE: {shot.sourceNote}
        </div>
      ) : null}

      <UnifiedGradeOverlay grainOpacity={0.03} />
      <EditorialSubtitle subtitles={episode.subtitles} timeSec={time} fps={fps} />
    </AbsoluteFill>
  );
};

export * from "./types";
export * from "./theme";

