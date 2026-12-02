"""
[INPUT]: 依赖 originals 的入库原件（国家统计局《中国人口普查年鉴—2020》表 1-1、1-1a/b/c、1-5、3-2、1-6 的 xls，
         七普公报第四、五、六号网页），依赖 tables 的分省解析、provincial 的省值铺格与定域，
         依赖 data_seed/census7_county/residents_2020.csv 的逐县七普人数（省合计控制）
[OUTPUT]: 对外提供 SOURCE、render_seed(manifest, check)、load()、checks()、hex_columns()、report()、
          LENS_SPECS（aging_65、urbanization、sex_ratio、college_pct）、LENS_GRANULARITY、LENS_EXTRA、LENS_DIGITS
[POS]: P2 七普人口结构来源（官方，省级）。City Population 县详情页因 robots.txt 禁止 Claude 抓取，
       2026-11-30 协调者确认本阶段老龄化、城镇化、性别比、学历只做省级；县级是否改走地市公报待主人决定。
       种子 province_structure.csv 从年鉴 xls 逐字节重建，三重核对：省人口合计 = 年鉴表 1-1 = M2 七普种子逐省合计；
       65+ 占比、性别比、大专及以上每 10 万人与公报表 5-2、4-1、6-1 逐省一致，任何不符即报错
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
from pathlib import Path

import polars as pl

from ..p1.archive import csv_bytes, emit
from .originals import SEED_ROOT, original
from .provincial import hex_by_province, load_csv, outward_domain
from .tables import MAINLAND, NATION, bulletin_rows, flat_text, xls_province_rows

SOURCE = "nbs_census7_structure"
SEED = SEED_ROOT / SOURCE / "province_structure.csv"
CENSUS7 = SEED_ROOT.parent / "census7_county/residents_2020.csv"
AGE_GROUPS = ["0", "1_4", "5_9", "10_14", "15_19", "20_24", "25_29", "30_34", "35_39", "40_44", "45_49", "50_54",
              "55_59", "60_64", "65_69", "70_74", "75_79", "80_84", "85_89", "90_94", "95_99", "100p"]
EDU = ["none", "preschool", "primary", "junior", "senior", "college", "bachelor", "master", "doctor"]
HEADER = (["prov_adcode", "province", "residents", "male", "female", "city", "town", "rural",
           "age_0_14", "age_15_64", "age_65p"] + [f"age_{g}" for g in AGE_GROUPS]
          + ["pop_3p"] + [f"edu_{e}" for e in EDU])


def _int(v) -> int:
    if v == "" or v is None:
        raise ValueError("empty cell in census table")
    return int(round(float(v)))


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    t = {k: xls_province_rows(original(SOURCE, manifest, k)) for k in
         ("A0101", "A0101a", "A0101b", "A0101c", "A0105", "A0302", "A0106")}
    rows = []
    for code in [NATION, *sorted(MAINLAND)]:
        total, sexes = t["A0101"][code], t["A0105"][code]
        age = t["A0302"][code]
        edu = t["A0106"][code]
        row = [code if code != NATION else "000000", MAINLAND.get(code, NATION),
               _int(total[3]), _int(total[4]), _int(total[5]),
               _int(t["A0101a"][code][3]), _int(t["A0101b"][code][3]), _int(t["A0101c"][code][3]),
               _int(age[1]), _int(age[2]), _int(age[3])]
        row += [_int(sexes[3 + 3 * i]) for i in range(len(AGE_GROUPS))]
        row += [_int(edu[0])] + [_int(edu[3 + 3 * i]) for i in range(len(EDU))]
        r = dict(zip(HEADER, row))
        if (r["city"] + r["town"] + r["rural"] != r["residents"] or r["male"] + r["female"] != r["residents"]
                or r["age_0_14"] + r["age_15_64"] + r["age_65p"] != r["residents"]
                or sum(r[f"age_{g}"] for g in AGE_GROUPS) != r["residents"]
                or sum(r[f"edu_{e}"] for e in EDU) != r["pop_3p"]):
            raise ValueError(f"census yearbook tables disagree internally for {r['province']}")
        rows.append(row)
    return {SEED.name: emit(SEED, csv_bytes(HEADER, rows), check),
            **{entry["file"]: entry["sha256"] for entry in manifest["originals"].values()}}


def load() -> pl.DataFrame:
    """31 省（不含全国行）及派生比率。college_pct 按常住人口算，与公报"每 10 万人口中大学文化程度人数"同分母。"""
    df = load_csv(SEED).filter(pl.col("prov_adcode") != "000000")
    college = pl.col("edu_college") + pl.col("edu_bachelor") + pl.col("edu_master") + pl.col("edu_doctor")
    return df.with_columns(
        (pl.col("age_65p") / pl.col("residents")).alias("aging_65"),
        ((pl.col("city") + pl.col("town")) / pl.col("residents")).alias("urbanization"),
        (pl.col("male") / pl.col("female") * 100).alias("sex_ratio"),
        (college / pl.col("residents")).alias("college_pct"),
    ).sort("prov_adcode")


def checks(manifest: dict) -> dict:
    """省人口对 M2 七普种子；65+ 占比、性别比对公报；大专及以上每 10 万人对公报（登记差异，不强求相等）。"""
    df = load()
    seeds: dict[str, int] = {}
    with CENSUS7.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            seeds[r["county_code"][:2] + "0000"] = seeds.get(r["county_code"][:2] + "0000", 0) + int(r["residents_2020"])
    pop_gap = {r["prov_adcode"]: r["residents"] - seeds[r["prov_adcode"]] for r in df.iter_rows(named=True)
               if r["residents"] != seeds[r["prov_adcode"]]}
    if pop_gap:
        raise ValueError(f"census yearbook residents differ from M2 county seed: {pop_gap}")
    b4 = bulletin_rows(flat_text(original(SOURCE, manifest, "bulletin_4")), "表 4-1", "注释", 3)
    b5 = bulletin_rows(flat_text(original(SOURCE, manifest, "bulletin_5")), "表 5-2", "注释", 4)
    b6 = bulletin_rows(flat_text(original(SOURCE, manifest, "bulletin_6")), "表 6-1", "二、", 4)
    aging_gap, sex_gap, college_gap = {}, {}, {}
    for r in df.iter_rows(named=True):
        code = r["prov_adcode"]
        if round(r["aging_65"] * 100, 2) != b5[code][3]:
            aging_gap[code] = (round(r["aging_65"] * 100, 2), b5[code][3])
        if round(r["sex_ratio"], 2) != b4[code][2]:
            sex_gap[code] = (round(r["sex_ratio"], 2), b4[code][2])
        if int(round(r["college_pct"] * 1e5)) != int(b6[code][0]):
            college_gap[code] = (int(round(r["college_pct"] * 1e5)), int(b6[code][0]))
    if aging_gap or sex_gap or college_gap:
        raise ValueError(f"yearbook ratios differ from bulletin: aging {aging_gap} sex {sex_gap} college {college_gap}")
    return {"provinces": df.height, "residents": int(df["residents"].sum()),
            "residents_equal_m2_county_seed": True, "aging_65_equal_bulletin_5_2": True,
            "sex_ratio_equal_bulletin_4_1": True, "college_per_100k_equal_bulletin_6_1": True}


def hex_columns(hex_df: pl.DataFrame, lattice) -> dict[str, pl.Series]:
    df = load()
    return {col: hex_by_province(hex_df, dict(zip(df["prov_adcode"], df[col])))
            for col in ("aging_65", "urbanization", "sex_ratio", "college_pct")}


def report() -> dict:
    from ..p1.archive import load_manifest
    df = load()
    return {"checks": checks(load_manifest(SOURCE, SEED_ROOT)),
            "province_values": {r["prov_adcode"]: {k: round(r[k], 6) for k in
                                                   ("aging_65", "urbanization", "sex_ratio", "college_pct")}
                                for r in df.iter_rows(named=True)}}


# ============================================================
#  视角声明：色带域按 31 省实际分布外扩取整（provincial.outward_domain）
# ============================================================
def _domain(col: str, step: float) -> tuple[float, float]:
    return outward_domain(load()[col].to_list(), step)


CATEGORY = "people"
USED_FOR = "省级老龄化率、城镇化率、性别比、大专及以上学历占比"
LENS_DIGITS = {"aging_65": 4, "urbanization": 3, "sex_ratio": 2, "college_pct": 3}
_PROV = "省级口径：格值为所在省的七普值，跨省界格取主导省；县级待定。"


def _specs():
    return [
        ("aging_65", "aging_65", "老龄化率（65岁+）", "Age 65+ Share", "people", "常住人口占比", "pct", "aging",
         "neutral", "七普 65 岁及以上人口占常住人口比重（《中国人口普查年鉴—2020》表 3-2）。" + _PROV,
         "linear", _domain("aging_65", 0.01)),
        ("urbanization", "urbanization", "常住人口城镇化率", "Urbanization Rate", "culture", "常住人口占比", "pct", "urban",
         "neutral", "七普城市与镇人口占常住人口比重（年鉴表 1-1a、1-1b）。" + _PROV,
         "linear", _domain("urbanization", 0.05)),
        ("sex_ratio", "sex_ratio", "性别比（女=100）", "Sex Ratio (F=100)", "people", "男 / 女 × 100", "dec1", "sex_ratio",
         "neutral", "七普常住人口性别比（年鉴表 1-1）。" + _PROV, "linear", _domain("sex_ratio", 2.0)),
        ("college_pct", "college_pct", "大专及以上学历", "College+ Share", "knowledge", "常住人口占比", "pct", "college",
         "good", "七普大专及以上（专科、本科、硕士、博士）人口占常住人口比重（年鉴表 1-6），与公报每 10 万人口口径一致。" + _PROV,
         "linear", _domain("college_pct", 0.02)),
    ]


class _Lazy(list):
    """LENS_SPECS 需读种子算色带域；延迟到首次访问，导入模块不触发 I/O（首次生成种子前种子尚不存在）。"""
    def __init__(self, factory):
        super().__init__()
        self._factory = factory

    def _fill(self):
        if not super().__len__():
            self.extend(self._factory())

    def __iter__(self):
        self._fill()
        return super().__iter__()

    def __len__(self):
        self._fill()
        return super().__len__()


LENS_SPECS = _Lazy(_specs)
LENS_GRANULARITY = {lid: "state" for lid in ("aging_65", "urbanization", "sex_ratio", "college_pct")}
LENS_EXTRA = {lid: {"note_zh": "省级口径（七普 2020，国家统计局）", "note_en": "Province level (2020 census, NBS)"}
              for lid in LENS_GRANULARITY}
