import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PaperAirplane, PaperGrainOverlay } from "../effects";
import { PEN_AND_WASH_THEME as T } from "../theme";
import type { ParallaxPanScene } from "../types";

/**
 * S4: SketchParallaxPan
 * Sweeping 2.5D parallax camera glide over the fully painted panorama.
 * Includes faster-moving soft foreground botanical sprigs for genuine depth,
 * a gliding paper airplane, and a serene handwritten end card.
 */
export const SketchParallaxPan: React.FC<{ scene: ParallaxPanScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const sec = frame / fps;
  const totalSec = scene.durationSec;

  const from = scene.panFrom ?? { x: 26, y: 12, scale: 1.09 };
  const to = scene.panTo ?? { x: -24, y: -10, scale: 1.01 };

  const progress = interpolate(sec, [0, totalSec], [0, 1], {
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bgX = interpolate(progress, [0, 1], [from.x, to.x]);
  const bgY = interpolate(progress, [0, 1], [from.y, to.y]);
  const bgScale = interpolate(progress, [0, 1], [from.scale, to.scale]);

  // Faster foreground parallax (2.2x)
  const fgX = bgX * 2.4;
  const fgY = bgY * 2.0;

  // Gliding paper airplane across upper golden sky
  const planeT = interpolate(sec, [0.4, 5.2], [0, 1], {
    easing: Easing.bezier(0.22, 0.12, 0.35, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const planeX = interpolate(planeT, [0, 1], [width * 0.12, width * 0.88]);
  const planeY = height * 0.22 - Math.sin(planeT * Math.PI) * 76 + Math.sin(planeT * 7) * 8;
  const planeAngle = -6 + Math.cos(planeT * Math.PI) * -10 + Math.cos(planeT * 7) * 4;
  const planeOpacity = interpolate(sec, [0.3, 0.8, 4.7, 5.3], [0, 0.92, 0.92, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Warm sunset atmospheric glow breathing gently
  const glowOpacity = interpolate(sec, [0, totalSec * 0.6, totalSec], [0.14, 0.24, 0.18]);

  // End card reveal
  const endStart = scene.endCardStartSec ?? totalSec - 3.0;
  const endOpacity = interpolate(sec, [endStart, endStart + 0.85], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const endY = interpolate(sec, [endStart, endStart + 0.85], [22, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: T.paper, overflow: "hidden" }}>
      {/* Mid/Background Panorama Layer */}
      <AbsoluteFill
        style={{
          transform: `translate(${bgX}px, ${bgY}px) scale(${bgScale})`,
          transformOrigin: "center center",
        }}
      >
        <Img
          src={staticFile(scene.colorImage)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        {/* Warm golden-hour wash */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 72% 24%, rgba(246, 188, 102, 0.55), transparent 60%)",
            mixBlendMode: "soft-light",
            opacity: glowOpacity,
          }}
        />
      </AbsoluteFill>

      {/* Midground Gliding Paper Airplane */}
      {scene.showPaperPlane && planeOpacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            left: planeX - 30,
            top: planeY - 20,
            pointerEvents: "none",
          }}
        >
          <PaperAirplane size={60} rotationDeg={planeAngle} opacity={planeOpacity} />
        </div>
      )}

      {/* Foreground 2.5D Parallax Botanical Framing Sprigs (subtle, warm dark olive) */}
      <AbsoluteFill
        style={{
          transform: `translate(${fgX}px, ${fgY}px) scale(1.06)`,
          pointerEvents: "none",
        }}
      >
        <svg
          width={420}
          height={340}
          viewBox="0 0 420 340"
          style={{
            position: "absolute",
            left: -60,
            top: -50,
            opacity: 0.42,
            filter: "blur(2.5px) url(#pw-hand-drawn)",
          }}
        >
          <path d="M 0 0 Q 120 90 260 120" fill="none" stroke="#364222" strokeWidth="6" />
          <ellipse cx="110" cy="70" rx="52" ry="22" transform="rotate(-25 110 70)" fill="#4D5E2F" />
          <ellipse cx="185" cy="105" rx="46" ry="20" transform="rotate(18 185 105)" fill="#3E4D26" />
          <ellipse cx="75" cy="130" rx="40" ry="18" transform="rotate(42 75 130)" fill="#586B37" />
        </svg>
        <svg
          width={460}
          height={360}
          viewBox="0 0 460 360"
          style={{
            position: "absolute",
            right: -70,
            bottom: -60,
            opacity: 0.36,
            filter: "blur(3px) url(#pw-hand-drawn)",
          }}
        >
          <path d="M 460 360 Q 330 250 180 210" fill="none" stroke="#364222" strokeWidth="7" />
          <ellipse cx="330" cy="270" rx="58" ry="24" transform="rotate(28 330 270)" fill="#3E4D26" />
          <ellipse cx="255" cy="230" rx="50" ry="20" transform="rotate(-16 255 230)" fill="#4D5E2F" />
          <ellipse cx="375" cy="195" rx="42" ry="18" transform="rotate(-48 375 195)" fill="#586B37" />
        </svg>
      </AbsoluteFill>

      {/* World-anchored Paper Grain */}
      <PaperGrainOverlay offsetX={bgX} offsetY={bgY} scale={bgScale} opacity={0.62} />

      {/* Soft Bare-Paper Margin Fade & Handwritten End Card */}
      {scene.endTitle && endOpacity > 0.01 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(0deg, rgba(244,239,224,${0.92 * endOpacity}) 0%, rgba(244,239,224,${0.55 * endOpacity}) 34%, transparent 62%)`,
            justifyContent: "flex-end",
            alignItems: "flex-start",
            padding: "0 110px 108px 110px",
            pointerEvents: "none",
          }}
        >
          <div style={{ opacity: endOpacity, transform: `translateY(${endY}px)` }}>
            {scene.endSubtitle && (
              <div
                style={{
                  fontFamily: T.fonts.stamp,
                  fontSize: 18,
                  letterSpacing: "0.2em",
                  color: T.accentTerracotta,
                  marginBottom: 12,
                  textTransform: "uppercase",
                }}
              >
                {scene.endSubtitle}
              </div>
            )}
            <h2
              style={{
                margin: 0,
                fontFamily: T.fonts.display,
                fontSize: 70,
                fontWeight: 700,
                color: T.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.endTitle}
            </h2>
            {scene.endCredit && (
              <div
                style={{
                  marginTop: 14,
                  fontFamily: T.fonts.hand,
                  fontSize: 28,
                  color: T.inkSoft,
                }}
              >
                {scene.endCredit}
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

