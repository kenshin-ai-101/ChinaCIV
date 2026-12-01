"""
[INPUT]: 依赖 archive 的原件登记与写出，依赖 pyogrio（GDAL OSM 驱动 + 同目录 osmconf_rail.ini）读线与站，
         依赖 pyosmium 读线路关系成员，
         依赖 lattice 的格心最近点距离
[OUTPUT]: 对外提供 SOURCE、STATION_BUFFER_M、hsr_relation_stations()、render_seed(manifest, check)、load_stations()、load_lines()、hex_hsr_km(lattice)、hex_columns()、summary()/report()、LENS_SPECS（hsr_access）
[POS]: p1 高铁来源。Geofabrik 中国 OSM 年度快照（2026-01-01，1.4 GB）不入库，只登记 URL、日期、MD5/SHA-256；
       种子是从中抽出的高铁线（简化几何）与高铁客运站两张小表，由本模块逐字节重建。
       高铁线 = railway=rail 且 highspeed=yes（不含只有 maxspeed≥200 的提速普速线）；车站含点、闭合 way 与多边形；高铁站 = 客运 railway=station/halt
       距高铁线 ≤300 m、名称不以「场」结尾，且属于高铁线路关系成员或离高铁线不比离普速正线远，同名 3 km 内合为一站；
       每步计数写入 hsr_station_funnel.json；规则无法表达的漏判站由清单 station_overrides 逐站声明并说明理由。视角是格心到最近高铁站的直线距离，不是通行时间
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
FUNNEL = SEED_ROOT / SOURCE / "hsr_station_funnel.json"
HSR_RELATION = re.compile(r"高速|高铁|客专|客运专线|城际")
MERGE_KM = 3.0
HSR_MIN_SPEED = 200
STATION_BUFFER_M = 300.0
SIMPLIFY_M = 50.0
NON_RAIL_STATIONS = {"subway", "light_rail", "monorail", "tram", "funicular", "miniature", "subway;monorail"}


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
    """高铁线：highspeed=yes（含站内咽喉区限速 80—160 的段）。只有 maxspeed≥200 而无 highspeed 标签的多为提速普速线，不计。"""
    return _s(highspeed) == "yes"


def _is_hsr_loose(highspeed, maxspeed) -> bool:
    """P1 首版口径（highspeed=yes 或 maxspeed≥200），只用于漏斗核对。"""
    speed = _speed_kmh(_s(maxspeed))
    return _s(highspeed) == "yes" or (speed is not None and speed >= HSR_MIN_SPEED)


def hsr_relation_stations(pbf: Path) -> set[str]:  # 元素键：n<id> 或 w<id>
    """名称含 高速/高铁/客专/客运专线/城际 的 route=railway 线路关系中的节点成员（车站）。
    GDAL OSM 驱动不暴露关系成员，这里用 pyosmium 只扫关系，约 15 秒。"""
    import osmium

    found: set[str] = set()

    class Handler(osmium.SimpleHandler):
        def relation(self, r):
            tags = r.tags
            if tags.get("type") == "route" and tags.get("route") == "railway" and HSR_RELATION.search(tags.get("name", "")):
                found.update(f"{m.type}{m.ref}" for m in r.members if m.type in ("n", "w"))

    Handler().apply_file(str(pbf))
    return found


def _read(pbf: Path, layer: str, where: str):
    import pyogrio

    os.environ["OSM_CONFIG_FILE"] = str(OSMCONF)
    os.environ.setdefault("OSM_MAX_TMPFILE_SIZE", "4096")
    return pyogrio.read_dataframe(pbf, layer=layer, where=where)


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    import json

    import geopandas as gpd
    import pandas as pd

    from ..grid.hex_grid import CRS_CHINA

    pbf = ensure_original(Original(**manifest["originals"]["china_pbf"]))
    lines = _read(pbf, "lines", "railway IN ('rail', 'station', 'halt')")
    points = _read(pbf, "points", "railway IN ('station', 'halt')")
    # 带 building 等标签的闭合车站 way（北京西、香港西九龙、台北等）被 GDAL 归入 multipolygons 层
    polys = _read(pbf, "multipolygons", "railway IN ('station', 'halt')")
    lines = lines.sort_values("osm_id", kind="stable").reset_index(drop=True)
    in_relation = hsr_relation_stations(pbf)

    rail = lines[lines["railway"] == "rail"].to_crs(CRS_CHINA)
    strict = np.array([_is_hsr(h, s) for h, s in zip(rail["highspeed"], rail["maxspeed"])])
    loose = np.array([_is_hsr_loose(h, s) for h, s in zip(rail["highspeed"], rail["maxspeed"])])
    hsr_m = rail[strict]
    loose_m = rail[loose]
    conv_main = rail[~loose & rail["service"].isna().to_numpy()]  # 普速正线（无 service 标签）

    # 车站：点状车站 + 画成闭合 way 的车站形心（形心在 Albers 平面上求）
    area = lines[lines["railway"].isin(["station", "halt"])].to_crs(CRS_CHINA)
    area = area.assign(geometry=area.geometry.centroid, osm_type="way")
    pts = points.to_crs(CRS_CHINA).assign(osm_type="node")
    polys = polys.to_crs(CRS_CHINA)
    polys = polys.assign(osm_id=polys["osm_way_id"].fillna(polys["osm_id"]),
                         osm_type=["way" if pd.notna(w) else "relation" for w in polys["osm_way_id"]],
                         geometry=polys.geometry.centroid)
    # GDAL 把标签里的冒号改成下划线：name:zh → name_zh，railway:traffic_mode → railway_traffic_mode
    cols = ["osm_id", "osm_type", "name", "name_zh", "railway", "station", "train", "public_transport", "passenger",
            "usage", "railway_traffic_mode", "geometry"]
    cand = gpd.GeoDataFrame(pd.concat([pts.reindex(columns=cols), area.reindex(columns=cols), polys.reindex(columns=cols)],
                                      ignore_index=True), crs=CRS_CHINA)
    passenger = ((cand["public_transport"] != "no") & (cand["passenger"] != "no")
                 & (cand["usage"] != "freight") & (cand["railway_traffic_mode"] != "freight"))
    cand = cand[~cand["station"].isin(NON_RAIL_STATIONS) & (cand["train"] != "no") & passenger]
    cand = cand.drop_duplicates(["osm_type", "osm_id"]).sort_values(["osm_type", "osm_id"], kind="stable").reset_index(drop=True)

    def nearest(lines_m, col):
        j = gpd.sjoin_nearest(cand[["geometry"]], lines_m[["geometry"]], how="left", distance_col=col)
        return j[~j.index.duplicated(keep="first")][col].to_numpy()

    cand["dist_loose"] = nearest(loose_m, "d")
    cand["dist_m"] = nearest(hsr_m, "d")
    cand["dist_conv"] = nearest(conv_main, "d")
    cand["in_relation"] = [f"{t[0]}{i}" in in_relation for t, i in zip(cand["osm_type"], cand["osm_id"])]
    names = cand["name"].map(_s)

    # ---- 漏斗：每一步都记数，写进 hsr_station_funnel.json ----
    funnel = {}
    step = cand["dist_loose"] <= STATION_BUFFER_M
    funnel["1_near_loose_hsr_records"] = int(step.sum())
    step &= cand["dist_m"] <= STATION_BUFFER_M
    funnel["2_near_highspeed_yes_records"] = int(step.sum())
    step &= ~names.str.endswith("场")
    funnel["3_without_yards"] = int(step.sum())
    step &= cand["in_relation"] | (cand["dist_m"] <= cand["dist_conv"])  # 合建站多为高铁线路关系成员
    funnel["4_hsr_side_or_relation_member"] = int(step.sum())
    # 清单逐站声明的漏判站（OSM 标注缺陷，规则放宽会引入大量误判，理由见 manifest.station_overrides）
    keys = pd.Series([f"{t[0]}{i}" for t, i in zip(cand["osm_type"], cand["osm_id"])], index=cand.index)
    overrides = {o["osm"]: o["name"] for o in manifest.get("station_overrides", [])}
    hit = keys.isin(overrides) & ~step
    if set(keys[keys.isin(overrides)]) != set(overrides):
        raise ValueError(f"Station overrides not found among passenger stations: {set(overrides) - set(keys)}")
    step |= hit
    funnel["4b_manifest_overrides_added"] = int(hit.sum())
    kept = cand[step].copy()

    # 同名且 3 km 内的多个记录合为一站，保留离高铁线最近的一条
    kept = kept.sort_values(["dist_m", "osm_type", "osm_id"], kind="stable")
    chosen = []
    for _, group in kept.groupby(names[step], sort=True):
        left = list(group.itertuples())
        while left:
            head = left.pop(0)
            chosen.append(head.Index)
            if _s(head.name):  # 无名记录各自成站，不合并
                left = [r for r in left if head.geometry.distance(r.geometry) > MERGE_KM * 1000.0]
    final = kept.loc[sorted(chosen)]
    funnel["5_stations_after_same_name_merge"] = int(len(final))
    funnel["in_relation"] = int(final["in_relation"].sum())

    final_wgs = final.to_crs("EPSG:4326")
    st_rows = sorted(
        ([r["osm_type"], str(r["osm_id"]), _s(r["name"]), _s(r["name_zh"]), r["railway"],
          f"{r.geometry.x:.6f}", f"{r.geometry.y:.6f}", f"{r['dist_m']:.1f}", "1" if r["in_relation"] else "0"]
         for _, r in final_wgs.iterrows()),
        key=lambda row: (row[0], int(row[1])))
    out = {STATIONS.name: emit(STATIONS, csv_bytes(
        ["osm_type", "osm_id", "name", "name_zh", "railway", "lon", "lat", "dist_to_hsr_m", "in_hsr_relation"],
        st_rows), check)}
    out[FUNNEL.name] = emit(FUNNEL, (json.dumps(funnel, indent=2, ensure_ascii=False) + "\n").encode("utf-8"), check)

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
    """高铁站漏斗（种子生成时记录）与高铁线长度（上下行各画一条时约为线路里程的两倍）。"""
    import json

    st = load_stations()
    km = 0.0
    for line in load_lines():
        pts = [tuple(map(float, p.split())) for p in line["coords"].split(";")]
        lx, ly = to_albers_km([p[0] for p in pts], [p[1] for p in pts])
        km += float(np.hypot(np.diff(lx), np.diff(ly)).sum())
    return {"stations": len(st), "funnel": json.loads(FUNNEL.read_bytes()),
            "stations_node": sum(s["osm_type"] == "node" for s in st),
            "stations_way": sum(s["osm_type"] == "way" for s in st),
            "hsr_ways": len(load_lines()), "hsr_way_km": round(km)}


NOT_COVERED_PROVINCES = ("710000",)  # Geofabrik 中国分区不含台湾（台湾是单独分区），距离无从计算，留空


def hex_columns(hex_df, lattice) -> dict:
    km = np.round(hex_hsr_km(lattice), 2)
    km[hex_df["prov_adcode"].is_in(NOT_COVERED_PROVINCES).to_numpy()] = np.nan
    return {"hsr_km": km}


def report() -> dict:
    return summary()


CATEGORY = "transport"
USED_FOR = "最近高铁站距离视角"
LENS_SPECS = [
    ("hsr_access", "hsr_km", "最近高铁站距离", "Distance to HSR Station", "knowledge", "km（直线）", "km", "hsr", "bad",
     f"格心到最近高铁客运站的直线距离，不是通行时间。高铁站取 OSM（2026-01-01 快照）中距 highspeed=yes 线路 ≤{STATION_BUFFER_M:.0f} m、属于高铁线路关系或位于高铁一侧的客运站，与国铁「超 1,300 座」口径可对照。台湾不在 OSM 中国分区内，留空。分布极偏，色带取对数 5—1,000 km。",
     "log", (5.0, 1000.0)),
]
