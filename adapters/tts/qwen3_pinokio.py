"""Pinokio-backed Qwen3-TTS Provider Adapter with strict single-model loading."""
from __future__ import annotations

import json
import mimetypes
import os
import platform
import shutil
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

from .base import DiagnosticCode, LicenseInfo, ProviderStatus, TTSProvider

# Supported Qwen3-TTS models: key -> (model_type, model_size, min_ram_gb)
QWEN3_MODELS: Dict[str, Tuple[str, str, float]] = {
    "voice-design-1.7b": ("VoiceDesign", "1.7B", 12.0),
    "base-0.6b": ("Base", "0.6B", 8.0),
    "custom-voice-0.6b": ("CustomVoice", "0.6B", 8.0),
}


def detect_pinokio_install() -> Optional[str]:
    """Detect Pinokio installation path on macOS or Windows without hardcoded usernames."""
    home = Path.home()
    sys_name = platform.system().lower()
    candidates = [
        home / "pinokio",
        home / ".pinokio",
    ]
    if sys_name == "darwin":
        candidates.extend([
            Path("/Applications/Pinokio.app"),
            home / "Applications" / "Pinokio.app",
        ])
    elif sys_name == "windows":
        local_app = Path(os.environ.get("LOCALAPPDATA", str(home / "AppData" / "Local")))
        candidates.extend([
            local_app / "Programs" / "Pinokio" / "Pinokio.exe",
            local_app / "Pinokio",
        ])

    for path in candidates:
        if path.exists():
            return str(path)
    which_bin = shutil.which("pinokio")
    return which_bin


