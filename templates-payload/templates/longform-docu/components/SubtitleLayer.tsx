import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { DOCU_PALETTE, TYPOGRAPHY } from "../theme";
import type { SubtitleCard } from "../types";

interface SubtitleLayerProps {
  subtitles: SubtitleCard[];
}

/**
 * 16:9 롱폼 자막 레이어:
 * - 하단 안전영역(bottom: 58px) 고정
 * - 1문장 1카드 기본, 긴 문장은 voice_gate.py에서 의미 경계로 2분할된 텍스트 수신
 */
export const SubtitleLayer: React.FC<SubtitleLayerProps> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  const active = subtitles.find(
    (card) => nowSec >= card.startSec && nowSec <= card.endSec
  );

  if (!active) return null;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 56,
        paddingLeft: 120,
        paddingRight: 120,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          background: "rgba(10, 13, 18, 0.78)",
          border: "1px solid rgba(244, 241, 234, 0.14)",
          borderRadius: 10,
          padding: "14px 28px",
          maxWidth: "82%",
          textAlign: "center",
          boxShadow: "0 8px 28px rgba(0, 0, 0, 0.45)",
        }}
      >
        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontSize: 40,
            fontWeight: 700,
            lineHeight: 1.38,
            letterSpacing: "-0.02em",
            color: DOCU_PALETTE.inkPrimary,
            textShadow: "0 2px 6px rgba(0,0,0,0.85)",
            wordBreak: "keep-all",
          }}
        >
          {active.text}
        </span>
      </div>
    </AbsoluteFill>
  );
};

