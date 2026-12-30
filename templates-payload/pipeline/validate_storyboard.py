#!/usr/bin/env python3
"""
Pre-Render Storyboard Static Validator (PRD Section 7.2)
Checks:
1. Dead Frame <= 5.0s (no gap > 5.0s without a Visual Beat or shot change)
2. Shot track/module consistency (ADR-0004: no Documentary + Collage mixing in a single shot)
3. Killer 3D Shot duration ratio (ADR-0005: warns if > 15% of total duration)
4. Zero-Copyright-Risk compliance (ADR-0001: all evidenceIds exist in evidence_ledger.json;
   `reconstruct_only` entries must have `isReconstructed: true`)
5. Sentence-boundary snapping (`bad cuts = 0` against subtitles/voice_timeline)
"""
import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

KILLER_3D_MODULES = {"killer_3d_globe", "killer_3d_evidence", "killer_3d_archive"}
DEFAULT_REUSABLE_ASSETS: Set[str] = {
    "shared/vox-assets/backgrounds/paper_cream.jpg",
    "shared/vox-assets/backgrounds/paper_green.jpg",
}


def is_reusable_asset(src: str, reusable: Set[str]) -> bool:
    return src in reusable or src.startswith("shared/") or src.startswith("public/shared/")


def validate(storyboard: Dict[str, Any], ledger: Dict[str, Any] = None) -> Dict[str, Any]:
    errors: List[str] = []
    warnings: List[str] = []

    shots = storyboard.get("shots", [])
    subtitles = storyboard.get("subtitles", [])
    duration_sec = float(storyboard.get("durationSec", 0.0))

    ledger_map = {e["id"]: e for e in (ledger or {}).get("entries", [])}

    three_d_sec = 0.0

    for shot in shots:
        sid = shot["id"]
        s0 = float(shot["startSec"])
        s1 = float(shot["endSec"])
        dur = s1 - s0
        if dur <= 0:
            errors.append(f"[{sid}] invalid duration: {s0}..{s1}")
            continue

        # 1. Dead Frame check (> 5.0s gap between shot start, beats, and shot end)
        beat_times = sorted(
            float(b["timeSec"]) for b in shot.get("beats", []) if s0 <= float(b["timeSec"]) <= s1
        )
        checkpoints = [s0] + beat_times + [s1]
        for a, b in zip(checkpoints, checkpoints[1:]):
            if (b - a) > 5.05:
                errors.append(f"[{sid}] Dead Frame detected: {a:.2f}s -> {b:.2f}s ({b - a:.2f}s > 5.0s)")

        # 2. Track / Module separation (ADR-0004)
        track = shot.get("track")
        mod = shot.get("module")
        if track == "collage" and mod != "collage_cutout":
            errors.append(f"[{sid}] Track/module mismatch: collage track cannot use module `{mod}`")
        if track == "documentary" and mod == "collage_cutout":
            errors.append(f"[{sid}] Track/module mismatch: documentary track cannot use `collage_cutout`")

        # 3. Killer 3D Shot budget (ADR-0005)
        if mod in KILLER_3D_MODULES:
            three_d_sec += dur

        # 4. Evidence Ledger copyright compliance (ADR-0001)
        if ledger_map:
            for ev_id in shot.get("evidenceIds", []):
                ev = ledger_map.get(ev_id)
                if not ev:
                    errors.append(f"[{sid}] Unknown evidenceId `{ev_id}` not in evidence_ledger.json")
                elif ev.get("usage_mode") == "reconstruct_only" and not shot.get("isReconstructed"):
                    errors.append(
                        f"[{sid}] Copyright violation: `{ev_id}` is `reconstruct_only` but shot.isReconstructed is not true"
                    )

        # 5. Sentence-boundary snapping check (no cut inside a subtitle card with >0.25s margin)
        for sub in subtitles:
            u0, u1 = float(sub["startSec"]), float(sub["endSec"])
            if u0 + 0.25 < s0 < u1 - 0.25:
                errors.append(f"[{sid}] Bad cut at {s0:.2f}s splits subtitle #{sub.get('index')} ({u0:.2f}..{u1:.2f}s)")

    if duration_sec > 0:
        ratio = three_d_sec / duration_sec
        if ratio > 0.16:
            warnings.append(f"Killer 3D Shot ratio is {ratio * 100:.1f}% (recommended <= 15%)")

    return {
        "passed": len(errors) == 0,
        "errorCount": len(errors),
        "warningCount": len(warnings),
        "errors": errors,
        "warnings": warnings,
    }


