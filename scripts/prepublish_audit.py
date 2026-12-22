#!/usr/bin/env python3
"""
Pre-Publish Security, Privacy, Path, and Asset-License Audit Gate.
Blocks publishing if ANY violation is found:
1. Hardcoded OS personal paths (/Users/<name>, /home/<name>, C:\\Users\\<name>)
2. Secrets / API keys / tokens / .env files
3. Binary/media assets not declared in ASSET_LICENSE_MANIFEST.json or lacking redistribution permission
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Dict, List, Tuple

PKG_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = PKG_ROOT / "ASSET_LICENSE_MANIFEST.json"

IGNORE_DIRS = {"node_modules", ".git", "dist", "dist-r2", "__pycache__", ".pytest_cache", "generated-rules"}
MEDIA_EXTENSIONS = {".mp3", ".wav", ".ogg", ".flac", ".mp4", ".webm", ".mov", ".png", ".jpg", ".jpeg", ".webp", ".ttf", ".otf", ".woff", ".woff2"}
TEXT_EXTENSIONS = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".py", ".json", ".md", ".yml", ".yaml", ".toml", ".sh", ".ps1", ".txt"}

FORBIDDEN_PATH_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("macOS absolute user path", re.compile(r"/Users/[A-Za-z0-9._-]+/")),
    ("Linux absolute user path", re.compile(r"/home/[A-Za-z0-9._-]+/")),
    ("Windows absolute user path", re.compile(r"[A-Za-z]:\\Users\\[A-Za-z0-9._-]+\\")),
]

SECRET_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("OpenAI/Anthropic style key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("Google API key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b")),
    ("AWS Access Key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Private key block", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_asset_manifest() -> Dict[str, dict]:
    if not MANIFEST_PATH.exists():
        return {}
    data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {item["path"]: item for item in data.get("assets", [])}


def run_audit(root: Path = PKG_ROOT) -> Dict[str, object]:
    violations: List[Dict[str, str]] = []
    manifest = load_asset_manifest()
    scanned_text = 0
    scanned_media = 0

    for path in sorted(root.rglob("*")):
        rel = path.relative_to(root)
        if any(part in IGNORE_DIRS for part in rel.parts):
            continue
        if not path.is_file():
            continue

        rel_posix = rel.as_posix()

        # Block .env, backup audio files, and private internal studio docs
        private_doc_names = {"PRD.md", "GLOSSARY.md", "PLAN.md", "EXP.md"}
        if (
            path.name == ".env"
            or path.name.startswith(".env.")
            or "original_backup" in path.name
            or path.name in private_doc_names
            or "handoff" in path.name.lower()
        ):
            violations.append({"type": "FORBIDDEN_FILE", "file": rel_posix, "detail": "Sensitive, backup, or private internal doc must not be published."})
            continue

        ext = path.suffix.lower()
        if ext in MEDIA_EXTENSIONS:
            scanned_media += 1
            entry = manifest.get(rel_posix)
            if not entry:
                violations.append({"type": "UNDECLARED_ASSET", "file": rel_posix, "detail": "Asset missing from ASSET_LICENSE_MANIFEST.json."})
            else:
                if not entry.get("redistributable", False):
                    violations.append({"type": "NON_REDISTRIBUTABLE_ASSET", "file": rel_posix, "detail": "Asset marked redistributable=false."})
                actual_hash = sha256_file(path)
                if entry.get("sha256") != actual_hash:
                    violations.append({"type": "ASSET_HASH_MISMATCH", "file": rel_posix, "detail": f"Expected {entry.get('sha256')}, got {actual_hash}"})
            continue

        # Skip auditing regex patterns inside this audit script itself
        if rel_posix == "scripts/prepublish_audit.py":
            continue

        if ext in TEXT_EXTENSIONS or path.name in {"LICENSE", "Dockerfile"}:
            scanned_text += 1
            content = path.read_text(encoding="utf-8", errors="ignore")
            for label, pat in FORBIDDEN_PATH_PATTERNS:
                m = pat.search(content)
                if m:
                    violations.append({"type": "HARDCODED_PATH", "file": rel_posix, "detail": f"{label}: {m.group(0)}"})
            for label, pat in SECRET_PATTERNS:
                m = pat.search(content)
                if m:
                    violations.append({"type": "SECRET_DETECTED", "file": rel_posix, "detail": f"{label} matched"})

    return {
        "passed": len(violations) == 0,
        "scanned_text_files": scanned_text,
        "scanned_media_files": scanned_media,
        "violation_count": len(violations),
        "violations": violations,
    }


def main() -> None:
    report = run_audit()
    print(json.dumps(report, ensure_ascii=False, indent=2))
    sys.exit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()

