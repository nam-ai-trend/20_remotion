#!/usr/bin/env python3
"""
Build `.tar.gz` bundles for all Template Cartridges, compute SHA-256 checksums,
generate R2-ready `catalog.json`, and optionally upload to Cloudflare R2 via `wrangler`.

Always runs `prepublish_audit.py` first and aborts on any violation.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tarfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

PKG_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PKG_ROOT))

from scripts.prepublish_audit import run_audit


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_tar_gz(src_dir: Path, out_file: Path) -> str:
    out_file.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(out_file, "w:gz") as tar:
        for item in sorted(src_dir.rglob("*")):
            if item.is_file() and item.name != ".DS_Store":
                arcname = item.relative_to(src_dir).as_posix()
                tar.add(item, arcname=arcname)
    return sha256_file(out_file)


CONTENT_TYPES = {
    ".json": "application/json; charset=utf-8",
    ".gz": "application/gzip",
    ".mp4": "video/mp4",
    ".webp": "image/webp",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
}


def stage_r2_release(out_dir: Path, site_url: str, r2_public_url: str, demos_dir: Path | None = None) -> Dict[str, Any]:
    # 1. Mandatory pre-publish security & asset license audit
    audit = run_audit(PKG_ROOT)
    if not audit["passed"]:
        raise RuntimeError(f"Pre-publish audit failed! Aborting R2 staging: {audit['violations']}")

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    base_catalog = json.loads((PKG_ROOT / "catalog.default.json").read_text(encoding="utf-8"))
    site_base = site_url.rstrip("/")
    r2_base = r2_public_url.rstrip("/")

    payload_templates = PKG_ROOT / "templates-payload" / "templates"
    staged_bundles = []
    staged_demos = []

    for entry in base_catalog["templates"]:
        tpl_id = entry["id"]
        version = entry["version"]
        entry["demoUrl"] = f"{site_base}/blog/remotion-mcp-{tpl_id}"
        entry["docsUrl"] = f"{site_base}/blog/remotion-mcp-{tpl_id}#guide"
        entry["previewVideoUrl"] = f"{r2_base}/demos/{tpl_id}/preview.mp4"
        entry["thumbUrl"] = f"{r2_base}/demos/{tpl_id}/thumb.webp"

        src_dir = payload_templates / tpl_id
        if src_dir.is_dir():
            rel_bundle = f"bundles/{tpl_id}/{version}.tar.gz"
            bundle_path = out_dir / rel_bundle
            checksum = build_tar_gz(src_dir, bundle_path)
            entry["bundleUrl"] = f"{r2_base}/{rel_bundle}"
            entry["bundleSha256"] = checksum
            entry["bundleBytes"] = bundle_path.stat().st_size
            staged_bundles.append({"id": tpl_id, "version": version, "path": rel_bundle, "sha256": checksum})

        if demos_dir is not None:
            for fname in ("preview.mp4", "thumb.webp"):
                demo_src = demos_dir / tpl_id / fname
                if demo_src.is_file():
                    demo_dst = out_dir / "demos" / tpl_id / fname
                    demo_dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(demo_src, demo_dst)
                    staged_demos.append(f"demos/{tpl_id}/{fname}")

    # Copy verified public ref_voice.mp3 into R2 staging
    ref_src = PKG_ROOT / "ref" / "ref_voice.mp3"
    ref_dst = out_dir / "refs" / "default-ref-voice.mp3"
    ref_dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ref_src, ref_dst)

    base_catalog["siteBaseUrl"] = site_base
    base_catalog["updatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    base_catalog["defaultRefVoiceUrl"] = f"{r2_base}/refs/default-ref-voice.mp3"
    base_catalog["defaultRefVoiceSha256"] = sha256_file(ref_dst)

    catalog_out = out_dir / "catalog.json"
    catalog_out.write_text(json.dumps(base_catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    return {
        "ok": True,
        "auditPassed": True,
        "stagedDir": str(out_dir),
        "bundleCount": len(staged_bundles),
        "demoFileCount": len(staged_demos),
        "bundles": staged_bundles,
        "catalogPath": str(catalog_out),
    }


def upload_to_r2(staged_dir: Path, bucket: str, prefix: str = "remotion-mcp", wrangler_cmd: str = "npx wrangler") -> int:
    uploaded = 0
    clean_prefix = prefix.strip("/")
    cmd_base = wrangler_cmd.split()
    for file_path in sorted(staged_dir.rglob("*")):
        if not file_path.is_file():
            continue
        rel_key = file_path.relative_to(staged_dir).as_posix()
        key = f"{clean_prefix}/{rel_key}" if clean_prefix else rel_key
        ctype = CONTENT_TYPES.get(file_path.suffix.lower(), "application/octet-stream")
        subprocess.run(
            [*cmd_base, "r2", "object", "put", f"{bucket}/{key}", "--file", str(file_path), "--content-type", ctype, "--remote"],
            check=True,
        )
        uploaded += 1
    return uploaded


def main() -> None:
    parser = argparse.ArgumentParser(description="Stage and optionally publish Namdareun AI MCP bundles to Cloudflare R2")
    parser.add_argument("--out-dir", default=str(PKG_ROOT / "dist-r2"), help="Local R2 staging directory")
    parser.add_argument("--demos-dir", default="", help="Optional directory containing <template-id>/{preview.mp4,thumb.webp}")
    parser.add_argument("--site-url", default="https://gwnam-ai.com", help="Public website base URL")
    parser.add_argument("--r2-public-url", default="https://gwnam-ai.com/media/remotion-mcp", help="Public R2 CDN base URL")
    parser.add_argument("--bucket", default="nam-ai-media", help="Cloudflare R2 bucket name")
    parser.add_argument("--prefix", default="remotion-mcp", help="Object key prefix inside the R2 bucket")
    parser.add_argument("--wrangler-cmd", default="npx wrangler", help="Wrangler command (e.g. ./node_modules/.bin/wrangler)")
    parser.add_argument("--apply", action="store_true", help="Actually upload staged objects to Cloudflare R2 via wrangler")
    args = parser.parse_args()

    demos_dir = Path(args.demos_dir) if args.demos_dir else None
    summary = stage_r2_release(Path(args.out_dir), args.site_url, args.r2_public_url, demos_dir=demos_dir)
    if args.apply:
        summary["uploadedObjects"] = upload_to_r2(Path(args.out_dir), args.bucket, prefix=args.prefix, wrangler_cmd=args.wrangler_cmd)
        summary["mode"] = "applied"
    else:
        summary["mode"] = "dry-run"

    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

