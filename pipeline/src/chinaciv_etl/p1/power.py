"""
[INPUT]: 依赖 archive 的原件登记与写出，依赖 lattice 的点 → 省归属，依赖 data_raw 的 DataV 省界（M1 同源）
[OUTPUT]: 对外提供 SOURCE、FUEL_ZH、CLEAN_FUELS、render_seed(manifest, check)、load_plants()、
          is_mainland()、plants_table(boundary)、province_table(plants)、national_check(plants, manifest)、
          products(boundary)、frontend_layer()（layers.json 的 power_plants）、LENS_SPECS（空：不发布省级占比）
[POS]: p1 电厂来源。WRI 全球电厂库 v1.3.0（GitHub 固定提交，最后更新 2021）原件 12 MB 不入库；
       种子 plants.csv 只留中国（CHN）与台湾（TWN）行，由本模块逐字节重建。
       项目主人 2026-11-30 拍板：本阶段只发布点位；省级清洁能源占比因风光大量漏登不作视角，
       与国家能源局 2019 年统计的分类型覆盖率核对表作为 P2 改用官方分省装机时的对照基线
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import io
import re

import polars as pl

from .archive import SEED_ROOT, Original, csv_bytes, emit, ensure_original
from .lattice import HexLattice, assign_provinces, map_xy, to_albers_km

SOURCE = "wri_power"
HEADER = ["gppd_idnr", "country", "name", "capacity_mw", "latitude", "longitude", "primary_fuel",
          "other_fuel1", "commissioning_year", "owner", "source"]
PLANTS = SEED_ROOT / SOURCE / "plants.csv"
FUEL_ZH = {"Coal": "煤电", "Gas": "气电", "Oil": "油电", "Hydro": "水电", "Nuclear": "核电",
           "Wind": "风电", "Solar": "太阳能", "Geothermal": "地热", "Biomass": "生物质", "Waste": "垃圾发电",
           "Storage": "储能", "Other": "其他"}
CLEAN_FUELS = ("Hydro", "Nuclear", "Wind", "Solar", "Geothermal", "Biomass")
# 国家能源局 2019 年统计的分类与 WRI 燃料的对应（火电 = 煤 + 气 + 油）
NEA_GROUPS = {"火电": ("Coal", "Gas", "Oil"), "水电": ("Hydro",), "核电": ("Nuclear",),
              "并网风电": ("Wind",), "并网太阳能发电": ("Solar",)}


def is_mainland() -> pl.Expr:
    return (pl.col("country") == "CHN") & ~pl.col("prov_adcode").is_in(["710000", "810000", "820000"])


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    path = ensure_original(Original(**manifest["originals"]["gppd_csv"]))
    with path.open(encoding="utf-8", newline="") as f:
        rows = [[r[k] for k in HEADER] for r in csv.DictReader(f) if r["country"] in ("CHN", "TWN")]
    rows.sort(key=lambda r: r[0])
    out = {PLANTS.name: emit(PLANTS, csv_bytes(HEADER, rows), check)}
    nea = manifest["national_control"]
    nea_path = ensure_original(Original(nea["url"], nea["rel_path"], nea["sha256"]))
    out[nea["file"]] = emit(SEED_ROOT / SOURCE / nea["file"], nea_path.read_bytes(), check)
    return out


def load_plants() -> pl.DataFrame:
    return pl.read_csv(PLANTS, schema_overrides={"capacity_mw": pl.Float64, "latitude": pl.Float64,
                                                 "longitude": pl.Float64, "commissioning_year": pl.Float64},
                       infer_schema_length=0)


def plants_table(boundary) -> pl.DataFrame:
    plants = load_plants()
    prov = assign_provinces(plants["longitude"], plants["latitude"], boundary)
    # WRI 把台湾单列为 TWN；按项目口径归入台湾省（710000），只作点位，不进大陆 31 省统计
    prov = ["710000" if c == "TWN" else p for c, p in zip(plants["country"], prov)]
    return plants.with_columns(
        pl.Series("prov_adcode", prov, dtype=pl.String),
        pl.col("primary_fuel").replace_strict(FUEL_ZH, default="其他").alias("fuel_zh"),
        pl.col("primary_fuel").is_in(CLEAN_FUELS).alias("is_clean"),
    ).sort("gppd_idnr")


def province_table(plants: pl.DataFrame) -> pl.DataFrame:
    """逐省 WRI 登记装机（MW）与清洁能源占比：P2 对照基线，不作视角发布。
    浮点求和顺序会改变末位：先按电厂编号排序、按序分组，再取 0.001 MW，保证两次构建字节一致。"""
    wide = (plants.filter(pl.col("prov_adcode").is_not_null()).sort("gppd_idnr")
            .group_by("prov_adcode", "primary_fuel", maintain_order=True).agg(pl.col("capacity_mw").sum().round(3))
            .pivot(on="primary_fuel", index="prov_adcode", values="capacity_mw", sort_columns=True)
            .fill_null(0.0))
    fuels = [c for c in wide.columns if c != "prov_adcode"]
    clean = [c for c in fuels if c in CLEAN_FUELS]
    counts = plants.filter(pl.col("prov_adcode").is_not_null()).group_by("prov_adcode").agg(pl.len().alias("plants"))
    return (wide.with_columns(pl.sum_horizontal(fuels).round(3).alias("total_mw"),
                              pl.sum_horizontal(clean).round(3).alias("clean_mw"))
            .with_columns((pl.col("clean_mw") / pl.col("total_mw")).alias("wri_clean_share"))
            .join(counts, on="prov_adcode").sort("prov_adcode"))


def nea_2019(manifest: dict) -> dict[str, float]:
    """国家能源局 2019 年全国电力工业统计数据：全口径与分类型装机（万千瓦 → MW）。"""
    nea = manifest["national_control"]
    raw = (SEED_ROOT / SOURCE / nea["file"]).read_bytes().decode("utf-8")
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", raw))
    out = {}
    for label, pattern in (("全口径", r"全口径发电设备容量 万千瓦 (\d+)"), ("水电", r"水 电 万千瓦 (\d+)"),
                           ("火电", r"火 电 万千瓦 (\d+)"), ("核电", r"核 电 万千瓦 (\d+)"),
                           ("并网风电", r"并网风电 万千瓦 (\d+)"), ("并网太阳能发电", r"并网太阳能发电 万千瓦 (\d+)")):
        out[label] = int(re.search(pattern, text).group(1)) * 10.0
    return out


def national_check(plants: pl.DataFrame, manifest: dict) -> dict:
    """大陆 WRI 登记装机对国家能源局 2019 年全口径的分类型覆盖率。WRI 的 CHN 含港澳电厂，按归省结果剔除。"""
    mainland = plants.filter(is_mainland())
    by_fuel = dict(mainland.sort("gppd_idnr").group_by("primary_fuel", maintain_order=True)
                   .agg(pl.col("capacity_mw").sum().round(3)).iter_rows())
    nea = nea_2019(manifest)
    rows = {label: {"wri_mw": round(sum(by_fuel.get(f, 0.0) for f in fuels), 1), "nea_2019_mw": nea[label]}
            for label, fuels in NEA_GROUPS.items()}
    rows["全口径"] = {"wri_mw": round(sum(by_fuel.values()), 1), "nea_2019_mw": nea["全口径"]}
    for r in rows.values():
        r["coverage"] = round(r["wri_mw"] / r["nea_2019_mw"], 4)
    clean_wri = sum(by_fuel.get(f, 0.0) for f in CLEAN_FUELS) / sum(by_fuel.values())
    clean_nea = (nea["水电"] + nea["核电"] + nea["并网风电"] + nea["并网太阳能发电"]) / nea["全口径"]
    return {"by_type": rows, "wri_clean_share": round(clean_wri, 4), "nea_2019_non_fossil_share": round(clean_nea, 4)}


def verify_and_load_manifest() -> dict:
    from .archive import verify_seed_files
    return verify_seed_files(SOURCE)


def products(boundary) -> tuple[dict, dict]:
    """点位类来源的统一接口：(产物表, coverage 报告段)。"""
    plants = plants_table(boundary)
    report = {
        "plants": plants.height,
        "plants_mainland": plants.filter(is_mainland()).height,
        "plants_hk_mo_tw": plants.filter(~is_mainland()).height,
        "unassigned_province": plants.filter(pl.col("prov_adcode").is_null()).height,
        "national_check_vs_nea_2019": national_check(plants, verify_and_load_manifest()),
    }
    return {"power_plants": plants, "power_provinces": province_table(plants.filter(is_mainland()))}, report


CATEGORY = "energy"
USED_FOR = "电厂点位图层"
LENS_SPECS: list = []  # 省级清洁能源占比不发布（2026-11-30 主人拍板），留到 P2 用官方分省装机
LAYER_KEY = "power_plants"

FUEL_STYLE = [  # (WRI 燃料, 中文, 英文, 颜色)
    ("Coal", "煤电", "Coal", "#5b5148"), ("Gas", "气电", "Gas", "#c9873a"), ("Oil", "油电", "Oil", "#8a4b2c"),
    ("Hydro", "水电", "Hydro", "#2f86c4"), ("Nuclear", "核电", "Nuclear", "#b04fc4"), ("Wind", "风电", "Wind", "#5fc0b0"),
    ("Solar", "太阳能", "Solar", "#f2c230"), ("Geothermal", "地热", "Geothermal", "#d0563a"),
]


def frontend_layer(products, hex_df: pl.DataFrame, insets: dict) -> dict:
    """layers.json 的电厂点位：[地图 x, 地图 y, 装机 MW, 燃料下标]；南海插图格内的点换算到插图坐标。"""
    plants = pl.read_parquet(products / "power_plants.parquet")
    lattice = HexLattice(hex_df)
    x, y = to_albers_km(plants["longitude"], plants["latitude"])
    hex_ids = lattice.locate_km(x, y)
    region = dict(zip(hex_df["hex_id"].to_list(), hex_df["region"].to_list()))
    fuel_idx = {f: i for i, (f, *_) in enumerate(FUEL_STYLE)}
    pts = []
    for px, py, h, mw, fuel in zip(x, y, hex_ids, plants["capacity_mw"], plants["primary_fuel"]):
        mx, my = map_xy(float(px), float(py), region.get(int(h), 0), insets)
        pts.append([round(mx, 1), round(my, 1), round(float(mw), 1), fuel_idx[fuel]])
    return {
        "fuels": [{"code": f, "zh": zh, "en": en, "color": c} for f, zh, en, c in FUEL_STYLE],
        "pts": pts,
        "note_zh": "WRI 全球电厂库 v1.3.0（截至 2021 年，此后停更）。风电、光伏大量漏登：对照国家能源局 2019 年统计，登记装机只覆盖风电约 24%、光伏约 27%。",
        "note_en": "WRI Global Power Plant Database v1.3.0 (frozen 2021). Wind and solar are heavily under-recorded: about 24% and 27% of 2019 NEA capacity.",
    }