def check_unique_assets_json(storyboard: Dict[str, Any], reusable: Set[str] = DEFAULT_REUSABLE_ASSETS) -> List[str]:
    """Enforce strict no-reuse rule across all scene cutout/image asset references."""
    uses: Dict[str, List[str]] = defaultdict(list)

    def record(scene_id: str, src: Any) -> None:
        if not isinstance(src, str) or not src.strip():
            return
        if is_reusable_asset(src, reusable):
            return
        uses[src].append(scene_id)

    for shot in storyboard.get("shots", []) + storyboard.get("scenes", []):
        sid = str(shot.get("id", "unknown"))
        record(sid, shot.get("src"))
        for c in shot.get("cutouts", []) or []:
            record(sid, c.get("src"))
        for key in ("leftCutout", "rightCutout"):
            if isinstance(shot.get(key), dict):
                record(sid, shot[key].get("src"))
        for c in shot.get("extraCutouts", []) or []:
            record(sid, c.get("src"))
        for item in shot.get("items", []) or []:
            record(sid, item.get("iconSrc"))

    errs: List[str] = []
    for src, sids in uses.items():
        if len(sids) > 1:
            errs.append(f"[duplicate-asset] `{src}` reused {len(sids)} times in {sids}")
    return errs


def check_unique_assets_ts(ts_path: Path, reusable: Set[str] = DEFAULT_REUSABLE_ASSETS) -> List[str]:
    """Check a Remotion TypeScript episode data file for duplicate image asset paths."""
    text = ts_path.read_text(encoding="utf-8")
    # Resolve simple string constants: const FOO = "demo-vox-collage/...";
    consts = dict(re.findall(r'const\s+([A-Z0-9_]+)\s*=\s*"([^"]+\.(?:png|jpe?g|webp))"', text))
    uses: Dict[str, List[int]] = defaultdict(list)
    for lineno, line in enumerate(text.splitlines(), 1):
        # Direct src: "...", bgSrc: "...", or iconSrc: "..."
        for m in re.finditer(r'\b(?:src|bgSrc|iconSrc)\s*:\s*"([^"]+\.(?:png|jpe?g|webp))"', line):
            p = m.group(1)
            if not is_reusable_asset(p, reusable):
                uses[p].append(lineno)
        # Constant reference: src: FOO or iconSrc: FOO
        for m in re.finditer(r'\b(?:src|iconSrc)\s*:\s*([A-Z0-9_]+)\b', line):
            name = m.group(1)
            if name in consts and not is_reusable_asset(consts[name], reusable):
                uses[consts[name]].append(lineno)

    errs: List[str] = []
    for src, lines in sorted(uses.items()):
        if len(lines) > 1:
            errs.append(f"[duplicate-asset] `{src}` reused {len(lines)} times at lines {lines}")
    return errs


def check_comic_puppets_ts(ts_path: Path) -> List[str]:
    """Enforce mandatory Flow CLI wool-felt PNG parts on #01 cartoon-explainer actors (NO empty parts: {})."""
    text = ts_path.read_text(encoding="utf-8")
    if "ComicHistoryEpisodeInput" not in text and "comic_map_panel" not in text and "PuppetActorSpec" not in text:
        return []
    errs: List[str] = []
    # Walk each `parts: { ... }` block with brace depth counting (handles `${VAR}` template literals safely)
    for m in re.finditer(r'\bparts\s*:\s*\{', text):
        start = m.end() - 1
        lineno = text.count("\n", 0, m.start()) + 1
        depth = 0
        end = start
        for i in range(start, len(text)):
            ch = text[i]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i
                    break
        body = text[start + 1 : end].strip()
        if not body:
            errs.append(
                f"[missing-puppet-parts] Line {lineno}: `parts: {{}}` procedural geometric fallback is FORBIDDEN for #01 cartoon-explainer. "
                "Generate 4x2 wool-felt cardstock PNG parts via `python3 pipeline/comic_puppet_gen.py`."
            )
            continue
        has_head = bool(re.search(r'\bheadNeutral\s*:\s*(?:`[^`]+`|"[^"]+"|\'[^\']+\')', body))
        has_torso = bool(re.search(r'\btorso\s*:\s*(?:`[^`]+`|"[^"]+"|\'[^\']+\')', body))
        if not has_head or not has_torso:
            errs.append(
                f"[incomplete-puppet-parts] Line {lineno}: actor `parts` must define non-empty `headNeutral` and `torso` PNG paths "
                "(no procedural shape fallback)."
            )
    return errs


