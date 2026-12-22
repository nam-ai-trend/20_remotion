"""TTS Provider Adapter abstractions, diagnostic codes, and license metadata."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional


class DiagnosticCode(str, Enum):
    OK = "OK"
    PINOKIO_NOT_INSTALLED = "PINOKIO_NOT_INSTALLED"
    SERVER_NOT_RUNNING = "SERVER_NOT_RUNNING"
    MODEL_NOT_INSTALLED = "MODEL_NOT_INSTALLED"
    INSUFFICIENT_HARDWARE = "INSUFFICIENT_HARDWARE"
    SYNTHESIS_FAILED = "SYNTHESIS_FAILED"
    DEPENDENCY_MISSING = "DEPENDENCY_MISSING"
    AUTH_REQUIRED = "AUTH_REQUIRED"
    TERMS_ACK_REQUIRED = "TERMS_ACK_REQUIRED"


@dataclass
class LicenseInfo:
    name: str
    license: str
    free_tier: str
    commercial_use: str
    notice: str
    url: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class ProviderStatus:
    provider: str
    available: bool
    code: DiagnosticCode
    message: str
    next_steps: List[str] = field(default_factory=list)
    details: Dict[str, Any] = field(default_factory=dict)
    license: Optional[LicenseInfo] = None

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["code"] = self.code.value
        return d


class TTSProvider(ABC):
    name: str
    license_info: LicenseInfo

    @abstractmethod
    def check_status(self, **kwargs: Any) -> ProviderStatus:
        raise NotImplementedError

    @abstractmethod
    def synthesize(self, text: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        raise NotImplementedError

