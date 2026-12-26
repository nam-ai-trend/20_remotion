import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, interpolate, staticFile } from "remotion";
import { KINETIC_PALETTE, clamp01, easeInOutCubic, easeOutCubic } from "./KineticKit";
import { WhipCamera } from "./ArchetypeStages";
import { resolveShotPanels, type StageProps } from "./ExtendedArchetypesA";
import { TYPOGRAPHY } from "../theme";

const P = KINETIC_PALETTE;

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

/* 18. SILENT FILM — 1920s ornate intertitle card inside 4:3 flickering gate */
export const StageSilentFilm: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const flicker = 0.94 + ((localFrame * 31) % 7) * 0.014;
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#050505", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 1380, height: 820, marginBottom: 40, border: "4px double #E5D9BD", padding: 28, background: "#0F0E0C", opacity: flicker, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", boxShadow: "inset 0 0 90px rgba(0,0,0,0.9)" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, letterSpacing: 6, color: "#D6C59E" }}>— ACT {shot.chapterNum} · INTERTITLE —</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 68, fontWeight: 900, color: "#F5EFE0", lineHeight: 1.24, marginTop: 26, maxWidth: 1080 }}>“{shot.headline.replace("\n", " ")}”</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 26, color: "#BEB093", marginTop: 28, maxWidth: 940 }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 19. DOUBLE EXPOSURE — Archival silhouette window holding secondary archival motion */
export const StageDoubleExposure: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const drift = interpolate(t, [0, 7], [-20, 24], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#0E1015", overflow: "hidden" }}>
        <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.4) brightness(0.45)", transform: `scale(1.06) translateX(${drift}px)` }} />
        <AbsoluteFill style={{ mixBlendMode: "screen", opacity: 0.55 }}>
          <Media video={shot.bgVideo} image={shot.bgImage} style={{ filter: "grayscale(1) sepia(0.4) contrast(1.3)", transform: `scale(1.12) translateX(${-drift}px)` }} />
        </AbsoluteFill>
        <div style={{ position: "absolute", left: 110, bottom: 230, maxWidth: 1100 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>DOUBLE EXPOSURE // {shot.kicker}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 68, fontWeight: 900, color: "#FFF", textShadow: "0 12px 42px rgba(0,0,0,0.9)", marginTop: 10 }}>{shot.headline}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 20. ASCII CRT — Monochrome phosphor teletype terminal dispatch */
export const StageAsciiCrt: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const lines = [
    `> WIRE_LOG // CH_${shot.chapterNum} // ${shot.id}`,
    `> SUBJECT: ${shot.headline.replace("\n", " ")}`,
    `> DETAIL : ${shot.subline || shot.chapterTitle}`,
    `> STATUS : ARCHIVE_VERIFIED [OK]`,
  ];
  const full = lines.join("\n");
  const visible = full.slice(0, Math.min(full.length, Math.floor(t * 46)));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "#040A06", padding: "105px 110px 186px 110px" }}>
        <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(0,255,120,0.05) 0 2px, transparent 2px 5px)", pointerEvents: "none" }} />
        <div style={{ height: "100%", border: "3px solid #2EE67A", background: "rgba(4,20,10,0.92)", padding: "44px 52px", boxShadow: "inset 0 0 80px rgba(46,230,122,0.12)" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 22, color: "#2EE67A", marginBottom: 24 }}>TELETYPE TERMINAL // 1929–1934 ARCHIVE</div>
          <pre style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 36, lineHeight: 1.55, color: "#98FFBE", whiteSpace: "pre-wrap", textShadow: "0 0 12px rgba(46,230,122,0.45)" }}>
            {visible}█
          </pre>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 21. SCRATCH FILM — 35mm sprocket-hole film strip scrolling horizontally */
