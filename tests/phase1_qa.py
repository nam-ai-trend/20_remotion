#!/usr/bin/env python3
"""Phase 1 QA Gate — verifies security audit, agent rule generation, adapters, and env diagnostics."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

PKG_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PKG_ROOT))

from adapters.assets import BYOAAssetProvider
from adapters.env_diagnostic import run_diagnostic
from adapters.tts import BYOAAudioProvider, DiagnosticCode, EdgeTTSProvider, Qwen3PinokioProvider
from scripts.prepublish_audit import run_audit


def test_prepublish_audit_passes_clean_package() -> None:
    report = run_audit(PKG_ROOT)
    assert report["passed"], f"Clean package audit failed: {report}"
    assert report["scanned_media_files"] >= 1, "Expected at least ref/ref_voice.mp3 to be scanned"
    print(f"[PASS] 1. Clean package audit passed ({report['scanned_text_files']} text, {report['scanned_media_files']} media, 0 violations)")


def test_prepublish_audit_blocks_violations() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        fake_path = "/" + "Users" + "/alice/secret/file.txt"
        fake_secret = "sk-" + ("a" * 28)
        (root / "bad_path.py").write_text(f'PATH = "{fake_path}"\n', encoding="utf-8")
        (root / "bad_secret.ts").write_text(f'const key = "{fake_secret}";\n', encoding="utf-8")
        (root / "undeclared.mp3").write_bytes(b"fake-mp3-data")

        report = run_audit(root)
        types = {v["type"] for v in report["violations"]}
        assert not report["passed"], "Audit should have failed on violations"
        assert {"HARDCODED_PATH", "SECRET_DETECTED", "UNDECLARED_ASSET"}.issubset(types), f"Unexpected violations: {report}"
    print("[PASS] 2. Negative security test blocked hardcoded path, API secret, and undeclared media asset")


def test_agent_rule_generator() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out_dir = Path(tmp) / "studio"
        proc = subprocess.run(
            ["node", str(PKG_ROOT / "scripts" / "build_agent_rules.mjs"), "--out", str(out_dir)],
            capture_output=True,
            text=True,
            check=True,
        )
        result = json.loads(proc.stdout)
        assert result["skillCount"] == 9, f"Expected 9 skills, got {result}"
        assert (out_dir / "AGENTS.md").is_file()
        assert (out_dir / "CLAUDE.md").is_file()
        assert (out_dir / ".agents" / "skills" / "docu-research" / "SKILL.md").is_file()
        assert (out_dir / ".agents" / "skills" / "map-atlas" / "SKILL.md").is_file()
        assert (out_dir / ".claude" / "commands" / "docu-research.md").is_file()
        assert (out_dir / ".claude" / "commands" / "map-atlas.md").is_file()
        # Ensure generated files also pass path/secret audit
        gen_audit = run_audit(out_dir)
        assert gen_audit["passed"], f"Generated rules failed audit: {gen_audit}"
    print(f"[PASS] 3. Agent rule generator produced AGENTS.md, CLAUDE.md, and {result['skillCount']} skills for all 3 agents")


def test_env_diagnostic_live() -> None:
    diag = run_diagnostic(test_korean_tts=False)
    assert diag["hardware"]["os"] in {"Darwin", "Windows", "Linux"}
    assert diag["hardware"]["ram_gb"] > 0
    assert len(diag["tts_providers"]) == 4
    assert len(diag["asset_providers"]) == 2
    assert "remotion_license_notice" in diag
    print(
        f"[PASS] 4. Live env diagnostic OK (OS={diag['hardware']['os']}, RAM={diag['hardware']['ram_gb']}GB, "
        f"recommended_tts={diag['recommended_tts']}, recommended_assets={diag['recommended_assets']})"
    )


def test_adapter_guardrails() -> None:
    # Low-RAM hardware diagnostic code
    qwen = Qwen3PinokioProvider(base_url="http://127.0.0.1:59999")
    low_ram = qwen.check_status(ram_gb=4.0, model_key="voice-design-1.7b")
    assert low_ram.code == DiagnosticCode.INSUFFICIENT_HARDWARE, f"Expected INSUFFICIENT_HARDWARE, got {low_ram}"

    # Edge-TTS terms acknowledgement guardrail
    edge = EdgeTTSProvider()
    try:
        edge.synthesize("테스트", "/tmp/unused.mp3", allow_unofficial_terms=False)
        raise AssertionError("EdgeTTS should require explicit terms acknowledgement")
    except RuntimeError as exc:
        assert DiagnosticCode.TERMS_ACK_REQUIRED.value in str(exc)

    # Qwen3 Base clone: empty ref_text must auto-enable use_x_vector_only=True
    captured_calls = []
    with tempfile.TemporaryDirectory() as tmp:
        fake_ref = Path(tmp) / "ref.mp3"
        fake_ref.write_bytes(b"ID3")
        fake_out = Path(tmp) / "out.wav"
        fake_src = Path(tmp) / "src.wav"
        fake_src.write_bytes(b"RIFF1234")

        def fake_call(endpoint, data, timeout=300):
            captured_calls.append((endpoint, data))
            if endpoint == "generate_voice_clone":
                return [{"path": str(fake_src)}]
            return []

        qwen._upload_file = lambda p: "/tmp/uploaded.mp3"  # type: ignore[method-assign]
        qwen._call_gradio = fake_call  # type: ignore[method-assign]

        qwen.synthesize("테스트 문장", str(fake_out), model_key="base-0.6b", ref_audio=str(fake_ref))
        clone_calls = [d for ep, d in captured_calls if ep == "generate_voice_clone"]
        assert clone_calls[-1][4] is True, f"Expected use_x_vector_only=True when ref_text is empty, got {clone_calls[-1][4]}"

        qwen.synthesize("테스트 문장", str(fake_out), model_key="base-0.6b", ref_audio=str(fake_ref), ref_text="레퍼런스 텍스트")
        clone_calls = [d for ep, d in captured_calls if ep == "generate_voice_clone"]
        assert clone_calls[-1][4] is False, f"Expected use_x_vector_only=False when ref_text is set, got {clone_calls[-1][4]}"

        unload_calls = [ep for ep, _ in captured_calls if ep == "unload_all_models"]
        assert len(unload_calls) == 1, f"Expected single unload_all_models for repeated same model_key, got {len(unload_calls)}"

    # BYOA audio & asset fallbacks always available
    assert BYOAAudioProvider().check_status().available is True
    assert BYOAAssetProvider().check_status().available is True
    print("[PASS] 5. Adapter guardrails verified (low-RAM, x-vector auto-fallback, Edge-TTS gate, BYOA)")


def main() -> None:
    test_prepublish_audit_passes_clean_package()
    test_prepublish_audit_blocks_violations()
    test_agent_rule_generator()
    test_env_diagnostic_live()
    test_adapter_guardrails()
    print("\n=== PHASE 1 QA GATE: ALL 5 CHECKS PASSED ===")


if __name__ == "__main__":
    main()
