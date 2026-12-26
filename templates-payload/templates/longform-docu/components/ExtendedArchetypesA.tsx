import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, interpolate, spring, staticFile } from "remotion";
import { KINETIC_PALETTE, clamp01, easeInOutCubic, easeOutCubic } from "./KineticKit";
import { WhipCamera } from "./ArchetypeStages";
import type { FullShotSpec } from "../types";
import { TYPOGRAPHY } from "../theme";

const P = KINETIC_PALETTE;

export interface StageProps {
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
  fps: number;
}

const Media: React.FC<{ video?: string; image?: string; style?: React.CSSProperties }> = ({ video, image, style }) =>
  video ? (
    <Loop durationInFrames={450}>
      <OffthreadVideo src={staticFile(video)} muted style={{ width: "100%", height: "100%", objectFit: "cover", ...style }} />
    </Loop>
  ) : image ? (
    <Img src={staticFile(image)} style={{ width: "100%", height: "100%", objectFit: "cover", ...style }} />
  ) : (
    <div style={{ width: "100%", height: "100%", background: "radial-gradient(ellipse at 40% 35%, #232A38 0%, #10141C 68%, #07090E 100%)", ...style }} />
  );

export interface ResolvedPanelItem {
  tag: string;
  title: string;
  sub: string;
  metric: string;
  img?: string;
  color?: string;
}

export function resolveShotPanels(
  shot: FullShotSpec,
  defaults: ResolvedPanelItem[],
): ResolvedPanelItem[] {
  if (shot.panels && shot.panels.length > 0) {
    return shot.panels.map((p, i) => ({
      tag: p.tag || defaults[i]?.tag || `0${i + 1}`,
      title: p.title,
      sub: p.sub || defaults[i]?.sub || "",
      metric: p.metric || defaults[i]?.metric || `STEP 0${i + 1}`,
      img: p.img || shot.bgImage,
      color: p.color || defaults[i]?.color,
    }));
  }
  if (shot.stackLayers && shot.stackLayers.length > 0) {
    return shot.stackLayers.slice(0, defaults.length).map((l, i) => ({
      tag: l.tag || defaults[i]?.tag || `0${i + 1}`,
      title: l.title,
      sub: l.detail || defaults[i]?.sub || "",
      metric: l.num || defaults[i]?.metric || `0${i + 1}`,
      img: l.img || shot.bgImage,
      color: defaults[i]?.color,
    }));
  }
  if (shot.splitCells && shot.splitCells.length > 0) {
    return shot.splitCells.slice(0, defaults.length).map((c, i) => ({
      tag: c.chip || defaults[i]?.tag || `0${i + 1}`,
      title: c.caption,
      sub: c.year || defaults[i]?.sub || "",
      metric: c.year || defaults[i]?.metric || `0${i + 1}`,
      img: c.img || shot.bgImage,
      color: defaults[i]?.color,
    }));
  }
  return defaults.map((d) => ({ ...d, img: d.img || shot.bgImage }));
}