export const StageScratchFilm: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const scrollX = -t * 75;
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#0B0B0D", padding: "110px 0 190px 0", justifyContent: "space-between", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "0 96px" }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, color: P.accent, letterSpacing: 3 }}>35MM CONTACT STRIP // {shot.kicker}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: "#FFF", marginTop: 6 }}>{shot.headline.replace("\n", " ")}</div>
        </div>
        <div style={{ height: 470, background: "#141418", borderTop: "18px dashed #32343D", borderBottom: "18px dashed #32343D", overflow: "hidden", display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 28, transform: `translateX(${scrollX}px)`, paddingLeft: 96 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ width: 580, height: 380, flexShrink: 0, border: "3px solid #EAE3D2", overflow: "hidden", position: "relative" }}>
                <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.38) sepia(0.18)" }} />
                <div style={{ position: "absolute", left: 12, bottom: 10, background: "rgba(0,0,0,0.8)", color: P.accent, padding: "2px 8px", fontFamily: TYPOGRAPHY.mono, fontSize: 15 }}>FRAME 0{i + 1}A</div>
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 22. DARK KEYNOTE — Ultra-minimalist single giant hero focus on 48px hairline grid */
export const StageDarkKeynote: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const sc = easeOutCubic(clamp01(t / 0.9));
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 60% 50% at 50% 35%, #1A2233 0%, #07090E 70%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingBottom: 80 }}>
        <AbsoluteFill style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, color: P.accent, letterSpacing: 5 }}>{shot.kicker}</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 82, fontWeight: 900, color: "#FFFFFF", textAlign: "center", maxWidth: 1380, lineHeight: 1.15, marginTop: 22, transform: `scale(${0.92 + sc * 0.08})` }}>
          {shot.headline}
        </div>
        {shot.subline && <div style={{ marginTop: 28, fontFamily: TYPOGRAPHY.sans, fontSize: 28, color: "#9BA7BC", maxWidth: 1100, textAlign: "center" }}>{shot.subline}</div>}
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 23. ONE-BIT DITHER — 1-bit high-contrast fax / telegraph dispatch sheet */
export const StageOneBitDither: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const printY = easeOutCubic(clamp01(t / 1.0));
  return (
    <WhipCamera localFrame={localFrame} dir="down">
      <AbsoluteFill style={{ background: "#E7E7E2", color: "#0B0B0B", padding: "98px 140px 186px 140px" }}>
        <AbsoluteFill style={{ backgroundImage: "radial-gradient(#0B0B0B 1px, transparent 1px)", backgroundSize: "6px 6px", opacity: 0.1 }} />
        <div style={{ height: "100%", border: "4px solid #0B0B0B", background: "#F7F7F2", padding: "34px 44px", clipPath: `inset(0 0 ${(1 - printY) * 100}% 0)`, display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 36, alignItems: "center" }}>
          <div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, fontWeight: 900, background: "#0B0B0B", color: "#FFF", display: "inline-block", padding: "4px 14px" }}>FAX DISPATCH // 1-BIT</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, marginTop: 18, lineHeight: 1.16 }}>{shot.headline}</div>
            {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 21, marginTop: 18, lineHeight: 1.45 }}>{shot.subline}</div>}
          </div>
          <div style={{ height: "90%", border: "3px solid #0B0B0B", overflow: "hidden" }}>
            <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(2.6) brightness(1.05)" }} />
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 24. FLOW FIELD — Animated streamlines showing capital/panic flow across space */
export const StageFlowField: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const offset = -t * 140;
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F2EBDC", color: "#151412", padding: "96px 96px 186px 96px" }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, opacity: 0.85 }}>
          {Array.from({ length: 14 }).map((_, i) => {
            const y = 140 + i * 56;
            return <path key={i} d={`M -100 ${y} C 480 ${y - 90}, 1120 ${y + 110}, 2020 ${y - 30}`} fill="none" stroke={i % 3 === 0 ? "#D52B1E" : "#1C2430"} strokeWidth={i % 3 === 0 ? 4 : 2} strokeDasharray="36 18" strokeDashoffset={offset * (1 + (i % 3) * 0.25)} />;
          })}
        </svg>
        <div style={{ position: "relative", maxWidth: 960, background: "rgba(242,235,220,0.92)", borderLeft: "8px solid #D52B1E", padding: "30px 38px", marginTop: 110 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: "#D52B1E" }}>FLOW FIELD // CAPITAL & PANIC CURRENT</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 58, fontWeight: 900, lineHeight: 1.15, marginTop: 10 }}>{shot.headline}</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 24, marginTop: 16, color: "#3A362E" }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 25. OSCILLOSCOPE — Glowing phosphor volatility waveform monitor */
