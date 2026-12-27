#!/usr/bin/env python3
"""
Watch-style Frame-by-Frame Video Inspector (0-cost local ffmpeg)
Inspired by bradautomates/claude-video `watch` skill:
- Extracts timestamped frames and contact-sheet grids from rendered MP4s
- Supports full-video overview (e.g. 1 fps) and transition zoom-in (--start/--duration at 4-6 fps)
- Outputs JSON manifest + tiled JPGs so agents and humans can inspect actual motion & framing.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path


def probe_video(video_path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration,size:stream=codec_type,width,height,r_frame_rate",
        "-of",
        "json",
        str(video_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(proc.stdout)


def has_drawtext_filter() -> bool:
    proc = subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True)
    return " drawtext " in proc.stdout


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract timestamped frame grids for visual QA (Watch pattern)")
    parser.add_argument("--video", required=True, help="Path to MP4 video")
    parser.add_argument("--out-dir", required=True, help="Directory for output grids and manifest")
    parser.add_argument("--fps", type=float, default=1.0, help="Sampling FPS (default: 1.0)")
    parser.add_argument("--start", type=float, default=None, help="Optional start time in seconds")
    parser.add_argument("--duration", type=float, default=None, help="Optional duration in seconds")
    parser.add_argument("--cols", type=int, default=4, help="Grid columns (default: 4)")
    parser.add_argument("--rows", type=int, default=3, help="Grid rows (default: 3)")
    parser.add_argument("--tile-width", type=int, default=480, help="Width of each tile in px (default: 480)")
    args = parser.parse_args()

    video_path = Path(args.video).expanduser().resolve()
    if not video_path.is_file():
        print(f"[error] Video not found: {video_path}", file=sys.stderr)
        sys.exit(1)

    out_dir = Path(args.out_dir).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    meta = probe_video(video_path)
    duration = float(meta.get("format", {}).get("duration", 0.0))

    # Burn compact timestamp onto each tile when libfreetype drawtext is available; otherwise cleanly tile
    if has_drawtext_filter():
        vf = (
            f"fps={args.fps},"
            f"scale={args.tile_width}:-1,"
            f"drawbox=x=6:y=6:w=118:h=26:color=black@0.72:t=fill,"
            f"drawtext=text='%{{pts\\:hms}}':x=12:y=11:fontsize=16:fontcolor=0xFFC21A,"
            f"tile={args.cols}x{args.rows}:padding=4:margin=4:color=0x0A0C10"
        )
    else:
        vf = (
            f"fps={args.fps},"
            f"scale={args.tile_width}:-1,"
            f"tile={args.cols}x{args.rows}:padding=4:margin=4:color=0x0A0C10"
        )

    cmd = ["ffmpeg", "-y", "-v", "error"]
    if args.start is not None:
        cmd.extend(["-ss", str(args.start)])
    cmd.extend(["-i", str(video_path)])
    if args.duration is not None:
        cmd.extend(["-t", str(args.duration)])
    grid_pattern = str(out_dir / "watch_grid_%02d.jpg")
    cmd.extend(["-vf", vf, "-q:v", "3", grid_pattern])

    subprocess.run(cmd, check=True)
    grids = sorted(str(p) for p in out_dir.glob("watch_grid_*.jpg"))

    report = {
        "video": str(video_path),
        "durationSec": round(duration, 3),
        "fps": args.fps,
        "startSec": args.start,
        "durationWindowSec": args.duration,
        "gridLayout": f"{args.cols}x{args.rows}",
        "grids": grids,
    }
    manifest_path = out_dir / "watch_manifest.json"
    manifest_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

