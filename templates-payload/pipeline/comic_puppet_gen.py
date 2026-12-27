#!/usr/bin/env python3
"""
comic_puppet_gen.py — Google Flow CLI Lineless Cardstock Paper-Puppet Part-Sheet Generator
(Authentic `comic-history` / lemo-opuscar aesthetic).

Key Design Sheet Rules:
  1. STRICTLY LINELESS matte cardstock / construction paper cut-out style
     (NO black comic outlines, NO ink contour lines).
  2. Each character gets a dedicated 4x2 (8-cell) jointed paper-puppet design sheet:
       Row 1: [head_neutral, head_alt, head_shock, hat]
       Row 2: [armless_torso, upper_arm, forearm_hand, leg_boot]
  3. Safe watermark removal via `cut-mark` inpainting BEFORE grid slicing — NEVER blindly
     masks a rectangle over cell 8 so parts are NEVER clipped.
  4. Strict border flood-fill chroma-keying + green despill + crisp 4px cream cardstock rim (#F3ECDA).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FLOW_BIN = os.environ.get("FLOW_BIN") or shutil.which("flow") or str(Path.home() / ".local/bin/flow")
CUT_MARK = str(Path.home() / ".gemini/config/skills/cut-mark/scripts/remove_watermark.py")


def _resolve_profiles() -> List[Tuple[Optional[str], Optional[str]]]:
    env_profile = os.environ.get("FLOW_PROFILE")
    env_project = os.environ.get("FLOW_PROJECT_ID")
    if env_profile:
        return [(env_profile, env_project or None)]
    return [(None, env_project or None)]

DEFAULT_STYLE_REF = ROOT / "ref/comic-history/wool_felt_texture_ref.jpg"

CARDSTOCK_STYLE_LOCK = (
    "Overhead flat-lay macro studio photograph of handcrafted 2D paper-and-felt puppet pieces "
    "cut from thick tactile pressed wool-felt fabric and heavy fibrous handmade cotton-rag cardstock. "
    "CRITICAL MATERIAL TEXTURE: Match the exact cozy tactile wool-felt & coarse mottled cotton-paper fiber texture "
    "from the reference image — visible soft fuzzy wool fibers, subtle organic fabric mottling, layered hand-cut felt & paper pieces "
    "(epaulettes, gold braid, buttons, cheeks, hair all cut from textured wool felt and coarse matte paper). "
    "Completely LINELESS craft style — NO black ink outlines, NO smooth digital vector gradients, NO glossy plastic look. "
    "Adorable round chibi face cut from textured warm peach cotton paper with simple dark dot eyes and soft mottled rosy felt cheeks. "
    "DO NOT copy the character or pose from the reference image — ONLY match its tactile wool-felt and heavy cotton-paper material texture. "
    "Every single part sits completely isolated with generous empty pure bright solid chroma green #00FF00 background margin around it so nothing touches. "
    "STRICT PROHIBITIONS: NO grid lines, NO boxes, NO frames, NO text, NO labels, NO numbers, NO ground shadows, NO watermark."
)

HONGKONG_DESIGN_SHEETS: List[Dict[str, Any]] = [
    {
        "id": "puppet_brit_v2",
        "cols": 4,
        "rows": 2,
        "names": [
            "brit_head_neutral",
            "brit_head_smug",
            "brit_head_shock",
            "brit_hat",
            "brit_torso",
            "brit_upper_arm",
            "brit_forearm",
            "brit_leg",
        ],
        "prompt": (
            "Clean 4x2 evenly spaced grid paper-doll puppet part sheet of a 19th-century British naval officer "
            "on a completely flat solid pure chroma green background #00FF00. "
            "Row 1 (4 isolated items left to right): "
            "[1: round chibi head ONLY with neat brown sideburns, calm confident dot eyes, small smile, NO hat, NO neck, NO body], "
            "[2: same round chibi head ONLY with smug grinning smile and raised eyebrows, NO hat, NO body], "
            "[3: same round chibi head ONLY with wide surprised dot eyes and round open 'O' mouth, NO hat, NO body], "
            "[4: detached 19th-century dark navy British bicorn hat with gold trim and red-white cockade ONLY, NO head]. "
            "Row 2 (4 isolated jointed puppet limb & torso pieces left to right): "
            "[5: front-facing 19th-century British crimson-red military coat torso with gold epaulettes on shoulders, white cross-sash, brass buttons, white breeches waist — STRICTLY ARMLESS and HEADLESS and LEGLESS torso cutout ONLY], "
            "[6: single straight vertical crimson-red coat upper arm sleeve segment ONLY, simple rounded ends for brass pin joint], "
            "[7: single straight vertical crimson-red coat forearm cuff with gold braid and cute cream gloved hand at bottom ONLY], "
            "[8: single straight vertical white-trouser leg wearing tall glossy dark-charcoal military riding boot with gold trim at bottom ONLY]. "
            + CARDSTOCK_STYLE_LOCK
        ),
    },
    {
        "id": "puppet_qing_v2",
        "cols": 4,
        "rows": 2,
        "names": [
            "qing_head_neutral",
            "qing_head_angry",
            "qing_head_shock",
            "qing_hat",
            "qing_torso",
            "qing_upper_arm",
            "qing_forearm",
            "qing_leg",
        ],
        "prompt": (
            "Clean 4x2 evenly spaced grid paper-doll puppet part sheet of a 19th-century Qing dynasty Chinese official "
            "on a completely flat solid pure chroma green background #00FF00. "
            "Row 1 (4 isolated items left to right): "
            "[1: round chibi head ONLY of a Qing official with thin drooping dark moustache, calm dignified dot eyes, rosy cheeks, NO hat, NO body], "
            "[2: same round chibi head ONLY looking furious with angled eyebrows and shouting open mouth, NO hat, NO body], "
            "[3: same round chibi head ONLY looking startled with wide dot eyes and small worried 'O' mouth, NO hat, NO body], "
            "[4: detached 19th-century Qing conical official hat with bright red silk fringe and red top button ONLY, NO head]. "
            "Row 2 (4 isolated jointed puppet limb & torso pieces left to right): "
            "[5: front-facing 19th-century Qing dark slate-blue mandarin robe torso with embroidered gold-and-red square rank badge on chest and waist sash — STRICTLY ARMLESS and HEADLESS and LEGLESS torso cutout ONLY], "
            "[6: single straight vertical dark slate-blue silk robe upper arm sleeve segment ONLY, simple rounded ends for brass pin joint], "
            "[7: single straight vertical dark slate-blue wide cuff forearm sleeve with cute peach-cream hand at bottom ONLY], "
            "[8: single straight vertical dark-grey silk trouser leg wearing traditional dark cloth boot with thick white sole at bottom ONLY]. "
            + CARDSTOCK_STYLE_LOCK
        ),
    },
    {
        "id": "puppet_civilians_v2",
        "cols": 4,
        "rows": 2,
        "names": [
            "merchant_head_neutral",
            "merchant_head_worried",
            "merchant_torso",
            "prop_shophouse",
            "grandma_head",
            "grandma_torso",
            "child_head",
            "child_torso",
        ],
        "prompt": (
            "Clean 4x2 evenly spaced grid paper-doll puppet part sheet of Hong Kong civilians and a shophouse "
            "on a completely flat solid pure chroma green background #00FF00. "
            "Row 1 (4 isolated items left to right): "
            "[1: round chibi head ONLY of a 19th-century Cantonese harbor merchant with neat black hair and gentle dot eyes, NO body], "
            "[2: same merchant round chibi head ONLY looking deeply worried with tilted eyebrows, NO body], "
            "[3: front-facing beige-cream traditional Cantonese linen jacket torso with frog buttons — STRICTLY ARMLESS and HEADLESS and LEGLESS torso cutout ONLY], "
            "[4: charming 19th-century Hong Kong brick-and-timber shophouse facade with small red lanterns, flat front view cardstock cutout]. "
            "Row 2 (4 isolated items left to right): "
            "[5: round chibi head ONLY of a warm elderly Hong Kong grandmother with neat silver hair bun and gentle smile, NO body], "
            "[6: front-facing warm ochre-gold knitted cardigan torso — STRICTLY ARMLESS and HEADLESS and LEGLESS torso cutout ONLY], "
            "[7: round chibi head ONLY of a cheerful young Hong Kong little girl with neat black bob hair and happy dot eyes, NO body], "
            "[8: front-facing muted slate-blue vintage cardigan dress torso for a little girl — STRICTLY ARMLESS and HEADLESS and LEGLESS torso cutout ONLY]. "
            + CARDSTOCK_STYLE_LOCK
        ),
    },
]


def run_flow_gen(prompt: str, cache_dir: Path, style_ref: Path | None = None, force: bool = False) -> Path:
    cache_dir.mkdir(parents=True, exist_ok=True)
    if not force:
        existing = sorted(cache_dir.glob("*.png"), key=lambda p: p.stat().st_mtime, reverse=True)
        if existing and existing[0].stat().st_size > 25000:
            print(f"  [CACHE] Reusing {existing[0]}", flush=True)
            return existing[0]

    env = dict(os.environ, GFLOW_CLI_UPDATE_CHECK="0")
    last_err = ""
    use_i2i = style_ref is not None and style_ref.is_file()
    for profile, project_id in _resolve_profiles():
        for attempt in range(1, 3):
            if use_i2i:
                cmd = [
                    FLOW_BIN, "image", "i2i", prompt,
                    "--ref", str(style_ref),
                    "--aspect", "16:9",
                    "-n", "1",
                    "--model", "nano2",
                    "--out", str(cache_dir),
                ]
            else:
                cmd = [
                    FLOW_BIN, "image", "t2i", prompt,
                    "--aspect", "16:9",
                    "-n", "1",
                    "--model", "nano2",
                    "--out", str(cache_dir),
                ]
            if profile:
                cmd.extend(["--profile", profile])
            if project_id:
                cmd.extend(["--project", project_id])
            mode_tag = "i2i+ref" if use_i2i else "t2i"
            print(f"  [FLOW {mode_tag}] profile={profile or 'default'} attempt={attempt} -> {cache_dir.name}", flush=True)
            res = subprocess.run(cmd, capture_output=True, text=True, env=env)
            if res.returncode == 0:
                pngs = sorted(cache_dir.glob("*.png"), key=lambda p: p.stat().st_mtime, reverse=True)
                if pngs and pngs[0].stat().st_size > 25000:
                    return pngs[0]
            last_err = f"profile={profile} attempt={attempt} rc={res.returncode} err={res.stderr.strip()[:220]}"
            print(f"  [WARN] {last_err}", flush=True)
            time.sleep(4.0)
    raise RuntimeError(f"Flow CLI failed for {cache_dir.name}: {last_err}")


def clean_watermark_safe(src: Path, dst: Path) -> Path:
    """Remove only the tiny Flow sparkle in bottom-right corner without clipping parts."""
    if not Path(CUT_MARK).is_file():
        return src
    im = Image.open(src)
    w, h = im.size
    wx = int(round(1322 * w / 1376.0))
    wy = int(round(718 * h / 768.0))
    wr = int(round(28 * w / 1376.0))
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [sys.executable, CUT_MARK, str(src), "-x", str(wx), "-y", str(wy), "-r", str(wr), "-o", str(dst)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return dst


def extract_part_cell(cell_bgr: np.ndarray, rim_px: int = 5, pad_px: int = 8) -> np.ndarray | None:
    """Chroma-key extract a lineless cardstock cutout part with crisp cream paper edge (#F3ECDA)."""
    h, w = cell_bgr.shape[:2]
    hsv = cv2.cvtColor(cell_bgr, cv2.COLOR_BGR2HSV)
    green = (
        (hsv[:, :, 0] >= 40)
        & (hsv[:, :, 0] <= 86)
        & (hsv[:, :, 1] >= 90)
        & (hsv[:, :, 2] >= 80)
    ).astype(np.uint8)

    work = green.copy()
    ff_mask = np.zeros((h + 2, w + 2), dtype=np.uint8)
    for x in range(w):
        if work[0, x] == 1:
            cv2.floodFill(work, ff_mask, (x, 0), 2)
        if work[h - 1, x] == 1:
            cv2.floodFill(work, ff_mask, (x, h - 1), 2)
    for y in range(h):
        if work[y, 0] == 1:
            cv2.floodFill(work, ff_mask, (0, y), 2)
        if work[y, w - 1] == 1:
            cv2.floodFill(work, ff_mask, (w - 1, y), 2)

    bg_mask = (work == 2).astype(np.uint8)
    neon = (
        (hsv[:, :, 0] >= 52)
        & (hsv[:, :, 0] <= 68)
        & (hsv[:, :, 1] >= 200)
        & (hsv[:, :, 2] >= 170)
    ).astype(np.uint8)
    bg_mask = np.maximum(bg_mask, neon)
    fg = (1 - bg_mask) * 255

    # Keep ONLY the primary part component (largest area near cell center) so
    # neighbor parts intruding across the top/bottom grid seam are NEVER included.
    num_l, labels, stats, centroids = cv2.connectedComponentsWithStats(fg, connectivity=8)
    clean_fg = np.zeros_like(fg)
    best_i = -1
    best_score = -1.0
    for i in range(1, num_l):
        area = float(stats[i, cv2.CC_STAT_AREA])
        if area < 400:
            continue
        cx, cy = centroids[i]
        dist_center = np.hypot((cx - w * 0.5) / max(1, w), (cy - h * 0.5) / max(1, h))
        # Penalize tiny fragments touching the very top or bottom cell seam
        touches_seam = (stats[i, cv2.CC_STAT_TOP] <= 1) or (
            stats[i, cv2.CC_STAT_TOP] + stats[i, cv2.CC_STAT_HEIGHT] >= h - 1
        )
        score = area / (1.0 + dist_center * 2.5)
        if touches_seam and area < 12000:
            score *= 0.15
        if score > best_score:
            best_score = score
            best_i = i

    if best_i > 0:
        clean_fg[labels == best_i] = 255
        # Keep any nearby accessory piece (e.g. detached ear/tassel) only if not touching seam
        bx0 = stats[best_i, cv2.CC_STAT_LEFT] - 18
        by0 = stats[best_i, cv2.CC_STAT_TOP] - 18
        bx1 = stats[best_i, cv2.CC_STAT_LEFT] + stats[best_i, cv2.CC_STAT_WIDTH] + 18
        by1 = stats[best_i, cv2.CC_STAT_TOP] + stats[best_i, cv2.CC_STAT_HEIGHT] + 18
        for i in range(1, num_l):
            if i == best_i or stats[i, cv2.CC_STAT_AREA] < 300:
                continue
            touches_seam = (stats[i, cv2.CC_STAT_TOP] <= 1) or (
                stats[i, cv2.CC_STAT_TOP] + stats[i, cv2.CC_STAT_HEIGHT] >= h - 1
            )
            if touches_seam:
                continue
            cx, cy = centroids[i]
            if bx0 <= cx <= bx1 and by0 <= cy <= by1:
                clean_fg[labels == i] = 255

    if np.count_nonzero(clean_fg) < 450:
        return None

    k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    clean_fg = cv2.morphologyEx(clean_fg, cv2.MORPH_CLOSE, k3)

    # Strong green edge despill
    rgb = cv2.cvtColor(cell_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    eroded = cv2.erode(clean_fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    fringe = (clean_fg > 0) & (eroded == 0)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    excess = np.maximum(0.0, g - max_rb)
    rgb[:, :, 1] = np.where(fringe, g - excess * 0.95, g)
    rgb_u8 = np.clip(rgb, 0, 255).astype(np.uint8)

    # Crisp thin cream cardstock rim (#F3ECDA) matching lemo-opuscar style
    if rim_px > 0:
        rk = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (rim_px * 2 + 1, rim_px * 2 + 1))
        rim_mask = cv2.dilate(clean_fg, rk)
    else:
        rim_mask = clean_fg.copy()

    cream = np.array([243, 236, 218], dtype=np.uint8)
    out_rgb = np.zeros_like(rgb_u8)
    out_rgb[rim_mask > 0] = cream
    fg_alpha = cv2.GaussianBlur(clean_fg, (3, 3), 0).astype(np.float32) / 255.0
    out_rgb = (
        rgb_u8.astype(np.float32) * fg_alpha[:, :, None]
        + out_rgb.astype(np.float32) * (1.0 - fg_alpha[:, :, None])
    ).astype(np.uint8)

    out_a = cv2.GaussianBlur(rim_mask, (3, 3), 0)
    rgba = np.dstack([out_rgb, out_a])

    ys, xs = np.where(out_a > 12)
    if len(xs) == 0:
        return None
    x0, x1 = max(0, int(xs.min()) - pad_px), min(w, int(xs.max()) + pad_px + 1)
    y0, y1 = max(0, int(ys.min()) - pad_px), min(h, int(ys.max()) + pad_px + 1)
    return rgba[y0:y1, x0:x1]


def slice_sheet(
    sheet_path: Path,
    cols: int,
    rows: int,
    names: List[str],
    out_dir: Path,
    rim_px: int = 5,
) -> Dict[str, Any]:
    bgr = cv2.imread(str(sheet_path), cv2.IMREAD_COLOR)
    if bgr is None:
        raise RuntimeError(f"Failed to read sheet: {sheet_path}")
    H, W = bgr.shape[:2]

    # Only neutralize the extreme tiny bottom-right corner sparkle (bottom 4% x right 3%)
    bgr[int(H * 0.96):H, int(W * 0.97):W] = (0, 255, 0)

    cw = W / cols
    ch = H / rows
    trim = 5
    manifest: Dict[str, Any] = {}

    for idx, name in enumerate(names):
        r = idx // cols
        c = idx % cols
        x0 = max(0, int(round(c * cw)) + trim)
        x1 = min(W, int(round((c + 1) * cw)) - trim)
        y0 = max(0, int(round(r * ch)) + trim)
        y1 = min(H, int(round((r + 1) * ch)) - trim)
        cell = bgr[y0:y1, x0:x1]
        part = extract_part_cell(cell, rim_px=rim_px, pad_px=8)
        if part is None:
            print(f"  [WARN] Empty extraction for {name} (cell {c},{r})", flush=True)
            continue
        dst = out_dir / f"{name}.png"
        Image.fromarray(part, mode="RGBA").save(dst)
        ph, pw = part.shape[:2]
        manifest[name] = {
            "file": f"{name}.png",
            "width": pw,
            "height": ph,
            "rimPx": rim_px,
        }
        print(f"  [OK] {name}.png ({pw}x{ph})", flush=True)
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate & slice lineless cardstock puppet design sheets via Flow CLI")
    parser.add_argument("--preset", choices=["hongkong"], default="hongkong")
    parser.add_argument("--spec", default="", help="Optional custom JSON sheet spec list")
    parser.add_argument("--out-dir", default="", help="Output directory for extracted parts/*.png")
    parser.add_argument("--cache-dir", default="", help="Cache directory for raw Flow sheets")
    parser.add_argument("--rim-px", type=int, default=5)
    parser.add_argument("--style-ref", default=str(DEFAULT_STYLE_REF), help="Wool-felt texture style anchor image")
    parser.add_argument("--force", action="store_true", help="Force re-generation via Flow CLI")
    args = parser.parse_args()

    style_ref = Path(args.style_ref) if args.style_ref else None
    if style_ref and not style_ref.is_file():
        style_ref = None

    if args.spec:
        sheets = json.loads(Path(args.spec).read_text(encoding="utf-8"))
        out_dir = Path(args.out_dir) if args.out_dir else ROOT / "public/comic-parts"
        cache_dir = Path(args.cache_dir) if args.cache_dir else ROOT / ".cache/comic-sheets"
    else:
        sheets = HONGKONG_DESIGN_SHEETS
        out_dir = Path(args.out_dir) if args.out_dir else ROOT / "public/demo-comic-hongkong/parts"
        cache_dir = Path(args.cache_dir) if args.cache_dir else ROOT / ".cache/comic-hongkong-v3-felt"

    out_dir.mkdir(parents=True, exist_ok=True)
    full_index: Dict[str, Any] = {"parts": {}, "sheets": []}

    for s in sheets:
        sid = s["id"]
        print(f"\n=== Design Sheet: {sid} ({s['cols']}x{s['rows']}) ===", flush=True)
        prompt = s["prompt"].strip()
        if "LINELESS" not in prompt and "#00FF00" not in prompt:
            prompt = f"{prompt} {CARDSTOCK_STYLE_LOCK}"
        raw_sheet = run_flow_gen(prompt, cache_dir / sid, style_ref=style_ref, force=args.force)
        cleaned_sheet = clean_watermark_safe(raw_sheet, cache_dir / sid / "cleaned.png")
        extracted = slice_sheet(cleaned_sheet, s["cols"], s["rows"], s["names"], out_dir, rim_px=args.rim_px)
        full_index["parts"].update(extracted)
        full_index["sheets"].append({"id": sid, "raw": str(raw_sheet), "count": len(extracted)})

    index_path = out_dir / "index.json"
    index_path.write_text(json.dumps(full_index, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nDone! Wrote {len(full_index['parts'])} lineless cardstock parts -> {index_path}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
