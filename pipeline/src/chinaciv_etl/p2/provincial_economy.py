"""
[INPUT]: 依赖 originals 的入库原件（《中国统计年鉴—2021》表 3-9 地区生产总值、6-18 分地区居民人均可支配收入、
         7-5 分地区一般公共预算收入的 xls，《2020 年全国科技经费投入统计公报》网页），依赖 tables、provincial，
         依赖 census_structure 种子的七普常住人口（人均财政的分母）
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、checks()、hex_columns()、report()、
          LENS_SPECS（income、fiscal_per_cap、rd_intensity）、LENS_GRANULARITY、LENS_EXTRA、LENS_DIGITS
[POS]: P2 省级经济民生来源（官方，统一 2020 年）。data.stats.gov.cn 接口 403，改抓国家统计局年鉴与公报网页（B 类）。
       2020 年与七普同年，人均指标的分母取七普常住人口。种子 province_economy_2020.csv 从原件逐字节重建；
       核对：31 省财政收入合计 = 年鉴"地方合计"，31 省 R&D 经费合计与全国值差额在四舍五入内，
       R&D ÷ 年鉴 GDP 与公报强度逐省差额登记（公报强度用的是 GDP 初步核算数）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import polars as pl

from ..p1.archive import csv_bytes, emit, load_manifest
from . import census_structure
from .originals import SEED_ROOT, original
from .provincial import hex_by_province, load_csv, outward_domain
from .tables import MAINLAND, NATION, bulletin_rows, flat_text, xls_province_rows

SOURCE = "nbs_provincial_2020"
SEED = SEED_ROOT / SOURCE / "province_economy_2020.csv"
HEADER = ["prov_adcode", "province", "gdp_yi", "income_cny", "fiscal_revenue_yi", "rd_yi", "rd_intensity_pct"]


def _rd(manifest: dict) -> dict[str, list[float]]:
    text = flat_text(original(SOURCE, manifest, "rd_bulletin_2020"))
    return bulletin_rows(text, "附表 2", "附注", 2)


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    gdp = xls_province_rows(original(SOURCE, manifest, "yearbook2021_C03-09"))
    income = xls_province_rows(original(SOURCE, manifest, "yearbook2021_C06-18"))
    fiscal = xls_province_rows(original(SOURCE, manifest, "yearbook2021_C07-05"))
    rd = _rd(manifest)
    rows = [[code, MAINLAND[code], f"{gdp[code][0]:.2f}", f"{income[code][6]:.0f}", f"{fiscal[code][0]:.2f}",
             f"{rd[code][0]:.1f}", f"{rd[code][1]:.2f}"] for code in sorted(MAINLAND)]
    return {SEED.name: emit(SEED, csv_bytes(HEADER, rows), check),
            **{entry["file"]: entry["sha256"] for entry in manifest["originals"].values()}}


def load() -> pl.DataFrame:
    pop = census_structure.load().select("prov_adcode", "residents")
    return load_csv(SEED).join(pop, on="prov_adcode", validate="1:1").with_columns(
        (pl.col("fiscal_revenue_yi") * 1e8 / pl.col("residents")).alias("fiscal_per_cap"),
        (pl.col("rd_intensity_pct") / 100).alias("rd_intensity"),
        pl.col("income_cny").cast(pl.Float64).alias("income"),
    ).sort("prov_adcode")


def checks(manifest: dict) -> dict:
    df = load()
    fiscal = xls_province_rows(original(SOURCE, manifest, "yearbook2021_C07-05"))[NATION][0]
    rd_nation = _rd(manifest)[NATION]
    fiscal_sum = round(float(df["fiscal_revenue_yi"].sum()), 2)
    if abs(fiscal_sum - round(fiscal, 2)) > 0.01 * len(MAINLAND):
        raise ValueError(f"31 provinces fiscal {fiscal_sum} != 地方合计 {fiscal}")
    rd_sum = round(float(df["rd_yi"].sum()), 1)
    if abs(rd_sum - rd_nation[0]) > 0.05 * len(MAINLAND):
        raise ValueError(f"31 provinces R&D {rd_sum} != national {rd_nation[0]}")
    gap = {r["prov_adcode"]: round(r["rd_yi"] / r["gdp_yi"] * 100 - r["rd_intensity_pct"], 3)
           for r in df.iter_rows(named=True)}
    if max(abs(v) for v in gap.values()) > 0.1:
        raise ValueError(f"R&D intensity far from R&D / yearbook GDP: {gap}")
    return {"year": 2020, "fiscal_revenue_sum_yi": fiscal_sum, "fiscal_revenue_local_total_yi": round(fiscal, 4),
            "rd_sum_yi": rd_sum, "rd_national_yi": rd_nation[0],
            "rd_over_yearbook_gdp_minus_bulletin_pp": gap}


def hex_columns(hex_df: pl.DataFrame, lattice) -> dict[str, pl.Series]:
    df = load()
    return {col: hex_by_province(hex_df, dict(zip(df["prov_adcode"], df[col])))
            for col in ("income", "fiscal_per_cap", "rd_intensity")}


def report() -> dict:
    df = load()
    return {"checks": checks(load_manifest(SOURCE, SEED_ROOT)),
            "province_values": {r["prov_adcode"]: {k: round(r[k], 6) for k in ("income", "fiscal_per_cap", "rd_intensity")}
                                for r in df.iter_rows(named=True)}}


CATEGORY = "economy"
USED_FOR = "省级人均可支配收入、人均一般公共预算收入、R&D 经费投入强度（2020）"
LENS_DIGITS = {"income": 0, "fiscal_per_cap": 0, "rd_intensity": 4}
_PROV = "省级口径（2020 年，国家统计局），格值为所在省的值，跨省界格取主导省。"


def _specs():
    df = load()
    return [
        ("income", "income", "人均可支配收入", "Disposable Income per Capita", "living", "元 / 年", "cny", "income", "good",
         "2020 年全体居民人均可支配收入（《中国统计年鉴—2021》表 6-18，住户调查）。" + _PROV,
         "linear", outward_domain(df["income"].to_list(), 5000.0)),
        ("fiscal_per_cap", "fiscal_per_cap", "人均一般公共预算收入", "Fiscal Revenue per Capita", "economy", "元 / 人",
         "cny", "fiscal", "good",
         "2020 年地方一般公共预算收入（年鉴表 7-5）÷ 七普常住人口。" + _PROV,
         "log", (3000.0, 30000.0)),
        ("rd_intensity", "rd_intensity", "R&D 研发投入强度", "R&D Intensity", "knowledge", "R&D 经费 / 地区生产总值",
         "pct", "rd", "good",
         "2020 年研究与试验发展经费与地区生产总值之比（《2020 年全国科技经费投入统计公报》附表 2）。" + _PROV,
         "linear", outward_domain(df["rd_intensity"].to_list(), 0.005)),
    ]


LENS_SPECS = census_structure._Lazy(_specs)
LENS_GRANULARITY = {lid: "state" for lid in ("income", "fiscal_per_cap", "rd_intensity")}
LENS_EXTRA = {lid: {"note_zh": "省级口径（2020 年，国家统计局）", "note_en": "Province level (2020, NBS)"}
              for lid in LENS_GRANULARITY}
