"""Optional online Edge-TTS fallback provider (explicit terms acknowledgement required)."""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
from typing import Any, Dict

from .base import DiagnosticCode, LicenseInfo, ProviderStatus, TTSProvider


class EdgeTTSProvider(TTSProvider):
    name = "edge-tts"
    license_info = LicenseInfo(
        name="Edge-TTS (Optional Online)",
        license="LGPL-3.0 (wrapper) / Microsoft Online Service Terms",
        free_tier="무료 온라인 API 비공식 래퍼",
        commercial_use="주의: Microsoft 공식 상업 API가 아니므로 상업적 이용 조건 확인 필수",
        notice="상업적 안전성이 필요한 경우 로컬 Qwen3-TTS(Apache 2.0) 또는 MeloTTS(MIT)를 우선 사용하세요.",
        url="https://github.com/rany2/edge-tts",
    )

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        installed = importlib.util.find_spec("edge_tts") is not None
        if not installed:
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.DEPENDENCY_MISSING,
                message="edge-tts 패키지가 설치되어 있지 않습니다 (선택 옵션).",
                next_steps=[
                    "이용 조건 확인 후 사용을 원하면 `pip install edge-tts`로 설치할 수 있습니다.",
                ],
                license=self.license_info,
            )
        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message="edge-tts가 설치되어 있습니다. (선택 옵션 — 상업적 이용 전 서비스 약관을 확인하세요.)",
            license=self.license_info,
        )

    def synthesize(self, text: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        if not kwargs.get("allow_unofficial_terms", False):
            raise RuntimeError(
                f"[{DiagnosticCode.TERMS_ACK_REQUIRED.value}] Edge-TTS는 비공식 온라인 래퍼입니다. "
                "이용 조건을 확인한 뒤 allow_unofficial_terms=True로 명시적으로 활성화하세요."
            )
        voice = kwargs.get("voice", "ko-KR-InJoonNeural")
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        subprocess.run(
            [sys.executable, "-m", "edge_tts", "--voice", voice, "--text", text, "--write-media", out_path],
            check=True,
        )
        return {"provider": self.name, "voice": voice, "out_path": out_path}

