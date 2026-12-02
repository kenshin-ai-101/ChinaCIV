"""
End-to-end Milestone 1 ETL builder for Terra Sinica (坤舆九州志) -> compact frontend JSON bundles.

[INPUT]: 依赖 data_raw 的 M1 原件（DataV 边界、ETOPO、EarthEnv、WorldPop、HydroSHEDS），依赖 grid/hex_grid 的格网缓存，
         依赖 pop_growth.published_hex_rates 的 M2 增速、p1.publish.published_p1 的 P1 视角与电厂图层、
         p1.publish.published + seed_p2.SEEDERS 的 P2 省级与地市级视角（含 LENS_EXTRA 口径注记）、
         p3_export 的省/市/县汇总、build_p4.published_p4 的 P4 交通点位与大动脉、build_p5.published_p5 的 P5 60 座奇观与 10 类城区
[OUTPUT]: web/public/data 下 meta、world_hex、states、cities、layers、counties 六份 JSON；对外提供 PIPELINE_ROOT/RAW_DIR/WORK_DIR/WEB_DATA_DIR
[POS]: 全部前端产物的唯一发布入口。M2、P1、P2、P4、P5 产物须先由各自 build_* 生成，且格网摘要一致才会追加
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import polars as pl
import pyproj

from .grid.hex_grid import CRS_CHINA, UNIFIED_MUNICIPALITIES, build_hex_grid_and_crosswalk, grid_input_digest
from .pop_growth import published_hex_rates, symmetric_domain
from .manifest import SOURCES_M1
from .provinces_seed import HISTORICAL_CAPITALS, PROVINCE_BY_ADCODE, PROVINCES_34, TAIWAN_CITIES_SEED
from .p1.publish import published, published_p1
from .p3_export import build_counties_payload, enrich_cities, enrich_nation_summary, enrich_states
from .spatial.geo_layers import build_vector_art_layers, sample_etopo, sample_landcover, sample_worldpop

PIPELINE_ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = PIPELINE_ROOT / "data_raw"
WORK_DIR = PIPELINE_ROOT / "data_work"
WEB_DATA_DIR = PIPELINE_ROOT.parent / "web/public/data"

_T_CHINA = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)

# Milestone 1 Real A-Class Data Lenses (100% real sampled rasters — zero synthetic data!)
LENS_SPECS_M1 = [
    (
        "density",
        "人口密度（胡焕庸线）",
        "Population Density (Hu Line)",
        "people",
        "人 / km²",
        "dec1",
        "density",
        "neutral",
        "worldpop_china",
        "每平方公里陆地常住人口数（WorldPop 1km 空间栅格按 34 省 2025 官方人口口径校准）。对数色阶 [1, 2500] 清晰呈现胡焕庸线东西人口大格局。",
        "log",
        (1.0, 2500.0),
        "hex",
    ),
    (
        "elevation",
        "三级阶梯海拔",
        "Three-Step Elevation",
        "land",
        "米 (m)",
        "m",
        "elevation",
        "neutral",
        "etopo_copernicus_dem",
        "基于 NOAA ETOPO 2022（60弧秒/~1.8 km）数字高程模型采样的 25 km 六边形平均海拔高度，清晰呈现中国西高东低三级阶梯地形。",
        "linear",
        (0.0, 5200.0),
        "hex",
    ),
    (
        "forest",
        "森林覆盖率",
        "Forest Cover",
        "land",
        "陆地占比",
        "pct",
        "forest",
        "neutral",
        "earthenv_landcover",
        "六边形陆地中针叶林、常绿阔叶林、落叶阔叶林与混交林的真实覆被占比（EarthEnv 1km Consensus Land Cover）。",
        "linear",
        (0.0, 0.85),
        "hex",
    ),
    (
        "cropland",
        "耕地覆盖率",
        "Cropland Share",
        "land",
        "陆地占比",
        "pct",
        "cropland",
        "neutral",
        "earthenv_landcover",
        "六边形陆地中耕作农田覆被占比（EarthEnv 1km），东北黑土、华北平原、江汉/成都/长江中下游粮仓一目了然。",
        "linear",
        (0.0, 0.85),
        "hex",
    ),
    (
        "builtup",
        "城镇建设用地",
        "Built-Up Intensity",
        "land",
        "陆地占比",
        "pct",
        "builtup",
        "neutral",
        "earthenv_landcover",
        "六边形陆地中城镇建成区覆被占比（EarthEnv 1km），长三角、珠三角、京津冀、成渝城市群清晰凸显。",
        "linear",
        (0.0, 0.30),
        "hex",
    ),
]


def _short_city_zh(name: str) -> str:
    for suffix in (
        "特别行政区",
        "布依族苗族自治州",
        "苗族侗族自治州",
        "土家族苗族自治州",
        "哈尼族彝族自治州",
        "傣族景颇族自治州",
        "傈僳族自治州",
        "白族自治州",
        "彝族自治州",
        "藏族羌族自治州",
        "藏族自治州",
        "蒙古族藏族自治州",
        "回族自治州",
        "朝鲜族自治州",
        "哈萨克自治州",
        "柯尔克孜自治州",
        "蒙古自治州",
        "壮族苗族自治州",
        "傣族自治州",
        "自治区",
        "林区",
        "地区",
        "盟",
        "市",
    ):
        if name.endswith(suffix) and len(name) > len(suffix) + 1:
            return name[: -len(suffix)]
    return name


def _is_county_level(adcode: str) -> bool:
    """GB/T 2260: prefecture-level codes end in '00'; 'xx90xx' marks province-administered county-level units."""
    return len(adcode) == 6 and (adcode[4:] != "00" or adcode[2:4] == "90")


def _build_cities(hex_df: pl.DataFrame, pref_meta: dict[str, dict]) -> tuple[list[dict], list[str | None]]:
    """Build ~340 Chinese prefecture-level & municipal cities anchored at true downtown coordinates."""
    n_hex = len(hex_df)
    mx = hex_df["map_x"].to_numpy()
    my = hex_df["map_y"].to_numpy()
    nx = hex_df["native_x_km"].to_numpy()
    ny = hex_df["native_y_km"].to_numpy()
    pop_arr = hex_df["pop"].to_numpy()
    prov_arr = hex_df["prov_adcode"].to_list()
    pref_arr = hex_df["dom_pref"].to_list()

    # Map every hex to its city_id: municipalities/SARs group all districts into their unified city_id
    hex_city_id: list[str | None] = [None] * n_hex
    city_hexes: dict[str, list[int]] = {}
    for i in range(n_hex):
        pad = prov_arr[i]
        if pad in UNIFIED_MUNICIPALITIES:
            cid = pad
        elif pad == "710000":
            cid = None  # Assigned to nearest Taiwan major city below
        elif _is_county_level(pref_arr[i]):
            # 省直辖县级行政单位（仙桃/济源/海南各县市/新疆兵团城市等）不属于地级「文明城市」，
            # 格子保留 pref_name 供悬停显示，但不挂城市横幅
            cid = None
        else:
            cid = pref_arr[i]
        hex_city_id[i] = cid
        if cid:
            city_hexes.setdefault(cid, []).append(i)

    # Assign Taiwan hexes to nearest major Taiwan city for clean banner display
    tw_hex_idxs = [i for i in range(n_hex) if prov_arr[i] == "710000"]
    tw_pts = []
    for tc in TAIWAN_CITIES_SEED:
        xm, ym = _T_CHINA.transform(tc["lon"], tc["lat"])
        tw_pts.append((tc, xm / 1000.0, ym / 1000.0))
    for i in tw_hex_idxs:
        best_tc = min(tw_pts, key=lambda t: (mx[i] - t[1]) ** 2 + (my[i] - t[2]) ** 2)[0]
        cid = best_tc["id"]
        hex_city_id[i] = cid
        city_hexes.setdefault(cid, []).append(i)

    cities: list[dict] = []
    # 1. Unified municipalities & SARs (Beijing, Tianjin, Shanghai, Chongqing, Hong Kong, Macao)
    for pad in sorted(UNIFIED_MUNICIPALITIES):
        pseed = PROVINCE_BY_ADCODE[pad]
        hids = city_hexes.get(pad, [])
        if not hids:
            continue
        # Anchor at highest-population hex (exact downtown core)
        best_h = max(hids, key=lambda h: pop_arr[h])
        pop_val = round(pseed.pop_2025_wan * 10_000.0)
        cities.append({
            "id": pad,
            "name": pseed.full_zh,
            "short_name": pseed.short_zh,
            "name_en": pseed.name_en,
            "prov_adcode": pad,
            "state_abbr": pseed.abbr,
            "is_mainland": pseed.is_mainland,
            "is_capital": pad == "110000",
            "is_historical_capital": pad in HISTORICAL_CAPITALS,
            "is_prov_capital": True,
            "x": round(float(mx[best_h]), 1),
            "y": round(float(my[best_h]), 1),
            "anchor_hex_id": int(best_h),
            "pop": int(pop_val),
            "gdp_yi_cny": pseed.gdp_2025_yi_cny,
            "hex_ids": hids,
        })

    # 2. Prefecture-level cities across the 27 provinces & autonomous regions
    for cid, hids in city_hexes.items():
        if cid in UNIFIED_MUNICIPALITIES or cid.startswith("71"):
            continue
        pm = pref_meta.get(cid)
        if not pm:
            continue
        pad = pm["prov_adcode"]
        pseed = PROVINCE_BY_ADCODE.get(pad)
        if not pseed:
            continue

        # Anchor at true downtown center (DataV center coordinate snapped to nearest city hex, fallback highest-pop hex)
        xm, ym = _T_CHINA.transform(pm["center_lon"], pm["center_lat"])
        cx_k, cy_k = xm / 1000.0, ym / 1000.0
        nearest_h = min(hids, key=lambda h: (nx[h] - cx_k) ** 2 + (ny[h] - cy_k) ** 2)
        pop_sum = float(np.sum(pop_arr[hids]))
        short_zh = _short_city_zh(pm["name"])
        is_prov_cap = short_zh == pseed.capital_zh or pm["name"].startswith(pseed.capital_zh)

        cities.append({
            "id": cid,
            "name": pm["name"],
            "short_name": short_zh,
            "name_en": pseed.capital_en if is_prov_cap else short_zh,
            "prov_adcode": pad,
            "state_abbr": pseed.abbr,
            "is_mainland": pseed.is_mainland,
            "is_capital": False,
            "is_historical_capital": cid in HISTORICAL_CAPITALS,
            "is_prov_capital": is_prov_cap,
            "x": round(float(mx[nearest_h]), 1),
            "y": round(float(my[nearest_h]), 1),
            "anchor_hex_id": int(nearest_h),
            "pop": int(round(pop_sum)),
            "gdp_yi_cny": None,
            "hex_ids": hids,
        })

    # 3. Taiwan major cities
    for tc, tx, ty in tw_pts:
        hids = city_hexes.get(tc["id"], [])
        if not hids:
            continue
        nearest_h = min(hids, key=lambda h: (mx[h] - tx) ** 2 + (my[h] - ty) ** 2)
        cities.append({
            "id": tc["id"],
            "name": tc["name"],
            "short_name": tc["short_name"],
            "name_en": tc["name_en"],
            "prov_adcode": "710000",
            "state_abbr": "台",
            "is_mainland": False,
            "is_capital": False,
            "is_historical_capital": False,
            "is_prov_capital": tc["id"] == "710100",
            "x": round(float(mx[nearest_h]), 1),
            "y": round(float(my[nearest_h]), 1),
            "anchor_hex_id": int(nearest_h),
            "pop": int(tc["pop"]),
            "gdp_yi_cny": None,
            "hex_ids": hids,
        })

    # Sort cities: Beijing first, then provincial capitals + megacities by population descending
    cities.sort(key=lambda c: (1 if c["is_capital"] else 0, c["pop"]), reverse=True)
    print(f"[cities] Built {len(cities)} Chinese prefecture-level & municipal cities")
    return cities, hex_city_id


def run_build():
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)

    meta_path = WORK_DIR / "grid_meta.json"
    cache_files = ["hex_grid.parquet", "hex_pref_xwalk.parquet", "pref_meta.json"]
    grid_meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    if grid_meta.get("input_digest") == grid_input_digest(RAW_DIR) and all((WORK_DIR / f).exists() for f in cache_files):
        print("[build_all] Reusing verified grid inputs from data_work/")
    else:
        grid_meta = build_hex_grid_and_crosswalk(RAW_DIR, WORK_DIR)
    hex_df = pl.read_parquet(WORK_DIR / "hex_grid.parquet")
    pref_meta = json.loads((WORK_DIR / "pref_meta.json").read_text(encoding="utf-8"))

    # 2. Sample real ETOPO1 elevation, EarthEnv 1-km land cover, WorldPop 1-km population, and MNR vector layers
    hex_df = sample_etopo(hex_df, RAW_DIR)
    hex_df = sample_landcover(hex_df, RAW_DIR)
    hex_df = sample_worldpop(hex_df, RAW_DIR)
    hex_df, art_layers = build_vector_art_layers(hex_df, grid_meta, RAW_DIR)

    n_hex = len(hex_df)
    cities, hex_city_id = _build_cities(hex_df, pref_meta)

    # 3. Assemble lens arrays & metadata statistics
    lens_arrays: dict[str, list[float | None]] = {
        "density": [None if np.isnan(v) else round(float(v), 2) for v in hex_df["pop_density"].to_numpy()],
        "elevation": [None if np.isnan(v) else round(float(v), 1) for v in hex_df["elev_m"].to_numpy()],
        "forest": [None if np.isnan(v) else round(float(v), 4) for v in hex_df["lc_forest"].to_numpy()],
        "cropland": [None if np.isnan(v) else round(float(v), 4) for v in hex_df["lc_crop"].to_numpy()],
        "builtup": [None if np.isnan(v) else round(float(v), 4) for v in hex_df["lc_developed"].to_numpy()],
    }

    rates = published_hex_rates(PIPELINE_ROOT / "data_products/m2", grid_meta["input_digest"], hex_df["hex_id"])
    specs = list(LENS_SPECS_M1)
    if rates is not None:
        lens_arrays["pop_growth"] = rates
        specs.append((
            "pop_growth", "十年人口增速", "Population Growth 2010–2020",
            "people", "%", "pct_signed", "pop_growth", "neutral", "census7_county",
            "2010—2020 年两次普查间的常住人口总增长率。按七普交片人数加权显示县域增速；含未普查或不可比县的格子留空。",
            "linear", symmetric_domain(rates), "county",
        ))
    from .p2.originals import SEED_ROOT as P2_SEED
    from .seed_p2 import SEEDERS as P2_SEEDERS
    phase_sources, lens_extras = [], {}
    for phase in (
        published_p1(PIPELINE_ROOT / "data_products/p1", grid_meta["input_digest"], hex_df, grid_meta["insets"]),
        published(PIPELINE_ROOT / "data_products/p2", grid_meta["input_digest"], hex_df, grid_meta["insets"],
                  P2_SEEDERS, P2_SEED, "p2"),
    ):
        if phase is None:
            continue
        ph_arrays, ph_specs, ph_sources, ph_layers, ph_extras = phase
        lens_arrays.update(ph_arrays)
        specs.extend(ph_specs)
        art_layers.update(ph_layers)
        phase_sources.extend(ph_sources)
        lens_extras.update(ph_extras)
    lenses_meta = []
    for spec in specs:
        lid, name, name_en, grp, unit, fmt, ramp, higher_is, src_id, desc, scale, domain, gran = spec
        valid = [v for v in lens_arrays[lid] if v is not None and not math.isnan(v)]
        arr = np.array(valid, dtype=np.float64) if valid else np.array([0.0])
        lenses_meta.append({
            "id": lid,
            "name": name,
            "name_en": name_en,
            "group": grp,
            "unit": unit,
            "format": fmt,
            "ramp": ramp,
            "scale": scale,
            "domain": [domain[0], domain[1]],
            "granularity": gran,
            "higher_is": higher_is,
            "source_id": src_id,
            "description": desc,
            "p02": round(float(np.percentile(arr, 2)), 4),
            "p98": round(float(np.percentile(arr, 98)), 4),
            "min": round(float(np.min(arr)), 4),
            "max": round(float(np.max(arr)), 4),
            "median": round(float(np.median(arr)), 4),
            **lens_extras.get(lid, {}),
        })

    # 4. Build 34 Provinces summary records
    mx = hex_df["map_x"].to_numpy()
    my = hex_df["map_y"].to_numpy()
    pop_arr = hex_df["pop"].to_numpy()
    elev_arr = hex_df["elev_m"].to_numpy()
    land_km2_arr = hex_df["land_km2"].to_numpy()
    prov_arr = hex_df["prov_adcode"].to_list()
    lc_f = hex_df["lc_forest"].to_numpy()
    lc_c = hex_df["lc_crop"].to_numpy()
    lc_d = hex_df["lc_developed"].to_numpy()
    lc_g = hex_df["lc_grass"].to_numpy()
    lc_s = hex_df["lc_shrub"].to_numpy()
    lc_w = hex_df["lc_wetland"].to_numpy()

    prov_hexes: dict[str, list[int]] = {}
    for i, pad in enumerate(prov_arr):
        prov_hexes.setdefault(pad, []).append(i)

    states_out = []
    for pseed in PROVINCES_34:
        hids = prov_hexes.get(pseed.adcode, [])
        if not hids:
            continue
        ws = np.maximum(pop_arr[hids], 1.0)
        cx = float(np.average(mx[hids], weights=ws))
        cy = float(np.average(my[hids], weights=ws))
        area_km2 = float(np.sum(land_km2_arr[hids]))
        pop_total = round(pseed.pop_2025_wan * 10_000.0)
        gdp_yi = pseed.gdp_2025_yi_cny
        gdp_pc_cny = round((gdp_yi * 1e8) / max(1, pop_total))

        def mean_valid(arr: np.ndarray) -> float:
            vals = arr[hids]
            m = vals[~np.isnan(vals)]
            return round(float(np.mean(m)), 4) if m.size > 0 else 0.0

        top_c = [c["id"] for c in cities if c["prov_adcode"] == pseed.adcode][:6]
        states_out.append({
            "fips": pseed.adcode,
            "abbr": pseed.abbr,
            "short_name": pseed.short_zh,
            "name": pseed.full_zh,
            "name_en": pseed.name_en,
            "region_name": pseed.region_zh,
            "region_en": pseed.region_en,
            "capital": pseed.capital_zh,
            "capital_en": pseed.capital_en,
            "is_mainland": pseed.is_mainland,
            "stat_note_zh": pseed.stat_note_zh,
            "stat_note_en": pseed.stat_note_en,
            "x": round(cx, 1),
            "y": round(cy, 1),
            "hex_count": len(hids),
            "land_km2": round(area_km2, 1),
            "elev_mean_m": round(float(np.nanmean(elev_arr[hids])), 1),
            "pop": int(pop_total),
            "density": round(pop_total / max(1.0, area_km2), 1),
            "gdp_yi_cny": gdp_yi,
            "gdp_per_cap_cny": int(gdp_pc_cny),
            "land_cover": {
                "forest": mean_valid(lc_f),
                "crop": mean_valid(lc_c),
                "grass": mean_valid(lc_g),
                "shrub": mean_valid(lc_s),
                "wetland": mean_valid(lc_w),
                "developed": mean_valid(lc_d),
            },
            "top_cities": top_c,
        })

    # 4.5 Enrich states, cities, counties & nation macro summary with verified M2/P1/P2/P4 metrics (P3+P4)
    p3_shared = enrich_states(states_out, hex_df, lens_arrays, PIPELINE_ROOT, grid_meta["input_digest"])
    enrich_cities(cities, hex_df, lens_arrays, PIPELINE_ROOT, p3_shared)
    counties_payload = build_counties_payload(hex_df, lens_arrays, PIPELINE_ROOT, grid_meta["input_digest"])
    from .build_p4 import published_p4
    p4_pub = published_p4(PIPELINE_ROOT / "data_products/p4", grid_meta["input_digest"], grid_meta["insets"], states_out)
    p4_nation = None
    if p4_pub is not None:
        p4_layers, p4_sources, p4_nation = p4_pub
        art_layers.update(p4_layers)
        phase_sources.extend(p4_sources)

    from .build_p5 import published_p5
    p5_pub = published_p5(
        PIPELINE_ROOT / "data_products/p5",
        PIPELINE_ROOT / "data_products/p4",
        grid_meta["input_digest"],
        grid_meta["insets"],
        cities,
    )
    p5_nation = None
    if p5_pub is not None:
        p5_layers, p5_sources, p5_nation = p5_pub
        art_layers.update(p5_layers)
        phase_sources.extend(p5_sources)

    # 5. Compute national summaries for BOTH statistical scopes (Mainland 31 vs All 34 incl. HK/MO/TW)
    def agg_scope(items: list[dict]) -> dict:
        pop_s = sum(s["pop"] for s in items)
        gdp_s = round(sum(s["gdp_yi_cny"] for s in items), 1)
        area_s = round(sum(s["land_km2"] for s in items), 1)
        return {
            "provinces": len(items),
            "population": pop_s,
            "gdp_yi_cny": gdp_s,
            "gdp_per_cap_cny": round((gdp_s * 1e8) / max(1, pop_s)),
            "land_km2": area_s,
            "cities": sum(1 for c in cities if any(s["fips"] == c["prov_adcode"] for s in items)),
        }

    mainland_states = [s for s in states_out if s["is_mainland"]]
    nation_summary = {
        "mainland_31": agg_scope(mainland_states),
        "all_34": agg_scope(states_out),
        "total_hexes": n_hex,
        "total_provinces": len(states_out),
        "total_cities": len(cities),
        "hex_spacing_km": grid_meta["hex_spacing_km"],
        "compliance_note_zh": "本地学习版使用阿里云 DataV.GeoAtlas areas_v3 行政边界与南海断续线。来源页标注数据更新于 2021 年 5 月，仅供学习交流；底图署名 © 2026 AutoNavi，来源页审图号 GS(2025)5996号。本项目经过重投影、六边形概化与插图重绘，成图的公开发布授权与审图号尚待核验。",
        "compliance_note_en": "This local study edition uses DataV.GeoAtlas areas_v3 boundaries and maritime dashes. The source lists May 2021 data for study and exchange, © 2026 AutoNavi, source map approval GS(2025)5996. Public distribution rights and approval for this reprojected hex map remain unverified.",
    }
    enrich_nation_summary(nation_summary, states_out, counties_payload, p3_shared)
    if p4_nation is not None:
        nation_summary["p4"] = p4_nation
    if p5_nation is not None:
        nation_summary["p5"] = p5_nation

    # 6. Export compact frontend JSON bundles
    # world_hex.json (compact columnar arrays matching HexRenderer & hexTopology!)
    def pct_int_arr(col_name: str) -> list[int]:
        arr = hex_df[col_name].to_numpy()
        return [0 if np.isnan(v) else int(round(float(v) * 100)) for v in arr]

    world_hex_json = {
        "n": n_hex,
        "x": [round(float(v), 1) for v in mx],
        "y": [round(float(v), 1) for v in my],
        "r": [round(float(v), 2) for v in hex_df["map_r"].to_numpy()],
        "reg": [int(v) for v in hex_df["region"].to_numpy()],
        "lon": [round(float(v), 3) for v in hex_df["lon"].to_numpy()],
        "lat": [round(float(v), 3) for v in hex_df["lat"].to_numpy()],
        "elev": [int(round(float(v))) for v in np.nan_to_num(elev_arr)],
        "emax": [int(round(float(v))) for v in hex_df["elev_max"].to_numpy()],
        "rcls": [int(v) for v in hex_df["relief_cls"].to_numpy()],
        "biome": [int(v) for v in hex_df["biome"].to_numpy()],
        "cover": [int(v) for v in hex_df["cover"].to_numpy()],
        "pct": {
            "f": pct_int_arr("lc_forest"),
            "c": pct_int_arr("lc_crop"),
            "p": pct_int_arr("lc_pasture"),
            "g": pct_int_arr("lc_grass"),
            "s": pct_int_arr("lc_shrub"),
            "w": pct_int_arr("lc_wetland"),
            "d": pct_int_arr("lc_developed"),
        },
        "river": [int(v) for v in hex_df["has_river"].to_numpy()],
        "pop": [int(round(float(v))) for v in pop_arr],
        "fips": hex_df["dom_pref"].to_list(),
        "pref_name": hex_df["dom_pref_name"].to_list(),
        "st": prov_arr,
        "cbsa": hex_city_id,
        "lenses": lens_arrays,
    }

    meta_json = {
        "milestone": "P5",
        "bounds_km": grid_meta["bounds_km"],
        "insets": grid_meta["insets"],
        "island_anchors": grid_meta["island_anchors"],
        "hex_count": n_hex,
        "hex_radius_km": grid_meta["hex_radius_km"],
        "projection": grid_meta["projection"],
        "nation": nation_summary,
        "lenses": lenses_meta,
        "sources": [
            {
                "id": s.id,
                "category": s.category,
                "title": s.title,
                "title_en": s.title_en,
                "publisher": s.publisher,
                "homepage": s.homepage,
                "vintage": s.vintage,
                "used_for": s.used_for,
                "files_count": max(1, len(s.files)),
            }
            for s in SOURCES_M1
        ],
    }

    if rates is not None:
        meta_json["sources"].append({
            "id": "census7_county", "category": "people", "title": "六普、七普分县常住人口",
            "title_en": "2010 and 2020 County Census Populations",
            "publisher": "国家及地方统计局 · 行政区划网 · City Population（第三方汇编）",
            "homepage": "https://www.stats.gov.cn/sj/pcsj/rkpc/",
            "vintage": "2010 / 2020", "used_for": "县级十年常住人口增速", "files_count": 2,
        })

    meta_json["sources"].extend(phase_sources)

    def write_compact_json(name: str, payload: object):
        path = WEB_DATA_DIR / name
        txt = json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
        path.write_text(txt, encoding="utf-8")
        print(f"[export] {name:18s} -> {len(txt.encode('utf-8')) / 1e6:.2f} MB")

    write_compact_json("meta.json", meta_json)
    write_compact_json("world_hex.json", world_hex_json)
    write_compact_json("states.json", states_out)
    write_compact_json("cities.json", cities)
    write_compact_json("layers.json", art_layers)
    if counties_payload is not None:
        write_compact_json("counties.json", counties_payload)
    print(f"[build_all] Bundle build complete! ({n_hex:,} hexes, {len(states_out)} provinces, {len(cities)} cities, {counties_payload['count'] if counties_payload else 0:,} counties)")


if __name__ == "__main__":
    run_build()
