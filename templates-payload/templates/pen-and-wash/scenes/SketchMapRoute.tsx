import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PaperAirplane, PaperGrainOverlay } from "../effects";
import { PEN_AND_WASH_THEME as T } from "../theme";
import type { MapRouteScene } from "../types";

/**
 * S2: SketchMapRoute
 * Illustrated village map drawn in sepia ink. As the paper airplane glides along
 * the dashed hand-drawn route between waypoints, watercolor blooms open around
 * each landmark and handwritten pin badges pop in.
 */
export const SketchMapRoute: React.FC<{ scene: MapRouteScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const sec = frame / fps;
  const totalSec = scene.durationSec;

  const pts = scene.waypoints.map((w) => ({
    ...w,
    px: w.x * width,
    py: w.y * height,
  }));

  // Build smooth Catmull-Rom-like quadratic path through waypoints
  const buildPath = () => {
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0].px} ${pts[0].py}`;
    let d = `M ${pts[0].px} ${pts[0].py}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const midX = (p0.px + p1.px) / 2;
      const midY = (p0.py + p1.py) / 2 - (i % 2 === 0 ? 55 : -42);
      d += ` Q ${midX} ${midY} ${p1.px} ${p1.py}`;
    }
    return d;
  };

  // Sample position & tangent along the piecewise quadratic curve at t in [0, 1]
  const sampleRoute = (t: number) => {
    if (pts.length < 2) {
      return { x: pts[0]?.px ?? width / 2, y: pts[0]?.py ?? height / 2, angle: 0 };
    }
    const segCount = pts.length - 1;
    const scaled = Math.min(segCount - 0.0001, Math.max(0, t * segCount));
    const idx = Math.floor(scaled);
    const lt = scaled - idx;
    const p0 = pts[idx];
    const p1 = pts[idx + 1];
    const cx = (p0.px + p1.px) / 2;
    const cy = (p0.py + p1.py) / 2 - (idx % 2 === 0 ? 55 : -42);
    const x = (1 - lt) ** 2 * p0.px + 2 * (1 - lt) * lt * cx + lt ** 2 * p1.px;
    const y = (1 - lt) ** 2 * p0.py + 2 * (1 - lt) * lt * cy + lt ** 2 * p1.py;
    const dx = 2 * (1 - lt) * (cx - p0.px) + 2 * lt * (p1.px - cx);
    const dy = 2 * (1 - lt) * (cy - p0.py) + 2 * lt * (p1.py - cy);
    return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  };

  const routeStart = 0.65;
  const routeEnd = totalSec - 1.35;
  const routeT = interpolate(sec, [routeStart, routeEnd], [0, 1], {
    easing: Easing.bezier(0.32, 0.08, 0.24, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const plane = sampleRoute(routeT);
  const planeOpacity = interpolate(sec, [0.45, 0.75, totalSec - 0.4, totalSec], [0, 1, 1, 0.85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Gentle tracking pan following the flight
  const camX = interpolate(routeT, [0, 1], [34, -34]);
  const camY = interpolate(routeT, [0, 1], [-12, 10]);
  const camScale = interpolate(sec, [0, totalSec], [1.055, 1.015], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const maskId = `pw-map-mask-${scene.id}`;
  const pathD = buildPath();

  // Final full wash fill after reaching last waypoint
  const finalFill = interpolate(sec, [routeEnd - 0.5, totalSec - 0.2], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: T.paper, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          transform: `translate(${camX}px, ${camY}px) scale(${camScale})`,
          transformOrigin: "center center",
        }}
      >
        {/* Base Monochrome Sepia Lineart Map */}
        <AbsoluteFill style={{ filter: "url(#pw-line-boil)" }}>
          <Img
            src={staticFile(scene.lineImage)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>

        {/* Progressive Watercolor Reveal Mask following the waypoints */}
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
                {/* Trail bloom along active route */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="white"
                  strokeWidth={280}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - routeT}
                />
                {/* Individual landmark watercolor blooms */}
                {pts.map((p, i) => {
                  const arriveT = pts.length > 1 ? i / (pts.length - 1) : 0;
                  const arriveSec = routeStart + arriveT * (routeEnd - routeStart);
                  const bp = interpolate(sec, [arriveSec - 0.15, arriveSec + 1.4], [0, 1], {
                    easing: Easing.out(Easing.cubic),
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
                  const r = bp * 420;
                  if (r <= 1) return null;
                  return <circle key={p.id} cx={p.px} cy={p.py} r={r} fill="white" />;
                })}
                {/* Soft global wash completion */}
                {finalFill > 0.01 && (
                  <circle cx={width * 0.55} cy={height * 0.5} r={finalFill * 1800} fill="white" />
                )}
              </g>
            </mask>
          </defs>
        </svg>

        {/* Revealed Full-Color Illustrated Map */}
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

        {/* Dashed Hand-Drawn Route Line (masked by pathLength so dashes draw cleanly behind plane) */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          <defs>
            <mask id={`pw-route-draw-${scene.id}`}>
              <rect width={width} height={height} fill="black" />
              <path
                d={pathD}
                fill="none"
                stroke="white"
                strokeWidth={28}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - routeT}
              />
            </mask>
          </defs>
          <g mask={`url(#pw-route-draw-${scene.id})`}>
            {/* Faint guide wash under route */}
            <path
              d={pathD}
              fill="none"
              stroke={T.accentTerracotta}
              strokeWidth={11}
              strokeLinecap="round"
              opacity={0.25}
              filter="url(#pw-hand-drawn)"
            />
            <path
              d={pathD}
              fill="none"
              stroke={T.ink}
              strokeWidth={4}
              strokeDasharray="14 14"
              strokeLinecap="round"
              opacity={0.88}
              filter="url(#pw-hand-drawn)"
            />
          </g>
        </svg>

        {/* Waypoint Pins & Handwritten Labels */}
        {pts.map((p, i) => {
          const arriveT = pts.length > 1 ? i / (pts.length - 1) : 0;
          const arriveFrame = Math.round((routeStart + arriveT * (routeEnd - routeStart)) * fps);
          const pop = spring({
            frame: frame - arriveFrame,
            fps,
            config: { damping: 14, stiffness: 180, mass: 0.7 },
          });
          if (pop <= 0.01) return null;
          const pinColor = p.color ?? T.accentTerracotta;
          const placeAbove = i % 2 === 1;

          return (
            <div
              key={p.id}
              style={{
                position: "absolute",
                left: p.px,
                top: p.py,
                transform: `translate(-50%, -50%) scale(${pop})`,
                pointerEvents: "none",
              }}
            >
              {/* Hand-drawn target circle */}
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  backgroundColor: T.paper,
                  border: `4px solid ${pinColor}`,
                  boxShadow: "0 4px 10px rgba(46,38,30,0.28)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: T.ink,
                  }}
                />
              </div>

              {/* Paper Label Tag */}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: placeAbove ? -78 : 38,
                  transform: `translateX(-50%) rotate(${i % 2 === 0 ? -1.8 : 1.5}deg)`,
                  backgroundColor: "rgba(244, 239, 224, 0.92)",
                  border: `2px solid ${T.ink}`,
                  padding: "6px 18px",
                  whiteSpace: "nowrap",
                  boxShadow: "3px 4px 0 rgba(46,38,30,0.22)",
                }}
              >
                <div
                  style={{
                    fontFamily: T.fonts.display,
                    fontSize: 26,
                    fontWeight: 700,
                    color: T.ink,
                  }}
                >
                  {i + 1}. {p.label}
                </div>
                {p.note && (
                  <div
                    style={{
                      fontFamily: T.fonts.hand,
                      fontSize: 20,
                      color: T.inkSoft,
                      marginTop: -2,
                    }}
                  >
                    {p.note}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Flying Paper Airplane */}
        <div
          style={{
            position: "absolute",
            left: plane.x - 42,
            top: plane.y - 26,
            pointerEvents: "none",
          }}
        >
          <PaperAirplane size={84} rotationDeg={plane.angle} opacity={planeOpacity} />
        </div>
      </AbsoluteFill>

      {/* World-anchored Paper Grain */}
      <PaperGrainOverlay offsetX={camX} offsetY={camY} scale={camScale} opacity={0.68} />

      {/* Top-Left Map Header Badge */}
      {scene.mapTitle && (
        <div
          style={{
            position: "absolute",
            top: 54,
            left: 68,
            backgroundColor: "rgba(244, 239, 224, 0.90)",
            border: `2px solid ${T.ink}`,
            borderLeft: `7px solid ${T.accentTerracotta}`,
            padding: "12px 24px",
            boxShadow: "4px 5px 0 rgba(46,38,30,0.18)",
          }}
        >
          <div
            style={{
              fontFamily: T.fonts.display,
              fontSize: 30,
              fontWeight: 700,
              color: T.ink,
            }}
          >
            {scene.mapTitle}
          </div>
          {scene.fieldNote && (
            <div
              style={{
                fontFamily: T.fonts.hand,
                fontSize: 22,
                color: T.inkSoft,
                marginTop: 2,
              }}
            >
              {scene.fieldNote}
            </div>
          )}
        </div>
      )}

      {/* Simple Minimal Hand-Drawn Compass Rose (Top-Right, no letters to keep clean) */}
      <svg
        width={76}
        height={76}
        viewBox="0 0 80 80"
        style={{
          position: "absolute",
          top: 52,
          right: 68,
          opacity: 0.72,
          filter: "url(#pw-hand-drawn)",
        }}
      >
        <circle cx="40" cy="40" r="28" fill="rgba(244,239,224,0.75)" stroke={T.ink} strokeWidth="2" />
        <polygon points="40,10 47,40 40,34 33,40" fill={T.accentTerracotta} stroke={T.ink} strokeWidth="1.5" />
        <polygon points="40,70 47,40 40,46 33,40" fill={T.paper} stroke={T.ink} strokeWidth="1.5" />
        <line x1="16" y1="40" x2="64" y2="40" stroke={T.ink} strokeWidth="1.4" />
      </svg>
    </AbsoluteFill>
  );
};
