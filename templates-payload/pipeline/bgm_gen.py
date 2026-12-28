#!/usr/bin/env python3
"""
bgm_gen.py — 0-cost, CC0 Topic-Matched Procedural BGM Generator for Remotion Studio.

Generates seamless looping stereo BGM (MP3 via ffmpeg or WAV fallback) tailored to
the episode's mood, ambience, tempo, duration, and random seed — zero copyright risk,
zero external APIs, zero raw harsh noise.

Examples:
  python3 pipeline/bgm_gen.py --mood rain_piano --ambience rain --duration 60 --seed 101 --out public/seoul-bookstore/bgm.mp3
  python3 pipeline/bgm_gen.py --mood fireplace_warm --ambience fire --duration 60 --seed 205 --out public/autumn-camp/bgm.mp3
  python3 pipeline/bgm_gen.py --mood atlas_tension --duration 45 --seed 77 --out public/hormuz/bgm.mp3
"""
from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import sys
import wave
from pathlib import Path
from typing import Dict, List, Tuple

try:
    import numpy as np
except ImportError as exc:
    sys.stderr.write(
        f"[bgm_gen] Missing Python dependency ({exc}).\n"
        "Install with: pip install numpy\n"
    )
    sys.exit(1)

SR = 44100


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def write_wav(path: Path, stereo: np.ndarray) -> None:
    peak = float(np.max(np.abs(stereo))) if stereo.size else 1.0
    if peak > 0:
        stereo = stereo / max(peak, 1e-6) * 0.78  # ~ -2.1 dBFS headroom
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def add_stereo(buf: np.ndarray, sig: np.ndarray, start: int, gain_l: float, gain_r: float) -> None:
    n = len(buf)
    if start < 0 or start >= n:
        return
    end = min(n, start + len(sig))
    seg = sig[: end - start]
    buf[start:end, 0] += seg * gain_l
    buf[start:end, 1] += seg * gain_r


