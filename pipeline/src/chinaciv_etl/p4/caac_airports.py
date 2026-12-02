"""
[INPUT]: 依赖 data_seed/p4/caac_airports/originals/ 的 CAAC 2025 吞吐量 Excel、枢纽分航线 Excel、OurAirports 中国子集，
         依赖 p1.lattice 的 assign_provinces/map_xy/to_albers_km 与 p1.archive 的 csv_bytes/emit
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、load_hub_routes()、products(boundary)、frontend_layer()、LENS_SPECS（空）
[POS]: P4 民航枢纽来源。从中国民用航空局《2025 年全国民用运输机场生产统计公报》官方 Excel 逐字节重建 268 座在航机场全量种子，
       旅客合计 1,529,045,687 人次、货邮 21,864,226.6 吨与官方合计精确一致，供地图机场点位、商贸顾问与国内民航廊道锚点使用
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
import polars as pl
from pypinyin import lazy_pinyin

from ..fetch_all import sha256_file
from ..p1.archive import csv_bytes, emit
from ..p1.lattice import assign_provinces, map_xy, to_albers_km
from . import SEED_ROOT, original

SOURCE = "caac_airports"
SEED_DIR = SEED_ROOT / SOURCE
SEED = SEED_DIR / "airports_2025.csv"
HUB_SEED = SEED_DIR / "hub_routes_2025.csv"

HEADER = [
    "rank_pax", "name_zh", "iata", "ident", "name_en",
    "lat", "lon", "pax_2025", "pax_yoy_pct",
    "cargo_2025_t", "cargo_yoy_pct", "movements_2025", "movements_yoy_pct",
    "intl_pax_2025", "hk_mo_tw_pax_2025",
]
HUB_HEADER = [
    "name_zh", "pax_total", "pax_domestic", "pax_hk_mo_tw", "pax_intl",
    "cargo_total_t", "cargo_domestic_t", "cargo_hk_mo_tw_t", "cargo_intl_t",
    "mov_total", "mov_domestic", "mov_hk_mo_tw", "mov_intl",
]

# Sansha Yongxing Island civil anchor (same coordinate as SCS_ARCHIPELAGOS in provinces_seed.py)
SANSHA_YONGXING = ("YXG", "ZJYX", "Sansha Yongxing Airport", 16.835, 112.338)


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _py(zh: str) -> str:
    return _norm("".join(lazy_pinyin(zh)))


def _read_xlsx_sheet1(path: Path) -> list[dict[str, str | None]]:
    ns = {"a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path) as zf:
        sst = [
            "".join(t.text or "" for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t"))
            for si in ET.fromstring(zf.read("xl/sharedStrings.xml")).findall("a:si", ns)
        ]
        sh = ET.fromstring(zf.read("xl/worksheets/sheet1.xml"))
        rows: list[dict[str, str | None]] = []
        for row in sh.findall(".//a:sheetData/a:row", ns):
            rv: dict[str, str | None] = {}
            for c in row.findall("a:c", ns):
                ref = re.match(r"([A-Z]+)", c.attrib["r"]).group(1)
                v = c.find("a:v", ns)
                rv[ref] = sst[int(v.text)] if c.attrib.get("t") == "s" and v is not None else (v.text if v is not None else None)
            rows.append(rv)
    return rows


def _opt_int_str(v: str | None) -> str:
    if v is None or v == "":
        return ""
    return str(int(round(float(v))))


def _opt_f1(v: str | None) -> str:
    if v is None or v == "":
        return ""
    return f"{float(v):.1f}"


def _parse_hub_routes(path: Path) -> tuple[list[list[str]], dict[str, tuple[int, int]]]:
    raw = _read_xlsx_sheet1(path)
    rows: list[list[str]] = []
    by_name: dict[str, tuple[int, int]] = {}
    for r in raw[5:]:
        nm = (r.get("A") or "").strip()
        if not nm or nm.startswith("注") or nm == "枢纽机场合计":
            continue
        pax_intl = int(round(float(r["E"]))) if r.get("E") else 0
        pax_hmt = int(round(float(r["D"]))) if r.get("D") else 0
        by_name[nm] = (pax_intl, pax_hmt)
        rows.append([
            nm,
            _opt_int_str(r.get("B")), _opt_int_str(r.get("C")), _opt_int_str(r.get("D")), _opt_int_str(r.get("E")),
            _opt_f1(r.get("F")), _opt_f1(r.get("G")), _opt_f1(r.get("H")), _opt_f1(r.get("I")),
            _opt_int_str(r.get("J")), _opt_int_str(r.get("K")), _opt_int_str(r.get("L")), _opt_int_str(r.get("M")),
        ])
    rows.sort(key=lambda x: (-int(x[1] or "0"), x[0]))
    return rows, by_name


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rank_path = original(SOURCE, manifest, "caac_2025_airport_ranking_xlsx")
    hub_path = original(SOURCE, manifest, "caac_2025_hub_routes_xlsx")
    oa_path = original(SOURCE, manifest, "ourairports_china")
    original(SOURCE, manifest, "caac_2025_communique_html")

    hub_rows, hub_by_name = _parse_hub_routes(hub_path)

    with oa_path.open(encoding="utf-8") as f:
        oa_all = list(csv.DictReader(f))
    oa_cn = [r for r in oa_all if r["iso_country"] == "CN" and r["iata_code"]]
    oa_by_iata = {r["iata_code"]: r for r in oa_cn}
    oa_by_ident = {r["ident"]: r for r in oa_all if r["iso_country"] == "CN"}
    oa_idx = [(r, _norm(r["name"]), _norm(r["municipality"]), r["keywords"]) for r in oa_cn]
    overrides: dict[str, str] = manifest.get("overrides", {})

    raw_rows = _read_xlsx_sheet1(rank_path)
    total_row = raw_rows[4]
    if (total_row.get("A") or "").strip() != "合计":
        raise ValueError(f"Expected 合计 row at index 4, got {total_row.get('A')}")
    nat_pax = int(round(float(total_row["C"])))
    nat_cargo = float(total_row["G"])
    nat_mov = int(round(float(total_row["K"])))

    out_rows: list[list[str]] = []
    sum_pax, sum_cargo, sum_mov = 0, 0.0, 0
    for r in raw_rows[5:]:
        nm = (r.get("A") or "").strip()
        if not nm or nm.startswith("注"):
            continue
        pax = int(round(float(r["C"]))) if r.get("C") else 0
        cargo = float(r["G"]) if r.get("G") else 0.0
        mov = int(round(float(r["K"]))) if r.get("K") else 0
        sum_pax += pax
        sum_cargo += cargo
        sum_mov += mov

        if nm == "三沙/永兴":
            iata, ident, en, lat, lon = SANSHA_YONGXING
        else:
            hit = None
            ov = overrides.get(nm)
            if ov:
                hit = oa_by_ident.get(ov) or oa_by_iata.get(ov)
            if hit is None:
                parts = nm.split("/")
                city_zh, sub_zh = parts[0], parts[1] if len(parts) > 1 else parts[0]
                p_city, p_sub = _py(city_zh), _py(sub_zh)
                cands = [x[0] for x in oa_idx if (p_sub and p_sub in x[1]) and (p_city in x[1] or p_city in x[2])]
                if not cands and len(p_sub) >= 4:
                    cands = [x[0] for x in oa_idx if p_sub in x[1]]
                if not cands and len(sub_zh) >= 2:
                    cands = [x[0] for x in oa_idx if sub_zh in x[3]]
                if not cands and len(p_city) >= 4:
                    c2 = [x[0] for x in oa_idx if p_city in x[1] or p_city == x[2]]
                    if len(c2) == 1:
                        cands = c2
                if len(cands) != 1:
                    raise ValueError(f"Airport coord match failed for '{nm}': {len(cands)} candidates")
                hit = cands[0]
            iata, ident, en = hit["iata_code"], hit["ident"], hit["name"]
            lat, lon = float(hit["latitude_deg"]), float(hit["longitude_deg"])

        intl_pax, hmt_pax = hub_by_name.get(nm, (None, None))
        out_rows.append([
            _opt_int_str(r.get("B")), nm, iata, ident, en,
            f"{lat:.5f}", f"{lon:.5f}",
            str(pax), _opt_f1(r.get("E")),
            f"{cargo:.1f}", _opt_f1(r.get("I")),
            str(mov), _opt_f1(r.get("M")),
            "" if intl_pax is None else str(intl_pax),
            "" if hmt_pax is None else str(hmt_pax),
        ])

    if sum_pax != nat_pax:
        raise ValueError(f"CAAC 2025 pax sum {sum_pax} != official 合计 {nat_pax}")
    if abs(sum_cargo - nat_cargo) > 1.0:
        raise ValueError(f"CAAC 2025 cargo sum {sum_cargo:.2f} != official 合计 {nat_cargo:.2f}")
    if sum_mov != nat_mov:
        raise ValueError(f"CAAC 2025 movements sum {sum_mov} != official 合计 {nat_mov}")

    out_rows.sort(key=lambda x: (-int(x[7]), int(x[0] or "999"), x[1]))
    orig_digests = {
        manifest["originals"][k]["file"]: sha256_file(original(SOURCE, manifest, k))
        for k in sorted(manifest["originals"])
    }
    return {
        SEED.name: emit(SEED, csv_bytes(HEADER, out_rows), check),
        HUB_SEED.name: emit(HUB_SEED, csv_bytes(HUB_HEADER, hub_rows), check),
        **orig_digests,
    }


def load() -> pl.DataFrame:
    return pl.read_csv(
        SEED,
        schema_overrides={
            "rank_pax": pl.Int64, "lat": pl.Float64, "lon": pl.Float64,
            "pax_2025": pl.Int64, "pax_yoy_pct": pl.Float64,
            "cargo_2025_t": pl.Float64, "cargo_yoy_pct": pl.Float64,
            "movements_2025": pl.Int64, "movements_yoy_pct": pl.Float64,
            "intl_pax_2025": pl.Int64, "hk_mo_tw_pax_2025": pl.Int64,
        },
        null_values=[""],
    )


def products(boundary) -> tuple[dict[str, pl.DataFrame], dict]:
    df = load()
    prov = assign_provinces(df["lon"], df["lat"], boundary)
    # Sansha Yongxing (Hainan 460000)
    prov = ["460000" if nm == "三沙/永兴" else p for nm, p in zip(df["name_zh"], prov)]
    tbl = df.with_columns(pl.Series("prov_adcode", prov, dtype=pl.String)).sort(["pax_2025", "name_zh"], descending=[True, False])
    report = {
        "airports": tbl.height,
        "pax_2025_total": int(tbl["pax_2025"].sum()),
        "cargo_2025_total_t": round(float(tbl["cargo_2025_t"].sum()), 1),
        "movements_2025_total": int(tbl["movements_2025"].sum()),
        "over_10m_count": int(tbl.filter(pl.col("pax_2025") >= 10_000_000).height),
        "unassigned_province": int(tbl.filter(pl.col("prov_adcode").is_null()).height),
    }
    return {"airports": tbl}, report


def frontend_layer(airports_df: pl.DataFrame, insets: dict) -> dict:
    """Compact airports layer for layers.json."""
    x, y = to_albers_km(airports_df["lon"], airports_df["lat"])
    pts = []
    for i, r in enumerate(airports_df.iter_rows(named=True)):
        mx, my = map_xy(float(x[i]), float(y[i]), 1 if float(r["lat"]) < 17.8 else 0, insets)
        pts.append([
            round(float(mx), 1),
            round(float(my), 1),
            int(r["pax_2025"]),
            round(float(r["cargo_2025_t"]), 1),
            int(r["movements_2025"]),
            int(r["rank_pax"] or 999),
            r["name_zh"],
            r["iata"],
            r["prov_adcode"] or "",
            None if r["intl_pax_2025"] is None else int(r["intl_pax_2025"]),
            None if r["pax_yoy_pct"] is None else round(float(r["pax_yoy_pct"]), 1),
        ])
    return {
        "vintage": "2025",
        "total_pax": int(airports_df["pax_2025"].sum()),
        "total_cargo_t": round(float(airports_df["cargo_2025_t"].sum()), 1),
        "over_10m": int(airports_df.filter(pl.col("pax_2025") >= 10_000_000).height),
        "note_zh": "中国民用航空局《2025 年全国民用运输机场生产统计公报》（内地 268 座在航运输机场，全年旅客 15.29 亿人次、货邮 2,186.4 万吨）。",
        "note_en": "CAAC 2025 Civil Airport Statistical Communique (268 operating mainland airports, 1.529B pax, 21.86M t cargo).",
        "pts": pts,
    }


CATEGORY = "transport"
USED_FOR = "2025 年 268 座民用运输机场点位、千万级枢纽分级、商贸顾问机场排行与民航干线锚点"
LENS_SPECS: list = []
