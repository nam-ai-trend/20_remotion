import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DOCU_PALETTE } from "../theme";

interface UnifiedGradeOverlayProps {
  /** 01+10 Film & Tape subtle grain intensity (0 to 1) */
  grainOpacity?: number;
  /** Subtle documentary vignette */
  vignetteOpacity?: number;
  /** Optional 12 Light & Lines top/bottom cinematic frame accent */
  lightLines?: boolean;
  /** Stepped frame rate for 10 Film & Tape or 06 Collage feel */
  steppedFps?: number;
}

/**
 * Style Lock 후처리 레이어:
 * Flow CLI 커스텀 에셋, 퍼블릭 도메인 사진, 코드 모션그래픽 모두에
 * 동일한 필름 그레인·색온도·비네팅을 입혀 채널 시각 일관성을 강제한다.
 */
export const UnifiedGradeOverlay: React.FC<UnifiedGradeOverlayProps> = ({
  grainOpacity = 0.08,
  vignetteOpacity = 0.42,
  lightLines = false,
  steppedFps = 12,
}) => {
  const frame = useCurrentFrame();
  const step = Math.max(1, Math.round(30 / steppedFps));
  const seed = Math.floor(frame / step) * 17;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Warm documentary color grade tint */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(229,169,59,0.03) 0%, rgba(13,16,22,0.08) 100%)",
          mixBlendMode: "soft-light",
        }}
      />

      {/* Film vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 58%, rgba(8, 10, 14, ${vignetteOpacity}) 100%)`,
        }}
      />

      {/* Procedural SVG film grain */}
      <svg
        width="100%"
        height="100%"
        style={{
          position: "absolute",
          inset: 0,
          opacity: grainOpacity,
          mixBlendMode: "overlay",
        }}
      >
        <filter id={`film-grain-${seed}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves={2}
            seed={seed}
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect
          width="100%"
          height="100%"
          filter={`url(#film-grain-${seed})`}
        />
      </svg>

      {/* Optional 12 Light & Lines accent frame */}
      {lightLines && (
        <AbsoluteFill style={{ padding: 34 }}>
          <div
            style={{
              width: "100%",
              height: "100%",
              border: `1px solid ${DOCU_PALETTE.borderSubtle}`,
              boxShadow: `inset 0 0 28px rgba(229, 169, 59, 0.09)`,
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: -1,
                left: 48,
                width: 140,
                height: 2,
                background: DOCU_PALETTE.accentAmber,
                boxShadow: `0 0 14px ${DOCU_PALETTE.accentAmber}`,
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: -1,
                right: 48,
                width: 140,
                height: 2,
                background: DOCU_PALETTE.accentCyan,
                boxShadow: `0 0 14px ${DOCU_PALETTE.accentCyan}`,
              }}
            />
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

