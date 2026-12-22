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
import type { TemplateEntry, TemplateManifest, TemplateProps } from "../../core/contract";
import { loadTerrainPackage, MapAtlasEngine, VIEW_H, VIEW_W } from "./engine";
import rawManifest from "./manifest.json";
import { renderMapAtlasOverlay } from "./overlay2d";
import { generateProceduralTerrain, type LoadedTerrainData } from "./procedural";
import { getMapAtlasTheme } from "./theme";
import type { MapAtlasEpisode, MapAtlasSceneSpec } from "./types";

export const mapAtlasManifest = rawManifest as TemplateManifest;

const FONT_SPECS = [
  { family: "AtlasBarlow", src: "fonts/atlas/BarlowCondensed-Regular.ttf", weight: "400" },
  { family: "AtlasBarlow", src: "fonts/atlas/BarlowCondensed-Medium.ttf", weight: "500" },
  { family: "AtlasBarlow", src: "fonts/atlas/BarlowCondensed-SemiBold.ttf", weight: "600" },
  { family: "AtlasPretendard", src: "fonts/atlas/Pretendard-Regular.woff2", weight: "400" },
  { family: "AtlasPretendard", src: "fonts/atlas/Pretendard-Medium.woff2", weight: "500" },
  { family: "AtlasPretendard", src: "fonts/atlas/Pretendard-SemiBold.woff2", weight: "600" },
];

const useAtlasResources = (
  terrainMode: "tiles" | "procedural",
  terrainDir: string | undefined,
  proceduralPreset: "malacca" | "generic"
): { ready: boolean; terrain: LoadedTerrainData | null; error: string | null } => {
  const [state, setState] = useState<{
    ready: boolean;
    terrain: LoadedTerrainData | null;
    error: string | null;
  }>({ ready: false, terrain: null, error: null });

  const [handle] = useState(() =>
    delayRender(`Loading map-atlas resources (${terrainMode})`, { timeoutInMilliseconds: 60000 })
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
          const res = await face.load();
          document.fonts.add(res);
        } catch {
          // Non-fatal fallback
        }
      })
    );

    const loadTerrain = (async (): Promise<LoadedTerrainData> => {
      if (terrainMode === "tiles" && terrainDir) {
        const cleanDir = terrainDir.replace(/^\/+|\/+$/g, "");
        try {
          return await loadTerrainPackage((rel) => staticFile(`${cleanDir}/${rel}`));
        } catch (err) {
          // eslint-disable-next-line no-console
          console.warn("[map-atlas] Failed to load DEM tiles, falling back to procedural:", err);
          return generateProceduralTerrain(proceduralPreset);
        }
      }
      return generateProceduralTerrain(proceduralPreset);
    })();

    Promise.all([loadFonts, loadTerrain])
      .then(([, terrain]) => {
        if (!cancelled) {
          setState({ ready: true, terrain, error: null });
          continueRender(handle);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ ready: true, terrain: null, error: String(err) });
          continueRender(handle);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [handle, terrainMode, terrainDir, proceduralPreset]);

  return state;
};

export const MapAtlasTemplate: React.FC<TemplateProps<MapAtlasSceneSpec>> = ({ episode }) => {
  const ep = episode as MapAtlasEpisode;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const sceneSpec = ep.scenes[0];
  const theme = useMemo(() => getMapAtlasTheme(ep.themeSkin ?? "obsidian-gold"), [ep.themeSkin]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MapAtlasEngine | null>(null);

  const { ready, terrain, error } = useAtlasResources(
    ep.terrainMode,
    ep.terrainDir,
    sceneSpec?.proceduralPreset ?? "malacca"
  );

  // Build Three.js engine once terrain is loaded
  useEffect(() => {
    if (!terrain || !sceneSpec) return;
    const engine = new MapAtlasEngine(sceneSpec, theme, terrain, ep.terrainMode === "procedural");
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [terrain, sceneSpec, theme, ep.terrainMode]);

  // Render deterministic frame
  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!ready || !canvas || !engine || !sceneSpec) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const frameState = engine.renderFrame(ctx, t);
    renderMapAtlasOverlay(ctx, sceneSpec, frameState, theme, {
      credits: ep.credits ?? terrain?.meta.credits,
      showSubtitles: !ep.cleanMode && ep.showSubtitles !== false,
      showHud: !ep.cleanMode && ep.showHud === true,
      modeBadge: !ep.cleanMode ? ep.modeBadge : undefined,
      subtitles: ep.subtitles,
    });
  }, [ready, t, sceneSpec, theme, ep, terrain]);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.spaceBg }}>
      <canvas
        ref={canvasRef}
        width={VIEW_W}
        height={VIEW_H}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {error && (
        <div
          style={{
            position: "absolute",
            top: 24,
            left: 24,
            padding: "12px 18px",
            background: "rgba(180, 30, 30, 0.9)",
            color: "#fff",
            fontFamily: "monospace",
            fontSize: 16,
          }}
        >
          map-atlas error: {error}
        </div>
      )}
      {ep.audio?.narration && <Audio src={staticFile(ep.audio.narration)} />}
      {ep.audio?.bgm && <Audio src={staticFile(ep.audio.bgm)} volume={ep.audio.bgmVolume ?? 0.22} />}
    </AbsoluteFill>
  );
};

export const mapAtlasTemplate: TemplateEntry<MapAtlasSceneSpec> = {
  manifest: mapAtlasManifest,
  component: MapAtlasTemplate,
};

