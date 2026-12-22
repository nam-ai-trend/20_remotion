import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type {
  KineticChapterBridgeScene,
  KineticEditorialBarChartScene,
  KineticMetricImpactScene,
  KineticPunchHeroScene,
  KineticRhythmListScene,
  KineticSplitContrastScene,
  KineticTypoTheme,
  KineticWordStompScene,
} from "../types";

export const FONT_DISP = '"KineticBarlow", "KineticPretendard", sans-serif';
export const FONT_KR = '"KineticPretendard", "KineticBarlow", sans-serif';
export const FONT_MONO = '"KineticMono", monospace';

/** Subtle architectural Swiss 12-column baseline grid */
export const SwissGridBackdrop: React.FC<{ theme: KineticTypoTheme; visible?: boolean }> = ({
  theme,
  visible = true,
}) => {
  if (!visible) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="1920" height="1080" viewBox="0 0 1920 1080">
        {[120, 420, 720, 960, 1200, 1500, 1800].map((x) => (
          <line key={x} x1={x} y1={0} x2={x} y2={1080} stroke={theme.gridLine} strokeWidth={1} />
        ))}
        {[120, 360, 540, 720, 940].map((y) => (
          <line key={y} x1={0} y1={y} x2={1920} y2={y} stroke={theme.gridLine} strokeWidth={1} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** 0. Word Stomp — Apple "Don't Blink" style full-screen beat-synced slams + color inversions + marquee wall */
export const KineticWordStomp: React.FC<{
  scene: KineticWordStompScene;
  theme: KineticTypoTheme;
}> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const localT = frame / fps;

  let activeIdx = 0;
  for (let i = 0; i < scene.beats.length; i++) {
    if (localT >= scene.beats[i].atSec - 1e-4) activeIdx = i;
  }
  const beat = scene.beats[activeIdx] ?? scene.beats[0];
  const beatStartFrame = Math.round(beat.atSec * fps);
  const fInBeat = Math.max(0, frame - beatStartFrame);
  const sp = spring({ frame: fInBeat, fps, config: { damping: 13, stiffness: 210, mass: 0.7 } });

  const mode = beat.mode ?? "dark";
  const bg = mode === "accent" ? theme.accent : mode === "light" ? theme.bgAlt : theme.bg;
  const fg = mode === "accent" ? theme.accentInk : mode === "light" ? theme.inkAlt : theme.ink;
  const subCol = mode === "accent" ? theme.accentInk : mode === "light" ? theme.inkAlt : theme.accent;

  const marquee = (scene.marqueeText ?? "DEEP FOCUS · NO DISTRACTION · ").repeat(8);
  const shift = (frame * 5.2) % 960;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: "hidden", justifyContent: "center", alignItems: "center" }}>
      {/* Opposing high-speed kinetic marquee wall */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "48px 0",
          opacity: 0.085,
          pointerEvents: "none",
        }}
      >
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            style={{
              fontFamily: FONT_DISP,
              fontSize: 160,
              fontWeight: 600,
              letterSpacing: "0.08em",
              color: fg,
              whiteSpace: "nowrap",
              transform: `translateX(${row % 2 === 0 ? -shift : shift - 960}px)`,
            }}
          >
            {marquee}
          </div>
        ))}
      </div>

      {/* Giant center beat-synced word slam */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          textAlign: "center",
          padding: "0 96px",
          transform: `scale(${0.72 + sp * 0.28})`,
        }}
      >
        {beat.sub && (
          <div
            style={{
              fontFamily: FONT_MONO,
              fontSize: 28,
              letterSpacing: "0.24em",
              color: subCol,
              opacity: 0.85,
              marginBottom: 18,
            }}
          >
            {beat.sub.toUpperCase()}
          </div>
        )}
        <div
          style={{
            fontFamily: FONT_KR,
            fontSize: beat.word.length <= 4 ? 260 : beat.word.length <= 7 ? 196 : 148,
            fontWeight: 700,
            lineHeight: 0.98,
            letterSpacing: "-0.03em",
            color: fg,
            transform: "scaleX(0.92)",
          }}
        >
          {beat.word}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 6. Editorial Bar Chart — Absorbed from editorial-briefing for unified data storytelling */
