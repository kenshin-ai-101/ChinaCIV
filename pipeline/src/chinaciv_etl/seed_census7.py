"""
[INPUT]: 依赖 data_seed/census7_county/ 的来源清单与 sources/ 原件（京津七普公报 PDF、国家统计局七普分省表、
         郑州七普公报、各省 City Population 分县表；河北分县表与六普共用 census6_county 下的归档件），
         依赖 citypopulation 的表格解析
[OUTPUT]: 对外提供 render_seed()、verify_archive()、province_controls()；命令行 `python -m chinaciv_etl.seed_census7 --check`
[POS]: M2 七普分县种子的可复现生成器。residents_2020.csv 由本模块从归档原件逐字节重建；
       县界对齐（合并、改码、更名）与地市估算值核平都以清单数据声明，不在代码里硬编码
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import argparse
import csv
import html
import io
import json
import re
import sys
from pathlib import Path

from .citypopulation import rows as cp_rows
from .fetch_all import sha256_file

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "data_seed/census7_county"
HEADER = ["county_code", "county_name", "residents_2020", "source_id"]


# ============================================================
#  原件解析
# ============================================================
def _flat(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw)))


def _pdf_text(path: Path) -> str:
    from pypdf import PdfReader  # 仅京津公报为 PDF，按需加载
    return " ".join(p.extract_text() for p in PdfReader(path).pages)


def province_controls(path: Path) -> dict[str, int]:
    """国家统计局七普公报第三号表 3-1：省名（去空格）→ 2020 年常住人口。"""
    text = _flat(path.read_text(encoding="utf-8"))
    table = text[text.index("表 3-1"):text.index("现役军人")]
    return {name.replace(" ", ""): int(n) for name, n in
            re.findall(r"([一-鿿][一-鿿 ]*?) (\d{6,10}) [\d.]+ [\d.]+", table)}


def bulletin_rows(entry: dict) -> dict[str, int]:
    """京津七普公报的分区表：公报区名 → 人数。只取首次出现，后文的受教育程度表同样以区名开头。"""
    text = re.sub(r"\s+", " ", _pdf_text(SEED / entry["file"]))
    out = {}
    for name, n in re.findall(r"([一-鿿]+区) (\d+) [\d.]+ [\d.]+", text):
        out.setdefault(name, int(n))
    return out


def citypopulation_counties(entry: dict) -> dict[str, tuple[str, int]]:
    return {code: (name, c2020) for code, name, _, c2020 in cp_rows(SEED / entry["file"])
            if len(code) == 6 and code[:2] == entry["region_code"][:2]}


# ============================================================
#  县界对齐与地市核平
# ============================================================
def align_units(source: dict[str, tuple[str, int]], units: dict) -> dict[str, tuple[str, int]]:
    """按清单把来源单元合并或改码到 DataV 县界单元；被引用的来源单元必须全部存在且只用一次。"""
    out, used = dict(source), set()
    for code, unit in units.items():
        parts = unit["parts"]
        if not any(p in source for p in parts):
            continue  # 该单元属于其他省的来源表
        if any(p not in source or p in used for p in parts):
            raise ValueError(f"Boundary unit {code} references missing or reused parts {parts}")
        used.update(parts)
        for p in parts:
            out.pop(p)
        out[code] = (unit["name"], sum(source[p][1] for p in parts))
    return out


def reconcile_prefectures(counties: dict[str, tuple[str, int]], rules: dict) -> dict[str, tuple[str, int]]:
    """来源对含开发区的县给出估算值、县加总≠市公报时，差额由这些估算县按人数比例吸收（最大余数法）。"""
    out = dict(counties)
    for prefix, rule in rules.items():
        if not any(c.startswith(prefix) for c in out):
            continue
        total = sum(n for c, (_, n) in out.items() if c.startswith(prefix))
        estimated = sorted(rule["estimated"])
        base = sum(out[c][1] for c in estimated)
        target = base + rule["resident_total"] - total
        shares = [target * out[c][1] / base for c in estimated]
        people = [int(s) for s in shares]
        order = sorted(range(len(estimated)), key=lambda i: (-(shares[i] - people[i]), estimated[i]))
        for i in order[:target - sum(people)]:
            people[i] += 1
        for c, n in zip(estimated, people):
            out[c] = (out[c][0], n)
    return out


# ============================================================
#  种子生成与原件核验
# ============================================================
def render_seed() -> bytes:
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    official = province_controls(SEED / manifest["province_controls"]["file"])
    records = []
    for source_id, entry in manifest["sources"].items():
        if entry["kind"] == "bulletin_pdf":
            reported = bulletin_rows(entry)
            names = entry["bulletin_names"]
            counties = {code: (name, reported[names.get(name, name)]) for code, name in entry["counties"].items()}
        else:
            counties = citypopulation_counties(entry)
            counties = align_units(counties, manifest["boundary_units"])
            counties = reconcile_prefectures(counties, manifest["prefecture_reconciliation"])
        total = sum(n for _, n in counties.values())
        if total != official[entry["province"]] or total != entry["resident_total"]:
            raise ValueError(f"{source_id} sums to {total}, official {official[entry['province']]}")
        records += [(code, name, n, source_id) for code, (name, n) in counties.items()]
    buf = io.StringIO()
    out = csv.writer(buf, lineterminator="\n")
    out.writerow(HEADER)
    out.writerows(sorted(records))
    return buf.getvalue().encode("utf-8")


def verify_archive(manifest: dict, read_documents: bool = False):
    """每份原件须存在且 SHA-256 与清单一致；read_documents 时再核对地市控制数确实写在公报正文里。"""
    entries = [manifest["province_controls"], *manifest["sources"].values(),
               *manifest["prefecture_reconciliation"].values()]
    for entry in entries:
        if "file" in entry and sha256_file(SEED / entry["file"]) != entry["sha256"]:
            raise ValueError(f"Archived census source checksum mismatch: {entry['file']}")
    if read_documents:
        for prefix, rule in manifest["prefecture_reconciliation"].items():
            if "file" in rule and str(rule["resident_total"]) not in _flat((SEED / rule["file"]).read_text()):
                raise ValueError(f"Prefecture bulletin {prefix} does not state {rule['resident_total']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="只核对，不写入种子表")
    args = parser.parse_args()
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    verify_archive(manifest, read_documents=True)
    data = render_seed()
    path = SEED / "residents_2020.csv"
    if args.check:
        if data != path.read_bytes():
            sys.exit("residents_2020.csv differs from archived sources")
        print("census7 seed matches archived sources")
        return
    path.write_bytes(data)
    print(f"wrote {path} ({len(data)} bytes); update manifest csv_sha256 if it changed")


if __name__ == "__main__":
    main()
