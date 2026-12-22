import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { tornClip } from "../effects";

/**
 * Clean stop-motion torn-paper wipe transition (12fps stepped).
 * Avoids reusing a recurring scissors prop across every single cut.
 */
export const ScissorTearEntrance: React.FC<{
  id: string;
  durationFrames: number;
  children: React.ReactNode;
}> = ({ id, durationFrames, children }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();

  if (durationFrames <= 0 || frame >= durationFrames) {
    return <>{children}</>;
  }

  // 12fps stop-motion stepping with eased deceleration
  const stepped = Math.floor(frame / 2.5) * 2.5;
  const rawP = interpolate(stepped, [0, durationFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const p = 1 - Math.pow(1 - rawP, 2.2);
  const clipX = (1 - p) * -width;
  const torn = tornClip(`sc-tear-${id}`, 1.8, 28);

  return (
    <AbsoluteFill
      style={{
        transform: `translateX(${clipX}px)`,
        filter: "drop-shadow(14px 0 22px rgba(0,0,0,0.45))",
      }}
    >
      <AbsoluteFill style={{ clipPath: torn }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * 2D Layered Paper-Paste Transition (12fps stop-motion):
 * Two staggered torn construction-paper sheets (kraft + editorial accent)
 * sweep in right ahead of the incoming diorama scene, feeling like someone
 * slapping freshly cut paper layers onto a scrapbook board.
 */
export const PaperLayerStackEntrance: React.FC<{
  id: string;
  durationFrames: number;
  accentColor?: string;
  children: React.ReactNode;
}> = ({ id, durationFrames, accentColor = "#E85D2A", children }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();

  if (durationFrames <= 0 || frame >= durationFrames) {
    return <>{children}</>;
  }

  const stepAt = (offset: number) => {
    const f = Math.max(0, frame - offset);
    const stepped = Math.floor(f / 2.5) * 2.5;
    const raw = interpolate(stepped, [0, Math.max(3, durationFrames - offset)], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return 1 - Math.pow(1 - raw, 2.3);
  };

  const p1 = stepAt(0);
  const p2 = stepAt(2.5);
  const p3 = stepAt(4.5);

  return (
    <AbsoluteFill style={{ overflow: "hidden", zIndex: 50, isolation: "isolate" }}>
      {/* Under-sheet 1: Kraft cardboard */}
      <AbsoluteFill
        style={{
          transform: `translateX(${(1 - p1) * width}px) rotate(${(1 - p1) * 2.5}deg)`,
          filter: "drop-shadow(-12px 0 18px rgba(0,0,0,0.42))",
        }}
      >
        <AbsoluteFill style={{ backgroundColor: "#C8A97E", clipPath: tornClip(`ps1-${id}`, 2.4, 26) }} />
      </AbsoluteFill>
      {/* Under-sheet 2: Terracotta / Accent construction paper */}
      <AbsoluteFill
        style={{
          transform: `translateX(${(1 - p2) * width}px) rotate(${(1 - p2) * -1.8}deg)`,
          filter: "drop-shadow(-14px 0 20px rgba(0,0,0,0.46))",
        }}
      >
        <AbsoluteFill style={{ backgroundColor: accentColor, clipPath: tornClip(`ps2-${id}`, 2.2, 26) }} />
      </AbsoluteFill>
      {/* Incoming scene slapped on top */}
      <AbsoluteFill
        style={{
          transform: `translateX(${(1 - p3) * width}px)`,
          filter: "drop-shadow(-16px 0 24px rgba(0,0,0,0.52))",
        }}
      >
        <AbsoluteFill style={{ clipPath: tornClip(`ps3-${id}`, 1.8, 28) }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
