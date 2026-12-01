"""
City Population 行政区表的唯一解析器。

[INPUT]: 依赖 data_seed 下归档的 City Population 页面原件（.html 或 gzip -n 压缩的 .html.gz）
[OUTPUT]: 对外提供 read_page()、census_columns()、rows()
[POS]: seed_census6 与 seed_census7 共用的来源解析层。两份种子都从同一批原件逐字节重建，
       因此"哪一列是 C2010、哪一列是 C2020"只在这里判定一次
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import gzip
import html
import re
from pathlib import Path

C2010, C2020 = "C 2010-11-01", "C 2020-11-01"


def read_page(path: Path) -> str:
    data = path.read_bytes()
    return (gzip.decompress(data) if path.suffix == ".gz" else data).decode("utf-8")


def census_columns(text: str) -> list[str]:
    """表头中各人口列的日期标签，按出现顺序（每列在排序表头里只计一次）。"""
    head = re.search(r"<tr>\s*<th.*?</tr>", text, flags=re.S)
    return re.findall(r'data-colhead="([^"]+)"', head.group(0)) if head else []


def has_both_censuses(text: str) -> bool:
    return census_columns(text)[-2:] == [C2010, C2020]


def _number(cell: str):
    cell = html.unescape(re.sub(r"<.*?>", "", cell)).strip().replace(",", "")
    return int(cell) if cell.isdigit() else None


def rows(path: Path):
    """(代码, 中文名, C2010, C2020)，缺值为 None。只接受末两列恰为六普、七普的表。"""
    text = read_page(path)
    if not has_both_censuses(text):
        raise ValueError(f"{path.name} lacks paired C2010/C2020 columns")
    for row in re.findall(r"<tr[^>]*>.*?</tr>", text, flags=re.S):
        key = re.search(r' id="i([^"]+)"', row)
        if not key:
            continue
        name = re.sub(r"<.*?>", "", re.search(r'<td class="rnative">(.*?)</td>', row).group(1))
        pops = re.findall(r'<td class="rpop">(.*?)</td>', row)
        yield key[1], name, *map(_number, pops[-2:])
