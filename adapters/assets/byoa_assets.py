"""BYOA (Bring Your Own Asset) fallback provider for images."""
from __future__ import annotations

import os
import shutil
from pathlib import Path
from typing import Any, Dict

from ..tts.base import DiagnosticCode, LicenseInfo, ProviderStatus
from .base import AssetProvider


class BYOAAssetProvider(AssetProvider):
    name = "byoa-assets"
    license_info = LicenseInfo(
        name="User Provided Assets (BYOA)",
        license="User Owned",
        free_tier="100% 무료 (사용자 직접 준비 이미지/에셋 주입)",
        commercial_use="사용자 보유 에셋 권리에 따름",
        notice="Flow CLI나 외부 생성기가 실패해도 사용자가 준비한 이미지 경로로 모든 템플릿을 완성할 수 있습니다.",
    )

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message="사용자 이미지 직접 주입(BYOA) 모드는 항상 사용 가능합니다.",
            license=self.license_info,
        )

    def generate_image(self, prompt: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        source_image = kwargs.get("source_image")
        if not source_image or not Path(source_image).exists():
            raise FileNotFoundError(f"BYOA source image not found: {source_image}")
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        shutil.copy2(source_image, out_path)
        return {"provider": self.name, "out_path": out_path}