/* 1. VISUAL INVESTIGATION — Shared timeline playhead + multi-evidence sync desk */
export const StageVisualInvestigation: React.FC<StageProps> = ({ shot, t, dur, localFrame }) => {
  const playX = interpolate(t, [0, dur], [8, 92], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#0C1017", padding: "96px 90px 186px 90px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: 24, height: "66%" }}>
          <div style={{ position: "relative", border: "1px solid rgba(255,255,255,0.22)", overflow: "hidden" }}>
            <Media video={shot.bgVideo} image={shot.bgImage} style={{ filter: "grayscale(0.9) contrast(1.2)", transform: `scale(${1.02 + t * 0.018})` }} />
            <div style={{ position: "absolute", left: 16, top: 14, background: "#D52B1E", color: "#FFF", padding: "4px 10px", fontFamily: TYPOGRAPHY.mono, fontSize: 15, fontWeight: 900 }}>
              EVIDENCE CAM // SYNCED
            </div>
          </div>
          <div style={{ background: "#141A24", border: "1px solid rgba(255,194,26,0.35)", padding: 28, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.accent, letterSpacing: 2 }}>{shot.kicker}</div>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 900, color: P.ink, lineHeight: 1.18, marginTop: 12 }}>
                {shot.headline.replace("\n", " ")}
              </div>
            </div>
            {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 22, color: "#B8C0CE", lineHeight: 1.4 }}>{shot.subline}</div>}
          </div>
        </div>
        {/* Bottom synchronized timeline track with moving playhead */}
        <div style={{ marginTop: 22, height: "28%", background: "#111620", border: "1px solid rgba(255,255,255,0.18)", position: "relative", padding: "18px 28px" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 15, color: P.muted, marginBottom: 14 }}>SYNCHRONIZED INVESTIGATION TIMELINE // PLAYHEAD</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, height: 96 }}>
            {["T+00 ARCHIVE", "T+02 CORROBORATION", "T+04 IMPACT", "T+06 RECORD"].map((lbl, i) => (
              <div key={i} style={{ background: i * 25 <= playX ? "rgba(255,194,26,0.16)" : "rgba(255,255,255,0.04)", borderTop: `3px solid ${i * 25 <= playX ? P.accent : "#323A4A"}`, padding: "10px 14px", fontFamily: TYPOGRAPHY.mono, fontSize: 15, color: P.ink }}>
                {lbl}
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", top: 0, bottom: 0, left: `${playX}%`, width: 3, background: "#FF4A3D", boxShadow: "0 0 14px #FF4A3D" }} />
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 2. TELESTRATOR — Freeze-frame photo with animated red circles, arrows & callout */
export const StageTelestrator: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const drawP = easeOutCubic(clamp01((t - 0.5) / 1.4));
  const arrowP = easeOutCubic(clamp01((t - 1.5) / 0.9));
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#090B10" }}>
        <Media image={shot.bgImage} style={{ filter: "grayscale(0.95) contrast(1.22) brightness(0.68)", transform: `scale(${1.02 + t * 0.01})` }} />
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          <ellipse cx={720} cy={460} rx={240} ry={155} fill="rgba(213,43,30,0.12)" stroke="#FF4A3D" strokeWidth={8} strokeDasharray={1300} strokeDashoffset={1300 * (1 - drawP)} />
          <path d="M 1180 320 Q 1020 380 950 430" fill="none" stroke="#FFC21A" strokeWidth={7} strokeDasharray={400} strokeDashoffset={400 * (1 - arrowP)} />
          {arrowP > 0.8 && <polygon points="940,435 972,412 968,448" fill="#FFC21A" />}
        </svg>
        <div style={{ position: "absolute", right: 96, top: 150, width: 620, background: "rgba(10,12,16,0.92)", borderLeft: "6px solid #FF4A3D", padding: "26px 32px" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 17, color: "#FF4A3D", letterSpacing: 2 }}>TELESTRATOR ANALYSIS // FREEZE FRAME</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 48, fontWeight: 900, color: P.ink, lineHeight: 1.18, marginTop: 10 }}>{shot.headline.replace("\n", " ")}</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 22, color: "#D6DCE6", marginTop: 14 }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 3. NEWS PACKAGE — Broadcast L-bar studio layout + side rundown + live ticker */
export const StageNewsPackage: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const activeRow = Math.min(3, Math.floor(t / 1.4));
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#0B111C" }}>
        {/* Main Broadcast Window (top-left) */}
        <div style={{ position: "absolute", left: 86, top: 96, width: 1220, height: 675, border: "2px solid #2A3A54", overflow: "hidden" }}>
          <Media video={shot.bgVideo} image={shot.bgImage} style={{ filter: "grayscale(0.7) contrast(1.15)", transform: `scale(${1.02 + t * 0.015})` }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "linear-gradient(90deg, rgba(11,17,28,0.96) 0%, rgba(11,17,28,0.82) 100%)", padding: "18px 28px", borderTop: `4px solid ${P.accent}` }}>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.accent, letterSpacing: 2 }}>SPECIAL REPORT // {shot.kicker}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 900, color: "#FFF", marginTop: 4 }}>{shot.headline.replace("\n", " ")}</div>
          </div>
        </div>
        {/* Right Rundown Panel */}
        <div style={{ position: "absolute", right: 86, top: 96, width: 495, height: 675, background: "#111A2B", border: "2px solid #2A3A54", padding: "24px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: P.accent, borderBottom: "2px solid #2A3A54", paddingBottom: 10 }}>RUNDOWN // CH {shot.chapterNum}</div>
          {["01 · BACKGROUND", "02 · MARKET SIGNAL", "03 · BANKING IMPACT", "04 · VERIFIED RECORD"].map((item, idx) => (
            <div key={idx} style={{ padding: "16px 18px", background: idx === activeRow ? "#D52B1E" : "rgba(255,255,255,0.05)", borderLeft: `4px solid ${idx <= activeRow ? P.accent : "#3B4A63"}`, fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 800, color: "#FFF" }}>
              {item}
            </div>
          ))}
          <div style={{ marginTop: "auto", fontFamily: TYPOGRAPHY.sans, fontSize: 20, color: "#B8C4D8", lineHeight: 1.4 }}>{shot.subline || shot.chapterTitle}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 4. CITY SYMPHONY — 100% Full-bleed cinema crop (2.39:1 letterbox) + minimal centered title */
export const StageCitySymphony: React.FC<StageProps> = ({ shot, t, dur, localFrame }) => {
  const sc = interpolate(t, [0, dur], [1.03, 1.15], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#000000" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 135, bottom: 205, overflow: "hidden" }}>
          <Media video={shot.bgVideo} image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.32) brightness(0.56)", transform: `scale(${sc})` }} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 75% at 50% 50%, transparent 25%, rgba(0,0,0,0.82) 100%)" }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 140px" }}>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, letterSpacing: 6, color: P.accent }}>{shot.kicker}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 74, fontWeight: 900, color: "#F7F3E9", lineHeight: 1.14, marginTop: 14, textShadow: "0 14px 48px rgba(0,0,0,0.9)" }}>
              {shot.headline}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 5. ENGRAVING — Copperplate laid cream paper, bevelled plate mark & magnified detail circle */
export const StageEngraving: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const reveal = easeOutCubic(clamp01(t / 1.1));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "#EFE6D0", color: "#1A1713", padding: "94px 110px 184px 110px" }}>
        <div style={{ width: "100%", height: "100%", border: "4px double #2C261E", boxShadow: "inset 0 0 0 8px #EFE6D0, inset 0 0 0 10px #2C261E", padding: "36px 46px", display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 40, alignItems: "center" }}>
          <div style={{ position: "relative", height: "100%", border: "2px solid #2C261E", overflow: "hidden" }}>
            <Media image={shot.bgImage} style={{ filter: "grayscale(1) sepia(0.32) contrast(1.45)", transform: `scale(${1.02 + t * 0.015})` }} />
            <div style={{ position: "absolute", right: 18, bottom: 18, width: 170, height: 170, borderRadius: "50%", border: "4px solid #1A1713", overflow: "hidden", boxShadow: "0 12px 30px rgba(0,0,0,0.4)", transform: `scale(${reveal})` }}>
              <Media image={shot.bgImage} style={{ width: "190%", height: "190%", marginLeft: "-40%", marginTop: "-30%", filter: "grayscale(1) contrast(1.6)" }} />
            </div>
          </div>
          <div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, letterSpacing: 3, borderBottom: "2px solid #2C261E", paddingBottom: 8 }}>PLATE {shot.chapterNum} // ARCHIVE ENGRAVING</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, lineHeight: 1.16, marginTop: 22 }}>{shot.headline}</div>
            {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 23, color: "#443D32", marginTop: 20, lineHeight: 1.45 }}>{shot.subline}</div>}
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 6. RISOGRAPH — Two-tone Navy (#1A3365) + Crimson (#D52B1E) misregistered print poster */
export const StageRisograph: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const shift = interpolate(easeOutCubic(clamp01(t / 0.8)), [0, 1], [16, 5]);
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F4EFE3", padding: "98px 96px 186px 96px" }}>
        <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(26,51,101,0.12) 1.5px, transparent 1.5px)", backgroundSize: "10px 10px" }} />
        <div style={{ position: "relative", height: "100%", display: "grid", gridTemplateColumns: "1fr 1.15fr", gap: 44, alignItems: "center" }}>
          <div>
            <div style={{ display: "inline-block", background: "#1A3365", color: "#F4EFE3", padding: "6px 16px", fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900 }}>RISO PRINT // {shot.chapterNum}</div>
            <div style={{ position: "relative", marginTop: 20 }}>
              <div style={{ position: "absolute", left: shift, top: shift, fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, color: "rgba(213,43,30,0.48)", lineHeight: 1.14 }}>{shot.headline}</div>
              <div style={{ position: "relative", fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, color: "#1A3365", lineHeight: 1.14 }}>{shot.headline}</div>
            </div>
            {shot.subline && <div style={{ marginTop: 22, fontFamily: TYPOGRAPHY.sans, fontSize: 24, fontWeight: 700, color: "#2D3B55" }}>{shot.subline}</div>}
          </div>
          <div style={{ position: "relative", height: "86%" }}>
            <div style={{ position: "absolute", inset: 0, transform: `translate(${shift * 2}px, ${shift * 2}px)`, background: "#D52B1E", opacity: 0.85 }} />
            <div style={{ position: "relative", width: "100%", height: "100%", border: "4px solid #1A3365", overflow: "hidden" }}>
              <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.45) brightness(0.95)", mixBlendMode: "multiply" }} />
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 7. SILKSCREEN POSTER — Bold 3-color symmetrical poster with giant background year/chapter */
export const StageSilkscreenPoster: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const sc = easeOutCubic(clamp01(t / 0.9));
  return (
    <WhipCamera localFrame={localFrame} dir="down">
      <AbsoluteFill style={{ background: "#1B2A38", color: "#F5ECD7", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: TYPOGRAPHY.mono, fontSize: 420, fontWeight: 900, color: "rgba(255,194,26,0.09)", letterSpacing: -14 }}>
          1929
        </div>
        <div style={{ position: "absolute", left: "50%", top: 108, width: 1040, marginLeft: -520, textAlign: "center" }}>
          <div style={{ height: 390, border: "6px solid #F5ECD7", boxShadow: "0 20px 0 #D52B1E", overflow: "hidden", transform: `scale(${0.94 + sc * 0.06})` }}>
            <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.5) sepia(0.2)" }} />
          </div>
          <div style={{ marginTop: 40, fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, color: "#FFC21A", lineHeight: 1.14 }}>{shot.headline.replace("\n", " ")}</div>
          {shot.subline && <div style={{ marginTop: 12, fontFamily: TYPOGRAPHY.sans, fontSize: 23, color: "#E6DEC8" }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 8. SCRATCHBOARD — Pure black ink board with crisp white etched lines & single red focal bar */
export const StageScratchboard: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const sweep = easeOutCubic(clamp01(t / 1.2));
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#060606", padding: "105px 110px 185px 110px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, height: "100%", alignItems: "center" }}>
          <div style={{ height: "90%", border: "2px solid #FFFFFF", padding: 14, position: "relative" }}>
            <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(2.1) brightness(0.9)" }} />
            <div style={{ position: "absolute", left: -12, top: 36, width: `${sweep * 220}px`, height: 14, background: "#D52B1E" }} />
          </div>
          <div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, color: "#D52B1E", letterSpacing: 3 }}>ETCHED RECORD // {shot.kicker}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 58, fontWeight: 900, color: "#FFFFFF", lineHeight: 1.16, marginTop: 18 }}>{shot.headline}</div>
            <div style={{ marginTop: 28, height: 3, width: `${sweep * 100}%`, background: "#FFFFFF" }} />
            {shot.subline && <div style={{ marginTop: 22, fontFamily: TYPOGRAPHY.sans, fontSize: 23, color: "#BDBDBD" }}>{shot.subline}</div>}
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 9. SWISS MOTION — 12-column International Typographic Style asymmetric spread */
export const StageSwissMotion: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const reveal = easeOutCubic(clamp01(t / 0.85));
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F2F0EA", color: "#111111", padding: "96px 96px 186px 96px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "5fr 7fr", gap: 36, height: "100%", borderTop: "6px solid #111111", paddingTop: 26 }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", borderRight: "2px solid #111111", paddingRight: 30 }}>
            <div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 120, fontWeight: 900, lineHeight: 0.9, color: "#D52B1E" }}>{shot.chapterNum}</div>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 48, fontWeight: 900, lineHeight: 1.15, marginTop: 20 }}>{shot.headline}</div>
            </div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 17, color: "#444" }}>{shot.kicker}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ flex: 1, overflow: "hidden", clipPath: `inset(0 ${(1 - reveal) * 100}% 0 0)` }}>
              <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.25)" }} />
            </div>
            {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 24, fontWeight: 700, borderTop: "2px solid #111", paddingTop: 14 }}>{shot.subline}</div>}
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 10. BAUHAUS SHAPES — Rich archival photo + bold geometric proportion cards (zero empty boxes) */
export const StageBauhausShapes: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const p = easeOutCubic(clamp01(t / 1.1));
  const palettes = [
    { bg: "#141414", fg: "#F5F0E4", accent: "#FFC21A" },
    { bg: "#B82318", fg: "#FFFFFF", accent: "#FFC21A" },
    { bg: "#16355E", fg: "#FFFFFF", accent: "#FFC21A" },
  ];
  const resolved = resolveShotPanels(shot, [
    { tag: "PHASE 01", title: shot.kicker || "핵심 배경", sub: "", metric: "STEP 01", img: shot.bgImage },
    { tag: "PHASE 02", title: shot.headline.replace("\n", " ").slice(0, 18), sub: "", metric: "STEP 02", img: shot.bgImage },
    { tag: "PHASE 03", title: shot.subline?.slice(0, 18) || "구조적 결과", sub: "", metric: "STEP 03", img: shot.bgImage },
  ]);
  const cards = resolved.slice(0, 3).map((item, i) => ({
    phase: item.tag,
    title: item.title,
    metric: item.metric,
    img: item.img,
    ...palettes[i % palettes.length],
  }));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "#EDE7D9", color: "#121212", padding: "96px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, letterSpacing: 3, color: "#D52B1E" }}>STRUCTURAL PROPORTION // {shot.kicker}</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, marginTop: 6 }}>{shot.headline.replace("\n", " ")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28, marginTop: 28, height: 500 }}>
          {cards.map((c, i) => (
            <div key={i} style={{ background: c.bg, color: c.fg, padding: 22, display: "flex", flexDirection: "column", justifyContent: "space-between", transform: `translateY(${(1 - p) * (20 + i * 16)}px)`, boxShadow: "12px 12px 0 rgba(18,18,18,0.22)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: c.accent }}>{c.phase}</span>
                <span style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, background: "rgba(0,0,0,0.35)", padding: "3px 10px" }}>{c.metric}</span>
              </div>
              <div style={{ height: 270, overflow: "hidden", border: `3px solid ${c.accent}`, margin: "14px 0" }}>
                <Media image={c.img} style={{ filter: "grayscale(1) contrast(1.32)", transform: `scale(${1.02 + t * 0.015})` }} />
              </div>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 32, fontWeight: 900 }}>{c.title}</div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 11. SPY TITLES — 1960s Saul Bass inspired vertical curtain slice reveal */
export const StageSpyTitles: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const open = easeInOutCubic(clamp01(t / 1.0));
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#0A0A0A", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
          {[0, 1, 2, 3, 4].map((i) => {
            const slideY = (1 - easeOutCubic(clamp01((t - i * 0.1) / 0.65))) * (i % 2 === 0 ? -900 : 900);
            return (
              <div key={i} style={{ overflow: "hidden", transform: `translateY(${slideY}px)`, position: "relative" }}>
                <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.4) brightness(0.45)" }} />
                {i === 2 && <AbsoluteFill style={{ background: "rgba(213,43,30,0.45)", mixBlendMode: "multiply" }} />}
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 110, right: 110, top: "34%", textAlign: "center", opacity: open }}>
          <div style={{ display: "inline-block", background: "#D52B1E", color: "#FFF", padding: "6px 20px", fontFamily: TYPOGRAPHY.mono, fontSize: 20, letterSpacing: 4 }}>{shot.kicker}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 72, fontWeight: 900, color: "#FFF", marginTop: 18, textShadow: "0 12px 40px rgba(0,0,0,0.95)" }}>{shot.headline}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 12. SCALE ZOOM — Concentric magnitude circles showing dramatic scale jump */
