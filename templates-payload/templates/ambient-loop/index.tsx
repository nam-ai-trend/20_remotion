import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SubtitleCue, TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import rawManifest from "./manifest.json";
import { AMB_H, AMB_W, renderAmbientScene } from "./renderer";
import { getAmbientLoopTheme } from "./theme";
import type { AmbientLoopEpisode, AmbientLoopScene, AmbientLoopTheme } from "./types";

export const ambientLoopManifest = rawManifest as TemplateManifest;

const FONT_SPECS = [
  { family: "AmbientSerifKR", src: "fonts/sketch/GowunBatang-Bold.ttf", weight: "700" },
  { family: "AmbientSansKR", src: "fonts/atlas/Pretendard-Regular.woff2", weight: "400" },
  { family: "AmbientSansKR", src: "fonts/atlas/Pretendard-Medium.woff2", weight: "500" },
  { family: "AmbientBarlow", src: "fonts/atlas/BarlowCondensed-Regular.ttf", weight: "400" },
];

const useAmbientResources = (scenes: AmbientLoopScene[]): { ready: boolean; images: Record<string, HTMLImageElement> } => {
  const [state, setState] = useState<{ ready: boolean; images: Record<string, HTMLImageElement> }>({
    ready: false,
    images: {},
  });
  const [handle] = useState(() => delayRender("Loading ambient-loop OFL fonts & artworks"));
  const imgSrcs = useMemo(
    () => Array.from(new Set(scenes.map((s) => s.bgImageSrc).filter((x): x is string => Boolean(x)))),
    [scenes]
  );

  useEffect(() => {
    let cancelled = false;
    const loadFonts = Promise.all(
      FONT_SPECS.map(async (f) => {
        try {
          const face = new FontFace(f.family, `url(${staticFile(f.src)})`, {
            weight: f.weight,
            display: "block",
          });
          document.fonts.add(await face.load());
        } catch {
          // Non-fatal
        }
      })
    );
    const loadImages = Promise.all(
      imgSrcs.map(
        (src) =>
          new Promise<[string, HTMLImageElement] | null>((resolve) => {
            const el = new Image();
            el.crossOrigin = "anonymous";
            el.onload = () => resolve([src, el]);
            el.onerror = () => resolve(null);
            el.src = staticFile(src);
          })
      )
    );

    Promise.all([loadFonts, loadImages]).then(([, pairs]) => {
      if (cancelled) return;
      const images: Record<string, HTMLImageElement> = {};
      for (const p of pairs) {
        if (p) images[p[0]] = p[1];
      }
      setState({ ready: true, images });
      continueRender(handle);
    });
    return () => {
      cancelled = true;
    };
  }, [handle, imgSrcs]);

  return state;
};

const CalmSubtitleOverlay: React.FC<{
  cues: SubtitleCue[];
  t: number;
  theme: AmbientLoopTheme;
}> = ({ cues, t, theme }) => {
  const cue = cues.find((c) => t >= c.startSec && t < c.endSec);
  if (!cue) return null;

  const fadeIn = Math.min(1, Math.max(0, (t - cue.startSec) / 0.65));
  const fadeOut = Math.min(1, Math.max(0, (cue.endSec - t) / 0.65));
  const opacity = fadeIn * fadeOut;

  return (
    <div
      style={{
        position: "absolute",
        left: 160,
        right: 160,
        bottom: 92,
        textAlign: "center",
        opacity,
        pointerEvents: "none",
        fontFamily: '"AmbientSerifKR", "AmbientSansKR", serif',
        fontSize: 44,
        lineHeight: 1.5,
        letterSpacing: "0.06em",
        color: theme.textPrimary,
        textShadow: "0 4px 28px rgba(0,0,0,0.65)",
      }}
    >
      {cue.text}
    </div>
  );
};

export const AmbientLoopTemplate: React.FC<TemplateProps<AmbientLoopScene>> = ({ episode }) => {
  const ep = episode as AmbientLoopEpisode;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { ready, images } = useAmbientResources(ep.scenes);

  const theme = useMemo(() => getAmbientLoopTheme(ep.themeSkin ?? "midnight-lighthouse"), [ep.themeSkin]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crossfadeSec = ep.crossfadeSec ?? 1.4;

  const { activeScene, nextScene, localT, blend } = useMemo(() => {
    let cursor = 0;
    for (let i = 0; i < ep.scenes.length; i++) {
      const sc = ep.scenes[i];
      if (t < cursor + sc.durationSec || i === ep.scenes.length - 1) {
        const lt = Math.max(0, t - cursor);
        const rem = sc.durationSec - lt;
        const nxt = i < ep.scenes.length - 1 && rem < crossfadeSec ? ep.scenes[i + 1] : null;
        const b = nxt ? Math.min(1, Math.max(0, 1 - rem / crossfadeSec)) : 0;
        return { activeScene: sc, nextScene: nxt, localT: lt, blend: b };
      }
      cursor += sc.durationSec;
    }
    return { activeScene: ep.scenes[0], nextScene: null, localT: t, blend: 0 };
  }, [ep.scenes, t, crossfadeSec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!ready || !canvas || !activeScene) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const curImg = activeScene.bgImageSrc ? images[activeScene.bgImageSrc] ?? null : null;
    renderAmbientScene(ctx, activeScene, localT, theme, curImg);
    if (nextScene && blend > 0.01) {
      const tmp = document.createElement("canvas");
      tmp.width = AMB_W;
      tmp.height = AMB_H;
      const tctx = tmp.getContext("2d");
      if (tctx) {
        const nxtImg = nextScene.bgImageSrc ? images[nextScene.bgImageSrc] ?? null : null;
        renderAmbientScene(tctx, nextScene, 0, theme, nxtImg);
        ctx.save();
        ctx.globalAlpha = blend;
        ctx.drawImage(tmp, 0, 0);
        ctx.restore();
      }
    }
  }, [ready, images, activeScene, nextScene, localT, blend, theme]);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.skyTop }}>
      <canvas
        ref={canvasRef}
        width={AMB_W}
        height={AMB_H}
        style={{ width: "100%", height: "100%", display: "block" }}
      />

      {/* Quiet poetic corner title */}
      {activeScene?.title && (
        <div
          style={{
            position: "absolute",
            left: 96,
            top: 82,
            pointerEvents: "none",
            opacity: 0.78,
          }}
        >
          <div
            style={{
              fontFamily: '"AmbientBarlow", sans-serif',
              fontSize: 22,
              letterSpacing: "0.28em",
              color: theme.pointLight,
            }}
          >
            {(activeScene.subtitle ?? "AMBIENT LOOP").toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 8,
              fontFamily: '"AmbientSerifKR", serif',
              fontSize: 44,
              letterSpacing: "0.08em",
              color: theme.textPrimary,
            }}
          >
            {activeScene.title}
          </div>
        </div>
      )}

      {ep.showSubtitles !== false && <CalmSubtitleOverlay cues={ep.subtitles} t={t} theme={theme} />}

      {ep.audio?.narration && <Audio src={staticFile(ep.audio.narration)} volume={0.92} />}
      {ep.audio?.bgm && <Audio src={staticFile(ep.audio.bgm)} volume={ep.audio.bgmVolume ?? 0.24} loop />}
    </AbsoluteFill>
  );
};

export const ambientLoopTemplate: TemplateEntry<AmbientLoopScene> = {
  manifest: ambientLoopManifest,
  component: AmbientLoopTemplate,
};