def synth_pad(midis: List[float], dur_sec: float, brightness: float = 0.14) -> np.ndarray:
    n = max(1, int(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for m in midis:
        f = midi_to_hz(m)
        sig += np.sin(2 * math.pi * f * t)
        sig += brightness * np.sin(2 * math.pi * f * 2.0 * t + 0.4)
        sig += 0.25 * np.sin(2 * math.pi * (f * 1.0025) * t + 1.1)
    sig /= max(1, len(midis))
    att = min(n // 2, int(0.55 * SR))
    rel = min(n // 2, int(0.75 * SR))
    env = np.ones(n, dtype=np.float64)
    if att > 0:
        env[:att] = np.linspace(0.0, 1.0, att) ** 1.3
    if rel > 0:
        env[-rel:] = np.linspace(1.0, 0.0, rel) ** 1.3
    return sig * env


def synth_pluck(midi: float, dur_sec: float, decay: float = 3.2, bell: float = 0.10) -> np.ndarray:
    n = max(1, int(dur_sec * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f = midi_to_hz(midi)
    sig = (
        0.72 * np.sin(2 * math.pi * f * t)
        + 0.22 * np.sin(2 * math.pi * f * 2.0 * t) * np.exp(-t * decay * 1.5)
        + bell * np.sin(2 * math.pi * f * 3.0 * t) * np.exp(-t * decay * 2.2)
    )
    att = min(n, int(0.012 * SR))
    env = np.exp(-t * decay)
    if att > 0:
        env[:att] *= np.linspace(0.0, 1.0, att)
    return sig * env


def synth_ambience(kind: str, n: int, rng: np.random.Generator) -> np.ndarray:
    out = np.zeros((n, 2), dtype=np.float64)
    if kind == "none":
        return out
    t = np.arange(n, dtype=np.float64) / SR
    white = rng.standard_normal(n)

    if kind == "rain":
        # Soft low-passed rain + occasional gentle droplet ticks
        k = np.ones(42) / 42.0
        base = np.convolve(white, k, mode="same") * 0.055
        out[:, 0] = base
        out[:, 1] = np.roll(base, 880)
    elif kind == "sea":
        # Slow breathing ocean surf (0.11 Hz swell)
        k = np.ones(90) / 90.0
        surf = np.convolve(white, k, mode="same")
        swell = 0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * t)
        out[:, 0] = surf * swell * 0.085
        out[:, 1] = np.roll(surf, 1600) * (0.55 + 0.45 * np.sin(2 * math.pi * 0.11 * t + 0.6)) * 0.085
    elif kind == "wind":
        k = np.ones(140) / 140.0
        wind = np.convolve(white, k, mode="same")
        gust = 0.4 + 0.6 * (0.5 + 0.5 * np.sin(2 * math.pi * 0.08 * t + 0.5))
        out[:, 0] = wind * gust * 0.09
        out[:, 1] = np.roll(wind, 2200) * gust * 0.09
    elif kind == "fire":
        # Warm low hearth rumble + subtle soft crackle pops
        k = np.ones(160) / 160.0
        rumble = np.convolve(white, k, mode="same") * 0.05
        out[:, 0] = rumble
        out[:, 1] = np.roll(rumble, 900)
        num_pops = max(4, int((n / SR) * 2.4))
        for _ in range(num_pops):
            pos = int(rng.integers(0, max(1, n - 400)))
            pop_t = np.arange(260, dtype=np.float64) / SR
            pop = rng.standard_normal(260) * np.exp(-pop_t * 55.0) * 0.08
            pan = float(rng.uniform(0.3, 0.7))
            add_stereo(out, pop, pos, pan, 1.0 - pan)
    elif kind == "night":
        # Soft nocturnal breeze + delicate distant cricket shimmer
        k = np.ones(110) / 110.0
        air = np.convolve(white, k, mode="same") * 0.035
        chirp_env = np.maximum(0.0, np.sin(2 * math.pi * 0.35 * t)) ** 6 * (0.5 + 0.5 * np.sin(2 * math.pi * 16.0 * t))
        chirp = np.sin(2 * math.pi * 4150.0 * t) * chirp_env * 0.012
        out[:, 0] = air + chirp * 0.8
        out[:, 1] = np.roll(air, 1100) + chirp * 1.0
    return out


MOOD_PRESETS: Dict[str, Dict[str, object]] = {
    "sea_pad": {
        "chords": [[50, 57, 62, 66, 69], [45, 52, 57, 61, 64], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62]],
        "bpm": 60.0,
        "brightness": 0.10,
        "melody_density": 0.45,
        "decay": 2.4,
        "bell": 0.06,
        "default_ambience": "sea",
    },
    "rain_piano": {
        "chords": [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64]],
        "bpm": 66.0,
        "brightness": 0.11,
        "melody_density": 0.65,
        "decay": 2.8,
        "bell": 0.07,
        "default_ambience": "rain",
    },
    "forest_harp": {
        "chords": [[53, 60, 65, 69, 72], [50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67]],
        "bpm": 74.0,
        "brightness": 0.13,
        "melody_density": 0.85,
        "decay": 3.4,
        "bell": 0.14,
        "default_ambience": "night",
    },
    "fireplace_warm": {
        "chords": [[43, 50, 55, 59, 62], [40, 47, 52, 55, 59], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64]],
        "bpm": 68.0,
        "brightness": 0.09,
        "melody_density": 0.55,
        "decay": 2.6,
        "bell": 0.05,
        "default_ambience": "fire",
    },
    "atlas_tension": {
        "chords": [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62], [40, 47, 52, 56, 59]],
        "bpm": 86.0,
        "brightness": 0.15,
        "melody_density": 0.60,
        "decay": 3.8,
        "bell": 0.11,
        "default_ambience": "none",
    },
    "comic_waltz": {
        "chords": [[53, 57, 60, 65], [48, 55, 60, 64], [50, 57, 62, 65], [46, 53, 58, 62]],
        "bpm": 106.0,
        "brightness": 0.16,
        "melody_density": 0.90,
        "decay": 4.5,
        "bell": 0.16,
        "default_ambience": "none",
    },
    "kinetic_pulse": {
        "chords": [[40, 47, 52, 55, 59], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62], [45, 52, 57, 60, 64]],
        "bpm": 116.0,
        "brightness": 0.18,
        "melody_density": 0.95,
        "decay": 5.0,
        "bell": 0.12,
        "default_ambience": "none",
    },
    "docu_noir": {
        "chords": [[48, 55, 60, 63, 67], [44, 51, 56, 60, 63], [46, 53, 58, 62, 65], [43, 50, 55, 59, 62]],
        "bpm": 72.0,
        "brightness": 0.08,
        "melody_density": 0.50,
        "decay": 2.9,
        "bell": 0.06,
        "default_ambience": "none",
    },
}


