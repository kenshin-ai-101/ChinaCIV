"""
[INPUT]: 依赖 data_seed/census6_county/sources/ 下归档的六普来源原件（行政区划网北京表、天津六普公报、
         City Population 河北分县与 11 张乡镇表、17 份县级七普公报），依赖 census7 种子表的县名与代码
[OUTPUT]: 对外提供 render_seed()、verify_archive()；命令行 `python -m chinaciv_etl.seed_census6 --check`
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

from .fetch_all import sha256_file

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "data_seed/census6_county"
SOURCES = SEED / "sources"
CENSUS7 = ROOT / "data_seed/census7_county/residents_2020.csv"
HEADER = ["county_code", "county_name", "reported_residents_2010",
          "township_observed_2010", "township_observed_2020", "source_id"]
# 天津六普公报仍用撤县设区前的县名
TIANJIN_OLD_NAMES = {"宁河区": "宁河县", "静海区": "静海县", "蓟州区": "蓟县"}


# ============================================================
#  原件解析
# ============================================================
def _text(raw: str) -> str:
    return re.sub(r"\s+", "", html.unescape(re.sub(r"<[^>]+>", " ", raw)))


def citypopulation_rows(path: Path):
    """City Population 行政区表：(代码, 中文名, C2010, C2020)，缺值为 None。"""
    def number(cell):
        cell = html.unescape(re.sub(r"<.*?>", "", cell)).strip().replace(",", "")
        return int(cell) if cell.isdigit() else None

    for row in re.findall(r"<tr[^>]*>.*?</tr>", path.read_text(), flags=re.S):
        key = re.search(r' id="i([^"]+)"', row)
        if not key:
            continue
        name = re.sub(r"<.*?>", "", re.search(r'<td class="rnative">(.*?)</td>', row).group(1))
        pops = re.findall(r'<td class="rpop">(.*?)</td>', row)
        yield key[1], name, *map(number, pops[-2:])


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


# ============================================================
#  种子生成与原件核验
# ============================================================
def render_seed() -> bytes:
    census7 = {r["county_code"]: r for r in csv.DictReader(CENSUS7.open(encoding="utf-8"))
               if r["county_code"][:2] in ("11", "12", "13")}
    by_prefix = lambda p: {c: r["county_name"] for c, r in census7.items() if c.startswith(p)}
    bj, tj = beijing_2010(by_prefix("11")), tianjin_2010(by_prefix("12"))
    hebei, townships = hebei_tables()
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
        else:
            out.writerow([code, name, (bj | tj)[code], "", "", "beijing" if code.startswith("11") else "tianjin"])
    return buf.getvalue().encode("utf-8")


def _document_text(path: Path) -> str:
    if path.suffix == ".pdf":
        from pypdf import PdfReader  # 仅深州公报为 PDF，按需加载
        return re.sub(r"\s+", "", "".join(p.extract_text() for p in PdfReader(path).pages))
    return _text(path.read_text(errors="ignore"))


def verify_archive(manifest: dict, read_documents: bool = False):
    """每份原件须存在且 SHA-256 与清单一致；read_documents 时再核对公报正文含两期人数。"""
    hebei = manifest["sources"]["hebei"]
    entries = [manifest["sources"][k] for k in ("beijing", "tianjin", "hebei")]
    entries += list(hebei["township_tables"].values()) + list(manifest["county_bulletins"].values())
    for entry in entries:
        path = SEED / entry["file"]
        if sha256_file(path) != entry["sha256"]:
            raise ValueError(f"Archived census source checksum mismatch: {entry['file']}")
    if read_documents:
        for code, entry in manifest["county_bulletins"].items():
            text = _document_text(SEED / entry["file"])
            for key in ("residents_2010", "residents_2020"):
                if entry[key] is not None and str(entry[key]) not in text:
                    raise ValueError(f"Bulletin {code} does not state {key}={entry[key]}")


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
