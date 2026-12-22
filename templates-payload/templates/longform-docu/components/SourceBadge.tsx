import React from "react";
import { DOCU_PALETTE, TYPOGRAPHY } from "../theme";

interface SourceBadgeProps {
  label?: string;
  isReconstructed?: boolean;
}

/**
 * 저작권 제로 리스크 출처 표기 배지 (ADR-0001):
 * 우측 상단 고정으로 16:9 하단 자막 안전영역과 절대 겹치지 않는다.
 */
export const SourceBadge: React.FC<SourceBadgeProps> = ({
  label,
  isReconstructed = false,
}) => {
  if (!label) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: 44,
        right: 52,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 16px",
        background: "rgba(13, 16, 22, 0.72)",
        border: `1px solid ${DOCU_PALETTE.borderSubtle}`,
        borderRadius: 6,
        fontFamily: TYPOGRAPHY.mono,
        fontSize: 18,
        color: DOCU_PALETTE.inkMuted,
        letterSpacing: "0.02em",
      }}
    >
      {isReconstructed && (
        <span
          style={{
            color: DOCU_PALETTE.accentAmber,
            fontWeight: 700,
            fontFamily: TYPOGRAPHY.sans,
          }}
        >
          재구성
        </span>
      )}
      <span>{label}</span>
    </div>
  );
};

