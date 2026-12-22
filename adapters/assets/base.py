"""Asset Provider Adapter abstractions."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict

from ..tts.base import LicenseInfo, ProviderStatus


class AssetProvider(ABC):
    name: str
    license_info: LicenseInfo

    @abstractmethod
    def check_status(self, **kwargs: Any) -> ProviderStatus:
        raise NotImplementedError

    @abstractmethod
    def generate_image(self, prompt: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        raise NotImplementedError