export const StageOscilloscope: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const pts = Array.from({ length: 80 }).map((_, i) => {
    const x = 60 + i * 20;
    const amp = i > 42 ? 125 : 42;
    const y = 220 + Math.sin(i * 0.45 + t * 5) * amp * Math.cos(i * 0.08);
    return `${x},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#07100D", padding: "98px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: "#4EFFA1", letterSpacing: 3 }}>OSCILLOSCOPE VOLATILITY // {shot.kicker}</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: "#FFF", marginTop: 6 }}>{shot.headline.replace("\n", " ")}</div>
        <div style={{ marginTop: 24, height: 480, border: "2px solid rgba(78,255,161,0.45)", background: "radial-gradient(circle, #0D231B 0%, #050C09 100%)", position: "relative" }}>
          <svg viewBox="0 0 1700 440" style={{ width: "100%", height: "100%" }}>
            <line x1={0} y1={220} x2={1700} y2={220} stroke="rgba(78,255,161,0.22)" strokeWidth={2} />
            <polyline points={pts} fill="none" stroke="#4EFFA1" strokeWidth={5} style={{ filter: "drop-shadow(0 0 10px #4EFFA1)" }} />
          </svg>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 26. CIRCUIT BOARD — Glowing copper/gold PCB traces representing financial clearing network */
export const StageCircuitBoard: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const pulse = easeOutCubic(clamp01(t / 1.6));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "#071C15", padding: "98px 96px 186px 96px" }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          <path d="M 140 520 H 540 L 660 400 H 1180 L 1300 520 H 1780" fill="none" stroke="#FFC21A" strokeWidth={5} strokeDasharray={2200} strokeDashoffset={2200 * (1 - pulse)} />
          <path d="M 140 660 H 620 L 740 760 H 1240 L 1360 660 H 1780" fill="none" stroke="#FF4A3D" strokeWidth={4} strokeDasharray={2200} strokeDashoffset={2200 * (1 - pulse)} />
          {[540, 1180, 1300].map((cx, i) => <circle key={i} cx={cx} cy={i === 1 ? 400 : 520} r={14} fill="#071C15" stroke="#FFC21A" strokeWidth={5} />)}
        </svg>
        <div style={{ position: "relative", maxWidth: 1120 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>CLEARING CIRCUIT // {shot.kicker}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 58, fontWeight: 900, color: "#FFF", marginTop: 10 }}>{shot.headline}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 27. RADAR SWEEP — Dark documentary scan line revealing hidden data & terrain */
export const StageRadarSweep: React.FC<StageProps> = ({ shot, t, dur, localFrame }) => {
  const scanX = interpolate(t, [0, dur], [0, 100], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#04060A", overflow: "hidden" }}>
        <AbsoluteFill style={{ clipPath: `inset(0 ${100 - scanX}% 0 0)` }}>
          <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.3) brightness(0.42)" }} />
        </AbsoluteFill>
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${scanX}%`, width: 4, background: "#FFC21A", boxShadow: "0 0 36px 8px rgba(255,194,26,0.55)" }} />
        <div style={{ position: "absolute", left: 105, top: 220, maxWidth: 960 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>RADAR SCAN // {shot.kicker}</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 64, fontWeight: 900, color: "#FFF", marginTop: 14, lineHeight: 1.15 }}>{shot.headline}</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 25, color: "#C8D1DF", marginTop: 20 }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 28. BRIEFING BOARD — Enamel whiteboard wall with pinned photo & red/blue marker notes */
export const StageBriefingBoard: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const pinIn = easeOutCubic(clamp01(t / 0.8));
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "linear-gradient(135deg, #EAECEF 0%, #D9DDE3 100%)", color: "#151922", padding: "94px 96px 186px 96px" }}>
        <div style={{ height: "100%", border: "8px solid #8A93A1", background: "#F7F9FB", boxShadow: "inset 0 0 40px rgba(0,0,0,0.08)", padding: "36px 46px", display: "grid", gridTemplateColumns: "1fr 1.1fr", gap: 40, alignItems: "center" }}>
          <div style={{ position: "relative", height: "88%", background: "#FFF", padding: 14, boxShadow: "0 18px 34px rgba(0,0,0,0.22)", transform: `rotate(-2deg) scale(${0.92 + pinIn * 0.08})` }}>
            <div style={{ position: "absolute", top: -14, left: "50%", width: 28, height: 28, borderRadius: "50%", background: "#D52B1E", marginLeft: -14 }} />
            <Media image={shot.bgImage} style={{ filter: "contrast(1.1)" }} />
          </div>
          <div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: "#1A4B8C" }}>BRIEFING WALL // {shot.kicker}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 52, fontWeight: 900, lineHeight: 1.16, marginTop: 14 }}>{shot.headline}</div>
            <div style={{ marginTop: 24, padding: "16px 22px", borderLeft: "6px solid #D52B1E", background: "rgba(213,43,30,0.08)", fontFamily: TYPOGRAPHY.sans, fontSize: 24, fontWeight: 700 }}>{shot.subline || shot.chapterTitle}</div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 29. SATELLITE BRIEFING — Analyst greyscale aerial zoom with lock-on reticle & telemetry */
