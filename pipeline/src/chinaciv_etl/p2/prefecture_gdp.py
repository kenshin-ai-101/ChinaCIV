"""
[INPUT]: 依赖 originals 的入库原件（英文维基 "List of prefecture-level divisions of China by GDP" 固定修订 1370039454 的
         wikitext；《中国统计年鉴》2022/2023/2024 表 3-9 的图片），依赖同目录人工转录表 yearbook_gdp_transcribed.csv，
         依赖 data_work/pref_meta.json（M1 DataV 地级单元名称与代码），依赖 pypinyin 做名称匹配
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、checks()、hex_columns()、report()、
          LENS_SPECS（gdp_per_cap）、LENS_GRANULARITY、LENS_EXTRA()（逐省年份）
[POS]: P2 地市人均 GDP 来源（第三方汇编，官方核对）。2026-11-30 协调者拍板方案 (2)：GDP 与人均 GDP 取维基表同年份、
       同常住人口口径的列，不与七普混年份；各省年份 2021–2023 不一（福建、西藏、新疆省内逐行不一）。
       四个直辖市不在维基表中，取年鉴表 3-9 的 2022 年人均地区生产总值（官方）。
       名称匹配：拼音自动匹配，多音字与少数民族地名由清单 name_overrides 声明；数值重复等抄录错误由清单 excluded_rows 声明并留空。
       核对：单一年份的省，地市 GDP 合计对同年年鉴省 GDP 求差额；年份混杂的省只报分年小计。
       年鉴 2022 年起只发布图片，省级数由人工转录，render_seed 逐行验证 一+二+三产 = GDP（±0.25 亿元）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import json
import re
import unicodedata

import polars as pl

from ..build_all import WORK_DIR
from ..p1.archive import csv_bytes, emit, load_manifest
from .census_structure import _Lazy
from .originals import SEED_ROOT, original
from .tables import MAINLAND

SOURCE = "wiki_prefecture_gdp"
SEED = SEED_ROOT / SOURCE / "prefecture_gdp.csv"
YEARBOOK = SEED_ROOT / SOURCE / "yearbook_gdp_transcribed.csv"
HEADER = ["pref_adcode", "name_zh", "wiki_title", "prov_adcode", "year", "gdp_yi", "gdp_per_cap", "source", "excluded"]
PROVINCE_EN = {"Anhui": "340000", "Fujian": "350000", "Gansu": "620000", "Guangdong": "440000", "Guangxi": "450000",
               "Guizhou": "520000", "Hainan": "460000", "Hebei": "130000", "Heilongjiang": "230000", "Henan": "410000",
               "Hubei": "420000", "Hunan": "430000", "Inner Mongolia": "150000", "Jiangsu": "320000",
               "Jiangxi": "360000", "Jilin": "220000", "Liaoning": "210000", "Ningxia": "640000", "Qinghai": "630000",
               "Shaanxi": "610000", "Shandong": "370000", "Shanxi": "140000", "Sichuan": "510000",
               "Tibet Autonomous Region": "540000", "Xinjiang": "650000", "Yunnan": "530000", "Zhejiang": "330000"}
MUNICIPALITIES = ("110000", "120000", "310000", "500000")
MUNICIPAL_YEAR = "2022"
_ZH_SUFFIX = ("布依族苗族自治州", "苗族侗族自治州", "土家族苗族自治州", "哈尼族彝族自治州", "傣族景颇族自治州", "傈僳族自治州",
              "白族自治州", "彝族自治州", "藏族羌族自治州", "藏族自治州", "蒙古族藏族自治州", "回族自治州", "朝鲜族自治州",
              "哈萨克自治州", "柯尔克孜自治州", "蒙古自治州", "壮族苗族自治州", "傣族自治州", "自治州", "地区", "盟", "市")
_EN_DROP = r"\b(Autonomous Prefecture|Prefecture|League|City|Mongol|Kazakh|Kirghiz|Hui|Tibetan|Yi|Bai|Dai|Hani|Zhuang|" \
           r"Miao|Dong|Buyei|Tujia|Korean|Qiang|Lisu|Jingpo|and)\b"


# ============================================================
#  维基表解析
# ============================================================
def _num(cell: str) -> float:
    return float(re.sub(r'style="[^"]*"\s*\|', "", cell).replace(",", "").strip())


def wiki_rows(text: str) -> list[dict]:
    """逐行 (英文条目, 英文省名, GDP 十亿元, 人均 GDP 元, 年份)。省名与年份多用 rowspan，个别行自带年份覆盖。"""
    body = text[text.index('{| class="wikitable'):]
    body = body[:body.index("\n|}\n")]
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)  # 注释掉的省直辖县级市不计
    body = re.sub(r"<ref[^>]*/>", "", body)
    body = re.sub(r"<ref[^>]*>.*?</ref>", "", body, flags=re.S)
    province = year = None
    out = []
    for row in re.split(r"\n\|-{2,}[^\n]*", body)[1:]:
        cells = [x[1:].strip() for x in row.strip().split("\n") if x.startswith("|")]
        if not cells:
            continue
        rest = cells[1:]
        m = re.match(r'rowspan="\d+"\s*\|\s*(.*)', rest[0])
        if m and not re.search(r"\d", re.sub(r"\[\[.*?\]\]", "", m.group(1))):
            province, rest = m.group(1), rest[1:]
        values, row_year = rest[1:], None
        if len(values) == 5:
            ym = re.match(r'(?:rowspan="\d+"\s*\|)?\s*(\d{4})', values[4])
            if values[4].lstrip().startswith("rowspan"):
                year = ym.group(1)
            else:
                row_year = ym.group(1)
            values = values[:4]
        if len(values) != 4:
            raise ValueError(f"Unexpected wiki row: {cells}")
        title = re.search(r"\[\[([^\]|]+)", cells[0]).group(1)
        out.append({"title": title, "province": re.search(r"\[\[([^\]|]+)", province).group(1),
                    "gdp_bn": _num(values[0]), "gdp_per_cap": _num(values[2]), "year": row_year or year})
    return out


def _norm(s: str) -> str:
    s = "".join(ch for ch in unicodedata.normalize("NFKD", s) if not unicodedata.combining(ch))
    return re.sub(r"[^a-z]", "", s.lower())


def _core_zh(name: str) -> str:
    for suffix in _ZH_SUFFIX:
        if name.endswith(suffix) and len(name) > len(suffix) + 1:
            return name[: -len(suffix)]
    return name


def prefectures() -> dict[str, dict]:
    """M1 DataV 地级单元（不含直辖市辖区与省直辖县级单位）。"""
    meta = json.loads((WORK_DIR / "pref_meta.json").read_bytes())
    return {k: v for k, v in meta.items() if k.endswith("00") and not v.get("is_municipality_district")
            and v["prov_adcode"] in MAINLAND}


def match(rows: list[dict], overrides: dict[str, str]) -> dict[str, str]:
    """英文条目 → 地级代码。先查清单声明，再按拼音唯一匹配；匹配不上或一对多即报错。"""
    from pypinyin import lazy_pinyin
    prefs = prefectures()
    by_name = {(v["prov_adcode"], v["name"]): k for k, v in prefs.items()}
    out = {}
    for r in rows:
        prov = PROVINCE_EN[r["province"]]
        if r["title"] in overrides:
            out[r["title"]] = by_name[(prov, overrides[r["title"]])]
            continue
        core = _norm(re.sub(_EN_DROP, "", re.sub(r"\(.*?\)", "", r["title"].split(",")[0])))
        hits = [k for k, v in prefs.items() if v["prov_adcode"] == prov
                and _norm("".join(lazy_pinyin(_core_zh(v["name"])))) == core]
        if len(hits) != 1:
            raise ValueError(f"Wiki title {r['title']!r} matches {hits}; declare it in name_overrides")
        out[r["title"]] = hits[0]
    if len(set(out.values())) != len(out):
        raise ValueError("Two wiki rows map to one prefecture")
    return out


def yearbook() -> dict[tuple[str, str], dict]:
    """人工转录的年鉴表 3-9：(年份, 省代码) → 行；逐行核 一+二+三产 = GDP。"""
    codes = {name: code for code, name in MAINLAND.items()}
    out = {}
    with YEARBOOK.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            parts = sum(float(r[k]) for k in ("primary_yi", "secondary_yi", "tertiary_yi"))
            if abs(float(r["gdp_yi"]) - parts) > 0.25:
                raise ValueError(f"Transcription fails GDP = sum of sectors: {r}")
            out[(r["year"], codes[r["province"]])] = r
    if len(out) != 3 * len(MAINLAND):
        raise ValueError("Yearbook transcription must cover 31 provinces × 2021–2023")
    return out


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rows = wiki_rows(original(SOURCE, manifest, "enwiki_rev1370039454").read_text(encoding="utf-8"))
    codes = match(rows, manifest["name_overrides"])
    prefs = prefectures()
    seen: dict[tuple, str] = {}
    excluded = manifest["excluded_rows"]
    records = []
    for r in rows:
        key = (r["gdp_bn"], r["gdp_per_cap"])
        if key in seen and r["title"] not in excluded:
            raise ValueError(f"{r['title']} repeats the values of {seen[key]}; declare it in excluded_rows")
        seen.setdefault(key, r["title"])
        code = codes[r["title"]]
        records.append([code, prefs[code]["name"], r["title"], prefs[code]["prov_adcode"], r["year"],
                        f"{r['gdp_bn'] * 10:.1f}", f"{r['gdp_per_cap']:.0f}", "enwiki", excluded.get(r["title"], "")])
    book = yearbook()
    for code in MUNICIPALITIES:
        r = book[(MUNICIPAL_YEAR, code)]
        records.append([code, MAINLAND[code] + "市", "", code, MUNICIPAL_YEAR, r["gdp_yi"], r["gdp_per_cap_cny"],
                        "nbs_yearbook_3_9", ""])
    records.sort()
    return {SEED.name: emit(SEED, csv_bytes(HEADER, records), check),
            YEARBOOK.name: emit(YEARBOOK, YEARBOOK.read_bytes(), True),
            **{entry["file"]: entry["sha256"] for entry in manifest["originals"].values()}}


# ============================================================
#  读取、核对与铺格
# ============================================================
def load() -> pl.DataFrame:
    return pl.read_csv(SEED, schema_overrides={"pref_adcode": pl.String, "prov_adcode": pl.String, "year": pl.String,
                                               "excluded": pl.String, "wiki_title": pl.String},
                       infer_schema_length=None)


def checks() -> dict:
    """逐省：年份、地市数、地市 GDP 合计与同年年鉴省 GDP 的差额；年份混杂的省只给分年小计。"""
    df = load().filter(pl.col("source") == "enwiki")
    book = yearbook()
    out = {}
    for prov in sorted(df["prov_adcode"].unique()):
        sub = df.filter(pl.col("prov_adcode") == prov)
        years = sorted(sub["year"].unique())
        entry = {"province": MAINLAND[prov], "years": years, "prefectures": sub.height,
                 "excluded": sub.filter(pl.col("excluded").is_not_null())["wiki_title"].to_list()}
        if len(years) == 1 and not entry["excluded"]:
            official = float(book[(years[0], prov)]["gdp_yi"])
            total = round(float(sub["gdp_yi"].sum()), 1)
            entry.update(sum_gdp_yi=total, official_gdp_yi=official, gap_yi=round(total - official, 1),
                         gap_pct=round((total - official) / official * 100, 2))
        else:
            entry["subtotals_by_year"] = {y: round(float(sub.filter(pl.col("year") == y)["gdp_yi"].sum()), 1)
                                          for y in years}
            entry["not_comparable"] = "省内年份不一" if len(years) > 1 else "有剔除行"
        out[prov] = entry
    return out


def _values() -> dict[str, float]:
    df = load().filter(pl.col("excluded").is_null())
    return dict(zip(df["pref_adcode"], df["gdp_per_cap"].cast(pl.Float64)))


def hex_columns(hex_df: pl.DataFrame, lattice) -> dict[str, pl.Series]:
    """格值 = 格主导地级单元的人均 GDP；直辖市取全市值；省直辖县级单位、三沙、剔除行与港澳台留空。"""
    values = _values()
    out = []
    for prov, pref in zip(hex_df["prov_adcode"].to_list(), hex_df["dom_pref"].to_list()):
        key = prov if prov in MUNICIPALITIES else pref
        out.append(values.get(key) if prov in MAINLAND else None)
    return {"gdp_per_cap": pl.Series(out, dtype=pl.Float64)}


def report() -> dict:
    df = load()
    prefs = prefectures()
    covered = set(df.filter(pl.col("excluded").is_null())["pref_adcode"])
    return {"rows": df.height, "wiki_revision": 1370039454,
            "years": dict(df.group_by("year").len().sort("year").iter_rows()),
            "excluded": dict(df.filter(pl.col("excluded").is_not_null()).select("name_zh", "excluded").iter_rows()),
            "prefectures_without_value": sorted(prefs[k]["name"] for k in prefs if k not in covered),
            "province_checks": checks()}


def vintages() -> dict[str, str]:
    df = load()
    out = {}
    for prov in sorted(df["prov_adcode"].unique()):
        years = sorted(df.filter(pl.col("prov_adcode") == prov)["year"].unique())
        out[prov] = years[0] if len(years) == 1 else f"{years[0]}–{years[-1]}"
    return out


CATEGORY = "economy"
USED_FOR = "地市人均 GDP（维基汇编，各省 2021–2023 不同年份）"
LENS_GRANULARITY = {"gdp_per_cap": "city"}
LENS_DIGITS = 0


def LENS_EXTRA() -> dict:
    return {"gdp_per_cap": {
        "note_zh": "地市口径：英文维基汇编（据各地统计年鉴），各省年份 2021–2023 不一，跨省比较需留意；直辖市为 2022 年鉴值",
        "note_en": "Prefecture level, Wikipedia compilation; vintages 2021–2023 differ by province",
        "vintage_by_prov": vintages()}}


def _specs():
    return [("gdp_per_cap", "gdp_per_cap", "人均 GDP（地市）", "GDP per Capita (Prefecture)", "economy", "元 / 人", "cny",
             "gdp_pc", "good",
             "地级单元人均地区生产总值（维基表所列年份与年平均常住人口口径），格值取格所属地级单元；"
             "省直辖县级单位、三沙与抄录错误行留空。",
             "log", (15000.0, 260000.0))]


LENS_SPECS = _Lazy(_specs)
