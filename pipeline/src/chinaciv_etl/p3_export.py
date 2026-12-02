"""
P3 前端骨架移植的确定性数据汇总与导出层。

[INPUT]: 依赖 M1 格网 (hex_df) 与 lens_arrays、M2 县域交叉表与增速 (data_products/m2)、
         P1 电厂/矿产/高铁站 (data_products/p1、data_seed/p1/osm_rail)、
         P2 七普省级结构、2024—2025 省级宏观经济与 R&D (nbs_provincial_2025)、2021–2023 地市 GDP、2022 官方分省装机 (data_seed/p2)
[OUTPUT]: 对外提供 enrich_states()、enrich_cities()、build_counties_payload()、enrich_nation_summary()
[POS]: 被 build_all.py 调用，把已入库且核对过的 M2/P1/P2 真实数据汇总到 states.json、cities.json、
       meta.json 与 counties.json，支撑顶栏弹窗、9 位内阁顾问、省综合页、县域探索器与双城/双省 PK；
       缺测严格保留 None，零合成造假，排序固定以保证两次重建字节一致
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path

import numpy as np
import polars as pl
import pyproj

from .grid.hex_grid import CRS_CHINA, UNIFIED_MUNICIPALITIES
from .p1.lattice import HexLattice
from .p2.provincial_2025 import sample_2025_benchmark
from .provinces_seed import PROVINCE_BY_ADCODE

_T_CHINA = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)

FUEL_ORDER = ("Coal", "Hydro", "Wind", "Solar", "Gas", "Nuclear", "Oil", "Geothermal")
FUEL_META = {
    "Coal": ("煤电", "Coal", "#7c6f64"),
    "Hydro": ("水电", "Hydro", "#2f7896"),
    "Wind": ("风电", "Wind", "#4fb8b0"),
    "Solar": ("光伏", "Solar", "#e8b048"),
    "Gas": ("气电", "Gas", "#c97a4a"),
    "Nuclear": ("核电", "Nuclear", "#a466c4"),
    "Oil": ("油电", "Oil", "#524a46"),
    "Geothermal": ("地热", "Geothermal", "#c85050"),
}


def _opt_float(val: str | float | int | None, digits: int | None = None) -> float | None:
    if val is None or val == "":
        return None
    f = float(val)
    if not math.isfinite(f):
        return None
    return round(f, digits) if digits is not None else f


def _opt_int(val: str | float | int | None) -> int | None:
    f = _opt_float(val)
    return int(round(f)) if f is not None else None


def _arr_stat(arr: list[float | None] | None, hids: list[int], mode: str, digits: int = 2) -> float | None:
    if not arr or not hids:
        return None
    vals = [arr[h] for h in hids if 0 <= h < len(arr) and arr[h] is not None and math.isfinite(arr[h])]
    if not vals:
        return None
    a = np.array(vals, dtype=np.float64)
    if mode == "mean":
        res = float(np.mean(a))
    elif mode == "median":
        res = float(np.median(a))
    elif mode == "max":
        res = float(np.max(a))
    elif mode == "min":
        res = float(np.min(a))
    else:
        raise ValueError(mode)
    return round(res, digits)


def _locate_points_to_hex(lons: np.ndarray, lats: np.ndarray, lattice: HexLattice) -> np.ndarray:
    """Locate WGS84 (lon, lat) points to native M1 hex_id (-1 if outside)."""
    if len(lons) == 0:
        return np.empty(0, dtype=np.int64)
    return lattice.locate(lons, lats)


def _read_csv_dicts(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _load_hsr_hex_counts(pipeline_root: Path, hex_df: pl.DataFrame) -> tuple[dict[str, int], dict[int, int], int]:
    """Map archived OSM HSR stations to province adcode and hex_id."""
    hsr_csv = pipeline_root / "data_seed/p1/osm_rail/hsr_stations.csv"
    rows = _read_csv_dicts(hsr_csv)
    if not rows:
        return {}, {}, 0
    lattice = HexLattice(hex_df)
    lons = np.array([float(r["lon"]) for r in rows], dtype=np.float64)
    lats = np.array([float(r["lat"]) for r in rows], dtype=np.float64)
    hids = _locate_points_to_hex(lons, lats, lattice)
    prov_arr = hex_df["prov_adcode"].to_list()
    by_prov: dict[str, int] = {}
    by_hex: dict[int, int] = {}
    for h in hids:
        hi = int(h)
        if hi < 0:
            continue
        by_hex[hi] = by_hex.get(hi, 0) + 1
        pad = prov_arr[hi]
        by_prov[pad] = by_prov.get(pad, 0) + 1
    return by_prov, by_hex, len(rows)


def _load_power_by_prov_and_hex(
    pipeline_root: Path, hex_df: pl.DataFrame
) -> tuple[dict[str, dict[str, float]], dict[str, int], dict[int, tuple[float, int]], list[dict]]:
    """Aggregate WRI v1.3.0 plants by province (incl. HK/MO/TW), by hex, and top plants list."""
    p_path = pipeline_root / "data_products/p1/power_plants.parquet"
    if not p_path.exists():
        return {}, {}, {}, []
    df = pl.read_parquet(p_path)
    # Deterministic sort by gppd_idnr before any floating-point accumulation
    df = df.sort("gppd_idnr")
    by_prov_fuel: dict[str, dict[str, float]] = {}
    by_prov_cnt: dict[str, int] = {}

    for r in df.iter_rows(named=True):
        pad = r["prov_adcode"]
        fuel = r["primary_fuel"]
        mw = float(r["capacity_mw"] or 0.0)
        if pad:
            fm = by_prov_fuel.setdefault(pad, {})
            fm[fuel] = fm.get(fuel, 0.0) + mw
            by_prov_cnt[pad] = by_prov_cnt.get(pad, 0) + 1

    # Round cleanly
    for pad, fm in by_prov_fuel.items():
        for k in list(fm.keys()):
            fm[k] = round(fm[k], 1)

    lattice = HexLattice(hex_df)
    lons = df["longitude"].to_numpy().astype(np.float64)
    lats = df["latitude"].to_numpy().astype(np.float64)
    mws = df["capacity_mw"].to_numpy().astype(np.float64)
    hids = _locate_points_to_hex(lons, lats, lattice)
    by_hex: dict[int, list[float]] = {}
    for hi, mw in zip(hids, mws):
        h = int(hi)
        if h < 0:
            continue
        acc = by_hex.get(h)
        if acc is None:
            by_hex[h] = [float(mw), 1.0]
        else:
            acc[0] += float(mw)
            acc[1] += 1.0
    by_hex_tuple = {h: (round(v[0], 1), int(v[1])) for h, v in by_hex.items()}

    # Top 30 largest WRI power stations for Energy & Mega-Projects advisors
    top_df = df.sort(["capacity_mw", "gppd_idnr"], descending=[True, False]).head(30)
    top_lons = top_df["longitude"].to_numpy().astype(np.float64)
    top_lats = top_df["latitude"].to_numpy().astype(np.float64)
    xm, ym = _T_CHINA.transform(top_lons, top_lats)
    top_plants: list[dict] = []
    for idx, r in enumerate(top_df.iter_rows(named=True)):
        pad = r["prov_adcode"] or ""
        pseed = PROVINCE_BY_ADCODE.get(pad)
        top_plants.append({
            "id": r["gppd_idnr"],
            "name": r["name"],
            "fuel": r["primary_fuel"],
            "fuel_zh": r["fuel_zh"],
            "mw": round(float(r["capacity_mw"]), 1),
            "prov": pad,
            "prov_abbr": pseed.abbr if pseed else "",
            "year": int(r["commissioning_year"]) if r["commissioning_year"] is not None and math.isfinite(float(r["commissioning_year"])) else None,
            "x": round(float(xm[idx]) / 1000.0, 1),
            "y": round(float(ym[idx]) / 1000.0, 1),
        })

    return by_prov_fuel, by_prov_cnt, by_hex_tuple, top_plants


def enrich_states(
    states_out: list[dict],
    hex_df: pl.DataFrame,
    lens_arrays: dict[str, list[float | None]],
    pipeline_root: Path,
    grid_digest: str,
) -> dict:
    """Enrich 34 provinces in-place with verified M2/P1/P2 metrics. Returns shared lookups."""
    prov_arr = hex_df["prov_adcode"].to_list()
    prov_hexes: dict[str, list[int]] = {}
    for i, pad in enumerate(prov_arr):
        prov_hexes.setdefault(pad, []).append(i)

    # 1. M2 provincial 2010->2020 controls
    m2_cov_path = pipeline_root / "data_products/m2/coverage.json"
    pop_controls: dict[str, dict] = {}
    if m2_cov_path.exists():
        m2_cov = json.loads(m2_cov_path.read_text(encoding="utf-8"))
        if m2_cov.get("grid_input_digest") == grid_digest:
            pop_controls = m2_cov.get("pop_growth", {}).get("population_controls", {})

    # 2. P2 census7 provincial structure (31 mainland)
    struct_by_prov = {
        r["prov_adcode"]: r
        for r in _read_csv_dicts(pipeline_root / "data_seed/p2/nbs_census7_structure/province_structure.csv")
        if r.get("prov_adcode") and r["prov_adcode"] != "000000"
    }

    # 3. P2 2024-2025 provincial macro (2025 R&D, 2024 income/fiscal/3-sector GDP/pop)
    macro_by_prov = {
        r["prov_adcode"]: r
        for r in _read_csv_dicts(pipeline_root / "data_seed/p2/nbs_provincial_2025/province_macro_2025.csv")
        if r.get("prov_adcode") and r.get("is_mainland") == "1"
    }

    # 4. P2 official 2022 provincial power capacity (8 provinces with full/partial)
    off_pow_by_prov = {
        r["prov_adcode"]: r
        for r in _read_csv_dicts(pipeline_root / "data_seed/p2/official_power_capacity_2022/province_capacity_2022.csv")
        if r.get("prov_adcode") and r.get("status") in ("full", "partial")
    }

    # 6. P1 WRI power & MRDS mines & OSM HSR stations
    power_by_prov_fuel, power_by_prov_cnt, power_by_hex, top_plants = _load_power_by_prov_and_hex(pipeline_root, hex_df)
    hsr_by_prov, hsr_by_hex, hsr_total = _load_hsr_hex_counts(pipeline_root, hex_df)

    mines_by_prov: dict[str, dict[str, int]] = {}
    mines_cnt_by_prov: dict[str, int] = {}
    mines_total = 0
    mp_path = pipeline_root / "data_products/p1/mine_provinces.parquet"
    if mp_path.exists():
        mdf = pl.read_parquet(mp_path).sort(["prov_adcode", "deposits", "group_zh"], descending=[False, True, False])
        for r in mdf.iter_rows(named=True):
            pad = r["prov_adcode"]
            if not pad:
                continue
            d = int(r["deposits"])
            mines_by_prov.setdefault(pad, {})[r["group_zh"]] = d
            mines_cnt_by_prov[pad] = mines_cnt_by_prov.get(pad, 0) + d
            mines_total += d

    for st in states_out:
        pad = st["fips"]
        hids = prov_hexes.get(pad, [])
        ctrl = pop_controls.get(pad[:2])
        sr = struct_by_prov.get(pad)
        ec = macro_by_prov.get(pad)
        op = off_pow_by_prov.get(pad)

        pop_2020 = _opt_int(sr["residents"]) if sr else None
        pop_2010 = int(ctrl["residents_2010"]) if ctrl else None
        pop_growth_pct = round(float(ctrl["total_growth"]), 4) if ctrl else None

        aging_65 = urbanization = sex_ratio = college_pct = age_0_14_pct = age_15_64_pct = None
        college_pop = None
        edu_breakdown = None
        if sr and pop_2020:
            aging_65 = round(int(sr["age_65p"]) / pop_2020, 4)
            age_0_14_pct = round(int(sr["age_0_14"]) / pop_2020, 4)
            age_15_64_pct = round(int(sr["age_15_64"]) / pop_2020, 4)
            urbanization = round((int(sr["city"]) + int(sr["town"])) / pop_2020, 4)
            sex_ratio = round(int(sr["male"]) / max(1, int(sr["female"])) * 100.0, 2)
            ec_c, ec_b, ec_m, ec_d = (
                int(sr["edu_college"]),
                int(sr["edu_bachelor"]),
                int(sr["edu_master"]),
                int(sr["edu_doctor"]),
            )
            college_pop = ec_c + ec_b + ec_m + ec_d
            college_pct = round(college_pop / pop_2020, 4)
            edu_breakdown = {"college": ec_c, "bachelor": ec_b, "master": ec_m, "doctor": ec_d}

        pop_2024 = _opt_int(float(ec["pop_2024_wan"]) * 1e4) if (ec and ec.get("pop_2024_wan")) else None
        income_cny = _opt_int(ec["income_2024_cny"]) if ec else None
        fiscal_yi = _opt_float(ec["fiscal_2024_yi"], 2) if ec else None
        fiscal_per_cap = int(round((fiscal_yi * 1e8) / pop_2024)) if (fiscal_yi is not None and pop_2024) else None
        rd_yi = _opt_float(ec["rd_2025_yi"], 1) if ec else None
        rd_intensity = round(float(ec["rd_intensity_2025_pct"]) / 100.0, 4) if (ec and ec.get("rd_intensity_2025_pct")) else None

        gdp_2024_yi = _opt_float(ec["gdp_2024_yi"], 1) if ec else None
        primary_yi = _opt_float(ec["primary_2024_yi"], 1) if ec else None
        secondary_yi = _opt_float(ec["secondary_2024_yi"], 1) if ec else None
        tertiary_yi = _opt_float(ec["tertiary_2024_yi"], 1) if ec else None

        pf = power_by_prov_fuel.get(pad, {})
        power_mw_by_fuel = {k: pf[k] for k in FUEL_ORDER if pf.get(k, 0) > 0}
        for k in sorted(pf.keys()):
            if k not in power_mw_by_fuel and pf[k] > 0:
                power_mw_by_fuel[k] = pf[k]
        power_total_mw = round(sum(power_mw_by_fuel.values()), 1)

        official_power_2022 = None
        if op:
            official_power_2022 = {
                "status": op["status"],
                "total_mw": _opt_float(op["total_mw"], 1),
                "clean_share": _opt_float(op["clean_share"], 4),
                "basis": op["basis"],
            }

        st.update({
            "pop_2024": pop_2024,
            "pop_2020": pop_2020,
            "pop_2010": pop_2010,
            "pop_growth_pct": pop_growth_pct,
            "aging_65": aging_65,
            "age_0_14_pct": age_0_14_pct,
            "age_15_64_pct": age_15_64_pct,
            "urbanization": urbanization,
            "sex_ratio": sex_ratio,
            "college_pct": college_pct,
            "college_pop": college_pop,
            "edu_breakdown": edu_breakdown,
            "income_cny": income_cny,
            "fiscal_yi": fiscal_yi,
            "fiscal_per_cap": fiscal_per_cap,
            "rd_yi": rd_yi,
            "rd_intensity": rd_intensity,
            "gdp_2024_yi": gdp_2024_yi,
            "primary_yi": primary_yi,
            "secondary_yi": secondary_yi,
            "tertiary_yi": tertiary_yi,
            "power_mw_by_fuel": power_mw_by_fuel,
            "power_total_mw": power_total_mw,
            "power_plants_count": power_by_prov_cnt.get(pad, 0),
            "official_power_2022": official_power_2022,
            "mines_by_group": mines_by_prov.get(pad, {}),
            "mines_count": mines_cnt_by_prov.get(pad, 0),
            # 台湾不在 Geofabrik 中国分区内，高铁站数留空
            "hsr_stations": None if pad == "710000" else hsr_by_prov.get(pad, 0),
            "precip_mm": _arr_stat(lens_arrays.get("precip"), hids, "mean", 1),
            "temp_c": _arr_stat(lens_arrays.get("temp_mean"), hids, "mean", 1),
            "pm25": _arr_stat(lens_arrays.get("pm25"), hids, "mean", 1),
            "seismic_max": _arr_stat(lens_arrays.get("seismic_risk"), hids, "max", 0),
            "seismic_mean": _arr_stat(lens_arrays.get("seismic_risk"), hids, "mean", 1),
            "typhoon_max": _arr_stat(lens_arrays.get("typhoon_freq"), hids, "max", 2),
            "typhoon_mean": _arr_stat(lens_arrays.get("typhoon_freq"), hids, "mean", 2),
            "hsr_km_median": None if pad == "710000" else _arr_stat(lens_arrays.get("hsr_access"), hids, "median", 1),
            "yields": {
                "food": primary_yi,
                "prod": secondary_yi,
                "gold": st["gdp_yi_cny"],
                "sci": rd_yi,
                "cul": tertiary_yi,
                "edu": round(college_pop / 10000.0, 1) if college_pop is not None else None,
            },
        })

    return {
        "power_by_hex": power_by_hex,
        "hsr_by_hex": hsr_by_hex,
        "hsr_total": hsr_total,
        "mines_total": mines_total,
        "top_plants": top_plants,
    }


def enrich_cities(
    cities: list[dict],
    hex_df: pl.DataFrame,
    lens_arrays: dict[str, list[float | None]],
    pipeline_root: Path,
    shared: dict,
) -> None:
    """Enrich 345 cities in-place with P2 prefecture GDP + M1/M2/P1 hex aggregates."""
    pref_gdp_rows = _read_csv_dicts(pipeline_root / "data_seed/p2/wiki_prefecture_gdp/prefecture_gdp.csv")
    gdp_by_pref: dict[str, dict] = {}
    for r in pref_gdp_rows:
        if (r.get("excluded") or "").strip():
            continue
        code = r.get("pref_adcode")
        if code:
            gdp_by_pref[code] = r

    land_km2_arr = hex_df["land_km2"].to_numpy()
    elev_arr = hex_df["elev_m"].to_numpy()
    pop_arr = hex_df["pop"].to_numpy()
    lc_f = hex_df["lc_forest"].to_numpy()
    lc_c = hex_df["lc_crop"].to_numpy()
    lc_d = hex_df["lc_developed"].to_numpy()

    growth_arr = lens_arrays.get("pop_growth")
    hsr_by_hex: dict[int, int] = shared["hsr_by_hex"]
    power_by_hex: dict[int, tuple[float, int]] = shared["power_by_hex"]

    for c in cities:
        cid = c["id"]
        pad = c["prov_adcode"]
        hids: list[int] = c["hex_ids"]

        # GDP attachment (official 2025 for municipalities/SARs; P2 prefecture_gdp for prefectures)
        if cid in UNIFIED_MUNICIPALITIES and c["gdp_yi_cny"] is not None:
            gdp_yi = float(c["gdp_yi_cny"])
            gdp_pc = int(round((gdp_yi * 1e8) / max(1, c["pop"])))
            gdp_year: str | None = "2025"
        else:
            gr = gdp_by_pref.get(cid)
            if gr:
                gdp_yi = _opt_float(gr["gdp_yi"], 1)
                gdp_pc = _opt_int(gr["gdp_per_cap"])
                gdp_year = gr.get("year") or None
                c["gdp_yi_cny"] = gdp_yi
            else:
                gdp_pc = None
                gdp_year = None

        area_km2 = round(float(np.sum(land_km2_arr[hids])), 1) if hids else 0.0
        elev_vals = elev_arr[hids] if hids else np.empty(0)
        elev_m = round(float(np.nanmean(elev_vals)), 1) if elev_vals.size > 0 and not np.all(np.isnan(elev_vals)) else None

        def _mean_lc(arr: np.ndarray) -> float | None:
            if not hids:
                return None
            v = arr[hids]
            v = v[~np.isnan(v)]
            return round(float(np.mean(v)), 4) if v.size > 0 else None

        # Population-weighted growth rate across city hexes (publish only if >=50% pop has growth)
        pop_growth_pct: float | None = None
        if growth_arr and hids:
            tot_w = float(np.sum(pop_arr[hids]))
            valid_w = 0.0
            weighted_sum = 0.0
            for h in hids:
                g = growth_arr[h]
                if g is not None and math.isfinite(g):
                    w = max(0.0, float(pop_arr[h]))
                    valid_w += w
                    weighted_sum += w * g
            if tot_w > 0 and valid_w >= 0.5 * tot_w and valid_w > 0:
                pop_growth_pct = round(weighted_sum / valid_w, 4)

        hsr_cnt = None if pad == "710000" else sum(hsr_by_hex.get(h, 0) for h in hids)
        anchor_h = int(c["anchor_hex_id"])
        hsr_arr = lens_arrays.get("hsr_access")
        hsr_km = (
            None
            if pad == "710000" or not hsr_arr or anchor_h >= len(hsr_arr) or hsr_arr[anchor_h] is None
            else round(float(hsr_arr[anchor_h]), 1)
        )

        p_mw = round(sum(power_by_hex.get(h, (0.0, 0))[0] for h in hids), 1)
        p_cnt = sum(power_by_hex.get(h, (0.0, 0))[1] for h in hids)

        c.update({
            "gdp_per_cap_cny": gdp_pc,
            "gdp_year": gdp_year,
            "land_km2": area_km2,
            "density": round(c["pop"] / max(1.0, area_km2), 1),
            "elev_mean_m": elev_m,
            "forest_pct": _mean_lc(lc_f),
            "crop_pct": _mean_lc(lc_c),
            "builtup_pct": _mean_lc(lc_d),
            "pop_growth_pct": pop_growth_pct,
            "precip_mm": _arr_stat(lens_arrays.get("precip"), hids, "mean", 1),
            "temp_c": _arr_stat(lens_arrays.get("temp_mean"), hids, "mean", 1),
            "pm25": _arr_stat(lens_arrays.get("pm25"), hids, "mean", 1),
            "seismic_m45": _arr_stat(lens_arrays.get("seismic_risk"), hids, "max", 0),
            "typhoon_yr": _arr_stat(lens_arrays.get("typhoon_freq"), hids, "max", 2),
            "hsr_km": hsr_km,
            "hsr_stations": hsr_cnt,
            "power_mw": p_mw,
            "power_plants": p_cnt,
        })


def build_counties_payload(
    hex_df: pl.DataFrame,
    lens_arrays: dict[str, list[float | None]],
    pipeline_root: Path,
    grid_digest: str,
) -> dict | None:
    """Build compact counties.json (all ~2,847 census counties) for CountyExplorerPanel & Advisors."""
    m2_dir = pipeline_root / "data_products/m2"
    cov_path = m2_dir / "coverage.json"
    cg_path = m2_dir / "county_growth.parquet"
    xw_path = m2_dir / "hex_county_crosswalk.parquet"
    if not (cov_path.exists() and cg_path.exists() and xw_path.exists()):
        return None
    cov = json.loads(cov_path.read_text(encoding="utf-8"))
    if cov.get("grid_input_digest") != grid_digest:
        return None

    cg = pl.read_parquet(cg_path).sort("county_code")
    xw = pl.read_parquet(xw_path).sort(["county_code", "hex_id"])

    mx = hex_df["map_x"].to_numpy()
    my = hex_df["map_y"].to_numpy()
    elev = hex_df["elev_m"].to_numpy()
    lc_f = hex_df["lc_forest"].to_numpy()
    lc_c = hex_df["lc_crop"].to_numpy()
    lc_d = hex_df["lc_developed"].to_numpy()

    def _to_f64(key: str) -> np.ndarray | None:
        arr = lens_arrays.get(key)
        if not arr:
            return None
        return np.array([np.nan if v is None else float(v) for v in arr], dtype=np.float64)

    precip = _to_f64("precip")
    temp = _to_f64("temp_mean")
    pm25 = _to_f64("pm25")
    seismic = _to_f64("seismic_risk")
    typhoon = _to_f64("typhoon_freq")
    hsr_km = _to_f64("hsr_access")

    # Group crosswalk pieces by county_code deterministically
    pieces_by_county: dict[str, list[tuple[int, float, float]]] = {}
    for code, hid, area, alloc in zip(
        xw["county_code"].to_list(),
        xw["hex_id"].to_list(),
        xw["area_km2"].to_list(),
        xw["residents_2020_allocated"].to_list(),
    ):
        pieces_by_county.setdefault(code, []).append(
            (int(hid), float(area or 0.0), float(alloc or 0.0))
        )

    def _wmean(arr: np.ndarray | None, hids: np.ndarray, weights: np.ndarray, digits: int) -> float | None:
        if arr is None or hids.size == 0:
            return None
        v = arr[hids]
        mask = np.isfinite(v)
        if not np.any(mask):
            return None
        w = weights[mask]
        ws = float(np.sum(w))
        if ws <= 0:
            return round(float(np.mean(v[mask])), digits)
        return round(float(np.sum(v[mask] * w) / ws), digits)

    rows: list[dict] = []
    comparable_count = 0
    total_pop20 = 0

    for r in cg.iter_rows(named=True):
        code: str = r["county_code"]
        pad = code[:2] + "0000"
        pseed = PROVINCE_BY_ADCODE.get(pad)
        pop20 = int(r["residents_2020"]) if r["residents_2020"] is not None else 0
        pop10 = int(r["residents_2010"]) if r["residents_2010"] is not None else None
        growth = round(float(r["pop_growth"]), 4) if r["pop_growth"] is not None else None
        if growth is not None:
            comparable_count += 1
        total_pop20 += pop20

        pcs = pieces_by_county.get(code, [])
        if pcs:
            hids = np.array([p[0] for p in pcs], dtype=np.int64)
            areas = np.array([p[1] for p in pcs], dtype=np.float64)
            allocs = np.array([p[2] for p in pcs], dtype=np.float64)
            pos_w = allocs if float(np.sum(allocs)) > 0 else areas
            ws = float(np.sum(pos_w)) or 1.0
            cx = round(float(np.sum(mx[hids] * pos_w) / ws), 1)
            cy = round(float(np.sum(my[hids] * pos_w) / ws), 1)
            area_km2 = round(float(np.sum(areas)), 1)
            hex_list = [int(h) for h in hids]
        else:
            hids = np.empty(0, dtype=np.int64)
            areas = np.empty(0, dtype=np.float64)
            cx = cy = 0.0
            area_km2 = 0.0
            hex_list = []

        rows.append({
            "code": code,
            "name": r["county_name"],
            "prov": pad,
            "prov_abbr": pseed.abbr if pseed else "",
            "region": pseed.region_zh if pseed else "",
            "pop20": pop20,
            "pop10": pop10,
            "growth": growth,
            "basis": r["comparison_basis"],
            "area": area_km2,
            "density": round(pop20 / max(0.1, area_km2), 1) if area_km2 > 0 else None,
            "x": cx,
            "y": cy,
            "hex_ids": hex_list,
            "elev": _wmean(elev, hids, areas, 0),
            "forest": _wmean(lc_f, hids, areas, 3),
            "crop": _wmean(lc_c, hids, areas, 3),
            "builtup": _wmean(lc_d, hids, areas, 3),
            "precip": _wmean(precip, hids, areas, 0),
            "temp": _wmean(temp, hids, areas, 1),
            "pm25": _wmean(pm25, hids, areas, 1),
            "seismic": _wmean(seismic, hids, areas, 1),
            "typhoon": _wmean(typhoon, hids, areas, 2),
            "hsr_km": _wmean(hsr_km, hids, areas, 1),
        })

    return {
        "count": len(rows),
        "comparable_count": comparable_count,
        "total_pop20": total_pop20,
        "vintage": "2020 (对比 2010)",
        "rows": rows,
    }


def enrich_nation_summary(
    nation_summary: dict,
    states_out: list[dict],
    counties_payload: dict | None,
    shared: dict,
) -> None:
    """Attach verified macro aggregates (6 yields, census structure, power, HSR, mines) to nation_summary."""
    for scope_key, is_mainland_only in (("mainland_31", True), ("all_34", False)):
        items = [s for s in states_out if (s["is_mainland"] if is_mainland_only else True)]
        agg = nation_summary[scope_key]
        primary_s = round(sum(s["primary_yi"] for s in items if s.get("primary_yi") is not None), 1)
        secondary_s = round(sum(s["secondary_yi"] for s in items if s.get("secondary_yi") is not None), 1)
        tertiary_s = round(sum(s["tertiary_yi"] for s in items if s.get("tertiary_yi") is not None), 1)
        rd_s = round(sum(s["rd_yi"] for s in items if s.get("rd_yi") is not None), 1)
        fiscal_s = round(sum(s["fiscal_yi"] for s in items if s.get("fiscal_yi") is not None), 2)
        pop24_s = sum(s["pop_2024"] for s in items if s.get("pop_2024") is not None)
        pop20_s = sum(s["pop_2020"] for s in items if s.get("pop_2020") is not None)
        pop10_s = sum(s["pop_2010"] for s in items if s.get("pop_2010") is not None)
        college_pop_s = sum(s["college_pop"] for s in items if s.get("college_pop") is not None)

        # Weighted census7 ratios over provinces that report pop_2020; 2024 income weighted by 2024 pop
        aging_num = sum((s["aging_65"] or 0.0) * (s["pop_2020"] or 0) for s in items if s.get("aging_65") is not None)
        urban_num = sum((s["urbanization"] or 0.0) * (s["pop_2020"] or 0) for s in items if s.get("urbanization") is not None)
        income_num = sum((s["income_cny"] or 0) * (s["pop_2024"] or 0) for s in items if s.get("income_cny") is not None)

        fuel_totals: dict[str, float] = {}
        for s in items:
            for fk, mw in (s.get("power_mw_by_fuel") or {}).items():
                fuel_totals[fk] = fuel_totals.get(fk, 0.0) + mw
        power_by_fuel = [
            {
                "fuel": fk,
                "zh": FUEL_META.get(fk, (fk, fk, "#888"))[0],
                "en": FUEL_META.get(fk, (fk, fk, "#888"))[1],
                "color": FUEL_META.get(fk, (fk, fk, "#888"))[2],
                "mw": round(fuel_totals[fk], 1),
            }
            for fk in sorted(fuel_totals.keys(), key=lambda k: (-fuel_totals[k], k))
            if fuel_totals[fk] > 0
        ]

        agg.update({
            "counties": counties_payload["count"] if counties_payload else 0,
            "comparable_counties": counties_payload["comparable_count"] if counties_payload else 0,
            "primary_yi": primary_s,
            "secondary_yi": secondary_s,
            "tertiary_yi": tertiary_s,
            "rd_yi": rd_s,
            "fiscal_yi": fiscal_s,
            "pop_2020": pop20_s,
            "pop_2010": pop10_s,
            "pop_growth_10yr": round((pop20_s - pop10_s) / pop10_s, 4) if pop10_s > 0 else None,
            "aging_65_pct": round(aging_num / pop20_s, 4) if pop20_s > 0 else None,
            "urbanization_pct": round(urban_num / pop20_s, 4) if pop20_s > 0 else None,
            "college_pct": round(college_pop_s / pop20_s, 4) if pop20_s > 0 else None,
            "college_pop": college_pop_s,
            "income_weighted_cny": int(round(income_num / pop24_s)) if pop24_s > 0 else None,
            "power_wri_mw": round(sum(s.get("power_total_mw", 0.0) for s in items), 1),
            "power_wri_plants": sum(s.get("power_plants_count", 0) for s in items),
            "power_by_fuel": power_by_fuel,
            "hsr_stations": sum(s["hsr_stations"] for s in items if s.get("hsr_stations") is not None),
            "mines_count": sum(s.get("mines_count", 0) for s in items),
        })

    nation_summary["top_power_plants"] = shared["top_plants"]
    nation_summary["hsr_stations_total"] = shared["hsr_total"]
    nation_summary["mines_total"] = shared["mines_total"]
    nation_summary["census_2025_sample"] = sample_2025_benchmark()