export const StageSatelliteBriefing: React.FC<StageProps> = ({ shot, t, dur, localFrame }) => {
  const zoom = interpolate(t, [0, dur], [1.05, 1.24], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#0A0E14", overflow: "hidden" }}>
        <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.25) brightness(0.55)", transform: `scale(${zoom})` }} />
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          <circle cx={960} cy={470} r={190} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={2} strokeDasharray="16 10" />
          <line x1={710} y1={470} x2={1210} y2={470} stroke="rgba(255,194,26,0.75)" strokeWidth={1.5} />
          <line x1={960} y1={220} x2={960} y2={720} stroke="rgba(255,194,26,0.75)" strokeWidth={1.5} />
        </svg>
        <div style={{ position: "absolute", left: 96, top: 120, background: "rgba(10,14,20,0.88)", border: "1px solid rgba(255,255,255,0.3)", padding: "22px 28px", maxWidth: 680 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.accent }}>SAT-LOCK // 40.7069° N, 74.0113° W</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 900, color: "#FFF", marginTop: 8 }}>{shot.headline.replace("\n", " ")}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 30. MICROSCOPE — Circular optical vignette lens inspecting evidence with hairline ruler */
export const StageMicroscope: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const sc = interpolate(t, [0, 7], [1.15, 1.32], { extrapolateRight: "clamp" });
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#05070A", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "96px 110px 186px 110px" }}>
        <div style={{ width: 620, height: 620, borderRadius: "50%", border: "12px solid #222834", boxShadow: "0 0 0 3px #FFC21A, inset 0 0 60px rgba(0,0,0,0.85)", overflow: "hidden", position: "relative" }}>
          <Media image={shot.bgImage} style={{ transform: `scale(${sc})`, filter: "contrast(1.25) saturate(0.6)" }} />
          <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, background: "rgba(255,194,26,0.5)" }} />
          <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 1, background: "rgba(255,194,26,0.5)" }} />
        </div>
        <div style={{ width: 880 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>OPTICAL MAGNIFICATION // 40×</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, color: "#FFF", lineHeight: 1.15, marginTop: 14 }}>{shot.headline}</div>
          {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 25, color: "#AEB8C8", marginTop: 22 }}>{shot.subline}</div>}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 31. SECURITY X-RAY — Cyan/orange inverted radiographic scan revealing hidden fragility */
