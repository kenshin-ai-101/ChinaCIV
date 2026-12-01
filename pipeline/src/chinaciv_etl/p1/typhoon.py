"""
[INPUT]: 依赖 archive 的原件登记、确定性 gzip 与写出，依赖 lattice 的格心邻域计数
[OUTPUT]: 对外提供 SOURCE、RADIUS_KM、SEASONS、MIN_CMA_CAT、render_seed(manifest, check)、load_points()、densified_track()、hex_typhoon(lattice)、hex_columns()、LENS_SPECS（typhoon_freq）
[POS]: p1 台风来源。IBTrACS v04r01 西北太平洋 CSV（115 MB，NCEI 每日原地更新）不入库，只登记下载日、URL 与哈希；
       种子 cma_track.csv.gz 是其中中国气象局（CMA）最佳路径的逐点抽取，由本模块从原件逐字节重建。
       强度按 CMA 等级：2 热带风暴、3 强热带风暴、4 台风、5 强台风、6 超强台风；9 变性温带气旋不计
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import gzip
import io
from datetime import datetime

import numpy as np

from .archive import SEED_ROOT, Original, csv_bytes, emit, ensure_original, gzip_bytes
from .lattice import HexLattice, to_albers_km

SOURCE = "ibtracs"
RADIUS_KM = 200.0
SEASONS = (1950, 2025)
MIN_CMA_CAT = 2
STEP_KM = 5.0          # 相邻定位点之间按 ≤5 km 加密，避免 6 小时间隔（约 100–200 km）跳过格心
MAX_GAP_HOURS = 12     # 定位缺口超过 12 小时的段不连线
HEADER = ["SID", "SEASON", "NAME", "ISO_TIME", "CMA_LAT", "CMA_LON", "CMA_CAT", "CMA_WIND", "CMA_PRES"]
POINTS = SEED_ROOT / SOURCE / "cma_track.csv.gz"


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    path = ensure_original(Original(**manifest["originals"]["wp_csv"]))
    rows = []
    with path.open(encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        next(reader)  # 第二行是单位
        for r in reader:
            if r["TRACK_TYPE"] != "main" or not r["CMA_LAT"].strip():
                continue
            if not SEASONS[0] <= int(r["SEASON"]) <= SEASONS[1]:
                continue
            rows.append([r[k].strip() for k in HEADER])
    rows.sort(key=lambda r: (r[0], r[3]))
    return {POINTS.name: emit(POINTS, gzip_bytes(csv_bytes(HEADER, rows)), check)}


def load_points() -> list[dict]:
    return list(csv.DictReader(io.StringIO(gzip.decompress(POINTS.read_bytes()).decode("utf-8"))))


def densified_track() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """热带风暴及以上强度的路径段加密点：(x_km, y_km, 风暴序号)。段两端都须达到热带风暴。"""
    pts = [p for p in load_points() if SEASONS[0] <= int(p["SEASON"]) <= SEASONS[1]]
    storms = {sid: i for i, sid in enumerate(sorted({p["SID"] for p in pts}))}
    lon = np.array([float(p["CMA_LON"]) for p in pts])
    lat = np.array([float(p["CMA_LAT"]) for p in pts])
    x, y = to_albers_km(lon, lat)
    xs, ys, gs = [], [], []
    for i, p in enumerate(pts):
        strong = MIN_CMA_CAT <= int(p["CMA_CAT"] or 0) <= 6
        if not strong:
            continue
        xs.append([x[i]]); ys.append([y[i]]); gs.append([storms[p["SID"]]])
        if i + 1 < len(pts) and pts[i + 1]["SID"] == p["SID"] and MIN_CMA_CAT <= int(pts[i + 1]["CMA_CAT"] or 0) <= 6:
            t0 = datetime.fromisoformat(p["ISO_TIME"])
            t1 = datetime.fromisoformat(pts[i + 1]["ISO_TIME"])
            if (t1 - t0).total_seconds() > MAX_GAP_HOURS * 3600:
                continue
            n = int(np.ceil(np.hypot(x[i + 1] - x[i], y[i + 1] - y[i]) / STEP_KM))
            if n > 1:
                t = np.arange(1, n) / n
                xs.append(x[i] + (x[i + 1] - x[i]) * t)
                ys.append(y[i] + (y[i + 1] - y[i]) * t)
                gs.append(np.full(n - 1, storms[p["SID"]]))
    return np.concatenate(xs), np.concatenate(ys), np.concatenate(gs)


def hex_typhoon(lattice: HexLattice) -> np.ndarray:
    """每格 1950—2025 年中心经过格心 200 km 内、当时达热带风暴及以上的不同台风个数。0 是真实观测。"""
    x, y, g = densified_track()
    return lattice.count_within(x, y, RADIUS_KM, groups=g).astype(np.float64)


def hex_columns(hex_df, lattice) -> dict:
    storms = hex_typhoon(lattice)
    years = SEASONS[1] - SEASONS[0] + 1
    return {"typhoon_storms_200km": storms.astype(np.int64), "typhoon_per_year": np.round(storms / years, 3)}


CATEGORY = "hazards"
USED_FOR = "台风影响频次视角"
LENS_SPECS = [
    ("typhoon_freq", "typhoon_per_year", "台风影响频次", "Typhoon Exposure (1950–2025)", "hazards", "个 / 年", "dec2",
     "typhoon", "bad",
     f"中国气象局最佳路径 1950—2025 年，中心经过格心 {RADIUS_KM:.0f} km 内且当时达热带风暴及以上的台风，年均个数。0 为该期间无记录。色带 0—2 个/年线性。",
     "linear", (0.0, 2.0)),
]