def check_diorama_craft_ts(
    ts_path: Path,
) -> Tuple[List[str], List[str], Dict[str, Any]]:
    """
    Hard-Fail + Warning validator for #02 vox-collage episodes, plus automatic
    Worst-Case QA target extraction (opening scene, bottom-3 lowest density scenes,
    and top-2 longest subtitle lines).
    """
    text = ts_path.read_text(encoding="utf-8")
    errs: List[str] = []
    warns: List[str] = []
    qa_targets: Dict[str, Any] = {}

    is_vox = "VoxCollageEpisode" in text or "collage_diorama" in text
    if not is_vox:
        return errs, warns, qa_targets

    fps_m = re.search(r'\bfps\s*:\s*(\d+)', text)
    fps = int(fps_m.group(1)) if fps_m else 30

    # 1. Hard-Fail: legacy 2D PPT scenes are FORBIDDEN (100% 3D collage_diorama)
    for legacy in ("collage_split", "collage_chart", "collage_board", "collage_hero"):
        for m in re.finditer(rf'type\s*:\s*["\']{legacy}["\']', text):
            lineno = text.count("\n", 0, m.start()) + 1
            errs.append(
                f"[legacy-2d-ppt-scene] Line {lineno}: `{legacy}` is FORBIDDEN. "
                "Use 100% 3D `collage_diorama` (`use3dStage: true`) with physical cardboard props/scaleRig/stackBuilds/physicsSpills."
            )

    # 2. Scan every collage_diorama scene block
    scene_stats: List[Dict[str, Any]] = []
    cum_sec = 0.0
    pos = 0
    while True:
        idx = text.find("collage_diorama", pos)
        if idx == -1:
            break
        start = text.rfind("{", 0, idx)
        if start == -1:
            pos = idx + 1
            continue
        depth = 0
        end = start
        for i in range(start, len(text)):
            ch = text[i]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i
                    break
        block = text[start : end + 1]
        if re.search(r'type\s*:\s*["\']collage_diorama["\']', block):
            id_m = re.search(r'\bid\s*:\s*["\']([^"\']+)["\']', block)
            sid = id_m.group(1) if id_m else f"offset-{start}"
            dur_m = re.search(r'\bdurationSec\s*:\s*([0-9.]+)', block)
            dur_sec = float(dur_m.group(1)) if dur_m else 6.0
            mid_frame = int(round((cum_sec + dur_sec * 0.5) * fps))
            cum_sec += dur_sec

            has_video = bool(re.search(r'\bbgVideoSrc\s*:', block))
            has_scale_rig = bool(re.search(r'\bscaleRig\s*:', block))
            has_mechanics = bool(
                re.search(r'\b(scaleRig|physicsSpills|stackBuilds|arcTransfers)\s*:', block)
            )
            layer_count = len(re.findall(r'\bsrc\s*:', block))
            scene_stats.append(
                {
                    "id": sid,
                    "layerCount": layer_count,
                    "hasScaleRig": has_scale_rig,
                    "midFrame": mid_frame,
                }
            )

            if not has_video:
                motion_hits = len(
                    re.findall(
                        r'\b(keyframes|scaleRig|physicsSpills|stackBuilds|arcTransfers|spotlightReveal|hingeYToDeg|moveToX|moveToY|rotateTo)\s*:',
                        block,
                    )
                ) + len(re.findall(r'enterStyle\s*:\s*["\']stamp-drop["\']', block))
                if motion_hits == 0:
                    errs.append(
                        f"[static-diorama] `{sid}` has 0 motion cues — static still scenes are FORBIDDEN. "
                        "Add 2-3 purposeful context-matched story actions (keyframes/scaleRig/stackBuilds/arcTransfers/physicsSpills)."
                    )
                elif motion_hits < 2:
                    warns.append(
                        f"[sparse-diorama-motion] `{sid}` has only {motion_hits} motion cue — aim for 2-3 purposeful context-matched story actions per scene."
                    )

                # Hard-Fail: PPT icon + arrow flowchart layout
                if "icon_paper_arrow" in block and layer_count <= 4 and not has_mechanics:
                    errs.append(
                        f"[ppt-arrow-flowchart] `{sid}` uses `icon_paper_arrow` with only {layer_count} sparse layers — "
                        "PPT icon+arrow flowchart layouts are FORBIDDEN. Build a rich 3D miniature stage instead."
                    )

                hard_min_layers = 2 if has_scale_rig else 3
                if layer_count < hard_min_layers:
                    errs.append(
                        f"[low-diorama-density] `{sid}` has only {layer_count} layer props (< {hard_min_layers} Hard-Fail minimum). "
                        "Place 3-5 clean non-overlapping hero/prop layers on a rich 1-point perspective 3D diorama stage."
                    )
                elif layer_count >= 9:
                    warns.append(
                        f"[overcrowded-diorama] `{sid}` has {layer_count} foreground layers (>= 9). "
                        "Avoid overcrowding/overlapping cutouts — let the 1-point perspective 3D stage carry background depth and keep 3-5 clean hero/prop layers."
                    )

                heights = [int(h) for h in re.findall(r'\bheight\s*:\s*(\d+)', block)]
                if not has_scale_rig and heights and max(heights) < 520:
                    warns.append(
                        f"[small-hero-scale] `{sid}` max layer height is {max(heights)}px (< 520px). "
                        "Main characters/props should fill 60-80% of screen height (620-820px)."
                    )
        pos = end + 1

    # 3. Hard-Fail: Subtitle single-line length <= 26 chars (preserve semantic \n breaks!)
    sub_records: List[Dict[str, Any]] = []
    for m in re.finditer(
        r'startSec\s*:\s*([0-9.]+)\s*,\s*endSec\s*:\s*([0-9.]+)\s*,\s*text\s*:\s*"([^"]+)"',
        text,
        re.DOTALL,
    ):
        s0, s1, raw_txt = float(m.group(1)), float(m.group(2)), m.group(3)
        sub_mid = int(round(((s0 + s1) * 0.5) * fps))
        for line in raw_txt.split("\\n"):
            clean = line.strip()
            clen = len(clean)
            sub_records.append({"chars": clen, "line": clean, "midFrame": sub_mid})
            if clen > 26:
                errs.append(
                    f"[subtitle-line-too-long] `{clean}` ({clen} chars > 26 max at frame {sub_mid}). "
                    "Preserve semantic `\\n` line breaks (never `.replace('\\n', ' ')`)."
                )

    # 4. Enforce shared Vox asset diversity caps (no 7-8x repetitive reuse of props or stages!)
    debris_tokens = ("crumpled", "torn", "single_bean", "single_coin", "pencil", "memo", "part_scale_")
    bg_list = re.findall(r'\bbgSrc\s*:\s*"([^"]+)"', text)
    bg_counts: Dict[str, int] = defaultdict(int)
    for idx_bg, bg in enumerate(bg_list):
        bg_counts[bg] += 1
        if idx_bg > 0 and bg_list[idx_bg - 1] == bg:
            warns.append(
                f"[consecutive-same-stage] Stage `{bg}` repeated in back-to-back scenes (#{idx_bg} & #{idx_bg + 1}). "
                "Alternate backgrounds or generate new topic-specific stages."
            )
    for bg, cnt in bg_counts.items():
        if cnt > 2:
            warns.append(
                f"[overused-stage] Stage `{bg}` used {cnt} times (> 2 cap). Generate 2-3 new topic-specific backdrops."
            )

    prop_counts: Dict[str, int] = defaultdict(int)
    for p in re.findall(r'\bsrc\s*:\s*"([^"]+\.(?:png|jpe?g|webp))"', text):
        if any(tok in p for tok in debris_tokens):
            continue
        prop_counts[p] += 1
    for p, cnt in sorted(prop_counts.items(), key=lambda kv: -kv[1]):
        cap = 4 if "/characters/" in p else 3
        if cnt > cap:
            warns.append(
                f"[overused-prop] `{p}` reused {cnt} times (> {cap} cap). "
                "Generate fresh context-matched chroma-green packs (3-4 packs / 20-28 props per 1-min episode)."
            )

    # 5. Build Worst-Case QA Targets for mandatory pre-render still inspection
    if scene_stats:
        qa_targets["openingScene"] = scene_stats[0]
        qa_targets["lowestDensityScenes"] = sorted(
            scene_stats, key=lambda s: (s["layerCount"], s["midFrame"])
        )[:3]
    if sub_records:
        qa_targets["longestSubtitleLines"] = sorted(
            sub_records, key=lambda r: -r["chars"]
        )[:2]

    return errs, warns, qa_targets


