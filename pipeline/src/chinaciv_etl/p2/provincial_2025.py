"""
[INPUT]: 依赖 data_seed/p2/nbs_provincial_2025/originals/ 入库原件：
         1) 国家统计局《2025年全国科技经费投入统计公报》HTML（31省2025年R&D经费与强度）
         2) 国家统计局《2025年国民经济和社会发展统计公报》HTML（2025全国GDP/人口/汇率7.1429控制数）
         3) 国家统计局《2025年全国1%人口抽样调查主要数据公报》HTML（2025-11-01全国结构基准）
         4) 国家统计局《中国统计年鉴—2025》表2-5、3-9、6-18、7-5原图及经恒等校验的 yearbook2025_transcribed.csv
         5) 英文维基修订1373819856（31省+港澳2025年GDP与人口，附2026各省官方公报引用）及修订1388828167（台湾2025名义GDP）
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、load_all_34()、sample_2025_benchmark()、checks()、
          hex_columns()、report()、LENS_SPECS（income 2024、fiscal_per_cap 2024、rd_intensity 2025）
[POS]: P2 时效性升级来源（替代旧 2020 年省级经济表），把 34 省 GDP/人口与 31 省 R&D 升级至 2025 年，
       把 31 省三次产业/人均可支配收入/一般公共预算收入升级至 2024 年官方年鉴核实数；
       31 省 2025 GDP 经 2025 官方 R&D 公报反算强度逐省差 ≤0.01 个百分点
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import re
from pathlib import Path

import polars as pl

from ..p1.archive import csv_bytes, emit, load_manifest
from . import census_structure
from .originals import SEED_ROOT, original
from .provincial import hex_by_province, load_csv, outward_domain
from .tables import MAINLAND, NATION

SOURCE = "nbs_provincial_2025"
SEED_DIR = SEED_ROOT / SOURCE
SEED = SEED_DIR / "province_macro_2025.csv"
TRANSCRIBED = SEED_DIR / "yearbook2025_transcribed.csv"

HEADER = [
    "prov_adcode", "province", "is_mainland",
    "pop_2025_wan", "gdp_2025_yi", "gdp_pc_2025_cny",
    "rd_2025_yi", "rd_intensity_2025_pct",
    "pop_2024_wan", "gdp_2024_yi", "primary_2024_yi", "secondary_2024_yi", "tertiary_2024_yi",
    "income_2024_cny", "fiscal_2024_yi",
]

EN_TO_ADCODE = {
    "Beijing": "110000", "Tianjin": "120000", "Hebei": "130000", "Shanxi": "140000",
    "Inner Mongolia": "150000", "Liaoning": "210000", "Jilin": "220000", "Heilongjiang": "230000",
    "Shanghai": "310000", "Jiangsu": "320000", "Zhejiang": "330000", "Anhui": "340000",
    "Fujian": "350000", "Jiangxi": "360000", "Shandong": "370000", "Henan": "410000",
    "Hubei": "420000", "Hunan": "430000", "Guangdong": "440000", "Guangxi": "450000",
    "Hainan": "460000", "Chongqing": "500000", "Sichuan": "510000", "Guizhou": "520000",
    "Yunnan": "530000", "Tibet": "540000", "Shaanxi": "610000", "Gansu": "620000",
    "Qinghai": "630000", "Ningxia": "640000", "Xinjiang": "650000",
    "Hong Kong": "810000", "Macau": "820000",
}
ZH_TO_ADCODE = {v: k for k, v in MAINLAND.items()}
ALL_NAMES = {**MAINLAND, "710000": "台湾", "810000": "香港", "820000": "澳门"}


def _parse_rd_2025(path: Path) -> tuple[dict[str, tuple[float, float]], tuple[float, float]]:
    html = path.read_text(encoding="utf-8")
    tables = re.findall(r"<table[^>]*>.*?</table>", html, re.S)
    tbl = tables[2]
    out: dict[str, tuple[float, float]] = {}
    nation: tuple[float, float] | None = None
    for tr in re.findall(r"<tr[^>]*>.*?</tr>", tbl, re.S):
        cells = [re.sub(r"<.*?>|\s+|&nbsp;", "", c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S)]
        if len(cells) != 3 or cells[0] == "地区":
            continue
        if cells[0] == NATION:
            nation = (float(cells[1]), float(cells[2]))
        elif cells[0] in ZH_TO_ADCODE:
            out[ZH_TO_ADCODE[cells[0]]] = (float(cells[1]), float(cells[2]))
    if len(out) != 31 or nation is None:
        raise ValueError(f"2025 R&D table incomplete: got {len(out)} provinces, nation={nation}")
    return out, nation


def _parse_usd_cny_2025(path: Path) -> float:
    plain = re.sub(r"<[^>]+>", " ", path.read_text(encoding="utf-8"))
    plain = re.sub(r"\s+", " ", plain)
    m = re.search(r"全年人民币平均汇率为\s*1\s*美元兑\s*([\d.]+)\s*元人民币", plain)
    if not m:
        raise ValueError("Could not parse 2025 USD/CNY avg exchange rate from NBS 2025 communique")
    return float(m.group(1))


def _parse_enwiki_33(path: Path) -> dict[str, tuple[float, float, int]]:
    """Return {adcode: (pop_2025_wan, gdp_2025_yi, gdp_pc_2025_cny)} for 31 mainland + HK + MO."""
    txt = path.read_text(encoding="utf-8")
    m_tbl = re.search(r"\{\|[^\n]*\n\|\+ List of 31 provincial-level.*?\|\}", txt, re.S)
    if not m_tbl:
        raise ValueError("Could not find 2025 provincial GDP per capita table in enwiki original")
    out: dict[str, tuple[float, float, int]] = {}
    for blk in m_tbl.group(0).split("|-"):
        clean = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^/]*/>", "", blk, flags=re.S)
        clean = re.sub(r"\s+", " ", clean).strip()
        if "||" not in clean or "Mainland China" in clean:
            continue
        parts = [p.strip() for p in clean.split("||")]
        links = re.findall(r"\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", parts[0])
        if not links:
            continue
        en = links[-1][1] or links[-1][0]
        adcode = EN_TO_ADCODE.get(en)
        if not adcode:
            continue
        pc_cny = int(round(float(parts[1].replace(",", ""))))
        gdp_yi = round(float(parts[5].replace(",", "")) / 100.0, 2)  # million CNY -> 亿元
        pop_wan = round(float(parts[6].replace(",", "").replace("|}", "").strip()) / 10.0, 2)  # thousand -> 万人
        out[adcode] = (pop_wan, gdp_yi, pc_cny)
    if len(out) != 33:
        raise ValueError(f"Expected 33 divisions (31 mainland + HK + MO), got {len(out)}")
    return out


def _parse_taiwan_2025(path: Path, usd_cny: float) -> tuple[float, float, int]:
    """Parse 2025 Taiwan nominal GDP (USD bn) & GDP per capita (USD) from archived IMF WEO table."""
    txt = path.read_text(encoding="utf-8")
    m = re.search(r"\|-\s*\n\|2025\s*\n(.*?)\n\|-", txt, re.S)
    if not m:
        raise ValueError("Could not find 2025 row in Economy_of_Taiwan original")
    nums = re.findall(r"\{\{[^}]+\}\}([\d,.]+)", m.group(1))
    # Columns: GDP PPP bn, GDP/cap PPP, GDP nominal bn USD, GDP/cap nominal USD
    gdp_usd_bn = float(nums[2].replace(",", ""))
    gdp_pc_usd = float(nums[3].replace(",", ""))
    gdp_yi_cny = round(gdp_usd_bn * 10.0 * usd_cny, 1)  # $1B = 10 亿美元
    gdp_pc_cny = int(round(gdp_pc_usd * usd_cny))
    pop_wan = round((gdp_usd_bn * 1e9 / gdp_pc_usd) / 1e4, 2)
    return pop_wan, gdp_yi_cny, gdp_pc_cny


def _load_transcribed_2024() -> tuple[dict[str, dict[str, float]], dict[str, float]]:
    if not TRANSCRIBED.exists():
        raise FileNotFoundError(TRANSCRIBED)
    by_code: dict[str, dict[str, float]] = {}
    nation: dict[str, float] = {}
    with TRANSCRIBED.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            p = r["province"].strip()
            if p == NATION:
                nation = {
                    "pop_2024_wan": float(r["pop_2024_wan"]),
                    "income_2024_cny": float(r["income_2024_cny"]),
                    "fiscal_2024_yi": float(r["fiscal_2024_yi"]),
                }
                continue
            code = ZH_TO_ADCODE[p]
            row = {k: float(r[k]) for k in r if k != "province"}
            # Mathematical check: primary + secondary + tertiary == gdp (±0.15 亿元)
            if abs((row["primary_2024_yi"] + row["secondary_2024_yi"] + row["tertiary_2024_yi"]) - row["gdp_2024_yi"]) > 0.15:
                raise ValueError(f"NDSJ 2025 C03-09 3-sector sum mismatch for {p}")
            by_code[code] = row
    if len(by_code) != 31:
        raise ValueError(f"Expected 31 mainland provinces in yearbook2025_transcribed.csv, got {len(by_code)}")
    # Check 31-province fiscal sum vs 地方合计
    fsum = round(sum(v["fiscal_2024_yi"] for v in by_code.values()), 2)
    if abs(fsum - nation["fiscal_2024_yi"]) > 0.1:
        raise ValueError(f"2024 fiscal sum {fsum} != 地方合计 {nation['fiscal_2024_yi']}")
    return by_code, nation


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rd_map, rd_nat = _parse_rd_2025(original(SOURCE, manifest, "nbs_2025_rd_communique"))
    usd_cny = _parse_usd_cny_2025(original(SOURCE, manifest, "nbs_2025_communique"))
    wiki_33 = _parse_enwiki_33(original(SOURCE, manifest, "enwiki_prov_gdp_pc_2025"))
    tw_2025 = _parse_taiwan_2025(original(SOURCE, manifest, "enwiki_economy_of_taiwan"), usd_cny)
    yb24, _ = _load_transcribed_2024()

    # Cross-check 31 mainland 2025 GDP against official 2025 R&D intensity
    for code in sorted(MAINLAND):
        rd_yi, rd_pct = rd_map[code]
        gdp_yi = wiki_33[code][1]
        if abs(rd_yi / gdp_yi * 100.0 - rd_pct) > 0.02:
            raise ValueError(f"2025 R&D/GDP mismatch for {MAINLAND[code]}: {rd_yi}/{gdp_yi} vs {rd_pct}%")

    rd_sum = round(sum(v[0] for v in rd_map.values()), 1)
    if abs(rd_sum - rd_nat[0]) > 1.0:
        raise ValueError(f"2025 R&D sum {rd_sum} != national {rd_nat[0]}")

    rows = []
    for code in sorted(ALL_NAMES):
        is_ml = code in MAINLAND
        pop25, gdp25, pc25 = tw_2025 if code == "710000" else wiki_33[code]
        if is_ml:
            rd_yi, rd_pct = rd_map[code]
            y = yb24[code]
            rows.append([
                code, ALL_NAMES[code], "1",
                f"{pop25:.2f}", f"{gdp25:.2f}", str(pc25),
                f"{rd_yi:.1f}", f"{rd_pct:.2f}",
                f"{y['pop_2024_wan']:.0f}", f"{y['gdp_2024_yi']:.1f}",
                f"{y['primary_2024_yi']:.1f}", f"{y['secondary_2024_yi']:.1f}", f"{y['tertiary_2024_yi']:.1f}",
                f"{y['income_2024_cny']:.0f}", f"{y['fiscal_2024_yi']:.2f}",
            ])
        else:
            rows.append([
                code, ALL_NAMES[code], "0",
                f"{pop25:.2f}", f"{gdp25:.2f}", str(pc25),
                "", "", "", "", "", "", "", "", "",
            ])

    from ..fetch_all import sha256_file
    # Verify every archived original on disk against manifest sha256
    orig_digests = {
        manifest["originals"][k]["file"]: sha256_file(original(SOURCE, manifest, k))
        for k in sorted(manifest["originals"])
    }
    return {
        SEED.name: emit(SEED, csv_bytes(HEADER, rows), check),
        TRANSCRIBED.name: sha256_file(TRANSCRIBED),
        **orig_digests,
    }


def load_all_34() -> pl.DataFrame:
    return load_csv(SEED).sort("prov_adcode")


def load() -> pl.DataFrame:
    """Mainland 31 provinces with derived 2024 fiscal_per_cap and 2025 rd_intensity."""
    df = load_all_34().filter(pl.col("is_mainland") == 1)
    return df.with_columns(
        (pl.col("fiscal_2024_yi") * 1e8 / (pl.col("pop_2024_wan") * 1e4)).alias("fiscal_per_cap"),
        (pl.col("rd_intensity_2025_pct") / 100.0).alias("rd_intensity"),
        pl.col("income_2024_cny").cast(pl.Float64).alias("income"),
    ).sort("prov_adcode")


def sample_2025_benchmark(manifest: dict | None = None) -> dict:
    """Parse official 2025-11-01 1% National Population Sample Survey benchmark from archived HTML."""
    m = manifest or load_manifest(SOURCE, SEED_ROOT)
    plain = re.sub(r"\s+|&nbsp;", "", re.sub(r"<[^>]+>", "", original(SOURCE, m, "nbs_2025_pop1pct_communique").read_text(encoding="utf-8")))
    def grab(pat: str) -> float:
        hit = re.search(pat, plain)
        if not hit:
            raise ValueError(f"2025 1% pop survey pattern not found: {pat}")
        return float(hit.group(1))
    pop_wan = grab(r"全国人口为([\d.]+)万人")
    college_wan = grab(r"大专及以上）文化程度的人口为([\d.]+)万人")
    return {
        "vintage": "2025-11-01",
        "source": "国家统计局《2025年全国1%人口抽样调查主要数据公报》",
        "pop_wan": pop_wan,
        "sex_ratio": grab(r"总人口性别比（以女性为100，男性对女性的比例）为([\d.]+)"),
        "age_0_14_pct": round(grab(r"0—14岁人口为[\d.]+万人，占([\d.]+)%") / 100.0, 4),
        "age_65p_pct": round(grab(r"65岁及以上人口为[\d.]+万人，占([\d.]+)%") / 100.0, 4),
        "urbanization_pct": round(grab(r"居住在城镇的人口为[\d.]+万人，占([\d.]+)%") / 100.0, 4),
        "college_wan": college_wan,
        "college_pct": round(college_wan / pop_wan, 4),
    }


def checks(manifest: dict) -> dict:
    df = load()
    _, rd_nat = _parse_rd_2025(original(SOURCE, manifest, "nbs_2025_rd_communique"))
    usd_cny = _parse_usd_cny_2025(original(SOURCE, manifest, "nbs_2025_communique"))
    _, yb_nat = _load_transcribed_2024()
    rd_sum = round(float(df["rd_2025_yi"].sum()), 1)
    fiscal_sum = round(float(df["fiscal_2024_yi"].sum()), 2)
    gdp25_sum = round(float(df["gdp_2025_yi"].sum()), 1)
    pop25_sum = round(float(df["pop_2025_wan"].sum()), 1)
    max_rd_gap = max(
        abs(r["rd_2025_yi"] / r["gdp_2025_yi"] * 100.0 - r["rd_intensity_2025_pct"])
        for r in df.iter_rows(named=True)
    )
    return {
        "gdp_pop_rd_year": 2025,
        "income_fiscal_sectors_year": 2024,
        "usd_cny_2025": usd_cny,
        "gdp_2025_31prov_sum_yi": gdp25_sum,
        "pop_2025_31prov_sum_wan": pop25_sum,
        "rd_2025_sum_yi": rd_sum,
        "rd_2025_national_yi": rd_nat[0],
        "rd_2025_max_intensity_gap_pp": round(max_rd_gap, 4),
        "fiscal_2024_sum_yi": fiscal_sum,
        "fiscal_2024_local_total_yi": yb_nat["fiscal_2024_yi"],
        "income_2024_national_cny": yb_nat["income_2024_cny"],
        "sample_2025_pop": sample_2025_benchmark(manifest),
    }


def hex_columns(hex_df: pl.DataFrame, lattice) -> dict[str, pl.Series]:
    df = load()
    return {col: hex_by_province(hex_df, dict(zip(df["prov_adcode"], df[col])))
            for col in ("income", "fiscal_per_cap", "rd_intensity")}


def report() -> dict:
    df = load()
    return {
        "checks": checks(load_manifest(SOURCE, SEED_ROOT)),
        "province_values": {
            r["prov_adcode"]: {k: round(r[k], 6) for k in ("income", "fiscal_per_cap", "rd_intensity")}
            for r in df.iter_rows(named=True)
        },
    }


CATEGORY = "economy"
USED_FOR = "2025 年 34 省 GDP/人口与 31 省 R&D 强度；2024 年 31 省人均可支配收入、一般公共预算收入与三次产业"
LENS_DIGITS = {"income": 0, "fiscal_per_cap": 0, "rd_intensity": 4}


def _specs():
    df = load()
    return [
        ("income", "income", "人均可支配收入", "Disposable Income per Capita", "living", "元 / 年", "cny", "income", "good",
         "2024 年全体居民人均可支配收入（《中国统计年鉴—2025》表 6-18，住户调查）。省级口径，跨省界格取主导省。",
         "linear", outward_domain(df["income"].to_list(), 5000.0)),
        ("fiscal_per_cap", "fiscal_per_cap", "人均一般公共预算收入", "Fiscal Revenue per Capita", "economy", "元 / 人",
         "cny", "fiscal", "good",
         "2024 年地方一般公共预算收入（《中国统计年鉴—2025》表 7-5）÷ 2024 年末常住人口（表 2-5）。省级口径。",
         "log", (3500.0, 35000.0)),
        ("rd_intensity", "rd_intensity", "R&D 研发投入强度", "R&D Intensity", "knowledge", "R&D 经费 / 地区生产总值",
         "pct", "rd", "good",
         "2025 年研究与试验发展经费与地区生产总值之比（《2025 年全国科技经费投入统计公报》附表 2）。省级口径。",
         "linear", outward_domain(df["rd_intensity"].to_list(), 0.005)),
    ]


LENS_SPECS = census_structure._Lazy(_specs)
LENS_GRANULARITY = {lid: "state" for lid in ("income", "fiscal_per_cap", "rd_intensity")}
LENS_EXTRA = {
    "income": {"note_zh": "省级口径（2024 年，《中国统计年鉴—2025》）", "note_en": "Province level (2024, NBS Yearbook 2025)"},
    "fiscal_per_cap": {"note_zh": "省级口径（2024 年，《中国统计年鉴—2025》）", "note_en": "Province level (2024, NBS Yearbook 2025)"},
    "rd_intensity": {"note_zh": "省级口径（2025 年，国家统计局科技经费公报）", "note_en": "Province level (2025, NBS R&D Communique)"},
}
