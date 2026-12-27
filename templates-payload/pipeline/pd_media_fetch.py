#!/usr/bin/env python3
"""
Zero-Cost Public-Domain Media Fetcher (Wikimedia Commons / Internet Archive / Openverse)
- No paid API keys required.
- Enforces ADR-0001: only PD / CC0 / CC-BY items are marked `original_allowed`.
- Outputs JSON candidates and can download selected assets + append to `evidence_ledger.json`.
"""
import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

USER_AGENT = "RemotionLongformDocu/0.1 (public-domain-research; contact: local)"
ALLOWED_LICENSE_KEYWORDS = ("public domain", "pd", "cc0", "cc-by", "cc by", "pdm")


def http_get_json(url: str, timeout: int = 20) -> Dict[str, Any]:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def normalize_license(raw: str) -> str:
    low = (raw or "").lower()
    if "cc0" in low or "zero" in low:
        return "CC0"
    if "public domain" in low or "pdm" in low or low.startswith("pd"):
        return "PD"
    if "cc-by" in low or "cc by" in low:
        if "nc" in low or "nd" in low:
            return "COPYRIGHTED"  # Avoid NC/ND for commercial YouTube safety
        return "CC-BY"
    return "COPYRIGHTED"


def search_wikimedia(query: str, limit: int = 6) -> List[Dict[str, Any]]:
    params = urllib.parse.urlencode(
        {
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrnamespace": 6,  # File namespace
            "gsrsearch": query,
            "gsrlimit": limit,
            "prop": "imageinfo",
            "iiprop": "url|extmetadata|mime",
        }
    )
    data = http_get_json(f"https://commons.wikimedia.org/w/api.php?{params}")
    pages = data.get("query", {}).get("pages", {})
    results: List[Dict[str, Any]] = []
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        meta = info.get("extmetadata") or {}
        lic_raw = (meta.get("LicenseShortName") or {}).get("value", "")
        artist = re.sub(r"<[^>]+>", "", (meta.get("Artist") or {}).get("value", "")).strip()
        lic = normalize_license(lic_raw)
        if lic == "COPYRIGHTED":
            continue
        mime = info.get("mime", "")
        source_type = "video" if mime.startswith("video/") else "image"
        results.append(
            {
                "provider": "wikimedia",
                "title": page.get("title", "").replace("File:", ""),
                "source_url": info.get("descriptionurl") or info.get("url"),
                "download_url": info.get("url"),
                "source_type": source_type,
                "license": lic,
                "license_raw": lic_raw,
                "usage_mode": "original_allowed",
                "attribution": f"Wikimedia Commons / {artist}" if artist else "Wikimedia Commons",
            }
        )
    return results


def search_internet_archive(query: str, mediatype: str = "movies", limit: int = 6) -> List[Dict[str, Any]]:
    q = f"({query}) AND mediatype:{mediatype} AND (licenseurl:*publicdomain* OR licenseurl:*zero*)"
    params = urllib.parse.urlencode(
        {
            "q": q,
            "fl[]": ["identifier", "title", "licenseurl", "creator"],
            "rows": limit,
            "output": "json",
        },
        doseq=True,
    )
    data = http_get_json(f"https://archive.org/advancedsearch.php?{params}")
    docs = data.get("response", {}).get("docs", [])
    results: List[Dict[str, Any]] = []
    for doc in docs:
        ident = doc.get("identifier")
        if not ident:
            continue
        lic = normalize_license(doc.get("licenseurl", "public domain"))
        results.append(
            {
                "provider": "internet_archive",
                "title": doc.get("title", ident),
                "source_url": f"https://archive.org/details/{ident}",
                "download_url": f"https://archive.org/download/{ident}",
                "source_type": "video" if mediatype == "movies" else "image",
                "license": lic if lic != "COPYRIGHTED" else "PD",
                "license_raw": doc.get("licenseurl", ""),
                "usage_mode": "original_allowed",
                "attribution": f"Internet Archive / {doc.get('creator', 'Public Domain')}",
            }
        )
    return results


