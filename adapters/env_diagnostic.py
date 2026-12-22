#!/usr/bin/env python3
"""Cross-platform (macOS & Windows) Environment Diagnostic for Namdareun AI Remotion Studio MCP."""
from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure package root is importable when run as a script
PKG_ROOT = Path(__file__).resolve().parent.parent
if str(PKG_ROOT) not in sys.path:
    sys.path.insert(0, str(PKG_ROOT))

from adapters.assets import BYOAAssetProvider, FlowCLIProvider
from adapters.tts import (
    BYOAAudioProvider,
    EdgeTTSProvider,
    MeloTTSProvider,
    Qwen3PinokioProvider,
)


def _run_cmd(cmd: List[str], timeout: int = 8) -> Optional[str]:
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        if proc.returncode == 0:
            return proc.stdout.strip()
    except Exception:
        pass
    return None


def detect_hardware() -> Dict[str, Any]:
    sys_name = platform.system()
    arch = platform.machine()
    cpu_count = os.cpu_count() or 1
    ram_gb = 0.0
    gpu_name = "Unknown"
    vram_gb: Optional[float] = None

    if sys_name == "Darwin":
        mem_bytes = _run_cmd(["sysctl", "-n", "hw.memsize"])
        if mem_bytes and mem_bytes.isdigit():
            ram_gb = round(int(mem_bytes) / (1024 ** 3), 1)
        gpu_out = _run_cmd(["system_profiler", "SPDisplaysDataType"])
        if gpu_out:
            for line in gpu_out.splitlines():
                if "Chipset Model:" in line:
                    gpu_name = line.split(":", 1)[1].strip()
                    break
        if arch == "arm64":
            vram_gb = ram_gb  # Apple Silicon unified memory
    elif sys_name == "Windows":
        ps_ram = _run_cmd([
            "powershell",
            "-NoProfile",
            "-Command",
            "(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory",
        ])
        if ps_ram and ps_ram.isdigit():
            ram_gb = round(int(ps_ram) / (1024 ** 3), 1)
        nv = _run_cmd(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"])
        if nv:
            parts = [p.strip() for p in nv.splitlines()[0].split(",")]
            if len(parts) >= 2:
                gpu_name = parts[0]
                try:
                    vram_gb = round(float(parts[1]) / 1024.0, 1)
                except ValueError:
                    pass
    else:
        try:
            with open("/proc/meminfo", "r", encoding="utf-8") as f:
                for line in f:
                    if line.startswith("MemTotal:"):
                        kb = int(line.split()[1])
                        ram_gb = round(kb / (1024 ** 2), 1)
                        break
        except Exception:
            pass

    return {
        "os": sys_name,
        "os_release": platform.release(),
        "arch": arch,
        "cpu_cores": cpu_count,
        "ram_gb": ram_gb,
        "gpu": gpu_name,
        "vram_gb": vram_gb,
    }


def detect_runtime_tools() -> Dict[str, Any]:
    return {
        "node": _run_cmd(["node", "--version"]),
        "pnpm": _run_cmd(["pnpm", "--version"]),
        "ffmpeg": _run_cmd(["ffmpeg", "-version"]).splitlines()[0] if _run_cmd(["ffmpeg", "-version"]) else None,
        "python": platform.python_version(),
        "git": _run_cmd(["git", "--version"]),
    }


def run_diagnostic(test_korean_tts: bool = False, qwen_model: str = "base-0.6b") -> Dict[str, Any]:
    hw = detect_hardware()
    runtime = detect_runtime_tools()

    qwen = Qwen3PinokioProvider()
    melo = MeloTTSProvider()
    edge = EdgeTTSProvider()
    byoa_audio = BYOAAudioProvider()
    flow = FlowCLIProvider()
    byoa_asset = BYOAAssetProvider()

    qwen_status = qwen.check_status(ram_gb=hw["ram_gb"], model_key=qwen_model)
    melo_status = melo.check_status()
    edge_status = edge.check_status()
    byoa_audio_status = byoa_audio.check_status()
    flow_status = flow.check_status()
    byoa_asset_status = byoa_asset.check_status()

    recommended_tts = "byoa-audio"
    if qwen_status.available:
        recommended_tts = "qwen3-pinokio"
    elif melo_status.available:
        recommended_tts = "melotts"

    korean_tts_test: Dict[str, Any] = {"executed": False}
    if test_korean_tts:
        korean_tts_test["executed"] = True
        with tempfile.TemporaryDirectory() as tmpdir:
            out_wav = os.path.join(tmpdir, "ko_test.wav")
            if qwen_status.available:
                try:
                    ref_voice = PKG_ROOT / "ref" / "ref_voice.mp3"
                    qwen.synthesize(
                        "안녕하세요. 한국어 음성 합성 테스트입니다.",
                        out_wav,
                        model_key=qwen_model,
                        ref_audio=str(ref_voice),
                        ref_text="안녕하세요. 에이아이 관련 소식을 쉽고 빠르게 전달드릴게요. 구독과 좋아요 부탁드립니다.",
                    )
                    size = os.path.getsize(out_wav) if os.path.exists(out_wav) else 0
                    korean_tts_test.update({"ok": size > 1000, "provider": "qwen3-pinokio", "bytes": size})
                except Exception as exc:
                    korean_tts_test.update({"ok": False, "provider": "qwen3-pinokio", "error": str(exc)})
            elif melo_status.available:
                try:
                    melo.synthesize("안녕하세요. 한국어 음성 합성 테스트입니다.", out_wav)
                    size = os.path.getsize(out_wav) if os.path.exists(out_wav) else 0
                    korean_tts_test.update({"ok": size > 1000, "provider": "melotts", "bytes": size})
                except Exception as exc:
                    korean_tts_test.update({"ok": False, "provider": "melotts", "error": str(exc)})
            else:
                korean_tts_test.update({
                    "ok": False,
                    "provider": None,
                    "error": "실행 가능한 로컬 한국어 TTS 엔진(Qwen3-TTS 또는 MeloTTS)이 없습니다.",
                })

    return {
        "hardware": hw,
        "runtime": runtime,
        "recommended_tts": recommended_tts,
        "recommended_assets": "flow-cli" if flow_status.available else "byoa-assets",
        "korean_tts_test": korean_tts_test,
        "tts_providers": [
            qwen_status.to_dict(),
            melo_status.to_dict(),
            edge_status.to_dict(),
            byoa_audio_status.to_dict(),
        ],
        "asset_providers": [
            flow_status.to_dict(),
            byoa_asset_status.to_dict(),
        ],
        "remotion_license_notice": {
            "name": "Remotion",
            "free_tier": "개인 및 3인 이하 소규모 팀 무료 상업적 이용 가능",
            "enterprise_requirement": "4인 이상 기업은 Remotion Company License 필요",
            "url": "https://www.remotion.dev/license",
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Namdareun AI Remotion Studio Environment Diagnostic")
    parser.add_argument("--test-korean-tts", action="store_true", help="Run live Korean TTS synthesis test")
    parser.add_argument("--qwen-model", default="base-0.6b", choices=["voice-design-1.7b", "base-0.6b", "custom-voice-0.6b"])
    args = parser.parse_args()
    result = run_diagnostic(test_korean_tts=args.test_korean_tts, qwen_model=args.qwen_model)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