class Qwen3PinokioProvider(TTSProvider):
    name = "qwen3-pinokio"
    license_info = LicenseInfo(
        name="Qwen3-TTS (Pinokio)",
        license="Apache-2.0",
        free_tier="100% 무료 로컬 실행",
        commercial_use="상업적 이용 가능 (Apache 2.0)",
        notice="사용자 PC 자원 절약을 위해 필요한 1개 모델만 선택 다운로드 및 단일 로딩합니다.",
        url="https://github.com/QwenLM/Qwen3-TTS",
    )

    def __init__(self, base_url: Optional[str] = None) -> None:
        self.base_url = (base_url or os.environ.get("QWEN3_TTS_URL") or "http://127.0.0.1:7860").rstrip("/")
        self._last_loaded_model: Optional[str] = None

    def _get_gradio_info(self, timeout: int = 5) -> Optional[Dict[str, Any]]:
        for suffix in ("/gradio_api/info", "/info"):
            try:
                with urllib.request.urlopen(f"{self.base_url}{suffix}", timeout=timeout) as resp:
                    return json.loads(resp.read().decode("utf-8"))
            except Exception:
                continue
        return None

    def _call_gradio(self, endpoint: str, data: list, timeout: int = 300) -> Any:
        req = urllib.request.Request(
            f"{self.base_url}/gradio_api/call/{endpoint.lstrip('/')}",
            data=json.dumps({"data": data}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            event_id = json.loads(resp.read().decode("utf-8"))["event_id"]

        sse_url = f"{self.base_url}/gradio_api/call/{endpoint.lstrip('/')}/{event_id}"
        event_type = None
        with urllib.request.urlopen(sse_url, timeout=timeout) as resp:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if line.startswith("event:"):
                    event_type = line.split(":", 1)[1].strip()
                elif line.startswith("data:"):
                    data_str = line.split(":", 1)[1].strip()
                    if event_type == "complete":
                        return json.loads(data_str)
                    if event_type == "error":
                        raise RuntimeError(f"Gradio error on {endpoint}: {data_str}")
        raise RuntimeError(f"No complete event returned for {endpoint}")

    def _upload_file(self, file_path: str) -> str:
        boundary = f"----WebKitFormBoundary{uuid.uuid4().hex}"
        filename = os.path.basename(file_path)
        mime = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
        with open(file_path, "rb") as f:
            raw = f.read()
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="files"; filename="{filename}"\r\n'
            f"Content-Type: {mime}\r\n\r\n"
        ).encode("utf-8") + raw + f"\r\n--{boundary}--\r\n".encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}/gradio_api/upload",
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            uploaded = json.loads(resp.read().decode("utf-8"))
        if not uploaded:
            raise RuntimeError("Gradio file upload returned empty result")
        return uploaded[0]

    def unload_all_models(self) -> None:
        """Unload all loaded models before loading a new one to prevent VRAM/RAM waste."""
        try:
            self._call_gradio("unload_all_models", [], timeout=30)
        except Exception:
            pass

    def download_model(self, model_key: str) -> Any:
        if model_key not in QWEN3_MODELS:
            raise ValueError(f"Unsupported model_key: {model_key}. Choose from {list(QWEN3_MODELS)}")
        model_type, model_size, _ = QWEN3_MODELS[model_key]
        return self._call_gradio("download_model", [model_type, model_size], timeout=900)

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        ram_gb = float(kwargs.get("ram_gb", 0.0))
        model_key = kwargs.get("model_key", "base-0.6b")
        _, _, min_ram = QWEN3_MODELS.get(model_key, ("Base", "0.6B", 8.0))

        if ram_gb > 0 and ram_gb < min_ram:
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.INSUFFICIENT_HARDWARE,
                message=f"시스템 RAM({ram_gb:.1f}GB)이 Qwen3-TTS {model_key} 권장 최소 사양({min_ram:.0f}GB)보다 낮습니다.",
                next_steps=[
                    "한국어 무료 경량 로컬 폴백인 MeloTTS(MIT)로 자동 전환하세요.",
                    "또는 선택 옵션인 Edge-TTS(약관 확인 필요) 또는 BYOA 오디오 주입을 사용하세요.",
                ],
                details={"ram_gb": ram_gb, "min_ram_gb": min_ram, "model_key": model_key},
                license=self.license_info,
            )

        pinokio_path = detect_pinokio_install()
        info = self._get_gradio_info()

        if info is None:
            if not pinokio_path:
                return ProviderStatus(
                    provider=self.name,
                    available=False,
                    code=DiagnosticCode.PINOKIO_NOT_INSTALLED,
                    message="Pinokio가 설치되어 있지 않거나 기본 경로에서 감지되지 않았습니다.",
                    next_steps=[
                        "https://pinokio.computer 에서 OS(macOS/Windows)용 Pinokio를 설치하세요.",
                        "Pinokio 내부에서 Qwen3-TTS 앱을 설치하고 시작하세요.",
                        "바로 테스트하려면 경량 로컬 폴백(MeloTTS)을 사용할 수 있습니다.",
                    ],
                    details={"base_url": self.base_url},
                    license=self.license_info,
                )
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.SERVER_NOT_RUNNING,
                message=f"Pinokio({pinokio_path})는 감지되었지만 Qwen3-TTS 서버({self.base_url})가 실행 중이 아닙니다.",
                next_steps=[
                    "Pinokio 앱을 열고 Qwen3-TTS에서 Start(실행) 버튼을 눌러주세요.",
                    f"실행 후 {self.base_url} 포트가 열리면 다시 진단을 실행하세요.",
                ],
                details={"pinokio_path": pinokio_path, "base_url": self.base_url},
                license=self.license_info,
            )

        endpoints = list(info.get("named_endpoints", {}).keys())
        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message=f"Pinokio Qwen3-TTS 서버({self.base_url})가 정상 실행 중입니다.",
            next_steps=[f"필요한 단일 모델({', '.join(QWEN3_MODELS.keys())})만 선택해 사용하세요."],
            details={
                "pinokio_path": pinokio_path,
                "base_url": self.base_url,
                "supported_models": list(QWEN3_MODELS.keys()),
                "endpoints_count": len(endpoints),
            },
            license=self.license_info,
        )

    def synthesize(self, text: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        model_key = kwargs.get("model_key", "base-0.6b")
        if model_key not in QWEN3_MODELS:
            raise ValueError(f"Unsupported model_key: {model_key}")
        single_model_only = kwargs.get("single_model_only", True)
        language = kwargs.get("language", "Korean")
        seed = int(kwargs.get("seed", 42))

        if single_model_only and self._last_loaded_model != model_key:
            self.unload_all_models()
            self._last_loaded_model = model_key

        model_type, model_size, _ = QWEN3_MODELS[model_key]

        try:
            if model_type == "VoiceDesign":
                voice_desc = kwargs.get(
                    "voice_description",
                    "A Korean male voice in his early 30s with a warm, steady baritone pitch and clear studio narration.",
                )
                res = self._call_gradio("generate_voice_design", [text, language, voice_desc, seed])
            elif model_type == "Base":
                ref_audio = kwargs.get("ref_audio")
                ref_text = (kwargs.get("ref_text") or "").strip()
                use_x_vector_only = bool(kwargs.get("use_x_vector_only", not bool(ref_text)))
                if not ref_audio or not Path(ref_audio).exists():
                    raise FileNotFoundError(f"Reference audio not found: {ref_audio}")
                remote_path = self._upload_file(str(ref_audio))
                res = self._call_gradio(
                    "generate_voice_clone",
                    [
                        {"path": remote_path, "meta": {"_type": "gradio.FileData"}},
                        ref_text,
                        text,
                        language,
                        use_x_vector_only,
                        model_size,
                        200,
                        0.0,
                        seed,
                    ],
                )
            else:
                speaker = kwargs.get("speaker", "Sohee")
                instruct = kwargs.get("instruct", "")
                res = self._call_gradio(
                    "generate_custom_voice",
                    [text, language, speaker, instruct, model_size, seed],
                )
        except Exception as exc:
            msg = str(exc)
            code = DiagnosticCode.MODEL_NOT_INSTALLED if "not found" in msg.lower() or "download" in msg.lower() else DiagnosticCode.SYNTHESIS_FAILED
            raise RuntimeError(f"[{code.value}] Qwen3-TTS synthesis failed ({model_key}): {msg}") from exc

        audio_info = res[0] if isinstance(res, list) and res else None
        if not isinstance(audio_info, dict):
            raise RuntimeError(f"[{DiagnosticCode.SYNTHESIS_FAILED.value}] Unexpected audio payload: {res}")

        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        if audio_info.get("url"):
            urllib.request.urlretrieve(audio_info["url"], out_path)
        elif audio_info.get("path"):
            src = audio_info["path"]
            if os.path.exists(src):
                shutil.copy2(src, out_path)
            else:
                urllib.request.urlretrieve(f"{self.base_url}/gradio_api/file={src}", out_path)
        else:
            raise RuntimeError(f"[{DiagnosticCode.SYNTHESIS_FAILED.value}] Missing audio url/path: {audio_info}")

        return {"provider": self.name, "model_key": model_key, "out_path": out_path}