export const StageSecurityXray: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const beam = easeOutCubic(clamp01(t / 1.4));
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#04121E", padding: "96px 96px 186px 96px" }}>
        <div style={{ height: "100%", border: "2px solid #29B6F6", position: "relative", overflow: "hidden", display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 36, padding: 36, alignItems: "center" }}>
          <div style={{ height: "94%", overflow: "hidden", border: "2px solid #29B6F6" }}>
            <Media image={shot.bgImage} style={{ filter: "invert(1) hue-rotate(175deg) contrast(1.45) brightness(0.95)" }} />
          </div>
          <div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: "#29B6F6", letterSpacing: 3 }}>X-RAY STRUCTURAL SCAN // {shot.chapterNum}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: "#FFF", marginTop: 14, lineHeight: 1.16 }}>{shot.headline}</div>
            <div style={{ marginTop: 24, height: 10, background: "#0A2A42" }}><div style={{ width: `${beam * 100}%`, height: "100%", background: "#FF9800" }} /></div>
            {shot.subline && <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 23, color: "#90CAF9", marginTop: 18 }}>{shot.subline}</div>}
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 32. WHITE MODEL — Matte white isometric city blocks in dark room lit by crimson projection */
export const StageWhiteModel: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const proj = easeOutCubic(clamp01((t - 0.5) / 1.8));
  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 65% at 50% 45%, #1D222D 0%, #090B10 75%)", padding: "96px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>PROJECTION-MAPPED MODEL // {shot.kicker}</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: "#FFF", marginTop: 8 }}>{shot.headline.replace("\n", " ")}</div>
        <div style={{ marginTop: 32, display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 22, height: 430 }}>
          {[140, 260, 190, 340, 290, 220, 160].map((h, i) => {
            const lit = i / 7 <= proj;
            return (
              <div key={i} style={{ width: 150, height: h, background: lit ? "linear-gradient(180deg, #FF5A4E 0%, #EAE8E3 55%, #C9C6BE 100%)" : "linear-gradient(180deg, #F3F3F1 0%, #D4D2CA 100%)", boxShadow: lit ? "0 0 40px rgba(255,74,61,0.45), 14px 20px 30px rgba(0,0,0,0.7)" : "14px 20px 30px rgba(0,0,0,0.7)", borderTop: "6px solid #FFFFFF" }} />
            );
          })}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 33. TRANSIT MAP — 8-direction metro schematic showing contagion lines & interchange stops */
