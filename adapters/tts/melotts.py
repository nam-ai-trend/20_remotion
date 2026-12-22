"""MeloTTS (MIT) lightweight local Korean TTS fallback provider."""
from __future__ import annotations

import importlib.util
import os
from typing import Any, Dict

from .base import DiagnosticCode, LicenseInfo, ProviderStatus, TTSProvider


class MeloTTSProvider(TTSProvider):
    name = "melotts"
    license_info = LicenseInfo(
        name="MeloTTS",
        license="MIT",
        free_tier="100% 무료 로컬 CPU/GPU 실행",
        commercial_use="상업적 이용 가능 (MIT License)",
        notice="Qwen3-TTS 실행이 어려운 저사양 PC를 위한 1순위 한국어 무료 로컬 폴백입니다.",
        url="https://github.com/myshell-ai/MeloTTS",
    )

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        installed = importlib.util.find_spec("melo") is not None
        if not installed:
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.DEPENDENCY_MISSING,
                message="MeloTTS 파이썬 패키지가 아직 설치되지 않았습니다.",
                next_steps=[
                    "가상환경에서 `pip install melotts` 및 `python -m unidic download`를 실행해 설치할 수 있습니다.",
                ],
                license=self.license_info,
            )
        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message="MeloTTS가 설치되어 있어 한국어 경량 로컬 TTS로 바로 사용할 수 있습니다.",
            license=self.license_info,
        )

    def synthesize(self, text: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        if importlib.util.find_spec("melo") is None:
            raise RuntimeError(f"[{DiagnosticCode.DEPENDENCY_MISSING.value}] MeloTTS is not installed.")
        from melo.api import TTS  # type: ignore

        device = kwargs.get("device", "auto")
        speed = float(kwargs.get("speed", 1.0))
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        model = TTS(language="KR", device=device)
        speaker_ids = model.hps.data.spk2id
        kr_id = speaker_ids.get("KR", next(iter(speaker_ids.values())))
        model.tts_to_file(text, kr_id, out_path, speed=speed)
        return {"provider": self.name, "out_path": out_path}

