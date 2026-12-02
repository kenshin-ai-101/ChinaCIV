"""
[INPUT]: 依赖 data_seed/p1/osm_rail/hsr_lines.csv.gz（P1 归档 OSM 高铁线原件）、
         data_products/p1/mines.parquet 与 mine_provinces.parquet（P1 USGS MRDS 矿产产物），
         依赖 p1.lattice 的 to_albers_km / map_xy 与 shapely.ops.linemerge
[OUTPUT]: 对外提供 build_hsr_lines_polylines()、build_mines_layer()、build_prov_resource_badges()
[POS]: P4 既有底图深化层：把 P1 已归档的高铁线与矿产点位/分省资源组加工为前端 layers.json 的紧凑矢量与省资源徽章，
       零新增外部依赖，完全确定性排序以保证双次重建字节一致
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import gzip
from pathlib import Path

import numpy as np
import polars as pl
from shapely.geometry import LineString, MultiLineString
from shapely.ops import linemerge

from ..p1.lattice import map_xy, to_albers_km

MINE_GROUP_META: list[tuple[str, str, str, str, str]] = [
    # (code, zh, en, short_icon, color)
    ("ferrous", "黑色金属", "Ferrous (Fe/Mn/Ti)", "Fe", "#8B95A5"),
    ("copper", "铜", "Copper (Cu)", "Cu", "#D47A42"),
    ("lead_zinc", "铅锌", "Lead & Zinc", "Pb", "#6C88A8"),
    ("precious", "金银", "Gold & Silver", "Au", "#E8C048"),
    ("aluminum", "铝土", "Bauxite / Al", "Al", "#C98D72"),
    ("w_sn_mo_sb", "钨锡钼锑", "W / Sn / Mo / Sb", "W", "#9A7BC9"),
    ("ni_co", "镍钴", "Nickel & Cobalt", "Ni", "#4FB8B0"),
    ("pgm", "铂族", "Platinum Group", "Pt", "#C8D4E0"),
    ("rare", "稀土与稀有", "Rare Earth / Li", "RE", "#E05B88"),
    ("energy", "能源矿产", "Coal / U / Oil", "C", "#525866"),
    ("chemical", "化工非金属", "Chemical / Salt", "P", "#6E9A3C"),
    ("other", "其他非金属", "Other Non-Metal", "Si", "#A89878"),
    ("unspecified", "未注明", "Unspecified", "·", "#6B6860"),
]
GROUP_INDEX = {row[0]: i for i, row in enumerate(MINE_GROUP_META)}


def build_hsr_lines_polylines(pipeline_root: Path, simplify_km: float = 2.8, min_len_km: float = 12.0) -> list[list[list[float]]]:
    """Build compact, merged, simplified China Albers HSR line polylines from archived P1 OSM hsr_lines.csv.gz.

    Filters out yard/siding/crossover service tracks and merges contiguous mainlines via shapely.linemerge
    on 0.5-km quantized grid endpoints so the 80,943 raw OSM ways collapse into ~500–900 clean national lines.
    """
    gz_path = pipeline_root / "data_seed/p1/osm_rail/hsr_lines.csv.gz"
    if not gz_path.exists():
        return []

    raw_lons: list[float] = []
    raw_lats: list[float] = []
    seg_slices: list[tuple[int, int]] = []

    with gzip.open(gz_path, "rt", encoding="utf-8", newline="") as f:
        rd = csv.DictReader(f)
        for r in rd:
            # Keep passenger mainlines / highspeed tracks, drop depot sidings/spurs/crossovers
            if (r.get("service") or "").strip():
                continue
            usage = (r.get("usage") or "").strip()
            hs = (r.get("highspeed") or "").strip()
            if usage not in ("main", "") and hs != "yes":
                continue
            coords_s = r.get("coords") or ""
            pts = coords_s.split(";")
            if len(pts) < 2:
                continue
            start = len(raw_lons)
            for pt in pts:
                parts = pt.split()
                if len(parts) == 2:
                    raw_lons.append(float(parts[0]))
                    raw_lats.append(float(parts[1]))
            if len(raw_lons) - start >= 2:
                seg_slices.append((start, len(raw_lons)))

    if not seg_slices:
        return []

    # Project all vertices in one vectorized pyproj call
    lons_arr = np.array(raw_lons, dtype=np.float64)
    lats_arr = np.array(raw_lats, dtype=np.float64)
    xk, yk = to_albers_km(lons_arr, lats_arr)

    # Quantize to 0.5 km so double-track parallel ways snap cleanly before linemerge & dedup
    xq = np.round(xk * 2.0) * 0.5
    yq = np.round(yk * 2.0) * 0.5

    seen_edges: set[tuple[tuple[float, float], tuple[float, float]]] = set()
    lines: list[LineString] = []
    for s, e in seg_slices:
        # Collapse consecutive identical quantized vertices & deduplicate double-track edges
        pts_q: list[tuple[float, float]] = []
        for idx in range(s, e):
            p = (float(xq[idx]), float(yq[idx]))
            if not pts_q or p != pts_q[-1]:
                pts_q.append(p)
        if len(pts_q) < 2:
            continue
        # Drop exact duplicate segments (twin tracks of the same HSR line)
        kept: list[tuple[float, float]] = [pts_q[0]]
        for a, b in zip(pts_q[:-1], pts_q[1:]):
            edge = (a, b) if a <= b else (b, a)
            if edge in seen_edges:
                if len(kept) >= 2:
                    lines.append(LineString(kept))
                kept = [b]
            else:
                seen_edges.add(edge)
                kept.append(b)
        if len(kept) >= 2:
            lines.append(LineString(kept))

    if not lines:
        return []

    merged = linemerge(lines)
    geoms = list(merged.geoms) if isinstance(merged, MultiLineString) else [merged]

    out: list[list[list[float]]] = []
    for g in geoms:
        if g.length < min_len_km:
            continue
        simp = g.simplify(simplify_km, preserve_topology=False)
        coords = [[round(float(x), 1), round(float(y), 1)] for x, y in simp.coords]
        if len(coords) >= 2:
            out.append(coords)

    # Deterministic sort by start coordinate & length
    out.sort(key=lambda seg: (seg[0][0], seg[0][1], seg[-1][0], seg[-1][1], len(seg)))
    return out


def build_mines_layer(pipeline_root: Path, insets: dict) -> dict | None:
    """Export all 1,092 USGS MRDS deposits as a compact point layer for layers.json."""
    mp = pipeline_root / "data_products/p1/mines.parquet"
    if not mp.exists():
        return None
    df = pl.read_parquet(mp).sort(pl.col("dep_id").cast(pl.Int64))
    x, y = to_albers_km(df["longitude"], df["latitude"])
    pts = []
    for i, r in enumerate(df.iter_rows(named=True)):
        mx, my = map_xy(float(x[i]), float(y[i]), 1 if float(r["latitude"]) < 17.8 else 0, insets)
        gidx = GROUP_INDEX.get(r["group"], GROUP_INDEX["other"])
        pts.append([
            round(float(mx), 1),
            round(float(my), 1),
            gidx,
            r["site_name"] or "",
            r["primary_commodity"] or "",
            r["prov_adcode"] or "",
        ])
    return {
        "count": len(pts),
        "groups": [
            {"code": code, "zh": zh, "en": en, "sym": sym, "color": color}
            for code, zh, en, sym, color in MINE_GROUP_META
        ],
        "note_zh": "USGS MRDS 矿产资源数据系统（中国与台湾 1,092 条历史收录记录，2011 年停更；仅代表历史入库矿点分布，不代表当前储量或产量）。",
        "note_en": "USGS MRDS mineral deposits (1,092 historical records across China & Taiwan, last updated 2011; not current reserves).",
        "pts": pts,
    }


def build_prov_resource_badges(pipeline_root: Path, states_out: list[dict]) -> list[dict]:
    """Top 3 mineral resource groups per province (excl. unspecified) anchored at province centroids."""
    mp = pipeline_root / "data_products/p1/mine_provinces.parquet"
    if not mp.exists():
        return []
    df = pl.read_parquet(mp).filter(pl.col("group") != "unspecified").sort(
        ["prov_adcode", "deposits", "group"], descending=[False, True, False]
    )
    by_prov: dict[str, list[dict]] = {}
    for r in df.iter_rows(named=True):
        pad = r["prov_adcode"]
        lst = by_prov.setdefault(pad, [])
        if len(lst) < 3:
            gidx = GROUP_INDEX.get(r["group"], GROUP_INDEX["other"])
            code, zh, en, sym, color = MINE_GROUP_META[gidx]
            lst.append({"code": code, "zh": zh, "en": en, "sym": sym, "color": color, "count": int(r["deposits"])})

    badges = []
    for st in sorted(states_out, key=lambda s: s["fips"]):
        items = by_prov.get(st["fips"])
        if not items:
            continue
        badges.append({
            "fips": st["fips"],
            "abbr": st["abbr"],
            "x": st["x"],
            "y": st["y"],
            "total": sum(x["count"] for x in items),
            "items": items,
        })
    return badges