export const KineticEditorialBarChart: React.FC<{
  scene: KineticEditorialBarChartScene;
  theme: KineticTypoTheme;
  showGrid?: boolean;
}> = ({ scene, theme, showGrid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const maxVal = Math.max(...scene.bars.map((b) => b.value), 1);

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <SwissGridBackdrop theme={theme} visible={showGrid} />

      <div style={{ position: "absolute", left: 120, top: 76, right: 120 }}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 20, letterSpacing: "0.2em", color: theme.accent }}>
          {scene.kicker.toUpperCase()}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: FONT_KR,
            fontSize: 64,
            fontWeight: 700,
            color: theme.ink,
            letterSpacing: "-0.02em",
            transform: "scaleX(0.95)",
            transformOrigin: "left center",
          }}
        >
          {scene.headline}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 265,
          display: "flex",
          flexDirection: "column",
          gap: 32,
        }}
      >
        {scene.bars.map((bar, i) => {
          const sp = spring({ frame: Math.max(0, frame - 8 - i * 8), fps, config: { damping: 16, stiffness: 120 } });
          const pct = (bar.value / maxVal) * 100 * sp;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 32 }}>
              <div
                style={{
                  width: 300,
                  fontFamily: FONT_KR,
                  fontSize: 34,
                  fontWeight: bar.highlight ? 700 : 500,
                  color: bar.highlight ? theme.ink : theme.muted,
                  textAlign: "right",
                }}
              >
                {bar.label}
              </div>
              <div style={{ flex: 1, height: 52, backgroundColor: theme.gridLine, position: "relative" }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: "100%",
                    backgroundColor: bar.highlight ? theme.accent : theme.ink,
                    opacity: bar.highlight ? 1 : 0.38,
                  }}
                />
              </div>
              <div
                style={{
                  width: 190,
                  fontFamily: FONT_DISP,
                  fontSize: 52,
                  fontWeight: 600,
                  color: bar.highlight ? theme.accent : theme.ink,
                }}
              >
                {bar.displayValue}
              </div>
            </div>
          );
        })}
      </div>

      {scene.source && (
        <div
          style={{
            position: "absolute",
            right: 120,
            bottom: 132,
            fontFamily: FONT_MONO,
            fontSize: 16,
            letterSpacing: "0.12em",
            color: theme.muted,
            opacity: 0.7,
          }}
        >
          SOURCE · {scene.source}
        </div>
      )}
    </AbsoluteFill>
  );
};

