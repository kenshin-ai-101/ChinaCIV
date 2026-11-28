"""Resilient parallel downloader for Terra Sinica (坤舆九州志) Milestone 1 open public datasets."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import from_bounds

from .manifest import SOURCES_M1, DataSourceSpec, SourceFile

PIPELINE_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PIPELINE_ROOT / "data_raw"
MANIFEST_OUT = RAW_DIR / "_download_manifest.json"

# China bounding box in WGS84 for windowed raster clipping (covers all 34 provinces + Hainan/Taiwan)
CHINA_BBOX_WGS84 = (72.0, 17.0, 136.5, 54.5)  # (west, south, east, north)

EARTHENV_BASE = "https://data.earthenv.org/consensus_landcover/with_DISCover"
ETOPO2022_60S_URL = "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download_one(source: DataSourceSpec, sf: SourceFile, force: bool = False) -> dict:
    dest = RAW_DIR / sf.rel_path
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 100 and not force:
        return {
            "source_id": source.id,
            "rel_path": sf.rel_path,
            "url": sf.url,
            "status": "cached",
            "sha256": sha256_file(dest),
            "bytes": dest.stat().st_size,
            "optional": sf.optional,
        }

    tmp = dest.with_suffix(dest.suffix + ".part")
    cmd = [
        "curl",
        "-sSL",
        "--fail",
        "--retry", "3",
        "--retry-delay", "2",
        "--connect-timeout", "20",
        "--max-time", "300",
        "-A", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) TerraSinica-Research/1.0",
        "-o", str(tmp),
        sf.url,
    ]
    t0 = time.time()
    proc = subprocess.run(cmd, capture_output=True, text=True)
    dt = round(time.time() - t0, 2)

    if proc.returncode != 0 or not tmp.exists() or tmp.stat().st_size < 50:
        if tmp.exists():
            tmp.unlink(missing_ok=True)
        return {
            "source_id": source.id,
            "rel_path": sf.rel_path,
            "url": sf.url,
            "status": "failed",
            "error": (proc.stderr or f"exit {proc.returncode}").strip()[:240],
            "elapsed_s": dt,
            "optional": sf.optional,
        }

    head = tmp.read_bytes()[:256].lstrip()
    if head.startswith((b"<!DOCTYPE html", b"<html", b"<HTML")) and not sf.rel_path.endswith(".html"):
        tmp.unlink(missing_ok=True)
        return {
            "source_id": source.id,
            "rel_path": sf.rel_path,
            "url": sf.url,
            "status": "failed",
            "error": "Received HTML page instead of data file",
            "elapsed_s": dt,
            "optional": sf.optional,
        }

    tmp.replace(dest)
    return {
        "source_id": source.id,
        "rel_path": sf.rel_path,
        "url": sf.url,
        "status": "downloaded",
        "bytes": dest.stat().st_size,
        "sha256": sha256_file(dest),
        "elapsed_s": dt,
        "optional": sf.optional,
    }


def fetch_etopo2022_china(force: bool = False) -> dict:
    """Fetch China bounding-box subset of NOAA ETOPO 2022 60-arcsec (~1.8 km) surface elevation GeoTIFF via HTTP range reads."""
    dest = RAW_DIR / "etopo/etopo2022_china_60s.tif"
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 500_000 and not force:
        return {
            "source_id": "etopo_copernicus_dem",
            "rel_path": "etopo/etopo2022_china_60s.tif",
            "url": ETOPO2022_60S_URL,
            "status": "cached",
            "sha256": sha256_file(dest),
            "bytes": dest.stat().st_size,
            "optional": False,
        }

    t0 = time.time()
    west, south, east, north = CHINA_BBOX_WGS84
    env_opts = {
        "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
        "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
        "GDAL_HTTP_TIMEOUT": "90",
        "GDAL_HTTP_MAX_RETRY": "3",
    }
    print("[fetch_all] Fetching NOAA ETOPO 2022 60s (~1.8 km) China elevation subset via HTTP range read...", flush=True)
    with rasterio.Env(**env_opts):
        with rasterio.open(f"/vsicurl/{ETOPO2022_60S_URL}") as src:
            win = from_bounds(west, south, east, north, src.transform).round_offsets().round_lengths()
            arr = src.read(1, window=win).astype(np.float32)
            tfm = src.window_transform(win)
            crs = src.crs

    tmp = dest.with_suffix(".tif.part")
    with rasterio.open(
        tmp,
        "w",
        driver="GTiff",
        height=arr.shape[0],
        width=arr.shape[1],
        count=1,
        dtype="float32",
        crs=crs,
        transform=tfm,
        compress="deflate",
        tiled=True,
    ) as dst:
        dst.write(arr, 1)
    tmp.replace(dest)
    dt = round(time.time() - t0, 2)
    print(f"  [etopo2022] Saved China 60s elevation GeoTIFF ({arr.shape[1]}x{arr.shape[0]} px, {dest.stat().st_size / 1e6:.2f} MB) in {dt}s", flush=True)
    return {
        "source_id": "etopo_copernicus_dem",
        "rel_path": "etopo/etopo2022_china_60s.tif",
        "url": ETOPO2022_60S_URL,
        "status": "downloaded",
        "bytes": dest.stat().st_size,
        "sha256": sha256_file(dest),
        "elapsed_s": dt,
        "optional": False,
    }


def fetch_earthenv_china_landcover(force: bool = False) -> dict:
    """Fetch China bounding-box subset of all 12 EarthEnv 1-km Consensus Land Cover classes via HTTP range reads."""
    dest = RAW_DIR / "landcover/china_landcover_1km.tif"
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1_000_000 and not force:
        return {
            "source_id": "earthenv_landcover",
            "rel_path": "landcover/china_landcover_1km.tif",
            "url": f"{EARTHENV_BASE}/consensus_full_class_1..12.tif",
            "status": "cached",
            "sha256": sha256_file(dest),
            "bytes": dest.stat().st_size,
            "optional": False,
        }

    t0 = time.time()
    west, south, east, north = CHINA_BBOX_WGS84
    env_opts = {
        "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
        "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
        "GDAL_HTTP_TIMEOUT": "60",
        "GDAL_HTTP_MAX_RETRY": "3",
    }

    def read_class(cls_idx: int) -> tuple[int, np.ndarray, object, object]:
        url = f"/vsicurl/{EARTHENV_BASE}/consensus_full_class_{cls_idx}.tif"
        with rasterio.Env(**env_opts):
            with rasterio.open(url) as src:
                win = from_bounds(west, south, east, north, src.transform).round_offsets().round_lengths()
                arr = src.read(1, window=win)
                tfm = src.window_transform(win)
                crs = src.crs
                return cls_idx, arr, tfm, crs

    print("[fetch_all] Fetching EarthEnv 1-km Consensus Land Cover (12 classes, China bbox via HTTP range reads)...", flush=True)
    bands: dict[int, np.ndarray] = {}
    out_tfm = None
    out_crs = None

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {pool.submit(read_class, c): c for c in range(1, 13)}
        for fut in as_completed(futs):
            c_idx, arr, tfm, crs = fut.result()
            bands[c_idx] = arr.astype(np.uint8)
            if out_tfm is None:
                out_tfm = tfm
                out_crs = crs
            print(f"  [landcover] class {c_idx:2d}/12 fetched ({arr.shape[1]}x{arr.shape[0]} px)", flush=True)

    stack = np.stack([bands[c] for c in range(1, 13)], axis=0)
    tmp = dest.with_suffix(".tif.part")
    with rasterio.open(
        tmp,
        "w",
        driver="GTiff",
        height=stack.shape[1],
        width=stack.shape[2],
        count=12,
        dtype="uint8",
        crs=out_crs,
        transform=out_tfm,
        compress="deflate",
        tiled=True,
    ) as dst:
        dst.write(stack)
    tmp.replace(dest)
    dt = round(time.time() - t0, 2)
    print(f"  [landcover] Saved 12-band China 1-km land cover GeoTIFF ({dest.stat().st_size / 1e6:.2f} MB) in {dt}s", flush=True)
    return {
        "source_id": "earthenv_landcover",
        "rel_path": "landcover/china_landcover_1km.tif",
        "url": f"{EARTHENV_BASE}/consensus_full_class_1..12.tif",
        "status": "downloaded",
        "bytes": dest.stat().st_size,
        "sha256": sha256_file(dest),
        "elapsed_s": dt,
        "optional": False,
    }


def fetch_all(only_ids: set[str] | None = None, max_workers: int = 8, force: bool = False) -> list[dict]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    jobs: list[tuple[DataSourceSpec, SourceFile]] = []
    for src in SOURCES_M1:
        if only_ids and src.id not in only_ids:
            continue
        for sf in src.files:
            jobs.append((src, sf))

    print(f"[fetch_all] Starting download of {len(jobs)} files across {len(SOURCES_M1)} M1 sources (workers={max_workers})...", flush=True)
    results: list[dict] = []
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futs = {pool.submit(download_one, s, sf, force): (s.id, sf.rel_path) for s, sf in jobs}
        done = 0
        for fut in as_completed(futs):
            done += 1
            res = fut.result()
            results.append(res)
            tag = res["status"].upper()
            sz = f"{res.get('bytes', 0) / 1e6:.2f}MB" if "bytes" in res else res.get("error", "")
            print(f"  [{done:3d}/{len(jobs)}] {tag:10s} {res['source_id']:24s} {res['rel_path']} ({sz})", flush=True)

    if not only_ids or "etopo_copernicus_dem" in only_ids:
        try:
            results.append(fetch_etopo2022_china(force=force))
        except Exception as exc:
            results.append({
                "source_id": "etopo_copernicus_dem",
                "rel_path": "etopo/etopo2022_china_60s.tif",
                "url": ETOPO2022_60S_URL,
                "status": "failed",
                "error": str(exc)[:240],
                "optional": False,
            })

    if not only_ids or "earthenv_landcover" in only_ids:
        try:
            results.append(fetch_earthenv_china_landcover(force=force))
        except Exception as exc:
            results.append({
                "source_id": "earthenv_landcover",
                "rel_path": "landcover/china_landcover_1km.tif",
                "url": EARTHENV_BASE,
                "status": "failed",
                "error": str(exc)[:240],
                "optional": False,
            })

    required_fails = [r for r in results if r["status"] == "failed" and not r["optional"]]
    optional_fails = [r for r in results if r["status"] == "failed" and r["optional"]]
    print(f"\n[fetch_all] Summary: {len(results) - len(required_fails) - len(optional_fails)}/{len(results)} files OK | {len(required_fails)} required failures | {len(optional_fails)} optional failures")
    if required_fails:
        print("REQUIRED FAILURES:")
        for r in required_fails:
            print(f"  - [{r['source_id']}] {r['rel_path']}: {r['error']} | {r['url']}")

    MANIFEST_OUT.write_text(
        json.dumps(
            {
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "milestone": "M1",
                "total_sources": len(SOURCES_M1),
                "results": sorted(results, key=lambda x: (x["source_id"], x["rel_path"])),
            },
            indent=2,
            ensure_ascii=False,
        )
    )
    return results


if __name__ == "__main__":
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    res = fetch_all(only_ids=only)
    if any(r["status"] == "failed" and not r["optional"] for r in res):
        sys.exit(1)