export const StageTransitMap: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const p = easeOutCubic(clamp01(t / 1.8));
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F5F3EC", color: "#15171C", padding: "96px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: "#1A4B8C" }}>CONTAGION TRANSIT SCHEMATIC // CH {shot.chapterNum}</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 52, fontWeight: 900, marginTop: 6 }}>{shot.headline.replace("\n", " ")}</div>
        <svg viewBox="0 0 1700 500" style={{ width: "100%", height: 480, marginTop: 18 }}>
          <path d="M 120 260 H 540 L 680 140 H 1520" fill="none" stroke="#D52B1E" strokeWidth={16} strokeLinecap="round" strokeDasharray={2000} strokeDashoffset={2000 * (1 - p)} />
          <path d="M 120 340 H 640 L 780 390 H 1520" fill="none" stroke="#1A4B8C" strokeWidth={16} strokeLinecap="round" strokeDasharray={2000} strokeDashoffset={2000 * (1 - p)} />
          {[
            { x: 180, y: 260, lbl: "WALL ST." },
            { x: 540, y: 260, lbl: "NY BANKS" },
            { x: 960, y: 140, lbl: "REGIONAL" },
            { x: 1440, y: 140, lbl: "NATIONWIDE" },
          ].map((st, i) => (
            <g key={i}>
              <circle cx={st.x} cy={st.y} r={20} fill="#FFF" stroke="#15171C" strokeWidth={6} />
              <text x={st.x} y={st.y - 36} textAnchor="middle" fill="#15171C" fontSize={24} fontWeight={900}>{st.lbl}</text>
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 34. DATAVIZ PENCIL — Replaced bare 2-line chart with Pro Editorial Dual-Axis Financial Dashboard + Archival Plate */
export const StageDatavizPencil: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const draw = easeOutCubic(clamp01(t / 1.5));
  const bars = [
    { yr: "1929", pct: 28, val: "659", sub: "초기 충격", alert: false },
    { yr: "1930", pct: 58, val: "1,350", sub: "1차 위기", alert: false },
    { yr: "1931", pct: 96, val: "2,293", sub: "전국 확산", alert: true },
    { yr: "1932", pct: 64, val: "1,453", sub: "지속 침체", alert: true },
  ];
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#0D1118", color: "#F5F2EA", padding: "94px 96px 186px 96px" }}>
        <div style={{ height: "100%", display: "grid", gridTemplateColumns: "1.35fr 0.85fr", gap: 30 }}>
          {/* Left: Pro Editorial Bar + Trend Chart with Grid, Scale, Area & Value Callouts */}
          <div style={{ background: "#131822", border: "1px solid rgba(255,194,26,0.38)", padding: "28px 34px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.accent, letterSpacing: 2.5 }}>VERIFIED LEDGER CHART // {shot.kicker}</div>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 900, marginTop: 6, lineHeight: 1.16 }}>{shot.headline.replace("\n", " ")}</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 22, alignItems: "end", height: 340, paddingTop: 24, borderBottom: "2px solid rgba(255,255,255,0.22)" }}>
              {bars.map((b, i) => {
                const h = b.pct * 2.55 * easeOutCubic(clamp01((t - i * 0.25) / 0.85));
                return (
                  <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
                    <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 28, fontWeight: 900, color: b.alert ? "#FF4A3D" : "#FFC21A", marginBottom: 8 }}>{b.val}</div>
                    <div style={{ width: "78%", height: h, background: b.alert ? "linear-gradient(180deg, #FF4A3D 0%, #8C1810 100%)" : "linear-gradient(180deg, #FFC21A 0%, #8E6810 100%)", boxShadow: b.alert ? "0 0 24px rgba(255,74,61,0.35)" : "0 0 20px rgba(255,194,26,0.25)" }} />
                    <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: "#FFF", marginTop: 10 }}>{b.yr}</div>
                    <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 15, color: "#9BA7BC" }}>{b.sub}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 15, color: "#8B929E", display: "flex", justifyContent: "space-between" }}>
              <span>UNIT: SUSPENDED BANKS (FRB 1937 RECOUNT)</span>
              <span style={{ color: P.accent }}>PROGRESS {Math.round(draw * 100)}%</span>
            </div>
          </div>

          {/* Right: Paired Archival Photo & Key Takeaway */}
          <div style={{ background: "#131822", border: "1px solid rgba(255,255,255,0.18)", padding: 22, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div style={{ height: 390, overflow: "hidden", border: `2px solid ${P.accent}` }}>
              <Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.25)", transform: `scale(${1.02 + t * 0.016})` }} />
            </div>
            <div style={{ padding: "16px 18px", background: "rgba(255,194,26,0.1)", borderLeft: `4px solid ${P.accent}`, fontFamily: TYPOGRAPHY.sans, fontSize: 22, fontWeight: 700, color: "#F5F2EA", lineHeight: 1.4 }}>
              {shot.subline || "실제 연준 통계와 당시 현장 기록의 교차 확인"}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 35. MAP EXPLAINER — Geographic contagion map with glowing arc paths */
export const StageMapExplainer: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const p = easeOutCubic(clamp01(t / 1.7));
  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 70% at 50% 45%, #16263A 0%, #09111B 80%)", padding: "96px 96px 186px 96px" }}>
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: P.accent, letterSpacing: 3 }}>GEOGRAPHIC PROPAGATION // U.S. BANKING NETWORK</div>
        <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: "#FFF", marginTop: 8 }}>{shot.headline.replace("\n", " ")}</div>
        <svg viewBox="0 0 1700 480" style={{ width: "100%", height: 480, marginTop: 16 }}>
          <path d="M 1340 160 Q 1080 120 920 260" fill="none" stroke="#FFC21A" strokeWidth={6} strokeDasharray={600} strokeDashoffset={600 * (1 - p)} />
          <path d="M 920 260 Q 700 220 520 310" fill="none" stroke="#FF4A3D" strokeWidth={6} strokeDasharray={600} strokeDashoffset={600 * (1 - p)} />
          <path d="M 1340 160 Q 1160 320 1040 360" fill="none" stroke="#FF4A3D" strokeWidth={5} strokeDasharray={600} strokeDashoffset={600 * (1 - p)} />
          {[
            { x: 1340, y: 160, lbl: "NEW YORK" },
            { x: 920, y: 260, lbl: "TENNESSEE / MIDWEST" },
            { x: 1040, y: 360, lbl: "SOUTH" },
            { x: 520, y: 310, lbl: "WEST" },
          ].map((c, i) => (
            <g key={i}>
              <circle cx={c.x} cy={c.y} r={14} fill={i === 0 ? "#FFC21A" : "#FF4A3D"} />
              <text x={c.x} y={c.y - 24} textAnchor="middle" fill="#FFF" fontSize={22} fontWeight={800}>{c.lbl}</text>
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 36. BEFORE / AFTER WIPE — Vertical gold curtain slider sweeping across split contrast */
export const StageBeforeAfterWipe: React.FC<StageProps> = ({ shot, t, dur, localFrame }) => {
  const split = interpolate(easeInOutCubic(clamp01(t / Math.min(3.5, dur * 0.7))), [0, 1], [18, 62]);
  const leftImg = shot.panels?.[0]?.img || shot.splitCells?.[0]?.img || shot.bgImage;
  const rightImg = shot.panels?.[1]?.img || shot.splitCells?.[1]?.img || shot.bgImage;
  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#0A0C10", overflow: "hidden" }}>
        {/* Right/After layer */}
        <AbsoluteFill>
          <Media image={rightImg} style={{ filter: "grayscale(1) contrast(1.4) brightness(0.45)" }} />
          <AbsoluteFill style={{ background: "rgba(180,28,20,0.22)" }} />
        </AbsoluteFill>
        {/* Left/Before layer clipped by curtain */}
        <AbsoluteFill style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <Media image={leftImg} style={{ filter: "grayscale(0.6) sepia(0.3) brightness(0.55)" }} />
        </AbsoluteFill>
        {/* Gold Vertical Divider Line */}
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${split}%`, width: 5, background: P.accent, boxShadow: "0 0 24px #FFC21A" }} />
        <div style={{ position: "absolute", left: 96, top: 130, background: "rgba(10,12,16,0.9)", padding: "22px 30px", borderLeft: `5px solid ${P.accent}`, maxWidth: 960 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, color: P.accent }}>CONTRAST WIPE // BEFORE VS AFTER</div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 52, fontWeight: 900, color: "#FFF", marginTop: 8 }}>{shot.headline.replace("\n", " ")}</div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 37. VERTICAL TIMELINE — Centered vertical axis with alternating photo+text event cards (zero empty boxes) */
export const StageVerticalTimeline: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const grow = easeOutCubic(clamp01(t / 1.4));
  const resolved = resolveShotPanels(shot, [
    { tag: "STAGE 01", title: shot.kicker || "초기 국면과 배경", sub: "", metric: "STAGE 01", img: shot.bgImage },
    { tag: "STAGE 02", title: shot.subline?.slice(0, 26) || "핵심 전환점", sub: "", metric: "STAGE 02", img: shot.bgImage },
    { tag: "STAGE 03", title: shot.headline.replace("\n", " ").slice(0, 26), sub: "", metric: "STAGE 03", img: shot.bgImage },
  ]);
  const items = resolved.slice(0, 3).map((item, i) => ({
    side: i % 2 === 0 ? "left" : "right",
    yr: item.metric || item.tag,
    txt: item.title,
    img: item.img,
  }));
  return (
    <WhipCamera localFrame={localFrame} dir="down">
      <AbsoluteFill style={{ background: "#0C1018", padding: "94px 100px 186px 100px" }}>
        <div style={{ position: "absolute", left: "50%", top: 110, width: 4, height: `${grow * 680}px`, background: P.accent, marginLeft: -2 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 28, marginTop: 18 }}>
          {items.map((it, i) => (
            <div key={i} style={{ display: "flex", justifyContent: it.side === "left" ? "flex-start" : "flex-end", opacity: easeOutCubic(clamp01((t - i * 0.45) / 0.45)) }}>
              <div style={{ width: 790, background: "#141A26", border: `2px solid ${i === 2 ? P.alert : P.accent}`, padding: "18px 22px", display: "grid", gridTemplateColumns: "210px 1fr", gap: 22, alignItems: "center", boxShadow: "0 18px 40px rgba(0,0,0,0.6)" }}>
                <div style={{ height: 145, overflow: "hidden", border: `1px solid ${i === 2 ? P.alert : P.accent}` }}>
                  <Media image={it.img} style={{ filter: "grayscale(1) contrast(1.25)" }} />
                </div>
                <div>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 22, fontWeight: 900, color: i === 2 ? P.alert : P.accent }}>{it.yr}</div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 32, fontWeight: 900, color: "#FFF", marginTop: 6, lineHeight: 1.2 }}>{it.txt}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* 38. TICKER TAPE — Dynamic editorial ticker ribbons typing continuously across screen */
export const StageTickerTape: React.FC<StageProps> = ({ shot, t, localFrame }) => {
  const shift = -t * 180;
  const parts = [shot.kicker, shot.headline.replace("\n", " "), shot.subline, shot.sourceNote].filter(Boolean);
  const line = `${parts.join("  ●  ")}  ●  `;
  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill style={{ background: "#101216", overflow: "hidden" }}>
        <AbsoluteFill style={{ opacity: 0.25 }}><Media image={shot.bgImage} style={{ filter: "grayscale(1) contrast(1.3)" }} /></AbsoluteFill>
        {[190, 405, 620].map((top, i) => (
          <div key={i} style={{ position: "absolute", left: -120, right: -120, top, height: 112, background: i === 1 ? "#F4ECD6" : "#1B1F2A", borderTop: `3px solid ${i === 1 ? "#141210" : P.accent}`, borderBottom: `3px solid ${i === 1 ? "#141210" : P.accent}`, display: "flex", alignItems: "center", overflow: "hidden", transform: `rotate(${i === 1 ? -1.5 : 1.2}deg)` }}>
            <div style={{ whiteSpace: "nowrap", fontFamily: TYPOGRAPHY.mono, fontSize: 42, fontWeight: 900, color: i === 1 ? "#141210" : P.accent, transform: `translateX(${shift * (i === 1 ? 1.25 : 0.85)}px)` }}>
              {line.repeat(4)}
            </div>
          </div>
        ))}
      </AbsoluteFill>
    </WhipCamera>
  );
};