def search_openverse(query: str, limit: int = 6) -> List[Dict[str, Any]]:
    params = urllib.parse.urlencode(
        {
            "q": query,
            "license": "pdm,cc0,by",
            "page_size": limit,
        }
    )
    data = http_get_json(f"https://api.openverse.org/v1/images/?{params}")
    results: List[Dict[str, Any]] = []
    for item in data.get("results", []):
        lic = normalize_license(item.get("license", ""))
        if lic == "COPYRIGHTED":
            continue
        results.append(
            {
                "provider": "openverse",
                "title": item.get("title") or item.get("id"),
                "source_url": item.get("foreign_landing_url") or item.get("url"),
                "download_url": item.get("url"),
                "source_type": "image",
                "license": lic,
                "license_raw": item.get("license", ""),
                "usage_mode": "original_allowed",
                "attribution": f"{item.get('creator', 'Unknown')} ({item.get('source', 'Openverse')})",
            }
        )
    return results


def download_file(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        dest.write_bytes(resp.read())
    return dest


def append_to_ledger(ledger_path: Path, item: Dict[str, Any], claim: str, local_path: Optional[str]) -> None:
    if ledger_path.exists():
        ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
    else:
        ledger = {"entries": []}
    entries = ledger.setdefault("entries", [])
    next_id = f"EV-{len(entries) + 1:03d}"
    entries.append(
        {
            "id": next_id,
            "claim_or_subject": claim,
            "source_name": item.get("provider"),
            "source_url": item.get("source_url"),
            "source_type": item.get("source_type", "image"),
            "license": item.get("license", "PD"),
            "usage_mode": item.get("usage_mode", "original_allowed"),
            "attribution": item.get("attribution", ""),
            "local_path": local_path,
        }
    )
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    ledger_path.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Search and fetch Public-Domain / CC0 / CC-BY media.")
    parser.add_argument("--query", required=True, help="Search query (English works best for archives)")
    parser.add_argument(
        "--providers",
        default="wikimedia,openverse,archive",
        help="Comma-separated providers: wikimedia,openverse,archive",
    )
    parser.add_argument("--limit", type=int, default=5, help="Max results per provider")
    parser.add_argument("--download-first", type=int, default=0, help="Download top N image results")
    parser.add_argument("--out-dir", default="", help="Directory to save downloaded assets")
    parser.add_argument("--ledger", default="", help="Path to evidence_ledger.json to append downloaded entries")
    args = parser.parse_args()

    providers = [p.strip().lower() for p in args.providers.split(",") if p.strip()]
    all_results: List[Dict[str, Any]] = []
    for p in providers:
        try:
            if p == "wikimedia":
                all_results.extend(search_wikimedia(args.query, args.limit))
            elif p == "openverse":
                all_results.extend(search_openverse(args.query, args.limit))
            elif p == "archive":
                all_results.extend(search_internet_archive(args.query, "movies", args.limit))
        except Exception as exc:
            print(f"[warn] provider={p} failed: {exc}", file=sys.stderr)

    if args.download_first > 0 and args.out_dir:
        out_dir = Path(args.out_dir)
        downloaded = 0
        for idx, item in enumerate(all_results):
            if downloaded >= args.download_first:
                break
            if item.get("source_type") != "image" or not item.get("download_url"):
                continue
            ext = os.path.splitext(urllib.parse.urlparse(item["download_url"]).path)[1] or ".jpg"
            safe_slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", args.query)[:32].strip("_")
            dest = out_dir / f"{safe_slug}_{idx + 1}{ext}"
            try:
                download_file(item["download_url"], dest)
                item["local_path"] = str(dest)
                downloaded += 1
                if args.ledger:
                    append_to_ledger(Path(args.ledger), item, args.query, str(dest))
            except Exception as exc:
                print(f"[warn] download failed for {item['download_url']}: {exc}", file=sys.stderr)

    print(json.dumps({"query": args.query, "count": len(all_results), "results": all_results}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

