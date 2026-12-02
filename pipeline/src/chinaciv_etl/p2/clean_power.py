"""
[INPUT]: 依赖 originals 的入库原件（各省 2022 年统计公报或政府网站对公报的转载网页），依赖清单 province_status
         逐省登记的覆盖状态与缺失原因，依赖 tables.flat_text 与 MAINLAND，依赖 data_products/p1/power_provinces.parquet（WRI 基线）
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、report()、MIN_PROVINCES_TO_PUBLISH、LENS_SPECS（覆盖不足时为空）
[POS]: P2 省级清洁能源装机占比来源（官方，2022 年口径，与省级经济 2020 不同年）。2026-11-30 协调者拍板方案 (A)：
       总装机与火电等分类型装机取各省 2022 年统计公报，WAF 拦截、robots 禁止、公报不写分类型装机的省一律留空；
       覆盖不到 20 省时视角不发布，只入库并报告。实测只有 6 省给出完整分类型、2 省只给部分口径，因此 LENS_SPECS 为空。
       清洁占比 = 1 − 火电 ÷ 总装机（福建公报不给火电，按水核风光之和 ÷ 总装机）；安徽只给"新能源和可再生能源"、
       山东只给"可再生能源占比"，记为 partial，不与完整口径混用
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import re

import polars as pl

from ..build_all import PIPELINE_ROOT
from ..p1.archive import csv_bytes, emit, load_manifest
from .originals import SEED_ROOT, original
from .tables import MAINLAND, flat_text

SOURCE = "official_power_capacity_2022"
SEED = SEED_ROOT / SOURCE / "province_capacity_2022.csv"
WRI = PIPELINE_ROOT / "data_products/p1/power_provinces.parquet"
HEADER = ["prov_adcode", "province", "status", "total_mw", "thermal_mw", "hydro_mw", "nuclear_mw", "wind_mw", "solar_mw",
          "clean_share", "basis"]
MIN_PROVINCES_TO_PUBLISH = 20
_NUM = r"(\d+(?:\.\d+)?)万千瓦"


def _mw(text: str, pattern: str) -> float | None:
    m = re.search(pattern + _NUM, text)
    return round(float(m.group(1)) * 10, 1) if m else None


def parse(code: str, text: str) -> dict:
    """公报正文 → 分类型装机（MW）与清洁占比；口径写入 basis。"""
    text = re.sub(r"\s+", "", text)
    r = {"total_mw": _mw(text, r"(?<!能源)发电装机容量(?:达)?"), "thermal_mw": _mw(text, r"(?<!燃煤)火电装机容量"),
         "hydro_mw": _mw(text, r"水电装机容量"), "nuclear_mw": _mw(text, r"(?<!、)核电装机容量(?:达)?"),
         "wind_mw": _mw(text, r"(?:并网)?风电装机容量"), "solar_mw": _mw(text, r"(?:并网)?太阳能发电装机容量")}
    listed = re.search(r"水电、核电、并网风电、并网太阳能发电装机容量分别达" + "、".join([_NUM] * 4), text)
    if listed:  # 福建：总装机 + 四类清洁电源，未写火电
        r.update(zip(("hydro_mw", "nuclear_mw", "wind_mw", "solar_mw"),
                     (round(float(v) * 10, 1) for v in listed.groups())))
    if r["total_mw"] and r["thermal_mw"]:
        return r | {"status": "full", "clean_share": 1 - r["thermal_mw"] / r["total_mw"], "basis": "1−火电/总装机"}
    if r["total_mw"] and listed:
        clean = r["hydro_mw"] + r["nuclear_mw"] + r["wind_mw"] + r["solar_mw"]
        return r | {"status": "full", "clean_share": clean / r["total_mw"], "basis": "(水+核+风+光)/总装机"}
    renew = re.search(r"新能源和可再生能源发电装机容量" + _NUM, text)
    if r["total_mw"] and renew:  # 安徽
        return r | {"status": "partial", "clean_share": float(renew.group(1)) * 10 / r["total_mw"],
                    "basis": "新能源和可再生能源/总装机（火电只给燃煤口径）", "thermal_mw": None}
    share = re.search(r"可再生能源发电装机容量" + _NUM + r"，占电力装机容量的(\d+(?:\.\d+)?)%", text)
    if share:  # 山东：只给可再生能源占比，不含核电
        return r | {"status": "partial", "clean_share": float(share.group(2)) / 100,
                    "basis": "可再生能源占比（公报原值，不含核电）"}
    raise ValueError(f"{code}: bulletin has no usable capacity statement")


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rows = []
    for code in sorted(MAINLAND):
        status = manifest["province_status"][code]
        key = f"bulletin_{code}"
        if key in manifest["originals"]:
            r = parse(code, flat_text(original(SOURCE, manifest, key)))
            if r["status"] != status["status"]:
                raise ValueError(f"{code}: parsed {r['status']} but manifest says {status['status']}")
            rows.append([code, MAINLAND[code], r["status"]] +
                        ["" if r[k] is None else f"{r[k]:.1f}" for k in HEADER[3:9]] +
                        [f"{r['clean_share']:.4f}", r["basis"]])
        else:
            if status["status"] != "missing":
                raise ValueError(f"{code}: no archived bulletin but status {status['status']}")
            rows.append([code, MAINLAND[code], "missing"] + [""] * 7 + [status["reason"]])
    return {SEED.name: emit(SEED, csv_bytes(HEADER, rows), check),
            **{entry["file"]: entry["sha256"] for entry in manifest["originals"].values()}}


def load() -> pl.DataFrame:
    return pl.read_csv(SEED, schema_overrides={"prov_adcode": pl.String}, infer_schema_length=None)


def report() -> dict:
    df = load()
    full = df.filter(pl.col("status") == "full")
    wri = pl.read_parquet(WRI).select("prov_adcode", "total_mw", "wri_clean_share") if WRI.exists() else None
    compare = {}
    for r in df.filter(pl.col("status") != "missing").iter_rows(named=True):
        base = wri.filter(pl.col("prov_adcode") == r["prov_adcode"]).row(0, named=True) if wri is not None else {}
        compare[r["prov_adcode"]] = {"province": r["province"], "status": r["status"], "basis": r["basis"],
                                     "official_2022_total_mw": r["total_mw"], "official_2022_clean_share": r["clean_share"],
                                     "wri_total_mw": round(base.get("total_mw", 0.0), 1),
                                     "wri_clean_share": round(base.get("wri_clean_share", 0.0), 4)}
    return {"year": 2022, "full": full.height, "partial": df.filter(pl.col("status") == "partial").height,
            "missing": df.filter(pl.col("status") == "missing").height,
            "published": full.height >= MIN_PROVINCES_TO_PUBLISH,
            "missing_reasons": dict(df.filter(pl.col("status") == "missing").select("province", "basis").iter_rows()),
            "official_vs_wri": compare}


CATEGORY = "energy"
USED_FOR = "省级清洁能源装机占比（2022，覆盖不足 20 省，未发布）"
LENS_SPECS: list = []  # 完整口径只有 6 省，低于 MIN_PROVINCES_TO_PUBLISH，按协调者规则不发布
