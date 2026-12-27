#!/usr/bin/env python3
"""
map_atlas_prep.py — 0-cost DEM & Satellite Terrain Preprocessor for `map-atlas` Remotion cartridge.

Downloads open public tiles:
  1. AWS Elevation Tiles (Terrarium PNG, SRTM/GMTED/ETOPO1/GEBCO)
  2. EOX Sentinel-2 Cloudless 2020 WMTS (CC BY 4.0)

Produces:
  - meta.json         : Web Mercator / km projection bounds and metadata
  - height.bin        : Float32Array elevation/bathymetry grid (meters, row-major N->S, W->E)
  - albedo.jpg        : Satellite RGB texture
  - shadow.png        : Pre-baked soft ray-marched low-sun shadow (avoids real-time shimmer)
  - coast.png         : R=land mask, G=coastal proximity (shallow glow), B=normalized depth
  - wide_*            : Optional wider regional LOD (same format)
  - world_albedo.jpg  : Equirectangular world albedo for 3D globe (from z3)
  - world_mask.png    : Equirectangular world land/bathymetry mask for 3D globe

Usage:
  # 1) Quick mode — center lon,lat + span in km (auto-computes fine & wide bbox + zoom)
  python3 pipeline/map_atlas_prep.py \
    --region hormuz --center 56.25,26.55 --span-km 700 --with-world

  # 2) Explicit bbox mode
  python3 pipeline/map_atlas_prep.py \
    --out-dir public/terrain/malacca \
    --bbox 96.5,-1.5,106.0,7.5 --zoom 8 \
    --wide-bbox 84.0,-12.0,120.0,20.0 --wide-zoom 5 \
    --with-world
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Dict, List, Optional, Tuple

try:
    import cv2
    import numpy as np
    from PIL import Image
except ImportError as exc:
    sys.stderr.write(
        f"[map_atlas_prep] Missing Python dependency ({exc}).\n"
        "Install required packages with:\n"
        "  pip install numpy pillow opencv-python\n"
    )
    sys.exit(1)

EARTH_RADIUS_KM = 6371.0
MAX_LAT = 85.05112878
USER_AGENT = "RemotionMapAtlasPrep/1.0 (+local-docu-pipeline)"


def lonlat_to_tile_f(lon: float, lat: float, z: int) -> Tuple[float, float]:
    lat_c = max(-MAX_LAT, min(MAX_LAT, lat))
    n = 2.0 ** z
    x = (lon + 180.0) / 360.0 * n
    lat_rad = math.radians(lat_c)
    y = (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n
    return x, y


def tile_to_lonlat(x: float, y: float, z: int) -> Tuple[float, float]:
    n = 2.0 ** z
    lon = x / n * 360.0 - 180.0
    lat_rad = math.atan(math.sinh(math.pi * (1.0 - 2.0 * y / n)))
    return lon, math.degrees(lat_rad)


def fetch_bytes(url: str, cache_path: Optional[str] = None, retries: int = 3) -> bytes:
    if cache_path and os.path.exists(cache_path) and os.path.getsize(cache_path) > 0:
        with open(cache_path, "rb") as f:
            return f.read()
    last_err: Optional[Exception] = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            if cache_path:
                os.makedirs(os.path.dirname(cache_path), exist_ok=True)
                with open(cache_path, "wb") as f:
                    f.write(data)
            return data
        except Exception as e:
            last_err = e
            time.sleep(0.6 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def fetch_tile_grid(
    kind: str,
    z: int,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    cache_dir: str,
    workers: int = 12,
) -> np.ndarray:
    """Download tiles in [x0, x1] x [y0, y1] inclusive and stitch into an RGB uint8 numpy array."""
    n = 1 << z
    w_tiles = x1 - x0 + 1
    h_tiles = y1 - y0 + 1
    tile_sz = 256
    canvas = np.zeros((h_tiles * tile_sz, w_tiles * tile_sz, 3), dtype=np.uint8)

    def _job(tx: int, ty: int) -> Tuple[int, int, np.ndarray]:
        wx = tx % n
        wy = max(0, min(n - 1, ty))
        if kind == "terrarium":
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{wx}/{wy}.png"
            ext = "png"
        elif kind == "s2":
            url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{wy}/{wx}.jpg"
            ext = "jpg"
        else:
            raise ValueError(kind)
        cpath = os.path.join(cache_dir, kind, str(z), str(wx), f"{wy}.{ext}")
        raw = fetch_bytes(url, cpath)
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        if im.size != (tile_sz, tile_sz):
            im = im.resize((tile_sz, tile_sz), Image.BILINEAR)
        return tx - x0, ty - y0, np.asarray(im, dtype=np.uint8)

    tasks = [(tx, ty) for ty in range(y0, y1 + 1) for tx in range(x0, x1 + 1)]
    done = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(_job, tx, ty) for tx, ty in tasks]
        for fut in as_completed(futs):
            ix, iy, arr = fut.result()
            canvas[iy * tile_sz : (iy + 1) * tile_sz, ix * tile_sz : (ix + 1) * tile_sz] = arr
            done += 1
    print(f"  [{kind}] z={z} fetched {done} tiles ({w_tiles}x{h_tiles})", flush=True)
    return canvas


def decode_terrarium(rgb: np.ndarray) -> np.ndarray:
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)
    return (r * 256.0 + g + b / 256.0) - 32768.0


def bake_soft_shadow(
    height_m: np.ndarray,
    cell_x_m: float,
    cell_y_m: float,
    sun_azimuth_deg: float = 108.0,
    sun_elev_deg: float = 14.5,
    exaggeration: float = 7.5,
    steps: int = 56,
    softness: float = 4.8,
) -> np.ndarray:
    """
    Fast vectorized ray-marching from each terrain cell toward the sun.
    Returns uint8 shadow factor [0=deep shadow, 255=fully lit].
    """
    h, w = height_m.shape
    elev = np.maximum(height_m, 0.0) * exaggeration
    az = math.radians(sun_azimuth_deg)
    # Image coords: +x = east, +y = south. Azimuth 0=N, 90=E, 180=S.
    dx_m = math.sin(az)
    dy_m = -math.cos(az)
    dx_px = dx_m / max(cell_x_m, 1.0)
    dy_px = dy_m / max(cell_y_m, 1.0)
    step_px_len = math.hypot(dx_px, dy_px)
    if step_px_len < 1e-9:
        return np.full((h, w), 255, dtype=np.uint8)
    # Normalize to pixel step ~1.0 at minimum
    m_per_px = 1.0 / step_px_len
    ux = dx_px * m_per_px
    uy = dy_px * m_per_px
    tan_elev = math.tan(math.radians(sun_elev_deg))

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    lit = np.ones((h, w), dtype=np.float32)

    # Logarithmic-ish step sizes so near ridges are crisp and far mountains cast long penumbras
    for i in range(1, steps + 1):
        dist_px = (i ** 1.28) * 1.15
        dist_m = dist_px * m_per_px
        sx = np.clip(xx + ux * dist_px, 0, w - 1)
        sy = np.clip(yy + uy * dist_px, 0, h - 1)
        x0 = sx.astype(np.int32)
        y0 = sy.astype(np.int32)
        x1 = np.minimum(x0 + 1, w - 1)
        y1 = np.minimum(y0 + 1, h - 1)
        fx = sx - x0
        fy = sy - y0
        sh = (
            elev[y0, x0] * (1 - fx) * (1 - fy)
            + elev[y0, x1] * fx * (1 - fy)
            + elev[y1, x0] * (1 - fx) * fy
            + elev[y1, x1] * fx * fy
        )
        ray_h = elev + dist_m * tan_elev
        diff = ray_h - sh
        # Soft penumbra proportional to distance + strong ridge relief
        pen = np.clip(0.5 + diff / (dist_m * tan_elev / softness + 45.0), 0.14, 1.0)
        lit = np.minimum(lit, pen)

    # Mild Gaussian polish for ultra-smooth anti-aliased shadows
    lit = cv2.GaussianBlur(lit, (3, 3), 0.8)
    return np.clip(lit * 255.0, 0, 255).astype(np.uint8)


def build_coast_mask(height_m: np.ndarray, max_depth_m: float = 2500.0) -> np.ndarray:
    """
    Build RGB uint8 mask:
      R = smooth land mask (0=sea, 255=land)
      G = coastal proximity inside sea (255=right at shore, 0=far offshore)
      B = normalized log depth inside sea (0=shallow/0m, 255=deep)
    """
    land_bin = (height_m > 0.25).astype(np.uint8)
    # Anti-aliased land mask
    land_f = cv2.GaussianBlur(land_bin.astype(np.float32), (3, 3), 0.75)

    # Distance in pixels from land into sea
    sea_bin = (1 - land_bin).astype(np.uint8)
    dist_sea = cv2.distanceTransform(sea_bin, cv2.DIST_L2, 5)
    prox = np.exp(-dist_sea / 18.0) * (1.0 - land_f)

    depth_m = np.maximum(-height_m, 0.0)
    # Log-compressed depth so 0..100m shelf shows rich contrast
    depth_norm = np.log1p(depth_m / 25.0) / np.log1p(max_depth_m / 25.0)
    depth_norm = np.clip(depth_norm, 0.0, 1.0) * (1.0 - land_f)

    rgb = np.stack(
        [
            np.clip(land_f * 255.0, 0, 255),
            np.clip(prox * 255.0, 0, 255),
            np.clip(depth_norm * 255.0, 0, 255),
        ],
        axis=-1,
    ).astype(np.uint8)
    return rgb


def process_region(
    prefix: str,
    bbox: Tuple[float, float, float, float],
    z: int,
    grid_w: int,
    grid_h: int,
    tex_w: int,
    tex_h: int,
    out_dir: str,
    cache_dir: str,
) -> Dict[str, object]:
    lon_min, lat_min, lon_max, lat_max = bbox
    fx0, fy0 = lonlat_to_tile_f(lon_min, lat_max, z)
    fx1, fy1 = lonlat_to_tile_f(lon_max, lat_min, z)
    x0, y0 = int(math.floor(fx0)), int(math.floor(fy0))
    x1, y1 = int(math.floor(fx1)), int(math.floor(fy1))

    print(f"Processing '{prefix or 'fine'}' bbox={bbox} z={z} tiles=({x0}..{x1}, {y0}..{y1})", flush=True)
    dem_rgb = fetch_tile_grid("terrarium", z, x0, y0, x1, y1, cache_dir)
    s2_rgb = fetch_tile_grid("s2", z, x0, y0, x1, y1, cache_dir)

    # Crop exact bbox inside stitched tile canvas
    px0 = int(round((fx0 - x0) * 256))
    py0 = int(round((fy0 - y0) * 256))
    px1 = max(px0 + 1, int(round((fx1 - x0) * 256)))
    py1 = max(py0 + 1, int(round((fy1 - y0) * 256)))

    dem_crop = decode_terrarium(dem_rgb[py0:py1, px0:px1])
    s2_crop = s2_rgb[py0:py1, px0:px1]

    # Resize height grid & texture
    height_grid = cv2.resize(dem_crop, (grid_w, grid_h), interpolation=cv2.INTER_AREA).astype(np.float32)
    # Slight smooth to kill 1px Terrarium quantization steps in flat sea
    sea_mask = height_grid < 0.0
    if np.any(sea_mask):
        h_smooth = cv2.GaussianBlur(height_grid, (5, 5), 1.1)
        height_grid = np.where(sea_mask, np.minimum(h_smooth, -0.5), height_grid)

    albedo = cv2.resize(s2_crop, (tex_w, tex_h), interpolation=cv2.INTER_AREA)

    center_lon = 0.5 * (lon_min + lon_max)
    center_lat = 0.5 * (lat_min + lat_max)
    km_per_deg_lat = (math.pi / 180.0) * EARTH_RADIUS_KM
    km_per_deg_lon = km_per_deg_lat * math.cos(math.radians(center_lat))
    width_km = (lon_max - lon_min) * km_per_deg_lon
    height_km = (lat_max - lat_min) * km_per_deg_lat

    cell_x_m = (width_km * 1000.0) / grid_w
    cell_y_m = (height_km * 1000.0) / grid_h

    print(f"  Baking soft shadow ({grid_w}x{grid_h}, cell={cell_x_m:.0f}m x {cell_y_m:.0f}m)...", flush=True)
    shadow = bake_soft_shadow(height_grid, cell_x_m, cell_y_m, exaggeration=12.0 if prefix == "wide" else 7.5)
    coast = build_coast_mask(height_grid)

    p = f"{prefix}_" if prefix else ""
    height_path = os.path.join(out_dir, f"{p}height.bin")
    albedo_path = os.path.join(out_dir, f"{p}albedo.jpg")
    shadow_path = os.path.join(out_dir, f"{p}shadow.png")
    coast_path = os.path.join(out_dir, f"{p}coast.png")

    height_grid.tofile(height_path)
    Image.fromarray(albedo).save(albedo_path, quality=88, optimize=True)
    Image.fromarray(shadow).save(shadow_path, optimize=True)
    Image.fromarray(coast).save(coast_path, optimize=True)

    return {
        "lonMin": lon_min,
        "latMin": lat_min,
        "lonMax": lon_max,
        "latMax": lat_max,
        "centerLon": center_lon,
        "centerLat": center_lat,
        "widthKm": round(width_km, 3),
        "heightKm": round(height_km, 3),
        "gridW": grid_w,
        "gridH": grid_h,
        "minElevM": round(float(np.min(height_grid)), 1),
        "maxElevM": round(float(np.max(height_grid)), 1),
        "files": {
            "height": f"{p}height.bin",
            "albedo": f"{p}albedo.jpg",
            "shadow": f"{p}shadow.png",
            "coast": f"{p}coast.png",
        },
    }


def process_world_globe(out_dir: str, cache_dir: str, z: int = 3, eq_w: int = 1024, eq_h: int = 512) -> Dict[str, str]:
    """Fetch full Web Mercator world at z3 and reproject to equirectangular for the 3D globe."""
    n = 1 << z
    print(f"Processing world globe texture at z={z} ({n}x{n} tiles)...", flush=True)
    s2_merc = fetch_tile_grid("s2", z, 0, 0, n - 1, n - 1, cache_dir, workers=16)
    dem_merc = decode_terrarium(fetch_tile_grid("terrarium", z, 0, 0, n - 1, n - 1, cache_dir, workers=16))

    merc_sz = n * 256
    u = np.linspace(0.0, 1.0, eq_w, dtype=np.float32)
    v = np.linspace(0.0, 1.0, eq_h, dtype=np.float32)
    uu, vv = np.meshgrid(u, v)
    lat_deg = 90.0 - vv * 180.0
    lat_c = np.clip(lat_deg, -MAX_LAT, MAX_LAT)
    lat_rad = np.radians(lat_c)
    merc_y = (1.0 - np.log(np.tan(lat_rad) + 1.0 / np.cos(lat_rad)) / math.pi) * 0.5

    map_x = (uu * (merc_sz - 1)).astype(np.float32)
    map_y = (merc_y * (merc_sz - 1)).astype(np.float32)

    s2_eq = cv2.remap(s2_merc, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    dem_eq = cv2.remap(dem_merc, map_x, map_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)

    # Polar caps slightly muted
    mask_eq = build_coast_mask(dem_eq, max_depth_m=6000.0)

    albedo_path = os.path.join(out_dir, "world_albedo.jpg")
    mask_path = os.path.join(out_dir, "world_mask.png")
    Image.fromarray(s2_eq).save(albedo_path, quality=86, optimize=True)
    Image.fromarray(mask_eq).save(mask_path, optimize=True)
    return {"albedo": "world_albedo.jpg", "mask": "world_mask.png"}


def parse_bbox(raw: str) -> Tuple[float, float, float, float]:
    parts = [float(x.strip()) for x in raw.split(",")]
    if len(parts) != 4:
        raise ValueError(f"Expected lonMin,latMin,lonMax,latMax, got {raw}")
    return parts[0], parts[1], parts[2], parts[3]


def parse_center(raw: str) -> Tuple[float, float]:
    parts = [float(x.strip()) for x in raw.split(",")]
    if len(parts) != 2:
        raise ValueError(f"Expected lon,lat, got {raw}")
    return parts[0], parts[1]


def bbox_from_center(lon: float, lat: float, span_km: float) -> Tuple[float, float, float, float]:
    """Compute a square-ish lon/lat bounding box centered on (lon, lat) covering span_km."""
    half_lat = (span_km * 0.5) / 111.32
    cos_lat = max(0.2, math.cos(math.radians(lat)))
    half_lon = (span_km * 0.5) / (111.32 * cos_lat)
    lon_min = max(-179.5, lon - half_lon)
    lon_max = min(179.5, lon + half_lon)
    lat_min = max(-80.0, lat - half_lat)
    lat_max = min(80.0, lat + half_lat)
    return (round(lon_min, 4), round(lat_min, 4), round(lon_max, 4), round(lat_max, 4))


def auto_zoom_for_span(span_km: float) -> int:
    """Pick a balanced tile zoom so tile count stays reasonable (~16-64 tiles)."""
    if span_km <= 250:
        return 9
    if span_km <= 900:
        return 8
    if span_km <= 2200:
        return 7
    if span_km <= 4500:
        return 6
    return 5


def main() -> int:
    ap = argparse.ArgumentParser(description="Prepare DEM/satellite terrain assets for map-atlas.")
    ap.add_argument(
        "--out-dir",
        default=None,
        help="Output directory (e.g. public/terrain/hormuz). Defaults to public/terrain/<region> when --region is set.",
    )
    ap.add_argument(
        "--region",
        default=None,
        help="Region slug (e.g. hormuz, korea, malacca). Sets default --out-dir to public/terrain/<region>.",
    )
    ap.add_argument("--bbox", default=None, help="Fine region lonMin,latMin,lonMax,latMax")
    ap.add_argument(
        "--center",
        default=None,
        help="Shortcut: center lon,lat (e.g. 56.25,26.55). Auto-computes fine & wide bbox using --span-km.",
    )
    ap.add_argument(
        "--span-km",
        type=float,
        default=800.0,
        help="Fine region width/height in km when using --center (default 800).",
    )
    ap.add_argument(
        "--wide-scale",
        type=float,
        default=3.5,
        help="Wide region multiplier relative to --span-km when using --center (default 3.5).",
    )
    ap.add_argument("--no-wide", action="store_true", help="Disable auto wide-region generation when using --center.")
    ap.add_argument("--zoom", type=int, default=None, help="Tile zoom for fine region (auto when omitted)")
    ap.add_argument("--grid", type=int, default=512, help="Height grid width/height (default 512)")
    ap.add_argument("--tex", type=int, default=1536, help="Albedo texture width/height (default 1536)")
    ap.add_argument("--wide-bbox", default=None, help="Optional wide region lonMin,latMin,lonMax,latMax")
    ap.add_argument("--wide-zoom", type=int, default=None, help="Tile zoom for wide region (auto when omitted)")
    ap.add_argument("--wide-grid", type=int, default=256, help="Wide height grid size (default 256)")
    ap.add_argument("--wide-tex", type=int, default=1024, help="Wide albedo texture size (default 1024)")
    ap.add_argument("--with-world", action="store_true", help="Also build equirectangular world globe textures")
    ap.add_argument("--world-zoom", type=int, default=3, help="Zoom for world globe tiles (default 3)")
    ap.add_argument(
        "--cache-dir",
        default=os.path.join(".cache", "map-atlas-tiles"),
        help="Local tile cache directory (default .cache/map-atlas-tiles)",
    )
    args = ap.parse_args()

    out_dir = args.out_dir or (os.path.join("public", "terrain", args.region) if args.region else None)
    if not out_dir:
        ap.error("Provide either --out-dir or --region (e.g. --region hormuz).")

    if args.bbox:
        fine_bbox = parse_bbox(args.bbox)
        fine_zoom = args.zoom if args.zoom is not None else 8
        wide_bbox = parse_bbox(args.wide_bbox) if args.wide_bbox else None
        wide_zoom = args.wide_zoom if args.wide_zoom is not None else 5
    elif args.center:
        c_lon, c_lat = parse_center(args.center)
        fine_bbox = bbox_from_center(c_lon, c_lat, args.span_km)
        fine_zoom = args.zoom if args.zoom is not None else auto_zoom_for_span(args.span_km)
        if args.wide_bbox:
            wide_bbox = parse_bbox(args.wide_bbox)
            wide_zoom = args.wide_zoom if args.wide_zoom is not None else max(4, fine_zoom - 3)
        elif not args.no_wide:
            wide_span = args.span_km * args.wide_scale
            wide_bbox = bbox_from_center(c_lon, c_lat, wide_span)
            wide_zoom = args.wide_zoom if args.wide_zoom is not None else max(4, min(fine_zoom - 2, auto_zoom_for_span(wide_span)))
        else:
            wide_bbox = None
            wide_zoom = 5
        print(
            f"[auto] center=({c_lon}, {c_lat}) span={args.span_km}km -> fine_bbox={fine_bbox} (z{fine_zoom})"
            + (f", wide_bbox={wide_bbox} (z{wide_zoom})" if wide_bbox else ""),
            flush=True,
        )
    else:
        ap.error("Provide either --bbox lonMin,latMin,lonMax,latMax or --center lon,lat.")

    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(args.cache_dir, exist_ok=True)

    meta: Dict[str, object] = {
        "schemaVersion": 1,
        "credits": "DEM: AWS Terrain Tiles (Mapzen/GEBCO/SRTM) · Imagery: Sentinel-2 cloudless 2020 by EOX (CC BY 4.0)",
        "fine": process_region(
            "",
            fine_bbox,
            fine_zoom,
            args.grid,
            args.grid,
            args.tex,
            args.tex,
            out_dir,
            args.cache_dir,
        ),
    }

    if wide_bbox:
        meta["wide"] = process_region(
            "wide",
            wide_bbox,
            wide_zoom,
            args.wide_grid,
            args.wide_grid,
            args.wide_tex,
            args.wide_tex,
            out_dir,
            args.cache_dir,
        )

    if args.with_world:
        meta["world"] = process_world_globe(out_dir, args.cache_dir, z=args.world_zoom)

    meta_path = os.path.join(out_dir, "meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"Done! Wrote {meta_path}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())

