import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { PEN_AND_WASH_THEME as T } from "../theme";

/**
 * Wet-Wash Wipe Transition:
 * Wraps an entering scene in an organic watercolor-edged wipe/bloom so scenes
 * flow like turning/painting across a wet sketchbook page instead of harsh cuts.
 */
export const WetWashEntrance: React.FC<{
  id: string;
  durationFrames: number;
  direction?: "left" | "right" | "center";
  children: React.ReactNode;
}> = ({ id, durationFrames, direction = "left", children }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  if (durationFrames <= 0 || frame >= durationFrames) {
    return <>{children}</>;
  }

  const p = interpolate(frame, [0, durationFrames], [0, 1], {
    easing: Easing.bezier(0.28, 0.08, 0.22, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cx = direction === "left" ? -120 : direction === "right" ? width + 120 : width / 2;
  const cy = height * 0.52;
  const maxR = Math.hypot(width + 300, height + 300);
  const r = p * maxR;
  const maskId = `pw-trans-mask-${id}`;
  const rimOpacity = interpolate(p, [0, 0.2, 0.85, 1], [0, 0.45, 0.3, 0]);

  return (
    <AbsoluteFill>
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
              <ellipse cx={cx} cy={cy} rx={r * 1.15} ry={r * 0.95} fill="white" />
            </g>
          </mask>
        </defs>
      </svg>
      <AbsoluteFill style={{ mask: `url(#${maskId})`, WebkitMask: `url(#${maskId})` }}>
        {children}
      </AbsoluteFill>
      {rimOpacity > 0.01 && (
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
              cx={cx}
              cy={cy}
              rx={r * 1.14}
              ry={r * 0.94}
              fill="none"
              stroke={T.paperEdge}
              strokeWidth={28}
            />
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

