import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PaperAirplane, PaperGrainOverlay } from "../effects";
import { PEN_AND_WASH_THEME as T } from "../theme";
import type { WashRevealScene } from "../types";

/**
 * S1: SketchWashReveal
 * Starts as a monochrome sepia pen-and-ink sketch, then blooms into full
 * transparent watercolor with organic wet-edge backrun rims radiating from
 * the focal origin point.
 */
export const SketchWashReveal: React.FC<{ scene: WashRevealScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const sec = frame / fps;
  const totalSec = scene.durationSec;

  // Smooth 0.43s (13f) entry glide + gentle continuous drift
  const entryScale = interpolate(sec, [0, 0.43], [1.06, 1.035], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const driftScale = interpolate(sec, [0.43, totalSec], [1.035, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camScale = sec < 0.43 ? entryScale : driftScale;
  const camX = interpolate(sec, [0, totalSec], [-18, 12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camY = interpolate(sec, [0, totalSec], [10, -8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Main watercolor wash bloom (starts gently at 1.2s, glides smoothly across the frame)
  const origin = scene.washOrigin ?? { x: 0.62, y: 0.6, delaySec: 1.2, scale: 1 };
  const mainProgress = interpolate(
    sec,
    [origin.delaySec ?? 1.2, (origin.delaySec ?? 1.2) + 5.2],
    [0, 1],
    {
      easing: Easing.bezier(0.38, 0.14, 0.28, 1),
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const maxRadius = Math.hypot(width, height) * 0.92 * (origin.scale ?? 1);
  const mainR = mainProgress * maxRadius;

  // Secondary organic wash blooms for natural uneven painting spread
  const blooms = scene.extraBlooms ?? [
    { x: (origin.x ?? 0.62) - 0.16, y: (origin.y ?? 0.6) - 0.12, delaySec: 1.65, scale: 0.75 },
    { x: (origin.x ?? 0.62) + 0.14, y: (origin.y ?? 0.6) - 0.18, delaySec: 2.1, scale: 0.68 },
    { x: 0.28, y: 0.56, delaySec: 2.75, scale: 0.85 },
  ];

  // Wet-edge backrun rim fades out once fully dried/expanded
  const rimOpacity = interpolate(mainProgress, [0.02, 0.15, 0.78, 1.0], [0, 0.42, 0.34, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Title reveal + watercolor highlighter sweep
  const titleOpacity = interpolate(sec, [0.45, 1.05], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const titleY = interpolate(sec, [0.45, 1.05], [16, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const highlightSweep = interpolate(sec, [0.95, 1.75], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const noteOpacity = interpolate(sec, [1.5, 2.1], [0, 0.86], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Paper airplane launch arc (optional)
  const planeT = interpolate(sec, [2.6, 6.2], [0, 1], {
    easing: Easing.bezier(0.28, 0.12, 0.35, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pStart = scene.planeStart ?? { x: 0.61, y: 0.56 };
  const pEnd = scene.planeEnd ?? { x: 0.16, y: 0.18 };
  const pCtrl = { x: (pStart.x + pEnd.x) * 0.5 + 0.08, y: Math.min(pStart.y, pEnd.y) - 0.14 };
  const planeX =
    ((1 - planeT) ** 2 * pStart.x + 2 * (1 - planeT) * planeT * pCtrl.x + planeT ** 2 * pEnd.x) *
    width;
  const planeY =
    ((1 - planeT) ** 2 * pStart.y + 2 * (1 - planeT) * planeT * pCtrl.y + planeT ** 2 * pEnd.y) *
    height;
  const planeDx =
    2 * (1 - planeT) * (pCtrl.x - pStart.x) + 2 * planeT * (pEnd.x - pCtrl.x);
  const planeDy =
    2 * (1 - planeT) * (pCtrl.y - pStart.y) + 2 * planeT * (pEnd.y - pCtrl.y);
  const planeAngle = (Math.atan2(planeDy, planeDx) * 180) / Math.PI;
  const planeOpacity = interpolate(sec, [2.5, 2.85, 5.8, 6.3], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const maskId = `pw-wash-mask-${scene.id}`;

  return (
    <AbsoluteFill style={{ backgroundColor: T.paper, overflow: "hidden" }}>
      {/* Camera container */}
      <AbsoluteFill
        style={{
          transform: `translate(${camX}px, ${camY}px) scale(${camScale})`,
          transformOrigin: "center center",
        }}
      >
        {/* Base Layer: Monochrome Sepia Lineart with gentle 10fps line boil */}
        <AbsoluteFill style={{ filter: "url(#pw-line-boil)" }}>
          <Img
            src={staticFile(scene.lineImage)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>

        {/* SVG Mask Definition for Organic Watercolor Spread */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <defs>
            <mask id={maskId}>
              <rect width={width} height={height} fill="black" />
              <g filter="url(#pw-wash-edge)">
                {mainR > 1 && (
                  <ellipse
                    cx={origin.x * width}
                    cy={origin.y * height}
                    rx={mainR * 1.08}
                    ry={mainR * 0.94}
                    fill="white"
                  />
                )}
                {blooms.map((b, i) => {
                  const bp = interpolate(
                    sec,
                    [b.delaySec ?? 1.5, (b.delaySec ?? 1.5) + 3.6],
                    [0, 1],
                    {
                      easing: Easing.out(Easing.cubic),
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                    }
                  );
                  const br = bp * maxRadius * (b.scale ?? 0.7);
                  if (br <= 1) return null;
                  return (
                    <ellipse
                      key={i}
                      cx={b.x * width}
                      cy={b.y * height}
                      rx={br * 1.12}
                      ry={br * 0.92}
                      fill="white"
                    />
                  );
                })}
              </g>
            </mask>
          </defs>
        </svg>

        {/* Revealed Layer: Full Studio Watercolor Illustration */}
        <AbsoluteFill
          style={{
            mask: `url(#${maskId})`,
            WebkitMask: `url(#${maskId})`,
          }}
        >
          <Img
            src={staticFile(scene.colorImage)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>

        {/* Wet-Edge Backrun Pigment Rim along expanding wash boundary */}
        {rimOpacity > 0.01 && mainR > 10 && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              mixBlendMode: "multiply",
              opacity: rimOpacity,
            }}
          >
            <g filter="url(#pw-wash-rim)">
              <ellipse
                cx={origin.x * width}
                cy={origin.y * height}
                rx={mainR * 1.07}
                ry={mainR * 0.93}
                fill="none"
                stroke="#8F6B43"
                strokeWidth={18}
              />
            </g>
          </svg>
        )}

        {/* Delicate floating wind swirl & launching paper airplane */}
        {scene.showPaperPlane && planeOpacity > 0.01 && (
          <>
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <path
                d={`M ${pStart.x * width} ${pStart.y * height} Q ${pCtrl.x * width} ${pCtrl.y * height} ${pEnd.x * width} ${pEnd.y * height}`}
                fill="none"
                stroke={T.ink}
                strokeWidth={2.5}
                strokeDasharray="10 12"
                strokeLinecap="round"
                pathLength={1}
                strokeDashoffset={1 - planeT}
                opacity={0.48 * planeOpacity}
                filter="url(#pw-hand-drawn)"
              />
            </svg>
            <div
              style={{
                position: "absolute",
                left: planeX - 42,
                top: planeY - 26,
                pointerEvents: "none",
              }}
            >
              <PaperAirplane size={84} rotationDeg={planeAngle} opacity={planeOpacity} />
            </div>
          </>
        )}
      </AbsoluteFill>

      {/* World-anchored Cold-Pressed Paper Grain */}
      <PaperGrainOverlay offsetX={camX} offsetY={camY} scale={camScale} opacity={0.72} />

      {/* Editorial Title & Watercolor Highlighter Sweep */}
      {scene.title && (
        <div
          style={{
            position: "absolute",
            top: 86,
            left: 96,
            opacity: titleOpacity,
            transform: `translateY(${titleY}px)`,
            maxWidth: 860,
          }}
        >
          {scene.subtitle && (
            <div
              style={{
                fontFamily: T.fonts.stamp,
                fontSize: 19,
                letterSpacing: "0.18em",
                color: T.inkSoft,
                marginBottom: 14,
                textTransform: "uppercase",
              }}
            >
              {scene.subtitle}
            </div>
          )}
          <div style={{ position: "relative", display: "inline-block" }}>
            {/* Soft watercolor brush highlight behind title bottom */}
            <div
              style={{
                position: "absolute",
                left: -12,
                right: -14,
                bottom: 8,
                height: 28,
                backgroundColor: T.accentGoldWash,
                transform: `scaleX(${highlightSweep}) rotate(-0.8deg)`,
                transformOrigin: "left center",
                filter: "url(#pw-hand-drawn)",
                borderRadius: 4,
              }}
            />
            <h1
              style={{
                position: "relative",
                margin: 0,
                fontFamily: T.fonts.display,
                fontSize: 76,
                fontWeight: 700,
                color: T.ink,
                letterSpacing: "-0.02em",
                lineHeight: 1.15,
                textShadow: "0 2px 16px rgba(244,239,224,0.85)",
              }}
            >
              {scene.title}
            </h1>
          </div>
          {scene.fieldNote && (
            <div
              style={{
                marginTop: 18,
                fontFamily: T.fonts.hand,
                fontSize: 30,
                color: T.inkSoft,
                opacity: noteOpacity,
                transform: "rotate(-1deg)",
                display: "inline-block",
                padding: "4px 10px",
                backgroundColor: "rgba(244,239,224,0.68)",
              }}
            >
              ✎ {scene.fieldNote}
            </div>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
