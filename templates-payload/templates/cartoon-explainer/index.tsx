import React, { useEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { TemplateEntry, TemplateProps } from "../../core/contract";
import { renderComicHistoryFrame } from "./engine/pageRenderer";
import manifest from "./manifest.json";
import { COMIC_PALETTE, GOOGLE_FONTS_HREF } from "./theme";
import type { ComicHistoryEpisodeInput, ComicPanelSpec } from "./types";

const collectImagePaths = (episode: ComicHistoryEpisodeInput): string[] => {
  const urls = new Set<string>();
  for (const panel of episode.scenes) {
    if (panel.bgImageSrc) urls.add(panel.bgImageSrc);
    if (panel.backdropProp?.src) urls.add(panel.backdropProp.src);
    for (const prop of panel.props ?? []) {
      if (prop.src) urls.add(prop.src);
    }
    for (const actor of panel.actors ?? []) {
      const p = actor.parts;
      if (p.headNeutral) urls.add(p.headNeutral);
      if (p.headAlt) urls.add(p.headAlt);
      if (p.headShock) urls.add(p.headShock);
      if (p.hat) urls.add(p.hat);
      if (p.torso) urls.add(p.torso);
      if (p.upperArm) urls.add(p.upperArm);
      if (p.forearm) urls.add(p.forearm);
      if (p.leg) urls.add(p.leg);
    }
  }
  return Array.from(urls);
};

export const CartoonExplainerTemplate: React.FC<TemplateProps<ComicPanelSpec>> = ({ episode }) => {
  const comicEpisode = episode as ComicHistoryEpisodeInput;
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const panelBuffersRef = useRef<Record<string, HTMLCanvasElement>>({});
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  const imagePaths = useMemo(() => collectImagePaths(comicEpisode), [comicEpisode]);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Load comic-history fonts and Flow CLI puppet parts"));

  useEffect(() => {
    let cancelled = false;

    const loadFonts = async () => {
      if (typeof document === "undefined") return;
      if (!document.querySelector(`link[href="${GOOGLE_FONTS_HREF}"]`)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = GOOGLE_FONTS_HREF;
        document.head.appendChild(link);
      }
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font load rejection in offline headless environments
      }
    };

    const loadImages = async () => {
      await Promise.all(
        imagePaths.map(
          (relPath) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.crossOrigin = "anonymous";
              img.onload = () => {
                imagesRef.current[relPath] = img;
                resolve();
              };
              img.onerror = () => {
                resolve();
              };
              img.src = relPath.startsWith("http") || relPath.startsWith("/") ? relPath : staticFile(relPath);
            })
        )
      );
    };

    Promise.all([loadFonts(), loadImages()]).finally(() => {
      if (!cancelled) {
        setReady(true);
        continueRender(handle);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [handle, imagePaths]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    const tSec = frame / fps;
    renderComicHistoryFrame(canvas, comicEpisode, tSec, imagesRef.current, panelBuffersRef.current);
  }, [comicEpisode, fps, frame, ready]);

  return (
    <AbsoluteFill style={{ backgroundColor: COMIC_PALETTE.tableSurface }}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {comicEpisode.audio?.narration ? (
        <Audio src={staticFile(comicEpisode.audio.narration)} volume={1.0} />
      ) : null}
      {comicEpisode.audio?.bgm ? (
        <Audio
          src={staticFile(comicEpisode.audio.bgm)}
          volume={comicEpisode.audio.bgmVolume ?? 0.22}
          loop
        />
      ) : null}
    </AbsoluteFill>
  );
};

export const cartoonExplainerTemplate: TemplateEntry<ComicPanelSpec> = {
  manifest: manifest as TemplateEntry<ComicPanelSpec>["manifest"],
  component: CartoonExplainerTemplate,
};

export * from "./types";
export * from "./theme";

