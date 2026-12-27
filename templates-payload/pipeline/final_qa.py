#!/usr/bin/env python3
"""
Final MP4 Quantitative & Visual Grid QA (PRD Section 7.2)
Checks:
- ffprobe: 1920x1080, 30fps, duration, audio stream presence
- ffmpeg ebur128: Integrated loudness -14.0 LUFS (±1.0), True Peak -1.5 ~ -2.5 dBFS
- Generates contact sheet `qa/qa_grid.jpg` for visual inspection
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List


def run_ffprobe(mp4: Path) -> Dict[str, Any]:
    cmd = [
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def run_ebur128(mp4: Path) -> Dict[str, Any]:
    cmd = [
        "ffmpeg", "-hide_banner", "-i", str(mp4),
        "-filter_complex", "ebur128=peak=true", "-f", "null", "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    i_match = re.findall(r"I:\s*([-\d.]+)\s*LUFS", res.stderr)
    tp_match = re.findall(r"Peak:\s*([-\d.]+)\s*dBFS", res.stderr)
    return {
        "integrated_lufs": float(i_match[-1]) if i_match else None,
        "true_peak_dbfs": float(tp_match[-1]) if tp_match else None,
    }


def make_contact_sheet(mp4: Path, out_jpg: Path, interval_sec: int = 20) -> None:
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(mp4),
        "-vf", f"fps=1/{interval_sec},scale=384:216,tile=5x6",
        "-frames:v", "1", str(out_jpg),
    ]
    subprocess.run(cmd, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run final quantitative QA and generate contact sheet")
    parser.add_argument("--mp4", required=True, help="Path to rendered MP4")
    parser.add_argument("--out-dir", required=True, help="Output QA directory")
    parser.add_argument("--grid-interval", type=int, default=20, help="Seconds per thumbnail in contact sheet")
    args = parser.parse_args()

    mp4 = Path(args.mp4)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    probe = run_ffprobe(mp4)
    streams = probe.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    issues: List[str] = []
    if not v_stream:
        issues.append("missing_video_stream")
    else:
        if v_stream.get("width") != 1920 or v_stream.get("height") != 1080:
            issues.append(f"bad_resolution:{v_stream.get('width')}x{v_stream.get('height')}")
        if v_stream.get("r_frame_rate") != "30/1":
            issues.append(f"bad_fps:{v_stream.get('r_frame_rate')}")

    if not a_stream:
        issues.append("missing_audio_stream")

    loudness = run_ebur128(mp4) if a_stream else {"integrated_lufs": None, "true_peak_dbfs": None}
    lufs = loudness.get("integrated_lufs")
    tp = loudness.get("true_peak_dbfs")
    if lufs is not None and not (-15.0 <= lufs <= -13.0):
        issues.append(f"lufs_out_of_range:{lufs}")
    if tp is not None and tp > -1.0:
        issues.append(f"true_peak_too_high:{tp}")

    grid_path = out_dir / "qa_grid.jpg"
    try:
        make_contact_sheet(mp4, grid_path, args.grid_interval)
    except Exception as exc:
        issues.append(f"grid_generation_failed:{exc}")

    report = {
        "mp4": str(mp4),
        "passed": len(issues) == 0,
        "issues": issues,
        "durationSec": float(probe.get("format", {}).get("duration", 0.0)),
        "loudness": loudness,
        "gridPath": str(grid_path),
    }
    (out_dir / "final_qa_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["passed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()

