import React from "react";
import {
  AbsoluteFill,
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
} from "remotion";
import {
  KINETIC_PALETTE,
  SplitFlapRow,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
} from "./KineticKit";
import type { FullShotSpec } from "../types";
import { TYPOGRAPHY } from "../theme";

const P = KINETIC_PALETTE;

/**
 * Smooth, weighted camera glide transition (13 frames = 0.43s)
 * Matches reference video's composed, readable pan/tilt with subtle motion blur.
 */
export const WhipCamera: React.FC<{
  localFrame: number;
  dir?: "left" | "right" | "up" | "down" | "zoom";
  children: React.ReactNode;
}> = ({ localFrame, dir = "left", children }) => {
  const p = easeInOutCubic(clamp01(localFrame / 13));
  const inv = 1 - p;
  // Subtle blur only at peak mid-motion, crisp on landing
  const blur = Math.sin(p * Math.PI) * 5.5;
  const tx = dir === "left" ? inv * 130 : dir === "right" ? -inv * 130 : 0;
  const ty = dir === "up" ? inv * 95 : dir === "down" ? -inv * 95 : 0;
  const sc = dir === "zoom" ? 1.07 - p * 0.07 : 1.02 - p * 0.02;

  return (
    <AbsoluteFill
      style={{
        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${sc})`,
        filter: blur > 0.25 ? `blur(${blur.toFixed(1)}px)` : "none",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Shared archival video/photo helper */
const ArchivalMedia: React.FC<{
  video?: string;
  image?: string;
  style?: React.CSSProperties;
}> = ({ video, image, style }) => {
  if (video) {
    return (
      <Loop durationInFrames={450}>
        <OffthreadVideo
          src={staticFile(video)}
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover", ...style }}
        />
      </Loop>
    );
  }
  if (!image) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "radial-gradient(ellipse at 40% 35%, #232A38 0%, #10141C 68%, #07090E 100%)",
          ...style,
        }}
      />
    );
  }
  return (
    <Img
      src={staticFile(image)}
      style={{ width: "100%", height: "100%", objectFit: "cover", ...style }}
    />
  );
};

/* ============================================================================
 * 1. CINEMATIC ARCHIVE OPENING (Clean, Composed, High-Contrast Immersion)
 * Full-bleed 1929 archival PD film, deep vignette, crisp 0deg architectural framing,
 * centered hero title -> archival crowd frame -> 3.15s "이틀 연속" signal red beat.
 * ============================================================================ */
export const StageKinoMontage: React.FC<{
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, dur, localFrame, fps }) => {
  const camScale = interpolate(t, [0, dur], [1.04, 1.14], { extrapolateRight: "clamp" });
  const titleIn = spring({ frame: Math.max(0, localFrame - 3), fps, config: { damping: 20, stiffness: 160 } });
  const frameIn = spring({ frame: Math.max(0, localFrame - 30), fps, config: { damping: 18, stiffness: 150 } });
  const crashAt = Math.min(3.15, Math.max(1.8, dur * 0.52));
  const crashPhase = t >= crashAt;
  const crashIn = spring({ frame: Math.max(0, localFrame - Math.round(crashAt * fps)), fps, config: { damping: 17, stiffness: 200 } });
  const lineExpand = easeOutCubic(clamp01(t / 1.1));
  const hlLines = shot.headline.split("\n");
  const line1 = hlLines[0] || shot.headline;
  const line2 = hlLines[1] || shot.highlightWord || "핵심 전환";

  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill style={{ background: "#07080B", overflow: "hidden" }}>
        {/* Full-bleed high-contrast 1929 NYC PD archival film */}
        <AbsoluteFill style={{ transform: `scale(${camScale})` }}>
          <ArchivalMedia
            video={shot.bgVideo}
            image={shot.bgImage}
            style={{
              filter: crashPhase
                ? "grayscale(1) contrast(1.42) brightness(0.32)"
                : "grayscale(1) contrast(1.28) brightness(0.44)",
            }}
          />
        </AbsoluteFill>

        {/* Museum spotlight + deep vignette */}
        <AbsoluteFill
          style={{
            background: crashPhase
              ? "radial-gradient(ellipse 64% 62% at 50% 45%, rgba(213,43,30,0.18) 0%, rgba(7,8,11,0.72) 58%, rgba(5,6,9,0.96) 100%)"
              : "radial-gradient(ellipse 68% 66% at 44% 44%, rgba(255,194,26,0.16) 0%, rgba(7,8,11,0.62) 56%, rgba(5,6,9,0.94) 100%)",
          }}
        />

        {/* Subtle architectural hairline border */}
        <div
          style={{
            position: "absolute",
            left: 84,
            right: 84,
            top: 94,
            bottom: 184,
            border: "1px solid rgba(255,194,26,0.22)",
            pointerEvents: "none",
          }}
        />

        {/* Left: Clean Editorial Title Block */}
        <div
          style={{
            position: "absolute",
            left: 124,
            top: 176,
            width: 860,
            transform: `translateY(${interpolate(titleIn, [0, 1], [28, 0])}px)`,
            opacity: clamp01(titleIn * 1.4),
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: TYPOGRAPHY.mono, fontSize: 20, letterSpacing: 3, color: P.accent }}>
            <span style={{ width: 28, height: 2, background: P.accent, display: "inline-block" }} />
            {shot.kicker}
          </div>

          <div
            style={{
              marginTop: 22,
              fontFamily: TYPOGRAPHY.sans,
              fontSize: line1.length > 14 ? 62 : 78,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: "-0.03em",
              color: "#F7F3E9",
              textShadow: "0 14px 40px rgba(0,0,0,0.85)",
            }}
          >
            {line1}
          </div>

          {/* Beat 2 emphasis block */}
          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              gap: 18,
              opacity: crashPhase ? clamp01(crashIn * 1.4) : 0.34,
              transform: `translateY(${crashPhase ? interpolate(crashIn, [0, 1], [18, 0]) : 0}px)`,
            }}
          >
            <span
              style={{
                background: crashPhase ? "#D52B1E" : "rgba(255,255,255,0.08)",
                color: "#F7F3E9",
                padding: "8px 22px",
                fontFamily: TYPOGRAPHY.sans,
                fontSize: line2.length > 14 ? 54 : 68,
                fontWeight: 900,
                letterSpacing: "-0.03em",
                boxShadow: crashPhase ? "0 16px 40px rgba(213,43,30,0.45)" : "none",
              }}
            >
              {line2}
            </span>
          </div>

          {/* Gold rule line */}
          <div
            style={{
              marginTop: 34,
              height: 2,
              width: `${lineExpand * 100}%`,
              background: `linear-gradient(90deg, ${P.accent} 0%, rgba(255,194,26,0.12) 100%)`,
            }}
          />

          {/* Key figures or subline strip revealed cleanly on beat 2 */}
          <div
            style={{
              marginTop: 26,
              display: "flex",
              gap: 28,
              opacity: crashPhase ? clamp01(crashIn * 1.5) : 0,
              transform: `translateY(${crashPhase ? interpolate(crashIn, [0, 1], [16, 0]) : 16}px)`,
            }}
          >
            {shot.id === "S01-01" ? (
              <>
                <div style={{ padding: "12px 20px", background: "rgba(12,14,20,0.9)", borderLeft: `4px solid ${P.accent}` }}>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 15, color: P.muted }}>OCT 28 · MON</div>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 38, fontWeight: 900, color: P.accent }}>−13%</div>
                </div>
                <div style={{ padding: "12px 20px", background: "rgba(12,14,20,0.9)", borderLeft: "4px solid #D52B1E" }}>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 15, color: P.muted }}>OCT 29 · TUE</div>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 38, fontWeight: 900, color: "#FF4A3D" }}>−12%</div>
                </div>
              </>
            ) : (
              shot.subline && (
                <div style={{ padding: "14px 22px", background: "rgba(12,14,20,0.92)", borderLeft: `4px solid ${P.accent}`, fontFamily: TYPOGRAPHY.sans, fontSize: 25, fontWeight: 700, color: "#EAE3D2" }}>
                  {shot.subline}
                </div>
              )
            )}
          </div>
        </div>

        {/* Right: Clean Museum-Framed 1929 NYSE Archival Photo (0deg, sharp architectural frame) */}
        <div
          style={{
            position: "absolute",
            right: 124,
            top: 170,
            width: 680,
            height: 520,
            padding: 14,
            background: "linear-gradient(145deg, #2A2418 0%, #12100C 100%)",
            border: "2px solid rgba(232,193,90,0.72)",
            boxShadow: "0 36px 80px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(255,240,190,0.2)",
            transform: `translateX(${interpolate(frameIn, [0, 1], [70, 0])}px)`,
            opacity: clamp01(frameIn * 1.4),
          }}
        >
          <div style={{ width: "100%", height: "100%", overflow: "hidden", position: "relative" }}>
            <ArchivalMedia
              image={shot.bgImage}
              style={{
                transform: `scale(${1.02 + t * 0.02})`,
                filter: "grayscale(1) contrast(1.25) sepia(0.14)",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                padding: "12px 18px",
                background: "linear-gradient(180deg, transparent 0%, rgba(8,10,14,0.92) 100%)",
                display: "flex",
                justifyContent: "space-between",
                fontFamily: TYPOGRAPHY.mono,
                fontSize: 15,
                color: "#E8DFC8",
              }}
            >
              <span>{shot.bgLabel || shot.kicker || "ARCHIVE"}</span>
              <span style={{ color: P.accent }}>{shot.sourceNote || "DOCUMENTARY RECORD"}</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 2. 1920s NEWSREEL — SNAPPY SINGLE-DAY DISPATCH (3.2s punch)
 * Fast 0.45s spinning newspaper slam → immediate split-flap lock-in
 * ============================================================================ */
export const StageNewsreel: React.FC<{
  shot: FullShotSpec;
  t: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, localFrame, fps }) => {
  const rows = shot.flapRows || [];
  // Composed 0.8s newspaper reveal, holds briefly, then glides cleanly into top-right header (zero overlap with split-flap)
  const spinP = clamp01(t / 0.8);
  const newsExitP = easeInOutCubic(clamp01((t - 1.35) / 0.5));
  const newsAngle = interpolate(spinP, [0, 1], [-360, -3]) + interpolate(newsExitP, [0, 1], [0, 5]);
  const newsScale = interpolate(easeOutCubic(spinP), [0, 1], [0.22, 0.92]) * interpolate(newsExitP, [0, 1], [1, 0.28]);
  const newsTx = interpolate(newsExitP, [0, 1], [0, 585]);
  const newsTy = interpolate(newsExitP, [0, 1], [0, -372]);
  const flicker = 0.96 + ((localFrame * 29) % 5) * 0.01;

  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#030304", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            left: 190,
            top: 0,
            width: 1540,
            height: 1080,
            borderRadius: 24,
            overflow: "hidden",
            background: "#0E0D0B",
            boxShadow: "inset 0 0 120px rgba(0,0,0,0.95)",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              filter: `grayscale(1) sepia(0.24) contrast(1.3) brightness(${0.36 * flicker})`,
              transform: `scale(${1.05 + t * 0.03})`,
            }}
          >
            <ArchivalMedia video={shot.bgVideo} image={shot.bgImage} />
          </div>

          <div
            style={{
              position: "absolute",
              left: 72,
              top: 108,
              borderTop: "3px double #E8DFC8",
              borderBottom: "3px double #E8DFC8",
              padding: "12px 24px",
              background: "rgba(12,11,9,0.88)",
            }}
          >
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, letterSpacing: 3, color: P.accent }}>
              {shot.kicker}
            </div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 50, fontWeight: 900, color: "#F4EFE1", marginTop: 4 }}>
              {shot.headline}
            </div>
          </div>

          {/* Split-Flap Rows (1 or 2 rows, calm readable pacing) */}
          <div
            style={{
              position: "absolute",
              left: 72,
              right: 72,
              top: 295,
              opacity: easeOutCubic(clamp01((t - 1.35) / 0.45)),
              transform: `translateY(${interpolate(easeOutCubic(clamp01((t - 1.35) / 0.45)), [0, 1], [24, 0])}px)`,
            }}
          >
            {rows.map((row, idx) => {
              const delayF = Math.round(row.delaySec * fps);
              const barP = easeOutCubic(clamp01((t - (row.delaySec + 0.25)) / 0.75));
              const chars = Array.from(row.text);
              const dropIdx = chars.findIndex((c) => c === "−" || c === "-");
              const numIndices = dropIdx >= 0 ? Array.from({ length: chars.length - dropIdx }, (_, k) => dropIdx + k) : [];
              return (
                <div
                  key={idx}
                  style={{
                    marginBottom: 22,
                    padding: "22px 30px",
                    background: "rgba(10,12,16,0.94)",
                    border: `2px solid ${row.alert ? P.alert : P.accent}`,
                    boxShadow: "0 20px 48px rgba(0,0,0,0.72)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14, fontFamily: TYPOGRAPHY.mono, fontSize: 19, letterSpacing: 2 }}>
                    <span style={{ color: row.alert ? P.alert : P.accent }}>{row.label}</span>
                    <span style={{ color: P.muted }}>{row.tag}</span>
                  </div>
                  <SplitFlapRow
                    text={row.text}
                    frame={localFrame}
                    startFrame={delayF}
                    cellWidth={52}
                    cellHeight={70}
                    fontSize={40}
                    accentIndices={row.alert ? [] : numIndices}
                    alertIndices={row.alert ? numIndices : []}
                  />
                  <div style={{ marginTop: 14, height: 12, background: "#1B1E26", overflow: "hidden" }}>
                    <div style={{ width: `${row.barPct * barP}%`, height: "100%", background: row.alert ? P.alert : P.accent }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Fast Spinning 1929 Newspaper (data-driven via shot.newsBanner) */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "52%",
              width: 740,
              height: 490,
              marginLeft: -370,
              marginTop: -245,
              background: "#E8DEC8",
              color: "#151311",
              border: "6px solid #151311",
              padding: "24px 32px",
              boxShadow: "0 30px 90px rgba(0,0,0,0.88)",
              transform: `translate(${newsTx}px, ${newsTy}px) rotate(${newsAngle}deg) scale(${newsScale})`,
              zIndex: 25,
            }}
          >
            <div style={{ borderBottom: "4px solid #151311", paddingBottom: 8, display: "flex", justifyContent: "space-between", fontFamily: TYPOGRAPHY.mono, fontSize: 17, fontWeight: 800 }}>
              <span>{shot.newsBanner?.paper || shot.kicker || "SPECIAL DISPATCH"}</span>
              <span>{shot.newsBanner?.date || shot.sourceNote || "ARCHIVE"}</span>
            </div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 64, fontWeight: 900, lineHeight: 1.04, marginTop: 14, textAlign: "center" }}>
              {shot.newsBanner?.title || shot.headline.replace("\n", " ")}
            </div>
            <div style={{ background: "#D52B1E", color: "#F5F0E4", textAlign: "center", padding: "8px 0", fontFamily: TYPOGRAPHY.mono, fontSize: 30, fontWeight: 900, marginTop: 12 }}>
              {shot.newsBanner?.strip || shot.subline || shot.kicker}
            </div>
            <div style={{ marginTop: 16, height: 200, overflow: "hidden", border: "2px solid #151311" }}>
              <ArchivalMedia image={shot.newsBanner?.img || shot.bgImage} style={{ filter: "grayscale(1) contrast(1.45)" }} />
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 3. ARCHIVE LIGHT TABLE (14 / Archive Light Table — Word-Synced Loupe Drop)
 * Synced to 20.48s ("그날이 아니었습니다") -> loupe lands right at t=1.8s
 * Synced to 21.80s ("몇 년에 걸쳐") -> 4 timeline pins pop at 0.28s intervals
 * ============================================================================ */
export const StageArchiveLightTable: React.FC<{
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, dur, localFrame, fps }) => {
  const dq = shot.docQuote;
  const camScale = interpolate(t, [0, dur], [1.0, 1.08], { extrapolateRight: "clamp" });
  const loupeFrame = Math.max(0, localFrame - Math.round(1.65 * fps));
  const loupeDrop = spring({ frame: loupeFrame, fps, config: { damping: 13, stiffness: 280 } });
  const highlightP = easeOutCubic(clamp01((t - 1.85) / 0.38));

  return (
    <WhipCamera localFrame={localFrame} dir="right">
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse 80% 78% at 48% 46%, #EBF1F6 0%, #CDD8E3 68%, #95A6B8 100%)",
          overflow: "hidden",
        }}
      >
        <AbsoluteFill
          style={{
            backgroundImage: "linear-gradient(rgba(20,34,50,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(20,34,50,0.08) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />

        <AbsoluteFill style={{ transform: `scale(${camScale})` }}>
          {/* Supporting Archival Docs */}
          <div style={{ position: "absolute", left: 88, top: 120, width: 390, height: 500, background: "#F5EFE1", padding: 12, border: "1px solid rgba(20,25,35,0.28)", boxShadow: "0 18px 36px rgba(15,24,36,0.28)", transform: "rotate(-6deg)" }}>
            <ArchivalMedia image={shot.bgImage || dq?.docImage} style={{ filter: "sepia(0.25) contrast(1.1)" }} />
          </div>
          <div style={{ position: "absolute", left: 155, top: 515, width: 410, height: 290, background: "#12151C", padding: "18px 18px 36px 18px", boxShadow: "0 20px 38px rgba(15,24,36,0.34)", transform: "rotate(4deg)" }}>
            <ArchivalMedia image={shot.bgImage || dq?.docImage} style={{ filter: "contrast(1.2)" }} />
            <div style={{ marginTop: 6, fontFamily: TYPOGRAPHY.mono, fontSize: 13, color: "#CFD6DF" }}>{shot.bgLabel || shot.kicker || "ARCHIVE SLIDE"}</div>
          </div>

          {/* Center Hero Document */}
          <div style={{ position: "absolute", left: 530, top: 125, width: 560, height: 700, background: "#FBF7EC", padding: 18, border: "1px solid rgba(20,25,35,0.35)", boxShadow: "0 28px 60px rgba(12,20,32,0.36)", transform: "rotate(-1.5deg)", zIndex: 8 }}>
            <ArchivalMedia image={dq?.docImage || shot.bgImage} />
            <div style={{ position: "absolute", left: 18, top: 18, background: "#12151C", color: P.accent, padding: "5px 12px", fontFamily: TYPOGRAPHY.mono, fontSize: 15, fontWeight: 800 }}>
              {dq?.docBadge || shot.kicker || "PRIMARY RECORD"}
            </div>
          </div>

          {/* Snappy Loupe Landing */}
          {t >= 1.6 && (
            <div
              style={{
                position: "absolute",
                left: 605,
                top: 225,
                width: 410,
                height: 410,
                borderRadius: "50%",
                border: "16px solid #1C2029",
                boxShadow: "0 34px 68px rgba(10,16,26,0.55), inset 0 0 28px rgba(255,255,255,0.55), 0 0 0 4px #FFC21A",
                overflow: "hidden",
                background: "#FFFDF6",
                transform: `scale(${interpolate(loupeDrop, [0, 1], [1.55, 1])})`,
                zIndex: 18,
              }}
            >
              <ArchivalMedia
                image={dq?.docImage || shot.bgImage}
                style={{ width: "165%", height: "165%", marginLeft: "-28%", marginTop: "-22%", objectFit: "cover", filter: "contrast(1.22)" }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 34,
                  right: 34,
                  top: 156,
                  padding: "12px 16px",
                  background: `rgba(255,194,26,${0.94 * highlightP})`,
                  borderLeft: "6px solid #D52B1E",
                  transformOrigin: "left center",
                  transform: `scaleX(${highlightP})`,
                }}
              >
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 14, fontWeight: 900, color: "#141210" }}>
                  {dq?.docBadge || "PROCLAMATION 2039"}
                </div>
                <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 21, fontWeight: 900, color: "#141210", marginTop: 2 }}>
                  {dq?.highlightPhrase || "1933.03.06 전국 은행 휴일"}
                </div>
              </div>
            </div>
          )}

          {/* Right Analyst Briefing Card */}
          <div style={{ position: "absolute", right: 96, top: 138, width: 640, background: "rgba(16,20,28,0.95)", border: `2px solid ${P.accent}`, padding: "32px 36px", boxShadow: "0 28px 60px rgba(10,16,26,0.42)", zIndex: 15 }}>
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, letterSpacing: 2.5, color: P.accent }}>LIGHT TABLE // {shot.kicker}</div>
            <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 54, fontWeight: 900, color: P.ink, lineHeight: 1.15, marginTop: 12 }}>{shot.headline}</div>
            {dq?.meta && (
              <div style={{ marginTop: 18, padding: "12px 16px", background: "rgba(255,194,26,0.12)", borderLeft: `4px solid ${P.accent}`, fontFamily: TYPOGRAPHY.sans, fontSize: 22, fontWeight: 700, color: P.ink }}>
                {dq.meta}
              </div>
            )}
            {dq?.timeline && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginTop: 24 }}>
                {dq.timeline.map((item, idx) => {
                  // Rapid fire pop starting at t=3.1s ("위기는 그 후 몇 년에 걸쳐")
                  const p = easeOutCubic(clamp01((t - 3.0 - idx * 0.3) / 0.25));
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "12px 10px",
                        background: item.alert ? "rgba(213,43,30,0.28)" : "rgba(255,255,255,0.06)",
                        borderTop: `3px solid ${item.alert ? P.alert : P.accent}`,
                        opacity: p,
                        transform: `translateY(${(1 - p) * 18}px)`,
                      }}
                    >
                      <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 24, fontWeight: 900, color: item.alert ? P.alert : P.accent }}>{item.yr}</div>
                      <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 16, fontWeight: 700, color: P.ink, marginTop: 4 }}>{item.sub}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 4. HALFTONE DOSSIER (05 / Halftone Dossier — Focused 2-Exhibit Large Spread)
 * Clean, high-impact 2-card focus per shot so viewer eyes never scatter.
 * Card 1 slams immediately (0.15s); Card 2 slams at midpoint (2.1s);
 * Optional red rubber STAMP slams with camera shake on finale.
 * ============================================================================ */
export const StageHalftoneDossier: React.FC<{
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, dur, localFrame, fps }) => {
  const layers = shot.stackLayers || [];
  const isFinale = Boolean(shot.stampText) || layers.some((l) => l.num === "04");
  const stampLabel = shot.stampText || "SYSTEMIC PANIC // VERIFIED";
  const stampAt = Math.max(1.8, dur - 2.2);
  const stampP = spring({ frame: Math.max(0, localFrame - Math.round(stampAt * fps)), fps, config: { damping: 14, stiffness: 260 } });
  const shake = isFinale && t >= stampAt && t < stampAt + 0.18 ? Math.sin(localFrame * 3.5) * 5 : 0;
  const cols = Math.min(4, Math.max(2, layers.length));
  const compact = cols >= 3;

  return (
    <WhipCamera localFrame={localFrame} dir={isFinale ? "left" : "up"}>
      <AbsoluteFill
        style={{
          background: "#EFE7D6",
          color: "#161412",
          overflow: "hidden",
          transform: `translate(${shake}px, ${shake * 0.5}px)`,
        }}
      >
        <AbsoluteFill
          style={{
            backgroundImage:
              "radial-gradient(rgba(22,20,18,0.14) 1.5px, transparent 1.5px), linear-gradient(90deg, transparent 49.6%, rgba(22,20,18,0.12) 50%, rgba(255,255,255,0.4) 50.3%, transparent 50.8%)",
            backgroundSize: "12px 12px, 100% 100%",
          }}
        />

        <div style={{ position: "absolute", left: 96, right: 96, top: 102 }}>
          <div style={{ display: "inline-block", background: "#161412", color: "#EFE7D6", padding: "5px 14px", fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 800, letterSpacing: 2 }}>
            {shot.kicker}
          </div>
          <div style={{ position: "relative", marginTop: 12 }}>
            <div style={{ position: "absolute", left: 5, top: 5, fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, letterSpacing: "-0.03em", color: "rgba(213,43,30,0.34)" }}>
              {shot.headline}
            </div>
            <div style={{ position: "relative", fontFamily: TYPOGRAPHY.sans, fontSize: 60, fontWeight: 900, letterSpacing: "-0.03em", color: "#161412" }}>
              {shot.headline}
            </div>
          </div>
        </div>

        {/* Clean Focused Spread (2, 3, or 4 exhibits automatically laid out) */}
        <div
          style={{
            position: "absolute",
            left: compact ? 96 : 110,
            right: compact ? 96 : 110,
            top: 262,
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gap: compact ? 26 : 48,
          }}
        >
          {layers.map((layer, i) => {
            const cardStart = Math.round((0.15 + i * Math.min(2.4, (dur * 0.65) / Math.max(1, layers.length))) * fps);
            const p = spring({ frame: Math.max(0, localFrame - cardStart), fps, config: { damping: 16, stiffness: 220 } });
            const isFinalCard = i === layers.length - 1 && isFinale;
            const rot = i % 2 === 0 ? -1.1 : 1.1;
            return (
              <div
                key={layer.num}
                style={{
                  background: "#FAF5E8",
                  border: `4px solid ${isFinalCard ? "#D52B1E" : "#161412"}`,
                  boxShadow: `${compact ? 10 : 14}px ${compact ? 10 : 14}px 0px ${isFinalCard ? "#D52B1E" : "#161412"}`,
                  padding: compact ? 18 : 24,
                  transform: `rotate(${rot}deg) translateY(${interpolate(p, [0, 1], [90, 0])}px) scale(${interpolate(p, [0, 1], [1.08, 1])})`,
                  opacity: clamp01(p * 1.6),
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ background: isFinalCard ? "#D52B1E" : "#161412", color: "#FAF5E8", padding: "4px 12px", fontFamily: TYPOGRAPHY.mono, fontSize: compact ? 16 : 20, fontWeight: 900 }}>
                    EXHIBIT {layer.num}
                  </span>
                  <span style={{ fontFamily: TYPOGRAPHY.mono, fontSize: compact ? 13 : 16, fontWeight: 800, color: "#555046" }}>
                    {layer.tag}
                  </span>
                </div>
                <div style={{ height: compact ? 235 : 310, overflow: "hidden", border: "2px solid #161412", marginBottom: 14 }}>
                  <Img
                    src={staticFile(layer.img)}
                    style={{ width: "100%", height: "100%", objectFit: "cover", filter: "grayscale(1) contrast(1.42) sepia(0.18)", transform: `scale(${1.02 + Math.min(t, 12) * 0.015})` }}
                  />
                </div>
                <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: compact ? 27 : 38, fontWeight: 900, color: "#161412", lineHeight: 1.18 }}>
                  {layer.title}
                </div>
                <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: compact ? 18 : 22, fontWeight: 700, color: "#4A453B", marginTop: 8 }}>
                  {layer.detail}
                </div>
              </div>
            );
          })}
        </div>

        {/* Red Rubber Stamp Slam on Finale */}
        {isFinale && t >= stampAt - 0.05 && (
          <div
            style={{
              position: "absolute",
              right: 115,
              top: 118,
              border: "7px solid #D52B1E",
              color: "#D52B1E",
              padding: "12px 28px",
              fontFamily: TYPOGRAPHY.mono,
              fontSize: 32,
              fontWeight: 900,
              letterSpacing: 3,
              transform: `rotate(-7deg) scale(${interpolate(stampP, [0, 1], [2.2, 1])})`,
              opacity: clamp01(stampP * 1.4) * 0.94,
              background: "rgba(239,231,214,0.82)",
            }}
          >
            {stampLabel}
          </div>
        )}
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 5. DATA PHYSICALIZATION (15 / Data Physicalization — Rapid Snap Stacking)
 * 60 slabs/sec fast gravity stacking synced to narration beat.
 * ============================================================================ */
export const StageDataPhysical: React.FC<{
  shot: FullShotSpec;
  t: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, localFrame }) => {
  const defaultTowers = [
    { year: "1929", label: "증시 폭락 원년", value: "659개", count: 10, color: "#8C95A6", topColor: "#B7C0CF", delay: 0.15, alert: false },
    { year: "1930", label: "1차 은행 위기", value: "1,350개", count: 22, color: "#D69E18", topColor: "#FFC21A", delay: 0.95, alert: false },
    { year: "1931", label: "연쇄 뱅크런 폭발", value: "2,293개", count: 36, color: "#B82318", topColor: "#FF4A3D", delay: 2.35, alert: true },
    { year: "1933.03", label: "전국 은행 휴일", value: "전면 봉쇄", count: 42, color: "#8F1810", topColor: "#FF5A4E", delay: 3.7, alert: true },
  ];

  const towers =
    shot.chartBars && shot.chartBars.length > 0
      ? (() => {
          const maxVal = Math.max(...shot.chartBars.map((b) => b.value), 1);
          return shot.chartBars.map((b, i) => ({
            year: `STEP 0${i + 1}`,
            label: b.label,
            value: b.display,
            count: Math.max(8, Math.round((b.value / maxVal) * 40)),
            color: b.alert ? "#B82318" : i === 0 ? "#8C95A6" : "#D69E18",
            topColor: b.alert ? "#FF4A3D" : i === 0 ? "#B7C0CF" : "#FFC21A",
            delay: Math.min(b.delaySec, 6.0),
            alert: Boolean(b.alert),
          }));
        })()
      : defaultTowers;

  const camRotate = interpolate(t, [0, 12], [-2.5, 2.5], { extrapolateRight: "clamp" });

  return (
    <WhipCamera localFrame={localFrame} dir="down">
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse 75% 65% at 52% 28%, #1F2533 0%, #0D1017 65%, #07090D 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: -120,
            right: -120,
            bottom: -40,
            height: 410,
            background: "linear-gradient(180deg, #161A24 0%, #0B0D13 100%)",
            borderTop: "2px solid rgba(255,194,26,0.4)",
            backgroundImage: "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div style={{ position: "absolute", left: 96, top: 106 }}>
          <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, letterSpacing: 2.5, color: P.accent }}>
            DATA PHYSICALIZATION // {shot.kicker}
          </div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 56, fontWeight: 900, color: P.ink, marginTop: 8, letterSpacing: "-0.03em" }}>
            {shot.headline}
          </div>
          {shot.chartNote && (
            <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 16, color: P.muted, marginTop: 8 }}>
              {shot.chartNote}
            </div>
          )}
        </div>

        <div
          style={{
            position: "absolute",
            left: 120,
            right: 120,
            bottom: 205,
            height: 540,
            display: "flex",
            justifyContent: "space-around",
            alignItems: "flex-end",
            transform: `perspective(1200px) rotateY(${camRotate}deg)`,
          }}
        >
          {towers.map((tw, ti) => {
            const stackElapsed = Math.max(0, t - tw.delay);
            const visibleSlabs = Math.min(tw.count, Math.floor(stackElapsed * 34));
            const labelP = easeOutCubic(clamp01((t - tw.delay - 0.35) / 0.4));

            return (
              <div key={ti} style={{ position: "relative", width: 280, height: 500, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
                <div style={{ position: "absolute", bottom: -14, left: 55, width: 240, height: 36, background: "rgba(0,0,0,0.65)", filter: "blur(12px)", transform: "skewX(-45deg)" }} />
                <div style={{ position: "absolute", bottom: visibleSlabs * 10 + 44, width: 360, textAlign: "center", opacity: labelP, transform: `translateY(${(1 - labelP) * 16}px)` }}>
                  <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: tw.value.length > 10 ? 28 : 40, fontWeight: 900, color: tw.alert ? P.alert : P.accent, textShadow: "0 6px 24px rgba(0,0,0,0.85)", lineHeight: 1.15 }}>
                    {tw.value}
                  </div>
                  <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 19, fontWeight: 800, color: P.ink, marginTop: 4 }}>{tw.label}</div>
                </div>
                <div style={{ position: "relative", width: 175, height: tw.count * 10 + 24 }}>
                  {Array.from({ length: visibleSlabs }).map((_, si) => {
                    const jitterX = (((si * 17 + ti * 31) % 7) - 3) * 1.1;
                    const slabAge = stackElapsed - si / 56;
                    const dropY = slabAge < 0.08 ? (1 - easeOutCubic(slabAge / 0.08)) * -48 : 0;
                    const isTop = si === visibleSlabs - 1;
                    return (
                      <div
                        key={si}
                        style={{
                          position: "absolute",
                          left: jitterX,
                          bottom: si * 10,
                          width: 175,
                          height: 11,
                          background: isTop
                            ? `linear-gradient(90deg, ${tw.topColor} 0%, ${tw.color} 100%)`
                            : `linear-gradient(90deg, ${tw.color} 0%, #141720 120%)`,
                          borderTop: `1px solid ${tw.topColor}`,
                          borderBottom: "1px solid rgba(0,0,0,0.6)",
                          transform: `translateY(${dropY}px)`,
                        }}
                      />
                    );
                  })}
                </div>
                <div style={{ marginTop: 14, padding: "6px 18px", background: "#12151E", border: `1px solid ${tw.alert ? P.alert : "rgba(255,194,26,0.45)"}`, fontFamily: TYPOGRAPHY.mono, fontSize: 22, fontWeight: 900, color: P.ink }}>
                  {tw.year}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 6. SPREADSHEET FILM (11 / Spreadsheet Film — Clean 3-Row High-Impact Focus)
 * Synced to 43.48s ("그러나 두 시기의 사건을 하나로 압축하면"):
 * Hidden Column C snaps open in 0.55s right at t = 3.2s!
 * ============================================================================ */