def check_diorama_videos_ts(ts_path: Path) -> List[str]:
    """Enforce mandatory Flow i2v bgVideoSrc on 100% of collage_diorama scenes."""
    text = ts_path.read_text(encoding="utf-8")
    errs: List[str] = []
    # Find each object block containing type: "collage_diorama"
    pos = 0
    while True:
        idx = text.find("collage_diorama", pos)
        if idx == -1:
            break
        # Walk backward to opening '{' and forward to matching '}'
        start = text.rfind("{", 0, idx)
        if start == -1:
            pos = idx + 1
            continue
        depth = 0
        end = start
        for i in range(start, len(text)):
            ch = text[i]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    end = i
                    break
        block = text[start : end + 1]
        if re.search(r'type\s*:\s*["\']collage_diorama["\']', block):
            id_m = re.search(r'\bid\s*:\s*["\']([^"\']+)["\']', block)
            sid = id_m.group(1) if id_m else f"offset-{start}"
            vid_m = re.search(r'\bbgVideoSrc\s*:\s*["\']([^"\']+)["\']', block)
            if not vid_m or not vid_m.group(1).strip():
                errs.append(
                    f"[missing-bgVideoSrc] collage_diorama scene `{sid}` has no `bgVideoSrc`. "
                    "100% of Vox diorama scenes MUST be animated with Flow `i2v` stop-motion video (no static-only shortcuts)."
                )
        pos = end + 1
    return errs


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate storyboard.json against PRD rules")
    parser.add_argument("--storyboard", default="", help="Path to storyboard.json")
    parser.add_argument("--ledger", default="", help="Optional path to evidence_ledger.json")
    parser.add_argument("--ts-episode", default="", help="Optional Remotion TS episode file to check unique assets & diorama bgVideoSrc")
    parser.add_argument("--no-reuse", action="store_true", help="Fail if any non-reusable visual asset is used more than once")
    parser.add_argument("--require-i2v", action="store_true", help="Require Flow i2v bgVideoSrc on every collage_diorama scene (legacy video-bg mode)")
    args = parser.parse_args()

    errors: List[str] = []
    warnings: List[str] = []
    qa_targets: Dict[str, Any] = {}

    if args.storyboard:
        sb = json.loads(Path(args.storyboard).read_text(encoding="utf-8"))
        ledger = json.loads(Path(args.ledger).read_text(encoding="utf-8")) if args.ledger and Path(args.ledger).exists() else None
        res = validate(sb, ledger)
        errors.extend(res["errors"])
        warnings.extend(res["warnings"])
        if args.no_reuse:
            errors.extend(check_unique_assets_json(sb))

    if args.ts_episode:
        ts_path = Path(args.ts_episode)
        errors.extend(check_unique_assets_ts(ts_path))
        errors.extend(check_comic_puppets_ts(ts_path))
        d_errs, d_warns, qa_targets = check_diorama_craft_ts(ts_path)
        errors.extend(d_errs)
        warnings.extend(d_warns)
        if args.require_i2v:
            errors.extend(check_diorama_videos_ts(ts_path))

    result: Dict[str, Any] = {
        "passed": len(errors) == 0,
        "errorCount": len(errors),
        "warningCount": len(warnings),
        "errors": errors,
        "warnings": warnings,
    }
    if qa_targets:
        result["worstCaseQaTargets"] = qa_targets
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result["passed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()