export const StageScaleZoom: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const z = easeOutCubic(clamp01(t / 1.6));
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#081224", overflow: "hidden" }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          {[140, 290, 460].map((r, i) => (
            <circle key={i} cx={620} cy={490} r={r * z} fill={i === 2 ? "rgba(213,43,30,0.12)" : "rgba(255,194,26,0.08)"} stroke={i === 2 ? "#FF4A3D" : "#FFC21A"} strokeWidth={i === 2 ? 4 : 2} strokeDasharray={i === 1 ? "12 8" : "none"} />
          ))}
          <text x={620} y={498} textAnchor="middle" fill="#FFC21A" fontSize={38} fontWeight={900} fontFamily="monospace">SCALE ×{Math.round(1 + z * 5)}</text>
        </svg>
        <div style={{ position: "absolute", right: 100, top: 200, width: 680 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>MAGNITUDE COMPARISON // {shot.chapterNum}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 58, fontWeight: 900, color: "#FFF", lineHeight: 1.16, marginTop: 14 }}>{shot.headline}</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 24, color: "#B8C7E0", marginTop: 22, lineHeight: 1.45 }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 13. BLUEPRINT — Prussian blue cyanotype engineering drawing with embedded archival plates (no empty boxes) */
export const StageBlueprint: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const d = easeOutCubic(clamp01(t / 1.3));
  const colors = ["#9CD0FF", "#FFC21A", "#FF6E63"];
  const nodes = resolveShotPanels(shot, [
    { tag: "01 // INPUT", title: shot.kicker || "핵심 변수", sub: "구조적 출발점", metric: "01", img: shot.bgImage, color: colors[0] },
    { tag: "02 // MECHANISM", title: shot.headline.replace("\n", " ").slice(0, 18), sub: "인과 연결 · 작동 구조", metric: "02", img: shot.bgImage, color: colors[1] },
    { tag: "03 // IMPACT", title: "최종 파급", sub: shot.subline?.slice(0, 28) || "구조적 전환점", metric: "03", img: shot.bgImage, color: colors[2] },
  ]).slice(0, 3).map((item, i) => ({ ...item, color: item.color || colors[i % colors.length] }));
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #123F73 0%, #0A274A 75%, #071B36 100%)", padding: "96px 96px 186px 96px" }}>
        <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.09) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
        <div style={{ position: "relative", height: "100%", border: "2px solid rgba(255,255,255,0.65)", padding: "28px 36px", display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, color: "#9CD0FF", letterSpacing: 3 }}>BLUEPRINT SCHEMATIC // DWG-{shot.chapterNum}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 50, fontWeight: 900, color: "#FFFFFF", marginTop: 6 }}>{shot.headline.replace("\n", " ")}</div>
          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 36, marginTop: 26, alignItems: "stretch" }}>
            {nodes.map((n, i) => (
              <div key={i} style={{ border: `2px solid ${n.color}`, background: "rgba(6,24,48,0.78)", padding: 18, display: "flex", flexDirection: "column", justifyContent: "space-between", opacity: easeOutCubic(clamp01((t - i * 0.35) / 0.5)) }}>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 17, fontWeight: 900, color: n.color }}>{n.tag}</div>
                <div style={{ height: 220, overflow: "hidden", border: `1px solid ${n.color}`, margin: "12px 0" }}>
                  <Media image={n.img} style={{ filter: "grayscale(1) contrast(1.35) brightness(0.9)", mixBlendMode: "luminosity" }} />
                </div>
                <div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 30, fontWeight: 900, color: "#FFF" }}>{n.title}</div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 19, color: "#B8D8F8", marginTop: 4 }}>{n.sub}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", left: "34%", top: "56%", width: `${d * 34}px`, height: 3, background: "#FFC21A" }} />
          <div style={{ position: "absolute", left: "67%", top: "56%", width: `${d * 34}px`, height: 3, background: "#FF6E63" }} />
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 14. PEN PLOTTER — Upgraded to Pro Financial Area Chart + Archival Backdrop + Data Callouts */
export const StagePenPlotter: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const draw = easeInOutCubic(clamp01(t / 1.8));
  const series = [
    { x: 140, y: 340, yr: "1921", val: "63 pt" },
    { x: 460, y: 245, yr: "1925", val: "150 pt" },
    { x: 800, y: 85, yr: "1929.09", val: "381 pt (PEAK)" },
    { x: 1120, y: 270, yr: "1929.11", val: "198 pt (−48%)" },
    { x: 1480, y: 370, yr: "1932", val: "41 pt (−89%)" },
  ];
  const polyPts = series.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPts = `140,415 ${polyPts} 1480,415`;

  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#0B0E14", color: "#F5F2EA", padding: "94px 96px 186px 96px" }}>
        <AbsoluteFill style={{ opacity: 0.14 }}>
          <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.3)" }} />
        </AbsoluteFill>
        <div style={{ position: "relative", height: "100%", border: "1px solid rgba(255,194,26,0.35)", background: "rgba(11,14,20,0.88)", padding: "28px 36px", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 17, color: P.accent, letterSpacing: 2.5 }}>MARKET TRAJECTORY // {shot.kicker}</div>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 48, fontWeight: 900, marginTop: 4 }}>{shot.headline.replace("\n", " ")}</div>
            </div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, fontWeight: 900, color: "#FF4A3D", background: "rgba(255,74,61,0.14)", border: "1px solid #FF4A3D", padding: "6px 14px" }}>
              PEAK → TROUGH TRACE
            </div>
          </div>
          <svg viewBox="0 0 1620 460" style={{ width: "100%", flex: 1, marginTop: 14 }}>
            <defs>
              <linearGradient id="areaRed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF4A3D" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#FF4A3D" stopOpacity="0.02" />
              </linearGradient>
              <clipPath id="revealPlot"><rect x={0} y={0} width={140 + draw * 1420} height={460} /></clipPath>
            </defs>
            {[100, 200, 300, 415].map((gy, i) => (
              <g key={i}>
                <line x1={120} y1={gy} x2={1540} y2={gy} stroke="rgba(255,255,255,0.12)" strokeDasharray="6 6" />
                <text x={105} y={gy + 6} textAnchor="end" fill="#8B929E" fontSize={16} fontFamily="monospace">{[400, 250, 120, 0][i]}</text>
              </g>
            ))}
            <g clipPath="url(#revealPlot)">
              <polygon points={areaPts} fill="url(#areaRed)" />
              <polyline points={polyPts} fill="none" stroke="#FFC21A" strokeWidth={6} strokeLinejoin="round" />
            </g>
            {series.map((pt, i) => {
              const show = draw >= i / (series.length - 1) - 0.05;
              return show ? (
                <g key={i}>
                  <circle cx={pt.x} cy={pt.y} r={9} fill={i >= 3 ? "#FF4A3D" : "#FFC21A"} stroke="#0B0E14" strokeWidth={3} />
                  <text x={pt.x} y={pt.y - 18} textAnchor="middle" fill={i >= 3 ? "#FF7B72" : "#FFC21A"} fontSize={20} fontWeight={900} fontFamily="monospace">{pt.val}</text>
                  <text x={pt.x} y={445} textAnchor="middle" fill="#CFD6E0" fontSize={18} fontFamily="monospace">{pt.yr}</text>
                </g>
              ) : null;
            })}
          </svg>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 15. ASSEMBLY LINE — 3-Floor Cross-section with embedded archival photos per floor */