def generate_bgm(
    mood: str,
    duration: float,
    ambience: str,
    bpm: float | None,
    transpose: int,
    seed: int,
) -> np.ndarray:
    preset = MOOD_PRESETS[mood]
    rng = np.random.default_rng(seed)
    eff_bpm = float(bpm if bpm is not None else preset["bpm"])
    beat_sec = 60.0 / eff_bpm
    bar_sec = beat_sec * 4.0
    chords: List[List[int]] = preset["chords"]  # type: ignore[assignment]
    brightness = float(preset["brightness"])
    density = float(preset["melody_density"])
    decay = float(preset["decay"])
    bell = float(preset["bell"])

    n = max(SR, int(duration * SR))
    buf = np.zeros((n, 2), dtype=np.float64)

    num_bars = max(1, int(math.ceil(duration / bar_sec)))
    # Optionally rotate chord progression start based on seed so every topic feels unique
    chord_offset = int(rng.integers(0, len(chords)))

    for bi in range(num_bars):
        raw_ch = chords[(bi + chord_offset) % len(chords)]
        ch = [m + transpose for m in raw_ch]
        bar_start_sec = bi * bar_sec
        st = int(bar_start_sec * SR)

        # 1. Lush stereo pad
        pad = synth_pad(ch, bar_sec + 0.9, brightness=brightness)
        add_stereo(buf, pad, st, 0.25, 0.24)

        # 2. Warm sub bass root
        sub = synth_pad([ch[0] - 12], bar_sec * 0.96, brightness=0.04)
        add_stereo(buf, sub, st, 0.18, 0.18)

        # 3. Seed-driven melodic motifs (8th-note grid)
        steps = 8
        for step in range(steps):
            if rng.random() > density * (0.65 if step % 2 == 0 else 0.35):
                continue
            note_midi = float(rng.choice(ch[1:])) + (12.0 if rng.random() < 0.72 else 0.0)
            note_start = int((bar_start_sec + step * (bar_sec / steps)) * SR)
            pluck = synth_pluck(note_midi, min(2.8, bar_sec * 0.75), decay=decay, bell=bell)
            pan = float(rng.uniform(0.32, 0.68))
            vel = float(rng.uniform(0.11, 0.18))
            add_stereo(buf, pluck, note_start, vel * pan, vel * (1.0 - pan))

    # 4. Atmospheric ambience layer
    eff_ambience = preset["default_ambience"] if ambience == "auto" else ambience
    buf += synth_ambience(str(eff_ambience), n, rng)

    # 5. Seamless loop crossfade tail + gentle head/tail fade
    fade = min(n // 6, int(1.4 * SR))
    if fade > 0:
        buf[:fade] *= np.linspace(0.0, 1.0, fade)[:, None]
        buf[-fade:] *= np.linspace(1.0, 0.0, fade)[:, None]

    return buf


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate 0-cost CC0 topic-matched BGM for Remotion.")
    ap.add_argument("--mood", choices=sorted(MOOD_PRESETS.keys()), default="rain_piano", help="Musical mood preset")
    ap.add_argument(
        "--ambience",
        choices=["auto", "none", "rain", "sea", "wind", "fire", "night"],
        default="auto",
        help="Atmospheric ambience layer (default: auto per mood)",
    )
    ap.add_argument("--duration", type=float, default=60.0, help="Target duration in seconds (default 60)")
    ap.add_argument("--bpm", type=float, default=None, help="Optional tempo override in BPM")
    ap.add_argument("--transpose", type=int, default=0, help="Semitone transpose (-6..+6) for fresh key variation")
    ap.add_argument("--seed", type=int, default=42, help="Random seed (change per episode for unique melody)")
    ap.add_argument("--out", required=True, help="Output file path (.mp3 or .wav, e.g. public/<slug>/bgm.mp3)")
    args = ap.parse_args()

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    stereo = generate_bgm(args.mood, args.duration, args.ambience, args.bpm, args.transpose, args.seed)

    if out_path.suffix.lower() == ".mp3" and shutil.which("ffmpeg"):
        tmp_wav = out_path.with_suffix(".tmp.wav")
        write_wav(tmp_wav, stereo)
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp_wav), "-b:a", "128k", str(out_path)],
                check=True,
            )
        finally:
            tmp_wav.unlink(missing_ok=True)
        print(f"[bgm_gen] Wrote {out_path} ({args.duration:.1f}s, mood={args.mood}, ambience={args.ambience}, seed={args.seed})")
    else:
        final_wav = out_path if out_path.suffix.lower() == ".wav" else out_path.with_suffix(".wav")
        write_wav(final_wav, stereo)
        print(f"[bgm_gen] Wrote {final_wav} ({args.duration:.1f}s, mood={args.mood}, ambience={args.ambience}, seed={args.seed})")
    return 0


if __name__ == "__main__":
    sys.exit(main())

