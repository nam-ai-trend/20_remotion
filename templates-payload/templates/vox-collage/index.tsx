import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import { CollageSubtitleLayer } from "./effects";
import manifestJson from "./manifest.json";
import { CollageBoard } from "./scenes/CollageBoard";
import { CollageChart } from "./scenes/CollageChart";
import { CollageDiorama } from "./scenes/CollageDiorama";
import { CollageHero } from "./scenes/CollageHero";
import { CollageSplit } from "./scenes/CollageSplit";
import { VOX_COLLAGE_THEME as T } from "./theme";
import { PaperLayerStackEntrance, ScissorTearEntrance } from "./transitions/ScissorTearTransition";
import type { VoxCollageEpisode, VoxCollageScene } from "./types";

const OVERLAP_SEC = 0.42;

const FONT_FACES: Array<{ family: string; file: string; weight: string; style: string }> = [
  { family: "VoxPlayfair", file: "fonts/vox/PlayfairDisplay-BlackItalic.ttf", weight: "100 900", style: "normal" },
  { family: "VoxPlayfair", file: "fonts/vox/PlayfairDisplay-Italic.ttf", weight: "100 900", style: "italic" },
  { family: "VoxSpaceGrotesk", file: "fonts/vox/SpaceGrotesk.ttf", weight: "300 700", style: "normal" },
  { family: "VoxIBMPlexMono", file: "fonts/vox/IBMPlexMono-Bold.ttf", weight: "600 800", style: "normal" },
  { family: "VoxIBMPlexSansKR", file: "fonts/vox/IBMPlexSansKR-Bold.ttf", weight: "500 800", style: "normal" },
  { family: "VoxNotoSerifKR", file: "fonts/vox/NotoSerifKR.ttf", weight: "200 900", style: "normal" },
  { family: "VoxNotoSansKR", file: "fonts/vox/NotoSansKR.ttf", weight: "100 900", style: "normal" },
];

let fontsLoadedPromise: Promise<void> | null = null;
const ensureVoxFontsLoaded = (): Promise<void> => {
  if (typeof window === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve();
  }
  if (!fontsLoadedPromise) {
    fontsLoadedPromise = Promise.all(
      FONT_FACES.map(async (f) => {
        try {
          const face = new FontFace(f.family, `url(${staticFile(f.file)})`, {
            weight: f.weight,
            style: f.style,
          });
          const loaded = await face.load();
          document.fonts.add(loaded);
        } catch {
          // Graceful fallback to system font if a file is missing
        }
      })
    ).then(() => document.fonts.ready.then(() => undefined));
  }
  return fontsLoadedPromise;
};

const renderScene = (scene: VoxCollageScene) => {
  switch (scene.type) {
    case "collage_hero":
      return <CollageHero scene={scene} />;
    case "collage_board":
      return <CollageBoard scene={scene} />;
    case "collage_split":
      return <CollageSplit scene={scene} />;
    case "collage_chart":
      return <CollageChart scene={scene} />;
    case "collage_diorama":
      return <CollageDiorama scene={scene} />;
  }
};

export const VoxCollageTemplate: React.FC<TemplateProps<VoxCollageScene>> = ({ episode }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames: totalFrames } = useVideoConfig();
  const [fontHandle] = useState(() => delayRender("Loading Vox-Collage OFL fonts"));

  useEffect(() => {
    ensureVoxFontsLoaded()
      .then(() => continueRender(fontHandle))
      .catch(() => continueRender(fontHandle));
  }, [fontHandle]);

  const overlapFrames = Math.round(OVERLAP_SEC * fps);
  let cursor = 0;
  const placements = episode.scenes.map((scene, idx) => {
    const baseDur = Math.round(scene.durationSec * fps);
    const isFirst = idx === 0;
    const from = isFirst ? 0 : Math.max(0, cursor - overlapFrames);
    const durationInFrames = isFirst ? baseDur : baseDur + overlapFrames;
    cursor += baseDur;
    return { scene, from, durationInFrames, isFirst, idx };
  });

  const progressPct = Math.min(100, Math.max(0, (frame / Math.max(1, totalFrames - 1)) * 100));

  const typedEp = episode as VoxCollageEpisode;
  const isSilent = Boolean(typedEp.silentNarrative);
  const showBadge = Boolean(typedEp.showSceneBadge);
  const stackAccents = ["#E85D2A", "#FFDE17", "#1E3A24", "#1D4ED8"];

  return (
    <AbsoluteFill style={{ backgroundColor: T.cream }}>
      {placements.map(({ scene, from, durationInFrames, isFirst, idx }) => {
        const useStack = scene.type === "collage_diorama" && scene.stackTransition !== false;
        const content = (
          <AbsoluteFill style={{ isolation: "isolate" }}>
            {renderScene(scene)}
            {showBadge && (
              <div
                style={{
                  position: "absolute",
                  top: 22,
                  left: 22,
                  backgroundColor: "rgba(20,22,26,0.62)",
                  color: "rgba(250,247,240,0.92)",
                  fontFamily: T.fonts.mono,
                  fontSize: 15,
                  fontWeight: 700,
                  padding: "5px 12px",
                  borderRadius: 4,
                  zIndex: 70,
                  pointerEvents: "none",
                }}
              >
                Scene {idx + 1}
              </div>
            )}
          </AbsoluteFill>
        );
        return (
          <Sequence key={scene.id} from={from} durationInFrames={durationInFrames} name={scene.id}>
            {isFirst ? (
              <>
                {content}
                <Audio src={staticFile("sfx/impact.wav")} volume={isSilent ? 0.42 : 0.3} />
              </>
            ) : useStack ? (
              <>
                <PaperLayerStackEntrance
                  id={scene.id}
                  durationFrames={overlapFrames}
                  accentColor={stackAccents[idx % stackAccents.length]}
                >
                  {content}
                </PaperLayerStackEntrance>
                <Audio
                  src={staticFile(idx % 2 === 1 ? "sfx/whoosh.wav" : "sfx/pop.wav")}
                  volume={isSilent ? 0.38 : 0.22}
                />
              </>
            ) : (
              <>
                <ScissorTearEntrance id={scene.id} durationFrames={overlapFrames}>
                  {content}
                </ScissorTearEntrance>
                <Audio
                  src={staticFile(idx % 2 === 1 ? "sfx/whoosh.wav" : "sfx/pop.wav")}
                  volume={0.2}
                />
              </>
            )}
          </Sequence>
        );
      })}

      {/* Subtle top Vox yellow editorial progress rail */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: `${progressPct}%`,
          height: 5,
          backgroundColor: T.yellow,
          zIndex: 90,
          pointerEvents: "none",
        }}
      />

      <CollageSubtitleLayer subtitles={episode.subtitles} />

      {!isSilent && episode.audio?.narration && (
        <Audio src={staticFile(episode.audio.narration)} volume={1.0} />
      )}
      {episode.audio?.bgm && (
        <Audio
          src={staticFile(episode.audio.bgm)}
          volume={episode.audio.bgmVolume ?? (isSilent ? 0.38 : 0.22)}
          loop
        />
      )}
    </AbsoluteFill>
  );
};

export const voxCollageTemplate: TemplateEntry<VoxCollageScene> = {
  manifest: manifestJson as unknown as TemplateManifest,
  component: VoxCollageTemplate,
};