export const StageAssemblyLine: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const flow = (t * 80) % 40;
  const floorStyles = [
    { bg: "#1B1E28", border: "#FFC21A" },
    { bg: "#161B26", border: "#60A5FA" },
    { bg: "#221417", border: "#FF4A3D" },
  ];
  const floors = resolveShotPanels(shot, [
    { tag: "3F · SURFACE LAYER", title: shot.kicker || "겉으로 드러난 현상", sub: "", metric: "3F", img: shot.bgImage },
    { tag: "2F · CORE SYSTEM", title: shot.headline.replace("\n", " ").slice(0, 22), sub: "", metric: "2F", img: shot.bgImage },
    { tag: "1F · FOUNDATION", title: shot.subline?.slice(0, 24) || "근본 원인과 결과", sub: "", metric: "1F", img: shot.bgImage },
  ]).slice(0, 3).map((item, i) => ({
    fl: item.tag,
    desc: item.title,
    img: item.img,
    ...floorStyles[i % floorStyles.length],
  }));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "#0B0E14", color: "#F5F2EA", padding: "94px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: P.accent }}>SYSTEM CUTAWAY // 3-LEVEL TRANSMISSION</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 50, fontWeight: 900, marginTop: 4 }}>{shot.headline.replace("\n", " ")}</div>
        <div style={{ marginTop: 20, display: "grid", gridTemplateRows: "1fr 1fr 1fr", gap: 16, height: 530 }}>
          {floors.map((f, i) => (
            <div key={i} style={{ background: f.bg, border: `2px solid ${f.border}`, padding: "14px 22px", display: "grid", gridTemplateColumns: "240px 1fr 220px", gap: 24, alignItems: "center" }}>
              <div style={{ height: 128, overflow: "hidden", border: `1px solid ${f.border}` }}>
                <Media image={f.img} style={{ filter: "grayscale(1) contrast(1.25)" }} />
              </div>
              <div>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 17, fontWeight: 900, color: f.border }}>{f.fl}</div>
                <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 30, fontWeight: 900, marginTop: 6 }}>{f.desc}</div>
              </div>
              <div style={{ width: 210, height: 16, backgroundImage: `repeating-linear-gradient(90deg, ${f.border} 0 18px, rgba(255,255,255,0.12) 18px 36px)`, backgroundPositionX: flow, border: "1px solid rgba(255,255,255,0.25)" }} />
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 16. TEARDOWN — Exploded 4-part mechanical breakdown with hairline callouts */
export const StageTeardown: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const spread = easeOutCubic(clamp01(t / 1.1));
  const parts = resolveShotPanels(shot, [
    { tag: "01 · INPUT", title: "PART 01", sub: "", metric: "01", img: shot.bgImage },
    { tag: "02 · DRIVER", title: "PART 02", sub: "", metric: "02", img: shot.bgImage },
    { tag: "03 · SPREAD", title: "PART 03", sub: "", metric: "03", img: shot.bgImage },
    { tag: "04 · IMPACT", title: "PART 04", sub: "", metric: "04", img: shot.bgImage },
  ]).slice(0, 4);
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#12151C", padding: "98px 96px 186px 96px" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, color: P.accent, letterSpacing: 3 }}>EXPLODED TEARDOWN // {shot.chapterNum}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 56, fontWeight: 900, color: "#FFF", marginTop: 8 }}>{shot.headline.replace("\n", " ")}</div>
        </div>
        <div style={{ marginTop: 48, display: "flex", justifyContent: "center", gap: Math.round(16 + spread * 44), alignItems: "center", height: 420 }}>
          {parts.map((pt, i) => (
            <div key={i} style={{ width: 340, height: 340, background: "linear-gradient(145deg, #1E2430 0%, #0F131A 100%)", border: `2px solid ${i === 3 ? P.alert : P.accent}`, padding: 26, transform: `translateY(${(i - 1.5) * spread * 22}px)`, display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: "0 24px 50px rgba(0,0,0,0.6)" }}>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 22, fontWeight: 900, color: i === 3 ? P.alert : P.accent }}>{pt.tag}</div>
              <div style={{ height: 150, overflow: "hidden", border: "1px solid rgba(255,255,255,0.2)" }}><Media image={pt.img} style={{ filter: "grayscale(1) contrast(1.2)" }} /></div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.muted }}>{pt.title}</div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 17. INSTRUCTION MANUAL — Rich 3-Step Illustrated Field Manual (each box paired with real archival photo!) */
