import React, { useEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { SubtitleCue, TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import { TabletSketchEngine, VIEW_H, VIEW_W } from "./engine";
import rawManifest from "./manifest.json";
import { getTabletSketchTheme } from "./theme";
import type { TabletSketchEpisode, TabletSketchPageScene, TabletSketchTheme } from "./types";

export const tabletSketchManifest = rawManifest as TemplateManifest;

const FONT_SPECS = [
  { family: "GowunBatangSketch", src: "fonts/sketch/GowunBatang-Bold.ttf", weight: "700" },
  { family: "GowunDodumSketch", src: "fonts/sketch/GowunDodum-Regular.ttf", weight: "400" },
  { family: "CaveatSketch", src: "fonts/sketch/Caveat-Medium.ttf", weight: "500" },
  { family: "CaveatSketch", src: "fonts/sketch/Caveat-Bold.ttf", weight: "700" },
  { family: "IBMPlexMonoSketch", src: "fonts/vox/IBMPlexMono-Bold.ttf", weight: "700" },
  { family: "IBMPlexSansKR", src: "fonts/vox/IBMPlexSansKR-Bold.ttf", weight: "700" },
];

const useSketchFonts = (): boolean => {
  const [loaded, setLoaded] = useState(false);
  const [handle] = useState(() => delayRender("Loading tablet-sketch OFL fonts"));

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      FONT_SPECS.map(async (f) => {
        try {
          const face = new FontFace(f.family, `url(${staticFile(f.src)})`, {
            weight: f.weight,
            display: "block",
          });
          const res = await face.load();
          document.fonts.add(res);
        } catch {
          // Non-fatal: fallback stack stays clean
        }
      })
    ).then(() => {
      if (!cancelled) {
        setLoaded(true);
        continueRender(handle);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return loaded;
};

const renderHighlightedText = (text: string, highlights: string[] | undefined, accent: string) => {
  if (!highlights || highlights.length === 0) return text;
  const escaped = highlights
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (escaped.length === 0) return text;
  const re = new RegExp(`(${escaped.join("|")})`, "g");
  const parts = text.split(re);
  return parts.map((part, idx) =>
    highlights.includes(part) ? (
      <span
        key={idx}
        style={{
          color: accent,
          fontWeight: 700,
          boxShadow: `inset 0 -0.22em 0 rgba(233, 180, 76, 0.36)`,
          padding: "0 2px",
        }}
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

const EditorialSubtitleBar: React.FC<{
  cues: SubtitleCue[];
  t: number;
  theme: TabletSketchTheme;
}> = ({ cues, t, theme }) => {
  const cue = cues.find((c) => t >= c.startSec && t < c.endSec);
  if (!cue) return null;

  const fadeIn = Math.min(1, Math.max(0, (t - cue.startSec) / 0.22));
  const fadeOut = Math.min(1, Math.max(0, (cue.endSec - t) / 0.2));
  const alpha = fadeIn * fadeOut;
  const liftY = (1 - fadeIn) * 8;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 48,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        opacity: alpha,
        transform: `translateY(${liftY}px)`,
      }}
    >
      <div
        style={{
          position: "relative",
          maxWidth: 1460,
          padding: "16px 34px 18px",
          background: theme.subtitleBg,
          border: `1.5px solid ${theme.subtitleBorder}`,
          borderLeft: `4px solid ${theme.accent}`,
          borderRadius: 4,
          boxShadow: "0 10px 28px rgba(35, 30, 24, 0.08), 5px 5px 0 rgba(212, 198, 178, 0.45)",
          fontFamily: '"IBMPlexSansKR", "GowunDodumSketch", sans-serif',
          fontSize: 38,
          lineHeight: 1.38,
          letterSpacing: "-0.015em",
          color: theme.subtitleText,
          textAlign: "center",
        }}
      >
        {renderHighlightedText(cue.text, cue.highlights, theme.subtitleAccent)}
      </div>
    </div>
  );
};

export const TabletSketchTemplate: React.FC<TemplateProps<TabletSketchPageScene>> = ({ episode }) => {
  const ep = episode as TabletSketchEpisode;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const fontsReady = useSketchFonts();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const theme = useMemo(() => getTabletSketchTheme(ep.themeSkin ?? "atelier-warm"), [ep.themeSkin]);
  const stylusSkin = ep.stylusSkin ?? "apple-stylus";
  const pageScene = ep.scenes[0];

  const engine = useMemo(() => {
    if (!pageScene) return null;
    return new TabletSketchEngine(pageScene.ops, theme, stylusSkin, ep.bufferScale ?? 1.5);
  }, [pageScene, theme, stylusSkin, ep.bufferScale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !engine || !pageScene) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    engine.renderFrame(ctx, pageScene.camera, t, {
      showStylus: !ep.cleanMode && !ep.hideStylus,
    });
  }, [engine, pageScene, t, fontsReady, ep.cleanMode, ep.hideStylus]);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.paper }}>
      <canvas
        ref={canvasRef}
        width={VIEW_W}
        height={VIEW_H}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {!ep.cleanMode && ep.showSubtitles !== false && (
        <EditorialSubtitleBar cues={ep.subtitles} t={t} theme={theme} />
      )}
      {ep.audio?.narration && <Audio src={staticFile(ep.audio.narration)} />}
      {ep.audio?.bgm && <Audio src={staticFile(ep.audio.bgm)} volume={ep.audio.bgmVolume ?? 0.22} />}
    </AbsoluteFill>
  );
};

export const tabletSketchTemplate: TemplateEntry<TabletSketchPageScene> = {
  manifest: tabletSketchManifest,
  component: TabletSketchTemplate,
};
