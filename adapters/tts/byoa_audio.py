"""BYOA (Bring Your Own Audio) / silent subtitle-only fallback provider."""
from __future__ import annotations

import os
import shutil
from pathlib import Path
from typing import Any, Dict

from .base import DiagnosticCode, LicenseInfo, ProviderStatus, TTSProvider


class BYOAAudioProvider(TTSProvider):
    name = "byoa-audio"
    license_info = LicenseInfo(
        name="User Audio / Silent Mode",
        license="User Owned",
        free_tier="100% 무료 (사용자 직접 제공 오디오 또는 무나레이션)",
        commercial_use="사용자 보유 오디오 권리에 따름",
        notice="모든 TTS 엔진이 실패해도 사용자 오디오 파일 주입 또는 무나레이션 자막 모드로 영상 제작을 완주할 수 있습니다.",
    )

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message="사용자 오디오 주입(BYOA) 및 무나레이션 모드는 항상 사용 가능합니다.",
            license=self.license_info,
        )

    def synthesize(self, text: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        source_audio = kwargs.get("source_audio")
        if source_audio:
            src = Path(source_audio)
            if not src.exists():
                raise FileNotFoundError(f"User audio file not found: {src}")
            os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
            shutil.copy2(src, out_path)
            return {"provider": self.name, "mode": "copy", "out_path": out_path}
        return {"provider": self.name, "mode": "silent_subtitle_only", "out_path": None}