export const StageSpreadsheet: React.FC<{
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
}> = ({ shot, t, dur, localFrame }) => {
  const sd = shot.sheetData;
  const revealAt = Math.min(3.2, Math.max(2.2, dur * 0.35));
  const revealP = easeInOutCubic(clamp01((t - revealAt) / 0.95));
  const hiddenColW = Math.round(revealP * 440);
  const formulaFull = sd?.formula || '=COMPARE("1929_INVESTOR", "1930-33_DEPOSITOR") → "SEPARATE_CAUSE"';
  const typedLen = Math.min(formulaFull.length, Math.floor(t * 28));
  const camZoom = interpolate(t, [0, dur], [1.03, 0.99], { extrapolateRight: "clamp" });

  const colA = sd?.colA || "A · 구분";
  const colB = sd?.colB || "B · 1929.10 증시";
  const colHidden = sd?.colHidden || "C · [숨겨진 열] 전이 고리";
  const colD = sd?.colD || "D · 1930–33 은행 공황";

  const rows = sd?.rows || [
    { metric: "핵심 당사자", b: "주식 투자자", hidden: "담보 하락 → 신용 경색", d: "평범한 은행 예금자", alert: false },
    { metric: "위기 양상", b: "이틀 연속 폭락 (−13%, −12%)", hidden: "은행 자산 신뢰 붕괴", d: "연쇄 뱅크런 · 2,293개 정지", alert: true },
    { metric: "시간 축", b: "1929년 10월 (수일)", hidden: "수년간 전이된 시스템 위기", d: "1930 ~ 1933.03 (3년+)", alert: true },
  ];

  return (
    <WhipCamera localFrame={localFrame} dir="left">
      <AbsoluteFill style={{ background: "#F4F2EB", color: "#141820", overflow: "hidden" }}>
        <AbsoluteFill style={{ transform: `scale(${camZoom})`, padding: "102px 96px 195px 96px" }}>
          <div style={{ width: "100%", height: "100%", background: "#FFFFFF", border: "3px solid #1C222D", boxShadow: "0 24px 60px rgba(15,20,30,0.18)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ height: 58, background: "#161B24", color: "#F5F2EA", display: "flex", alignItems: "center", padding: "0 22px", gap: 16, fontFamily: TYPOGRAPHY.mono, fontSize: 21 }}>
              <span style={{ background: P.accent, color: "#141210", padding: "3px 10px", fontWeight: 900 }}>fx</span>
              <span style={{ color: "#D6DCE6" }}>{formulaFull.slice(0, typedLen)}<span style={{ color: P.accent }}>█</span></span>
            </div>

            <div style={{ padding: "20px 28px", background: "#ECEAE1", borderBottom: "2px solid #1C222D", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em" }}>{shot.headline}</div>
              <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 18, fontWeight: 900, color: revealP > 0.15 ? "#D52B1E" : "#5B6472" }}>
                {revealP > 0.15 ? "UNLOCKED: COL C [HIDDEN LINK]" : "COL C: HIDDEN"}
              </div>
            </div>

            <div style={{ display: "flex", background: "#E2DFD5", borderBottom: "2px solid #1C222D", fontFamily: TYPOGRAPHY.mono, fontSize: 19, fontWeight: 900 }}>
              <div style={{ width: 220, padding: "14px 18px", borderRight: "1px solid #C0BCB0" }}>{colA}</div>
              <div style={{ flex: 1, padding: "14px 20px", borderRight: "1px solid #C0BCB0" }}>{colB}</div>
              {hiddenColW > 4 && (
                <div style={{ width: hiddenColW, overflow: "hidden", whiteSpace: "nowrap", padding: hiddenColW > 80 ? "14px 18px" : "14px 0", background: "#FFC21A", color: "#141210", borderRight: "2px solid #1C222D" }}>
                  {colHidden}
                </div>
              )}
              <div style={{ flex: 1, padding: "14px 20px", background: "#FBE5E3", color: "#B82318" }}>{colD}</div>
            </div>

            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              {rows.map((r, ri) => {
                const condHeat = r.alert && t > revealAt + 0.75 + ri * 0.25;
                return (
                  <div key={ri} style={{ flex: 1, display: "flex", borderBottom: "1px solid #D4D0C5", alignItems: "stretch" }}>
                    <div style={{ width: 220, padding: "0 18px", display: "flex", alignItems: "center", fontFamily: TYPOGRAPHY.sans, fontSize: 25, fontWeight: 900, background: "#F2F0E8", borderRight: "1px solid #C8C4B8" }}>
                      {r.metric}
                    </div>
                    <div style={{ flex: 1, padding: "0 22px", display: "flex", alignItems: "center", fontFamily: TYPOGRAPHY.sans, fontSize: 28, fontWeight: 800, borderRight: "1px solid #D4D0C5" }}>
                      {r.b}
                    </div>
                    {hiddenColW > 4 && (
                      <div style={{ width: hiddenColW, overflow: "hidden", whiteSpace: "nowrap", padding: hiddenColW > 80 ? "0 18px" : "0", display: "flex", alignItems: "center", fontFamily: TYPOGRAPHY.sans, fontSize: 25, fontWeight: 900, background: "rgba(255,194,26,0.25)", borderRight: "2px solid #1C222D" }}>
                        {r.hidden}
                      </div>
                    )}
                    <div style={{ flex: 1, padding: "0 22px", display: "flex", alignItems: "center", fontFamily: TYPOGRAPHY.sans, fontSize: 28, fontWeight: 900, background: condHeat ? "#D52B1E" : "rgba(213,43,30,0.08)", color: condHeat ? "#FFFFFF" : "#9E1B12" }}>
                      {r.d}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 7. SPOTLIGHT BRIDGE (Reference-inspired Dark Room Spotlight Focus)
 * Inspired by the reference video's 20s-24s dark spotlight question beat:
 * Pure dark backdrop with warm spotlight beam illuminating 2 stacked brass/gold plaques.
 * ============================================================================ */
export const StageSpotlightBridge: React.FC<{
  shot: FullShotSpec;
  t: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, localFrame, fps }) => {
  const line1In = spring({ frame: Math.max(0, localFrame - 4), fps, config: { damping: 14, stiffness: 260 } });
  const line2In = spring({ frame: Math.max(0, localFrame - Math.round(1.7 * fps)), fps, config: { damping: 14, stiffness: 260 } });
  const beamRadius = interpolate(easeOutCubic(clamp01(t / 1.4)), [0, 1], [18, 42]);
  const lines = shot.headline.split("\n");

  return (
    <WhipCamera localFrame={localFrame} dir="zoom">
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle ${beamRadius}% at 50% 45%, rgba(255,204,88,0.22) 0%, rgba(16,14,10,0.92) 56%, #040507 100%)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 90,
        }}
      >
        <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 20, letterSpacing: 4, color: P.accent, marginBottom: 28, opacity: clamp01(line1In * 1.5) }}>
          {shot.kicker}
        </div>

        {/* Plaque 1 */}
        <div
          style={{
            padding: "20px 56px",
            background: "linear-gradient(180deg, #E8C773 0%, #B88E32 100%)",
            color: "#12100B",
            border: "2px solid #FFF2BE",
            boxShadow: "0 24px 60px rgba(0,0,0,0.85), 0 0 40px rgba(255,194,26,0.25)",
            fontFamily: TYPOGRAPHY.sans,
            fontSize: 66,
            fontWeight: 900,
            letterSpacing: "-0.03em",
            transform: `scale(${interpolate(line1In, [0, 1], [0.88, 1])})`,
          }}
        >
          {lines[0] || shot.headline}
        </div>

        {/* Plaque 2 (pops in on second phrase) */}
        {lines[1] && (
          <div
            style={{
              marginTop: 22,
              padding: "18px 52px",
              background: "linear-gradient(180deg, #1E212B 0%, #101218 100%)",
              color: "#FFE38A",
              border: "2px solid #D9AC3E",
              boxShadow: "0 24px 60px rgba(0,0,0,0.85)",
              fontFamily: TYPOGRAPHY.sans,
              fontSize: 56,
              fontWeight: 900,
              letterSpacing: "-0.02em",
              opacity: clamp01(line2In * 1.5),
              transform: `translateY(${interpolate(line2In, [0, 1], [28, 0])}px)`,
            }}
          >
            {lines[1]}
          </div>
        )}
      </AbsoluteFill>
    </WhipCamera>
  );
};

/* ============================================================================
 * 8. ART DECO GOLD (06 / Art Deco — Snappy Bulbs & High-Contrast Gold Counter)
 * ============================================================================ */
export const StageArtDeco: React.FC<{
  shot: FullShotSpec;
  t: number;
  dur: number;
  localFrame: number;
  fps: number;
}> = ({ shot, t, localFrame, fps }) => {
  const gateOpen = easeOutCubic(clamp01(t / 1.0));
  const sheenPos = interpolate(t % 3.0, [0, 3.0], [-40, 140]);
  const gaugeP = easeOutCubic(clamp01((t - 0.8) / 3.6));
  const dowVal = Math.round(63 + (381 - 63) * gaugeP);
  const bulbsLit = Math.floor(clamp01(t / 2.8) * 14);
  const titlePop = spring({ frame: Math.max(0, localFrame - 6), fps, config: { damping: 18, stiffness: 170 } });

  const goldGrad = `linear-gradient(115deg, #6E5015 ${sheenPos - 35}%, #D8A938 ${sheenPos - 12}%, #FFF2B2 ${sheenPos}%, #C69324 ${sheenPos + 14}%, #5C4110 ${sheenPos + 38}%)`;

  return (
    <WhipCamera localFrame={localFrame} dir="up">
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse 75% 70% at 50% 62%, #13211C 0%, #0B0A08 58%, #050504 100%)",
          overflow: "hidden",
        }}
      >
        <AbsoluteFill style={{ opacity: 0.22 }}>
          <ArchivalMedia
            video={shot.bgVideo}
            image={shot.bgImage}
            style={{ filter: "grayscale(1) sepia(0.55) contrast(1.3) brightness(0.65)", transform: `scale(${1.05 + t * 0.02})` }}
          />
        </AbsoluteFill>

        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, opacity: 0.44 * gateOpen }}>
          <defs>
            <linearGradient id="decoGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7C5A18" />
              <stop offset="50%" stopColor="#FFE58F" />
              <stop offset="100%" stopColor="#8F671B" />
            </linearGradient>
          </defs>
          {Array.from({ length: 15 }).map((_, i) => {
            const angle = (-70 + i * 10) * (Math.PI / 180);
            return <line key={i} x1={960} y1={960} x2={960 + Math.sin(angle) * 1200} y2={960 - Math.cos(angle) * 1200} stroke="url(#decoGold)" strokeWidth={i % 2 === 0 ? 2.5 : 1} />;
          })}
          <rect x={80} y={88} width={1760} height={820} fill="none" stroke="url(#decoGold)" strokeWidth={3} />
          <rect x={96} y={104} width={1728} height={788} fill="none" stroke="url(#decoGold)" strokeWidth={1.2} />
        </svg>

        <div style={{ position: "absolute", left: "50%", top: 132, width: 1180, marginLeft: -590, textAlign: "center", transform: `scale(${interpolate(titlePop, [0, 1], [0.92, 1])})` }}>
          <div style={{ display: "inline-block", padding: "6px 26px", border: "1px solid #E8C15A", background: "rgba(10,9,7,0.88)", fontFamily: TYPOGRAPHY.mono, fontSize: 20, letterSpacing: 5, color: "#F6D97C" }}>
            {shot.kicker || "ARCHIVE RECORD"}
          </div>
          <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 66, fontWeight: 900, letterSpacing: "-0.02em", marginTop: 18, color: "#F7DC80", textShadow: "0 4px 0 #5E4312, 0 0 28px rgba(255,194,26,0.42)" }}>
            {shot.headline}
          </div>
        </div>

        <div style={{ position: "absolute", left: "50%", top: 335, width: 1120, marginLeft: -560, padding: "36px 48px", background: "linear-gradient(180deg, rgba(16,14,10,0.93) 0%, rgba(10,9,7,0.97) 100%)", border: "2px solid #D9AC3E", boxShadow: "0 30px 80px rgba(0,0,0,0.8)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 26 }}>
            {Array.from({ length: 14 }).map((_, bi) => {
              const lit = bi <= bulbsLit;
              return (
                <div
                  key={bi}
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: "50%",
                    background: lit ? "#FFF1A8" : "#2A2418",
                    boxShadow: lit ? "0 0 18px #FFC21A, 0 0 6px #FFFFFF" : "none",
                    border: "1px solid #9B7724",
                  }}
                />
              );
            })}
          </div>

          {shot.flapRows && shot.flapRows.length >= 2 ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24 }}>
              <div>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: "#B89E60", letterSpacing: 2 }}>{shot.flapRows[0].label}</div>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 48, fontWeight: 900, color: "#D6C59A" }}>{shot.flapRows[0].tag}</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 22, letterSpacing: 3, color: "#FFC21A" }}>{shot.flapRows[1].label}</div>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 82, fontWeight: 900, lineHeight: 1.05, color: "#FFE588", textShadow: "0 6px 0 #5C4110, 0 0 36px rgba(255,194,26,0.5)", fontVariantNumeric: "tabular-nums" }}>
                  {shot.flapRows[1].tag}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 19, color: "#FFC21A", letterSpacing: 2 }}>{shot.flapRows[2]?.label ?? shot.chapterNum}</div>
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 48, fontWeight: 900, color: "#FFC21A" }}>{shot.flapRows[2]?.tag ?? shot.highlightWord ?? "KEY"}</div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "12px 0" }}>
              {shot.highlightWord && (
                <div style={{ fontFamily: TYPOGRAPHY.mono, fontSize: 24, letterSpacing: 4, color: "#FFC21A", marginBottom: 14 }}>
                  {shot.highlightWord}
                </div>
              )}
              <div style={{ fontFamily: TYPOGRAPHY.sans, fontSize: 44, fontWeight: 800, lineHeight: 1.35, color: "#FFE588", wordBreak: "keep-all" }}>
                {shot.subline || shot.chapterTitle}
              </div>
            </div>
          )}

          <div style={{ marginTop: 26, height: 22, background: "#1B170F", border: "1px solid #8E6C20", padding: 3 }}>
            <div style={{ width: `${16 + gaugeP * 84}%`, height: "100%", background: goldGrad, boxShadow: "0 0 22px rgba(255,194,26,0.5)" }} />
          </div>
        </div>
      </AbsoluteFill>
    </WhipCamera>
  );
};
