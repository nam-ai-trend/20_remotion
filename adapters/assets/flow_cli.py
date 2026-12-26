"""Google Flow CLI Asset Provider Adapter (reuses existing install, guides user login)."""
from __future__ import annotations

import os
import platform
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, Optional

from ..tts.base import DiagnosticCode, LicenseInfo, ProviderStatus
from .base import AssetProvider


def find_flow_binary() -> Optional[str]:
    """Locate existing Flow CLI binary across PATH and common user bin directories."""
    env_bin = os.environ.get("FLOW_CLI_BIN")
    if env_bin and Path(env_bin).exists():
        return env_bin

    found = shutil.which("flow")
    if found:
        return found

    home = Path.home()
    candidates = [
        home / ".local" / "bin" / "flow",
        home / ".local" / "bin" / "flow.exe",
        home / ".cargo" / "bin" / "flow",
        home / "AppData" / "Local" / "Programs" / "flow" / "flow.exe",
    ]
    for candidate in candidates:
        if candidate.exists():
            return str(candidate)
    return None


class FlowCLIProvider(AssetProvider):
    name = "flow-cli"
    license_info = LicenseInfo(
        name="Google Flow CLI",
        license="Google Terms of Service",
        free_tier="사용자 본인 Google 계정 및 일일 할당량 사용",
        commercial_use="사용자 본인 Google 계정 정책 및 이용약관 준수 필요",
        notice="기존 설치가 있으면 재사용하며, Google 로그인은 반드시 사용자 본인이 직접 수행합니다.",
    )

    def __init__(self, binary_path: Optional[str] = None) -> None:
        self.binary_path = binary_path or find_flow_binary()

    def check_status(self, **kwargs: Any) -> ProviderStatus:
        binary = self.binary_path or find_flow_binary()
        if not binary:
            sys_name = platform.system().lower()
            install_hint = (
                "uv tool install gflow-cli (또는 pipx install gflow-cli)를 실행해 설치하세요."
                if sys_name != "windows"
                else "PowerShell에서 `uv tool install gflow-cli` 또는 `pipx install gflow-cli`로 설치하세요."
            )
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.DEPENDENCY_MISSING,
                message="Flow CLI가 아직 설치되어 있지 않습니다.",
                next_steps=[
                    install_hint,
                    "설치 후 Google 계정으로 직접 로그인하면 인증 상태를 검증할 수 있습니다.",
                    "Flow CLI 없이도 BYOA(사용자 이미지 경로 주입) 모드로 모든 템플릿을 제작할 수 있습니다.",
                ],
                license=self.license_info,
            )

        self.binary_path = binary
        try:
            ver = subprocess.run([binary, "--version"], capture_output=True, text=True, timeout=20)
            version_text = (ver.stdout or ver.stderr).strip()
        except Exception as exc:
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.DEPENDENCY_MISSING,
                message=f"Flow CLI 실행 파일({binary}) 호출에 실패했습니다: {exc}",
                license=self.license_info,
            )

        # Check auth status without forcing browser login automatically
        auth_ok = True
        auth_msg = "기존 Flow CLI 설치를 재사용할 수 있습니다."
        try:
            status_proc = subprocess.run([binary, "auth", "status"], capture_output=True, text=True, timeout=20)
            combined = f"{status_proc.stdout}\n{status_proc.stderr}".lower()
            if status_proc.returncode != 0 and any(k in combined for k in ("login", "unauthenticated", "not logged", "expired")):
                auth_ok = False
                auth_msg = "Flow CLI는 설치되어 있지만 Google 로그인이 필요합니다."
        except Exception:
            pass

        if not auth_ok:
            return ProviderStatus(
                provider=self.name,
                available=False,
                code=DiagnosticCode.AUTH_REQUIRED,
                message=auth_msg,
                next_steps=[
                    f"터미널에서 `{binary} auth login`을 실행해 사용자 본인의 Google 계정으로 직접 로그인해 주세요.",
                    "로그인 완료 후 다시 진단을 실행하면 인증 상태와 이미지 생성 가능 여부를 확인합니다.",
                ],
                details={"binary": binary, "version": version_text, "reused_existing": True},
                license=self.license_info,
            )

        return ProviderStatus(
            provider=self.name,
            available=True,
            code=DiagnosticCode.OK,
            message=f"기존 Flow CLI({binary})가 감지되어 재사용 가능합니다.",
            details={"binary": binary, "version": version_text, "reused_existing": True},
            license=self.license_info,
        )

    def generate_image(self, prompt: str, out_path: str, **kwargs: Any) -> Dict[str, Any]:
        binary = self.binary_path or find_flow_binary()
        if not binary:
            raise RuntimeError(f"[{DiagnosticCode.DEPENDENCY_MISSING.value}] Flow CLI not installed.")

        out_abs = os.path.abspath(out_path)
        out_dir = os.path.dirname(out_abs)
        os.makedirs(out_dir, exist_ok=True)

        ref_image = kwargs.get("ref_image")
        aspect = kwargs.get("aspect", "16:9")
        project = kwargs.get("project")

        if ref_image:
            cmd = [binary, "image", "i2i", prompt, "--ref", str(ref_image), "--aspect", str(aspect), "--out", out_dir, "--json"]
        else:
            cmd = [binary, "image", "t2i", prompt, "--aspect", str(aspect), "--out", out_dir, "--json"]
        if project:
            cmd.extend(["--project", str(project)])

        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout).strip()
            lower = err.lower()
            if "uiselectordrifterror" in lower or "ui-selector-drift" in lower or proc.returncode == 23:
                raise RuntimeError(
                    f"[{DiagnosticCode.SYNTHESIS_FAILED.value}] Flow CLI UI selector drift (exit 23). "
                    "Google Flow 웹 UI 변경 또는 로딩 지연으로 발생합니다. "
                    "`flow update` (또는 `uv tool upgrade gflow-cli`)로 최신 버전으로 업데이트 후 재시도하거나, "
                    "기존 프로젝트 ID를 `--project <id>`로 지정해 우회하세요. "
                    f"원본 오류: {err}"
                )
            code = DiagnosticCode.AUTH_REQUIRED if "login" in lower or "auth" in lower else DiagnosticCode.SYNTHESIS_FAILED
            raise RuntimeError(f"[{code.value}] Flow CLI image generation failed: {err}")

        return {"provider": self.name, "binary": binary, "out_path": out_path}
