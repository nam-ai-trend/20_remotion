import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useVideoConfig } from "remotion";
import type { TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import { SketchSubtitleLayer, WatercolorFilterDefs } from "./effects";
import manifestJson from "./manifest.json";
import { SketchFieldNote } from "./scenes/SketchFieldNote";
import { SketchMapRoute } from "./scenes/SketchMapRoute";
import { SketchParallaxPan } from "./scenes/SketchParallaxPan";
import { SketchWashReveal } from "./scenes/SketchWashReveal";
import { PEN_AND_WASH_THEME as T } from "./theme";
import { WetWashEntrance } from "./transitions/WetWashTransition";
import type { PenAndWashScene } from "./types";

const TRANSITION_OVERLAP_SEC = 0.6;

const renderScene = (scene: PenAndWashScene) => {
  switch (scene.type) {
    case "wash_reveal":
      return <SketchWashReveal scene={scene} />;
    case "map_route":
      return <SketchMapRoute scene={scene} />;
    case "field_note":
      return <SketchFieldNote scene={scene} />;
    case "parallax_pan":
      return <SketchParallaxPan scene={scene} />;
  }
};

export const PenAndWashTemplate: React.FC<TemplateProps<PenAndWashScene>> = ({ episode }) => {
  const { fps } = useVideoConfig();
  const overlapFrames = Math.round(TRANSITION_OVERLAP_SEC * fps);

  let cursorFrame = 0;
  const placements = episode.scenes.map((scene, idx) => {
    const baseDuration = Math.round(scene.durationSec * fps);
    const isFirst = idx === 0;
    const from = isFirst ? 0 : Math.max(0, cursorFrame - overlapFrames);
    const durationInFrames = isFirst ? baseDuration : baseDuration + overlapFrames;
    cursorFrame += baseDuration;
    return { scene, from, durationInFrames, isFirst, idx };
  });

  const directions: Array<"left" | "right" | "center"> = ["left", "right", "center"];

  return (
    <AbsoluteFill style={{ backgroundColor: T.paper }}>
      {/* Shared SVG filters (line boil, watercolor wash edge, backrun rim, paper grain) */}
      <WatercolorFilterDefs />

      {/* Optional Google Fonts (gracefully falls back to local AppleMyungjo / Noto Serif KR offline) */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Nanum+Pen+Script&display=swap');
      `}</style>

      {/* Sequenced isolated scenes with wet-wash transitions */}
      {placements.map(({ scene, from, durationInFrames, isFirst, idx }) => (
        <Sequence key={scene.id} from={from} durationInFrames={durationInFrames} name={scene.id}>
          {isFirst ? (
            renderScene(scene)
          ) : (
            <WetWashEntrance
              id={scene.id}
              durationFrames={overlapFrames}
              direction={directions[idx % directions.length]}
            >
              {renderScene(scene)}
            </WetWashEntrance>
          )}
        </Sequence>
      ))}

      {/* Warm dark-sepia editorial subtitles */}
      <SketchSubtitleLayer subtitles={episode.subtitles} />

      {/* Optional audio slots */}
      {episode.audio?.narration && <Audio src={staticFile(episode.audio.narration)} volume={1} />}
      {episode.audio?.bgm && (
        <Audio src={staticFile(episode.audio.bgm)} volume={episode.audio.bgmVolume ?? 0.22} loop />
      )}
    </AbsoluteFill>
  );
};

export const penAndWashTemplate: TemplateEntry<PenAndWashScene> = {
  manifest: manifestJson as TemplateManifest,
  component: PenAndWashTemplate,
};

