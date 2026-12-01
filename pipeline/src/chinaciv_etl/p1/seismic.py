"""
[INPUT]: 依赖 archive 的原件登记、确定性 gzip 与写出，依赖 lattice 的格心邻域计数
[OUTPUT]: 对外提供 SOURCE、RADIUS_KM、MIN_MAG、PERIOD、render_seed(manifest, check)、load_events()、hex_seismic(lattice)、hex_columns()、LENS_SPECS（seismic_risk）
[POS]: p1 地震来源。USGS FDSN 目录会持续修订，五段查询的原始 CSV 以下载当日为准、gzip 后原样入库（sources/），
       events.csv.gz 种子从中逐字节重建：只留 type=earthquake（剔除罗布泊核试验等爆炸），按 id 去重、按时间排序
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import gzip
import io

import numpy as np

from .archive import SEED_ROOT, Original, csv_bytes, emit, ensure_original, gzip_bytes
from .lattice import HexLattice, to_albers_km

SOURCE = "usgs_eq"
RADIUS_KM = 50.0
MIN_MAG = 4.5
PERIOD = ("1920-01-01", "2026-01-01")  # 含 1920-01-01，不含 2026-01-01，即 1920—2025 年
HEADER = ["time", "latitude", "longitude", "depth", "mag", "magType", "id"]
EVENTS = SEED_ROOT / SOURCE / "events.csv.gz"


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    out, events = {}, {}
    for key, spec in sorted(manifest["originals"].items()):
        orig = Original(**spec)
        archived = SEED_ROOT / SOURCE / "sources" / (orig.path.name + ".gz")
        if orig.path.exists() or not archived.exists():
            raw = ensure_original(orig).read_bytes()
            out["sources/" + archived.name] = emit(archived, gzip_bytes(raw), check)
        else:  # 原件已无法从上游取回同一版本，用入库的 gzip 归档核对哈希
            raw = gzip.decompress(archived.read_bytes())
            import hashlib
            if hashlib.sha256(raw).hexdigest() != orig.sha256:
                raise ValueError(f"Archived USGS response corrupt: {archived}")
            out["sources/" + archived.name] = emit(archived, archived.read_bytes(), check)
        for row in csv.DictReader(io.StringIO(raw.decode("utf-8"))):
            if row["type"] == "earthquake" and float(row["mag"]) >= MIN_MAG and PERIOD[0] <= row["time"] < PERIOD[1]:
                events[row["id"]] = [row[k] for k in HEADER]
    rows = sorted(events.values(), key=lambda r: (r[0], r[6]))
    out[EVENTS.name] = emit(EVENTS, gzip_bytes(csv_bytes(HEADER, rows)), check)
    return out


def load_events() -> list[dict]:
    return list(csv.DictReader(io.StringIO(gzip.decompress(EVENTS.read_bytes()).decode("utf-8"))))


def hex_seismic(lattice: HexLattice) -> np.ndarray:
    """每格格心 50 km 内 1920—2025 年 M≥4.5 震中数。0 是真实观测（无记录），不是缺测。"""
    ev = load_events()
    x, y = to_albers_km([float(e["longitude"]) for e in ev], [float(e["latitude"]) for e in ev])
    return lattice.count_within(x, y, RADIUS_KM).astype(np.float64)


def hex_columns(hex_df, lattice) -> dict:
    return {"seismic_m45_50km": hex_seismic(lattice).astype(np.int64)}


CATEGORY = "hazards"
USED_FOR = "地震频次视角"
LENS_SPECS = [
    ("seismic_risk", "seismic_m45_50km", "地震频次（M≥4.5）", "Earthquakes M4.5+ (1920–2025)", "hazards", "次", "int",
     "seismic", "bad",
     f"USGS 目录 1920—2025 年 M≥{MIN_MAG} 地震中，震中距格心 {RADIUS_KM:.0f} km 内的次数（不是烈度）。早年目录不完整。对数色带 1—50 次，0 次与 1 次同为最浅色。",
     "log", (1.0, 50.0)),
]
