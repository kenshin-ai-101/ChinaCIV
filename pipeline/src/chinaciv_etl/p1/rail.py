"""
[INPUT]: 依赖 archive 的原件登记与写出，依赖 pyogrio（GDAL OSM 驱动 + 同目录 osmconf_rail.ini），
         依赖 lattice 的格心最近点距离
[OUTPUT]: 对外提供 SOURCE、STATION_BUFFER_M、render_seed(manifest, check)、load_stations()、load_lines()、hex_hsr_km(lattice)、hex_columns()、summary()/report()、LENS_SPECS（hsr_access）
[POS]: p1 高铁来源。Geofabrik 中国 OSM 年度快照（2026-01-01，1.4 GB）不入库，只登记 URL、日期、MD5/SHA-256；
       种子是从中抽出的高铁线（简化几何）与高铁客运站两张小表，由本模块逐字节重建。
       高铁线 = railway=rail 且 highspeed=yes 或 maxspeed≥200 km/h；高铁站 = railway=station/halt
       （剔除地铁、轻轨、有轨电车，剔除 train=no、public_transport=no、passenger=no 与货运站）距高铁线 ≤300 m。视角是格心到最近高铁站的直线距离，不是通行时间
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import gzip
import io
import os
import re
from pathlib import Path

import numpy as np

from .archive import SEED_ROOT, Original, csv_bytes, emit, ensure_original, gzip_bytes
from .lattice import HexLattice, to_albers_km

SOURCE = "osm_rail"
OSMCONF = Path(__file__).with_name("osmconf_rail.ini")
LINES = SEED_ROOT / SOURCE / "hsr_lines.csv.gz"
STATIONS = SEED_ROOT / SOURCE / "hsr_stations.csv"
HSR_MIN_SPEED = 200
STATION_BUFFER_M = 300.0
SIMPLIFY_M = 50.0
NON_RAIL_STATIONS = {"subway", "light_rail", "monorail", "tram", "funicular", "miniature"}


def _s(value) -> str:
    """pandas 读出的缺失标签可能是 None 或 NaN，统一成空串。"""
    return value if isinstance(value, str) else ""


def _speed_kmh(value: str | None) -> float | None:
    """OSM maxspeed：取首个数值；mph 换算为 km/h；无法解析为 None。"""
    if not value:
        return None
    m = re.search(r"(\d+(?:\.\d+)?)", value)
    if not m:
        return None
    v = float(m.group(1))
    return v * 1.609344 if "mph" in value else v


def _is_hsr(highspeed, maxspeed) -> bool:
    speed = _speed_kmh(_s(maxspeed))
    return _s(highspeed) == "yes" or (speed is not None and speed >= HSR_MIN_SPEED)


def _read(pbf: Path, layer: str, where: str):
    import pyogrio

    os.environ["OSM_CONFIG_FILE"] = str(OSMCONF)
    os.environ.setdefault("OSM_MAX_TMPFILE_SIZE", "4096")
    return pyogrio.read_dataframe(pbf, layer=layer, where=where)


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    import geopandas as gpd
    import pandas as pd

    from ..grid.hex_grid import CRS_CHINA

    pbf = ensure_original(Original(**manifest["originals"]["china_pbf"]))
    lines = _read(pbf, "lines", "railway IN ('rail', 'station', 'halt')")
    points = _read(pbf, "points", "railway IN ('station', 'halt')")
    lines = lines.sort_values("osm_id", kind="stable").reset_index(drop=True)

    rail = lines[(lines["railway"] == "rail")]
    hsr = rail[[_is_hsr(h, s) for h, s in zip(rail["highspeed"], rail["maxspeed"])]].copy()
    hsr_m = hsr.to_crs(CRS_CHINA)

    # 车站：点状车站 + 画成闭合 way 的车站形心（形心在 Albers 平面上求）
    area = lines[lines["railway"].isin(["station", "halt"])].to_crs(CRS_CHINA)
    area = area.assign(geometry=area.geometry.centroid, osm_type="way")
    pts = points.to_crs(CRS_CHINA).assign(osm_type="node")
    # GDAL 把标签里的冒号改成下划线：name:zh → name_zh，railway:traffic_mode → railway_traffic_mode
    cols = ["osm_id", "osm_type", "name", "name_zh", "railway", "station", "train", "public_transport", "passenger",
            "usage", "railway_traffic_mode", "geometry"]
    cand = gpd.GeoDataFrame(pd.concat([pts.reindex(columns=cols), area.reindex(columns=cols)], ignore_index=True),
                            crs=CRS_CHINA)
    passenger = ((cand["public_transport"] != "no") & (cand["passenger"] != "no")
                 & (cand["usage"] != "freight") & (cand["railway_traffic_mode"] != "freight"))
    cand = cand[~cand["station"].isin(NON_RAIL_STATIONS) & (cand["train"] != "no") & passenger].reset_index(drop=True)
    near = gpd.sjoin_nearest(cand, hsr_m[["geometry"]], how="inner", max_distance=STATION_BUFFER_M, distance_col="dist_m")
    near = near[~near.index.duplicated(keep="first")]
    near_wgs = near.to_crs("EPSG:4326")

    st_rows = sorted(
        ([r["osm_type"], str(r["osm_id"]), _s(r["name"]), _s(r["name_zh"]), r["railway"],
          f"{r.geometry.x:.6f}", f"{r.geometry.y:.6f}", f"{r['dist_m']:.1f}"] for _, r in near_wgs.iterrows()),
        key=lambda row: (row[0], int(row[1])))
    out = {STATIONS.name: emit(STATIONS, csv_bytes(
        ["osm_type", "osm_id", "name", "name_zh", "railway", "lon", "lat", "dist_to_hsr_m"], st_rows), check)}

    simp = hsr_m.assign(geometry=hsr_m.geometry.simplify(SIMPLIFY_M)).to_crs("EPSG:4326")
    line_rows = []
    for _, r in simp.iterrows():
        coords = ";".join(f"{x:.5f} {y:.5f}" for x, y in r.geometry.coords)
        line_rows.append([str(r["osm_id"]), _s(r["name"]), _s(r["maxspeed"]), _s(r["highspeed"]),
                          _s(r["usage"]), _s(r["service"]), coords])
    line_rows.sort(key=lambda row: int(row[0]))
    out[LINES.name] = emit(LINES, gzip_bytes(csv_bytes(
        ["osm_id", "name", "maxspeed", "highspeed", "usage", "service", "coords"], line_rows)), check)
    return out


def load_stations() -> list[dict]:
    with STATIONS.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def load_lines() -> list[dict]:
    return list(csv.DictReader(io.StringIO(gzip.decompress(LINES.read_bytes()).decode("utf-8"))))


def hex_hsr_km(lattice: HexLattice) -> np.ndarray:
    st = load_stations()
    x, y = to_albers_km([float(s["lon"]) for s in st], [float(s["lat"]) for s in st])
    d, _ = lattice.nearest_km(x, y)
    return d


def summary() -> dict:
    """高铁站数（同名且 3 km 内的多个节点算一站）与高铁线长度（双线各算一条，约为线路里程的两倍）。"""
    st = load_stations()
    x, y = to_albers_km([float(s["lon"]) for s in st], [float(s["lat"]) for s in st])
    distinct = 0
    by_name: dict[str, list[int]] = {}
    for i, s in enumerate(st):
        by_name.setdefault(s["name"], []).append(i)
    for idx in by_name.values():
        left = list(idx)
        while left:
            i = left.pop(0)
            distinct += 1
            left = [j for j in left if np.hypot(x[j] - x[i], y[j] - y[i]) > 3.0]
    km = 0.0
    for line in load_lines():
        pts = [tuple(map(float, p.split())) for p in line["coords"].split(";")]
        lx, ly = to_albers_km([p[0] for p in pts], [p[1] for p in pts])
        km += float(np.hypot(np.diff(lx), np.diff(ly)).sum())
    return {"stations": len(st), "stations_distinct": distinct,
            "stations_node": sum(s["osm_type"] == "node" for s in st),
            "stations_way": sum(s["osm_type"] == "way" for s in st),
            "hsr_ways": len(load_lines()), "hsr_way_km": round(km)}


def hex_columns(hex_df, lattice) -> dict:
    return {"hsr_km": np.round(hex_hsr_km(lattice), 2)}


def report() -> dict:
    return summary()


CATEGORY = "transport"
USED_FOR = "最近高铁站距离视角"
LENS_SPECS = [
    ("hsr_access", "hsr_km", "最近高铁站距离", "Distance to HSR Station", "knowledge", "km（直线）", "km", "hsr", "bad",
     f"格心到最近高铁客运站的直线距离，不是通行时间。高铁站取 OSM 中距 highspeed=yes 或 maxspeed≥{HSR_MIN_SPEED} km/h 线路 ≤{STATION_BUFFER_M:.0f} m 的车站（2026-01-01 快照）。分布极偏（中位 139 km，西部超过 1,000 km），色带取对数 5—1,000 km。",
     "log", (5.0, 1000.0)),
]
