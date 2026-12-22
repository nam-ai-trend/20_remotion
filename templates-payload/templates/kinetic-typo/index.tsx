import React, { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SubtitleCue, TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import rawManifest from "./manifest.json";
import {
  FONT_KR,
  KineticChapterBridge,
  KineticEditorialBarChart,
  KineticMetricImpact,
  KineticPunchHero,
  KineticRhythmList,
  KineticSplitContrast,
  KineticWordStomp,
} from "./scenes";
import { getKineticTypoTheme } from "./theme";
import type { KineticTypoEpisode, KineticTypoScene, KineticTypoTheme } from "./types";

export const kineticTypoManifest = rawManifest as TemplateManifest;

const FONT_SPECS = [
  { family: "KineticBarlow", src: "fonts/atlas/BarlowCondensed-Medium.ttf", weight: "500" },
  { family: "KineticBarlow", src: "fonts/atlas/BarlowCondensed-SemiBold.ttf", weight: "600" },
  { family: "KineticPretendard", src: "fonts/atlas/Pretendard-Medium.woff2", weight: "500" },
  { family: "KineticPretendard", src: "fonts/atlas/Pretendard-SemiBold.woff2", weight: "600" },
  { family: "KineticPretendard", src: "fonts/atlas/Pretendard-SemiBold.woff2", weight: "700" },
  { family: "KineticMono", src: "fonts/vox/IBMPlexMono-Bold.ttf", weight: "700" },
];

const useKineticFonts = (): boolean => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading kinetic-typo OFL fonts"));

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FONT_SPECS.map(async (f) => {
        try {
          const face = new FontFace(f.family, `url(${staticFile(f.src)})`, {
            weight: f.weight,
            display: "block",
          });
          const loaded = await face.load();
          document.fonts.add(loaded);
        } catch {
          // Non-fatal fallback
        }
      })
    ).then(() => {
      if (!cancelled) {
        setReady(true);
        continueRender(handle);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return ready;
};

const KineticSubtitleBar: React.FC<{
  cues: SubtitleCue[];
  t: number;
  theme: KineticTypoTheme;
}> = ({ cues, t, theme }) => {
  const cue = cues.find((c) => t >= c.startSec && t < c.endSec);
  if (!cue) return null;

  const fadeIn = Math.min(1, Math.max(0, (t - cue.startSec) / 0.16));
  const fadeOut = Math.min(1, Math.max(0, (cue.endSec - t) / 0.16));
  const opacity = fadeIn * fadeOut;

  const highlights = (cue.highlights ?? []).filter(Boolean);
  const renderText = (text: string) => {
    if (highlights.length === 0) return text;
    const escaped = highlights.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const parts = text.split(new RegExp(`(${escaped.join("|")})`, "g"));
    return parts.map((p, i) =>
      highlights.includes(p) ? (
        <span key={i} style={{ color: theme.accent, fontWeight: 700 }}>
          {p}
        </span>
      ) : (
        <React.Fragment key={i}>{p}</React.Fragment>
      )
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        padding: "54px 120px 46px",
        background: "linear-gradient(to top, rgba(6,7,10,0.88) 0%, rgba(6,7,10,0.52) 60%, rgba(6,7,10,0) 100%)",
        opacity,
        pointerEvents: "none",
        display: "flex",
        alignItems: "stretch",
        gap: 22,
      }}
    >
      <div style={{ width: 4, backgroundColor: theme.accent, flexShrink: 0 }} />
      <div
        style={{
          fontFamily: FONT_KR,
          fontSize: 46,
          fontWeight: 500,
          lineHeight: 1.32,
          color: "#F2ECE0",
          letterSpacing: "-0.01em",
        }}
      >
        {renderText(cue.text)}
      </div>
    </div>
  );
};

export const KineticTypoTemplate: React.FC<TemplateProps<KineticTypoScene>> = ({ episode }) => {
  const ep = episode as KineticTypoEpisode;
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  useKineticFonts();

  const theme = useMemo(() => getKineticTypoTheme(ep.themeSkin ?? "swiss-obsidian"), [ep.themeSkin]);
  const showGrid = ep.showGrid !== false;

  const timeline = useMemo(() => {
    let cursor = 0;
    return ep.scenes.map((scene) => {
      const durFrames = Math.max(1, Math.round(scene.durationSec * fps));
      const startFrame = cursor;
      cursor += durFrames;
      return { scene, startFrame, durFrames };
    });
  }, [ep.scenes, fps]);

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg }}>
      {timeline.map(({ scene, startFrame, durFrames }, idx) => (
        <Sequence key={scene.id} from={startFrame} durationInFrames={durFrames}>
          {scene.type === "word_stomp" && <KineticWordStomp scene={scene} theme={theme} />}
          {scene.type === "punch_hero" && (
            <KineticPunchHero scene={scene} theme={theme} showGrid={showGrid} />
          )}
          {scene.type === "split_contrast" && <KineticSplitContrast scene={scene} theme={theme} />}
          {scene.type === "rhythm_list" && (
            <KineticRhythmList scene={scene} theme={theme} showGrid={showGrid} />
          )}
          {scene.type === "metric_impact" && (
            <KineticMetricImpact scene={scene} theme={theme} showGrid={showGrid} />
          )}
          {scene.type === "editorial_bar_chart" && (
            <KineticEditorialBarChart scene={scene} theme={theme} showGrid={showGrid} />
          )}
          {scene.type === "chapter_bridge" && (
            <KineticChapterBridge scene={scene} theme={theme} showGrid={showGrid} />
          )}
          {ep.enableSfx !== false && idx > 0 && (
            <Audio src={staticFile(idx % 2 === 0 ? "sfx/impact.wav" : "sfx/click.wav")} volume={0.28} />
          )}
        </Sequence>
      ))}

      {/* Ultra-thin top continuous progress hairline */}
      {ep.showProgressBar !== false && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: `${progressPct}%`,
            height: 4,
            backgroundColor: theme.accent,
          }}
        />
      )}

      {ep.showSubtitles !== false && <KineticSubtitleBar cues={ep.subtitles} t={t} theme={theme} />}

      {ep.audio?.narration && <Audio src={staticFile(ep.audio.narration)} volume={1.0} />}
      {ep.audio?.bgm && <Audio src={staticFile(ep.audio.bgm)} volume={ep.audio.bgmVolume ?? 0.18} loop />}
    </AbsoluteFill>
  );
};

export const kineticTypoTemplate: TemplateEntry<KineticTypoScene> = {
  manifest: kineticTypoManifest,
  component: KineticTypoTemplate,
};