/** 1. Punch Hero — Frame-breaking masked headline + Swiss geometric motif */
export const KineticPunchHero: React.FC<{
  scene: KineticPunchHeroScene;
  theme: KineticTypoTheme;
  showGrid?: boolean;
}> = ({ scene, theme, showGrid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const kickerOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const ruleW = interpolate(frame, [4, 24], [0, 1680], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const motifSp = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 14, stiffness: 120 } });
  const subOp = interpolate(frame, [26, 40], [0, 1], { extrapolateRight: "clamp" });
  const subY = interpolate(frame, [26, 40], [18, 0], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <SwissGridBackdrop theme={theme} visible={showGrid} />

      {/* Giant Swiss geometric motif in upper-right negative space */}
      {scene.motif !== "bar" && (
        <div
          style={{
            position: "absolute",
            right: 110,
            top: 120,
            width: 340,
            height: 340,
            borderRadius: scene.motif === "cross" ? 0 : "50%",
            backgroundColor: scene.motif === "cross" ? "transparent" : theme.accent,
            opacity: scene.motif === "cross" ? 0.9 : 0.92,
            transform: `scale(${motifSp}) rotate(${frame * 0.12}deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {scene.motif === "cross" && (
            <svg width="260" height="260" viewBox="0 0 260 260">
              <rect x="114" y="10" width="32" height="240" fill={theme.accent} />
              <rect x="10" y="114" width="240" height="32" fill={theme.accent} />
            </svg>
          )}
        </div>
      )}

      {/* Top editorial metadata bar */}
      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 76,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          opacity: kickerOp,
          fontFamily: FONT_MONO,
          fontSize: 20,
          letterSpacing: "0.18em",
          color: theme.accent,
        }}
      >
        <span>{scene.kicker.toUpperCase()}</span>
        {scene.indexLabel && <span style={{ color: theme.muted }}>{scene.indexLabel}</span>}
      </div>

      {/* Horizontal 1.5px Swiss hairline */}
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 122,
          width: ruleW,
          height: 1.5,
          backgroundColor: theme.ruleLine,
        }}
      />

      {/* Massive masked baseline reveal headlines */}
      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 230,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {scene.lines.map((line, i) => {
          const delay = 6 + i * 7;
          const p = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: { damping: 16, stiffness: 150, mass: 0.9 },
          });
          const ty = interpolate(p, [0, 1], [115, 0]);
          const isAccent = scene.accentLineIndex === i;
          return (
            <div key={i} style={{ overflow: "hidden", paddingBottom: 8 }}>
              <div
                style={{
                  fontFamily: FONT_KR,
                  fontSize: scene.lines.length >= 3 ? 116 : 142,
                  fontWeight: 700,
                  lineHeight: 1.06,
                  letterSpacing: "-0.025em",
                  color: isAccent ? theme.accent : theme.ink,
                  transform: `translateY(${ty}%) scaleX(0.94)`,
                  transformOrigin: "left bottom",
                  whiteSpace: "nowrap",
                }}
              >
                {line}
              </div>
            </div>
          );
        })}
      </div>

      {scene.subline && (
        <div
          style={{
            position: "absolute",
            left: 120,
            bottom: 196,
            opacity: subOp,
            transform: `translateY(${subY}px)`,
            fontFamily: FONT_KR,
            fontSize: 34,
            fontWeight: 500,
            color: theme.muted,
            letterSpacing: "0.02em",
            display: "flex",
            alignItems: "center",
            gap: 18,
          }}
        >
          <span style={{ width: 42, height: 3, backgroundColor: theme.accent, display: "inline-block" }} />
          <span>{scene.subline}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** 2. Split Contrast — Inverted 50/50 screen wipe contrasting two ideas */
export const KineticSplitContrast: React.FC<{
  scene: KineticSplitContrastScene;
  theme: KineticTypoTheme;
}> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const rightSlide = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 16, stiffness: 130 } });
  const leftTextSp = spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 15, stiffness: 145 } });
  const rightTextSp = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 15, stiffness: 145 } });

  const rightBg = scene.highlightSide === "right" ? theme.accent : theme.bgAlt;
  const rightInk = scene.highlightSide === "right" ? theme.accentInk : theme.inkAlt;
  const leftAccent = scene.highlightSide === "left" ? theme.accent : theme.muted;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      {/* Left half */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 960,
          height: 1080,
          padding: "160px 96px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 22,
            letterSpacing: "0.2em",
            color: leftAccent,
            marginBottom: 24,
            opacity: leftTextSp,
          }}
        >
          {scene.leftKicker.toUpperCase()}
        </div>
        <div style={{ overflow: "hidden" }}>
          <div
            style={{
              fontFamily: FONT_KR,
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.12,
              color: theme.ink,
              transform: `translateY(${(1 - leftTextSp) * 110}%) scaleX(0.94)`,
              transformOrigin: "left center",
              whiteSpace: "pre-line",
            }}
          >
            {scene.leftTitle}
          </div>
        </div>
        {scene.leftSub && (
          <div
            style={{
              marginTop: 34,
              fontFamily: FONT_KR,
              fontSize: 32,
              color: theme.muted,
              opacity: leftTextSp,
              lineHeight: 1.45,
            }}
          >
            {scene.leftSub}
          </div>
        )}
      </div>

      {/* Right half sliding in cleanly */}
      <div
        style={{
          position: "absolute",
          left: 960,
          top: 0,
          width: 960,
          height: 1080,
          backgroundColor: rightBg,
          transform: `translateX(${(1 - rightSlide) * 960}px)`,
          padding: "160px 96px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 22,
            letterSpacing: "0.2em",
            color: rightInk,
            opacity: 0.72 * rightTextSp,
            marginBottom: 24,
          }}
        >
          {scene.rightKicker.toUpperCase()}
        </div>
        <div style={{ overflow: "hidden" }}>
          <div
            style={{
              fontFamily: FONT_KR,
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.12,
              color: rightInk,
              transform: `translateY(${(1 - rightTextSp) * 110}%) scaleX(0.94)`,
              transformOrigin: "left center",
              whiteSpace: "pre-line",
            }}
          >
            {scene.rightTitle}
          </div>
        </div>
        {scene.rightSub && (
          <div
            style={{
              marginTop: 34,
              fontFamily: FONT_KR,
              fontSize: 32,
              color: rightInk,
              opacity: 0.82 * rightTextSp,
              lineHeight: 1.45,
            }}
          >
            {scene.rightSub}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/** 3. Rhythm List — Beat-synced kinetic 3-row Swiss baseline slam */
export const KineticRhythmList: React.FC<{
  scene: KineticRhythmListScene;
  theme: KineticTypoTheme;
  showGrid?: boolean;
}> = ({ scene, theme, showGrid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <SwissGridBackdrop theme={theme} visible={showGrid} />

      <div
        style={{
          position: "absolute",
          left: 120,
          top: 76,
          fontFamily: FONT_MONO,
          fontSize: 20,
          letterSpacing: "0.2em",
          color: theme.accent,
        }}
      >
        {scene.kicker.toUpperCase()}
      </div>

      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 155,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {scene.items.map((item, i) => {
          const delay = 8 + i * 24;
          const sp = spring({
            frame: Math.max(0, frame - delay),
            fps,
            config: { damping: 15, stiffness: 150 },
          });
          const ruleW = interpolate(frame, [delay, delay + 18], [0, 1680], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          });
          const sweepW = item.highlight
            ? interpolate(frame, [delay + 8, delay + 22], [0, 100], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.out(Easing.cubic),
              })
            : 0;

          return (
            <div key={i} style={{ position: "relative", padding: "36px 0 38px" }}>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: ruleW,
                  height: 1.5,
                  backgroundColor: item.highlight ? theme.accent : theme.ruleLine,
                }}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 44,
                  opacity: sp,
                  transform: `translateY(${(1 - sp) * 34}px)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISP,
                    fontSize: 78,
                    fontWeight: 600,
                    color: item.highlight ? theme.accent : theme.muted,
                    minWidth: 110,
                    letterSpacing: "0.04em",
                  }}
                >
                  {item.num}
                </span>

                <div style={{ position: "relative", display: "inline-block" }}>
                  {item.highlight && (
                    <div
                      style={{
                        position: "absolute",
                        left: -14,
                        top: 4,
                        bottom: 4,
                        width: `calc(${sweepW}% + 28px)`,
                        backgroundColor: theme.accent,
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span
                    style={{
                      position: "relative",
                      zIndex: 1,
                      fontFamily: FONT_KR,
                      fontSize: 76,
                      fontWeight: 700,
                      color: item.highlight ? theme.accentInk : theme.ink,
                      letterSpacing: "-0.02em",
                      display: "inline-block",
                      transform: "scaleX(0.94)",
                      transformOrigin: "left center",
                    }}
                  >
                    {item.word}
                  </span>
                </div>

                <span
                  style={{
                    fontFamily: FONT_KR,
                    fontSize: 32,
                    fontWeight: 500,
                    color: theme.muted,
                    marginLeft: "auto",
                  }}
                >
                  {item.desc}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** 4. Metric Impact — Giant 230px animated count-up + editorial progress scale */
export const KineticMetricImpact: React.FC<{
  scene: KineticMetricImpactScene;
  theme: KineticTypoTheme;
  showGrid?: boolean;
}> = ({ scene, theme, showGrid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const countT = interpolate(frame, [6, 48], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.exp),
  });
  const val = scene.fromValue + (scene.toValue - scene.fromValue) * countT;
  const formatted =
    scene.decimals && scene.decimals > 0
      ? val.toFixed(scene.decimals)
      : Math.round(val).toLocaleString("ko-KR");

  const slam = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 14, stiffness: 120 } });
  const barW = interpolate(frame, [16, 56], [0, (scene.barFraction ?? 0.72) * 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const textOp = interpolate(frame, [20, 36], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <SwissGridBackdrop theme={theme} visible={showGrid} />

      <div
        style={{
          position: "absolute",
          left: 120,
          top: 76,
          fontFamily: FONT_MONO,
          fontSize: 20,
          letterSpacing: "0.2em",
          color: theme.accent,
        }}
      >
        {scene.kicker.toUpperCase()}
      </div>

      {/* Giant kinetic numeral */}
      <div
        style={{
          position: "absolute",
          left: 112,
          top: 150,
          fontFamily: FONT_DISP,
          fontSize: 268,
          fontWeight: 600,
          lineHeight: 0.92,
          letterSpacing: "0.02em",
          color: theme.accent,
          transform: `scale(${0.86 + slam * 0.14})`,
          transformOrigin: "left center",
        }}
      >
        {scene.prefix ?? ""}
        {formatted}
        <span style={{ fontSize: 132, color: theme.ink, marginLeft: 10 }}>{scene.suffix ?? ""}</span>
      </div>

      {/* Headline & detail */}
      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 470,
          opacity: textOp,
        }}
      >
        <div
          style={{
            fontFamily: FONT_KR,
            fontSize: 64,
            fontWeight: 700,
            color: theme.ink,
            letterSpacing: "-0.02em",
            transform: "scaleX(0.95)",
            transformOrigin: "left center",
          }}
        >
          {scene.headline}
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: FONT_KR,
            fontSize: 34,
            color: theme.muted,
          }}
        >
          {scene.detail}
        </div>

        {/* Crisp horizontal Swiss bar */}
        <div style={{ marginTop: 48 }}>
          <div
            style={{
              width: "100%",
              height: 16,
              backgroundColor: theme.ruleLine,
              position: "relative",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${barW}%`,
                height: "100%",
                backgroundColor: theme.accent,
              }}
            />
          </div>
          {scene.barLabel && (
            <div
              style={{
                marginTop: 14,
                fontFamily: FONT_MONO,
                fontSize: 18,
                letterSpacing: "0.14em",
                color: theme.muted,
              }}
            >
              {scene.barLabel}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 5. Chapter Bridge — Minimalist editorial poster closing / section divider */
export const KineticChapterBridge: React.FC<{
  scene: KineticChapterBridgeScene;
  theme: KineticTypoTheme;
  showGrid?: boolean;
}> = ({ scene, theme, showGrid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sp = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 125 } });
  const ruleW = interpolate(frame, [10, 32], [0, 760], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: "hidden" }}>
      <SwissGridBackdrop theme={theme} visible={showGrid} />

      {/* Giant subtle background watermark numeral */}
      {scene.watermarkNum && (
        <div
          style={{
            position: "absolute",
            right: 80,
            bottom: -40,
            fontFamily: FONT_DISP,
            fontSize: 520,
            fontWeight: 600,
            lineHeight: 0.85,
            color: theme.ink,
            opacity: 0.045,
            userSelect: "none",
          }}
        >
          {scene.watermarkNum}
        </div>
      )}

      <div
        style={{
          position: "absolute",
          left: 120,
          right: 120,
          top: 290,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISP,
            fontSize: 34,
            fontWeight: 500,
            letterSpacing: "0.26em",
            color: theme.accent,
            opacity: sp,
          }}
        >
          {scene.kicker.toUpperCase()}
        </div>

        <div style={{ overflow: "hidden", marginTop: 18 }}>
          <div
            style={{
              fontFamily: FONT_KR,
              fontSize: 108,
              fontWeight: 700,
              lineHeight: 1.12,
              color: theme.ink,
              transform: `translateY(${(1 - sp) * 110}%) scaleX(0.94)`,
              transformOrigin: "left bottom",
            }}
          >
            {scene.title}
          </div>
        </div>

        <div
          style={{
            marginTop: 34,
            width: ruleW,
            height: 1.5,
            backgroundColor: theme.ruleLine,
          }}
        />

        {scene.subtitle && (
          <div
            style={{
              marginTop: 28,
              fontFamily: FONT_KR,
              fontSize: 36,
              fontWeight: 500,
              color: theme.muted,
              opacity: sp,
            }}
          >
            {scene.subtitle}
          </div>
        )}
      </div>

      {scene.footerTag && (
        <div
          style={{
            position: "absolute",
            left: 120,
            bottom: 64,
            fontFamily: FONT_MONO,
            fontSize: 18,
            letterSpacing: "0.18em",
            color: theme.muted,
            opacity: 0.65,
          }}
        >
          {scene.footerTag.toUpperCase()}
        </div>
      )}
    </AbsoluteFill>
  );
};