export const StageInstructionManual: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const steps = resolveShotPanels(shot, [
    { tag: "01", title: shot.kicker || "초기 신호", sub: "핵심 단서의 시작", metric: "01", img: shot.bgImage },
    { tag: "02", title: shot.headline.replace("\n", " ").slice(0, 18), sub: "구조적 전개", metric: "02", img: shot.bgImage },
    { tag: "03", title: "구조적 결과", sub: shot.subline?.slice(0, 32) || "핵심 결론", metric: "03", img: shot.bgImage },
  ]).slice(0, 3).map((item, i) => ({
    n: `0${i + 1}`,
    title: item.title,
    sub: item.sub,
    img: item.img,
  }));
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F5F1E6", color: "#141414", padding: "94px 96px 186px 96px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "4px solid #141414", paddingBottom: 12 }}>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 48, fontWeight: 900 }}>{shot.headline.replace("\n", " ")}</div>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, fontWeight: 900, background: "#141414", color: "#FFC21A", padding: "8px 18px", alignSelf: "center" }}>FIELD MANUAL // CH.{shot.chapterNum}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28, marginTop: 26, height: 525 }}>
          {steps.map((st, i) => {
            const on = t >= i * 0.75;
            return (
              <div key={i} style={{ border: `3px solid ${i === 2 ? "#D52B1E" : "#141414"}`, padding: 20, background: on ? "#FFFFFF" : "#EAE5D9", opacity: on ? 1 : 0.42, display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: on ? "8px 8px 0 rgba(20,20,20,0.16)" : "none" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ width: 52, height: 52, borderRadius: "50%", background: i === 2 ? "#D52B1E" : "#141414", color: "#FFF", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: TYPOGRAPHY.mono, fontSize: 24, fontWeight: 900 }}>{st.n}</div>
                  <span style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 15, fontWeight: 800, color: "#555" }}>STEP {st.n} // ARCHIVE</span>
                </div>
                <div style={{ height: 270, overflow: "hidden", border: "2px solid #141414", margin: "14px 0" }}>
                  <Media image={st.img} style={{ filter: "grayscale(1) contrast(1.32) sepia(0.14)", transform: `scale(${1.02 + t * 0.014})` }} />
                </div>
                <div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 32, fontWeight: 900 }}>{st.title}</div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 20, color: "#444", marginTop: 6 }}>{st.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

