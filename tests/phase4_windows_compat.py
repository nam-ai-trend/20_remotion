#!/usr/bin/env python3
"""
Phase 4 Windows Compatibility Verification Suite:
Tests Windows-specific code paths (win32 platform detection, PowerShell RAM & nvidia-smi VRAM parsing,
LOCALAPPDATA Pinokio detection, flow.exe lookup, and UTF-8 / path separator safety) cleanly on any OS.
"""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path
from unittest import mock

PKG_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PKG_ROOT))

from adapters import env_diagnostic
from adapters.assets import flow_cli
from adapters.tts import qwen3_pinokio


def test_windows_hardware_detection() -> None:
    def fake_run_cmd(cmd, timeout=8):
        if cmd[0] == "powershell":
            return str(16 * (1024 ** 3))  # 16 GB RAM
        if cmd[0] == "nvidia-smi":
            return "NVIDIA GeForce RTX 4060, 8192"
        return None

    with mock.patch("platform.system", return_value="Windows"), \
         mock.patch("platform.machine", return_value="AMD64"), \
         mock.patch("platform.release", return_value="11"), \
         mock.patch.object(env_diagnostic, "_run_cmd", side_effect=fake_run_cmd):
        hw = env_diagnostic.detect_hardware()
        assert hw["os"] == "Windows"
        assert hw["ram_gb"] == 16.0
        assert hw["gpu"] == "NVIDIA GeForce RTX 4060"
        assert hw["vram_gb"] == 8.0
    print("[PASS] 1. Windows PowerShell RAM + nvidia-smi GPU/VRAM diagnostic path verified")


def test_windows_pinokio_and_flow_detection() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        fake_home = Path(tmp)
        local_app = fake_home / "AppData" / "Local"
        pinokio_exe = local_app / "Programs" / "Pinokio" / "Pinokio.exe"
        pinokio_exe.parent.mkdir(parents=True, exist_ok=True)
        pinokio_exe.write_bytes(b"MZ")

        flow_exe = local_app / "Programs" / "flow" / "flow.exe"
        flow_exe.parent.mkdir(parents=True, exist_ok=True)
        flow_exe.write_bytes(b"MZ")

        with mock.patch("platform.system", return_value="Windows"), \
             mock.patch("pathlib.Path.home", return_value=fake_home), \
             mock.patch.dict(os.environ, {"LOCALAPPDATA": str(local_app), "FLOW_CLI_BIN": ""}, clear=False), \
             mock.patch("shutil.which", return_value=None):
            detected_pinokio = qwen3_pinokio.detect_pinokio_install()
            detected_flow = flow_cli.find_flow_binary()
            assert detected_pinokio == str(pinokio_exe), f"Expected {pinokio_exe}, got {detected_pinokio}"
            assert detected_flow == str(flow_exe), f"Expected {flow_exe}, got {detected_flow}"
    print("[PASS] 2. Windows LOCALAPPDATA Pinokio.exe & flow.exe auto-detection verified")


def test_windows_mcp_python_selector_and_no_posix_only_assumptions() -> None:
    index_src = (PKG_ROOT / "src" / "index.ts").read_text(encoding="utf-8")
    assert 'process.platform === "win32" ? "python" : "python3"' in index_src
    workspace_src = (PKG_ROOT / "src" / "workspace.ts").read_text(encoding="utf-8")
    assert '.split(path.sep).join("/")' in workspace_src
    print("[PASS] 3. Windows python executable selector & cross-platform manifest path normalization verified")


def main() -> None:
    test_windows_hardware_detection()
    test_windows_pinokio_and_flow_detection()
    test_windows_mcp_python_selector_and_no_posix_only_assumptions()
    print("\n=== PHASE 4 WINDOWS COMPATIBILITY SUITE: ALL 3 CHECKS PASSED ===")


if __name__ == "__main__":
    main()

