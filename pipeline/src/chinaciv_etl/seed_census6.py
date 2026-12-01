"""
[INPUT]: 依赖 data_seed/census6_county/sources/ 下归档的六普来源原件（行政区划网北京表、天津六普公报、
         City Population 河北分县与乡镇表、各省乡镇表、17 份县级七普公报、国家统计局六普分省表），
         依赖 census7 种子表与清单（县名、代码、县界对齐单元、各省 City Population 分县原件），
         依赖 citypopulation 的表格解析
[OUTPUT]: 对外提供 render_seed()、verify_archive()、province_controls_2010()；
          命令行 `python -m chinaciv_etl.seed_census6 --check`
[POS]: M2 六普基期种子的可复现生成器。residents_2010.csv 由本模块从归档原件逐字节重建，
       pop_growth 只消费种子与清单，不再读取原件，保证构建与抓取解耦
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import argparse
import csv
import html
import io
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from .citypopulation import rows as citypopulation_rows
from .fetch_all import sha256_file

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "data_seed/census6_county"
SOURCES = SEED / "sources"
CENSUS7_SEED = ROOT / "data_seed/census7_county"
CENSUS7 = CENSUS7_SEED / "residents_2020.csv"
HEADER = ["county_code", "county_name", "reported_residents_2010",
          "township_observed_2010", "township_observed_2020", "source_id"]
# 天津六普公报仍用撤县设区前的县名
TIANJIN_OLD_NAMES = {"宁河区": "宁河县", "静海区": "静海县", "蓟州区": "蓟县"}


# ============================================================
#  原件解析
# ============================================================
def _text(raw: str) -> str:
    return re.sub(r"\s+", "", html.unescape(re.sub(r"<[^>]+>", " ", raw)))


def beijing_2010(names):
    """行政区划网北京表按 2020 区划列 C2000 / C2010 / C2020，取第二列。"""
    raw = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", (SOURCES / "beijing_xzqh_1001-11.htm").read_bytes().decode("gb18030")))
    out = {}
    for code, name in names.items():
        m = re.search(re.escape(name) + r" [\d,.]+ ([\d,]+) ([\d,]+) ([\d,]+) ", raw)
        out[code] = int(m.group(2).replace(",", ""))
    return out


def tianjin_2010(names):
    text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", (SOURCES / "tianjin_census6_bulletin.html").read_text())))
    return {code: int(re.search(re.escape(TIANJIN_OLD_NAMES.get(name, name)) + r" (\d+) ", text).group(1))
            for code, name in names.items()}


def hebei_tables():
    counties = {c: (n, a, b) for c, n, a, b in citypopulation_rows(SOURCES / "hebei_citypopulation_admin.html")
                if len(c) == 6}
    townships = defaultdict(list)
    for path in sorted((SOURCES / "townships").glob("*.html")):
        current = None
        for code, _, a, b in citypopulation_rows(path):
            if len(code) == 6:
                current = code
            elif len(code) > 6:
                townships[current].append((a, b))
    return counties, townships


def province_controls_2010(path: Path) -> dict[str, int]:
    """国家统计局六普年鉴表 1-1：省名（去空格）→ 2010 年常住人口（户数三列之后的人口合计）。"""
    text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", path.read_bytes().decode("gb18030"))))
    return {name.replace(" ", ""): int(n) for name, n in
            re.findall(r"([一-鿿][一-鿿 ]*?) \d+ \d+ \d+ (\d+) ", text)}


def national_tables(manifest7: dict, tables: dict):
    """京津冀以外：各省分县表的 C2010 按 DataV 县界单元合并；乡镇表两期分别加总有数的乡镇。

    返回 {DataV 代码: C2010（全部来源单元缺值时为 None）}、{DataV 代码: [(乡镇 C2010, C2020)]}。
    """
    unit_of = {p: code for code, unit in manifest7["boundary_units"].items() for p in unit["parts"]}
    reported = {}
    for entry in manifest7["sources"].values():
        if not entry["file"].startswith("sources/citypopulation/"):
            continue
        for code, _, c2010, _ in citypopulation_rows(CENSUS7_SEED / entry["file"]):
            if len(code) == 6 and code[:2] == entry["region_code"][:2]:
                reported.setdefault(unit_of.get(code, code), []).append(c2010)
    base = {code: (None if all(v is None for v in vs) else sum(v for v in vs if v is not None))
            for code, vs in reported.items()}
    townships = defaultdict(list)
    for entry in tables.values():
        current = None
        for code, _, a, b in citypopulation_rows(SEED / entry["file"]):
            if len(code) == 6:
                current = unit_of.get(code, code)
            elif len(code) > 6:
                townships[current].append((a, b))
    return base, townships


# ============================================================
#  种子生成与原件核验
# ============================================================
def render_seed() -> bytes:
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    manifest7 = json.loads((CENSUS7_SEED / "manifest.json").read_bytes())
    census7 = {r["county_code"]: r for r in csv.DictReader(io.StringIO(CENSUS7.read_text(encoding="utf-8")))}
    by_prefix = lambda p: {c: r["county_name"] for c, r in census7.items() if c.startswith(p)}
    bj, tj = beijing_2010(by_prefix("11")), tianjin_2010(by_prefix("12"))
    hebei, townships = hebei_tables()
    national, national_townships = national_tables(manifest7, manifest["sources"]["citypopulation"]["township_tables"])
    buf = io.StringIO()
    out = csv.writer(buf, lineterminator="\n")
    out.writerow(HEADER)
    for code, row in sorted(census7.items()):
        name = row["county_name"]
        if code.startswith("13"):
            src_name, c2010, c2020 = hebei[code]
            if src_name != name or c2020 != int(row["residents_2020"]):
                raise ValueError(f"Hebei source differs from census7 seed at {code}")
            sums = [sum(t[i] for t in townships[code] if t[i] is not None) for i in (0, 1)]
            out.writerow([code, name, c2010, *sums, "hebei"])
        elif code[:2] in ("11", "12"):
            out.writerow([code, name, (bj | tj)[code], "", "", "beijing" if code.startswith("11") else "tianjin"])
        else:
            pieces = national_townships.get(code)
            sums = [sum(t[i] for t in pieces if t[i] is not None) for i in (0, 1)] if pieces else ["", ""]
            c2010 = national[code]
            out.writerow([code, name, "" if c2010 is None else c2010, *sums, "citypopulation"])
    return buf.getvalue().encode("utf-8")


def _document_text(path: Path) -> str:
    if path.suffix == ".pdf":
        from pypdf import PdfReader  # 仅深州公报为 PDF，按需加载
        return re.sub(r"\s+", "", "".join(p.extract_text() for p in PdfReader(path).pages))
    return _text(path.read_text(errors="ignore"))


def verify_archive(manifest: dict, read_documents: bool = False):
    """每份原件须存在且 SHA-256 与清单一致；read_documents 时再核对公报正文含两期人数。"""
    hebei = manifest["sources"]["hebei"]
    entries = [manifest["sources"][k] for k in ("beijing", "tianjin", "hebei")] + [manifest["province_controls"]]
    entries += list(hebei["township_tables"].values()) + list(manifest["county_bulletins"].values())
    entries += list(manifest["sources"]["citypopulation"]["township_tables"].values())
    for entry in entries:
        path = SEED / entry["file"]
        if sha256_file(path) != entry["sha256"]:
            raise ValueError(f"Archived census source checksum mismatch: {entry['file']}")
    if read_documents:
        _verify_province_controls(manifest)
        for code, entry in manifest["county_bulletins"].items():
            text = _document_text(SEED / entry["file"])
            for key in ("residents_2010", "residents_2020"):
                if entry[key] is not None and str(entry[key]) not in text:
                    raise ValueError(f"Bulletin {code} does not state {key}={entry[key]}")


def _verify_province_controls(manifest: dict):
    """京津冀以外各省两期控制数须逐字等于国家统计局六普年鉴表 1-1 与七普公报表 3-1；
    来源分县回溯合计与六普省数不符的，差额须在清单 control_gaps_2010 中逐省登记。"""
    from .seed_census7 import province_controls
    manifest7 = json.loads((CENSUS7_SEED / "manifest.json").read_bytes())
    c2010 = province_controls_2010(SEED / manifest["province_controls"]["file"])
    c2020 = province_controls(CENSUS7_SEED / manifest7["province_controls"]["file"])
    for entry in manifest7["sources"].values():
        prefix = entry["region_code"][:2]
        if prefix in ("11", "12", "13"):
            continue
        name = entry["province"]
        gap = manifest["control_gaps_2010"].get(prefix, {}).get("gap", 0)
        if manifest["controls"].get(prefix) != [c2010[name] - gap, c2020[name]]:
            raise ValueError(f"Province control {prefix} differs from the national census tables")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="只核对，不写入种子表")
    args = parser.parse_args()
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    verify_archive(manifest, read_documents=True)
    data = render_seed()
    path = SEED / "residents_2010.csv"
    if args.check:
        if data != path.read_bytes():
            sys.exit("residents_2010.csv differs from archived sources")
        print("census6 seed matches archived sources")
        return
    path.write_bytes(data)
    print(f"wrote {path} ({len(data)} bytes); update manifest csv_sha256 if it changed")


if __name__ == "__main__":
    main()
