"""
[INPUT]: 依赖 xlrd 读国家统计局年鉴 .xls，依赖 provinces_seed 的 31 省简称与代码
[OUTPUT]: 对外提供 MAINLAND（31 省 adcode → 简称）、province_of(name)、xls_province_rows(path) → {adcode|'全国': [数值列]}、
          flat_text(path) 网页去标签纯文本、bulletin_rows(text, start, stop, ncols) 公报分省表解析
[POS]: p2 各官方来源共用的表格解析层。年鉴 xls 与公报网页的省名写法不一（"北    京""内蒙古""全  国"），
       只在这里统一成 adcode，各来源模块只关心列语义
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import html
import re
from pathlib import Path

import xlrd

from ..provinces_seed import PROVINCES_34

MAINLAND = {p.adcode: p.short_zh for p in PROVINCES_34 if p.is_mainland}
_BY_NAME = {name: code for code, name in MAINLAND.items()}
NATION = "全国"


def province_of(label: str) -> str | None:
    name = re.sub(r"\s+", "", str(label))
    if name in (NATION, "地方合计"):
        return NATION
    return _BY_NAME.get(name)


def xls_province_rows(path: Path) -> dict[str, list]:
    """首列能认出省名（或全国/地方合计）的行；其余列原样返回（数值为 float，空格为 ''）。"""
    sheet = xlrd.open_workbook(path).sheet_by_index(0)
    out = {}
    for r in range(sheet.nrows):
        key = province_of(sheet.cell_value(r, 0))
        if key and key not in out:
            out[key] = [sheet.cell_value(r, c) for c in range(1, sheet.ncols)]
    missing = set(MAINLAND) - set(out)
    if missing:
        raise ValueError(f"{path.name}: provinces missing {sorted(missing)}")
    return out


def flat_text(path: Path) -> str:
    raw = path.read_bytes().decode("utf-8")
    raw = re.sub(r"<script.*?</script>|<style.*?</style>", " ", raw, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw)))


def bulletin_rows(text: str, start: str, stop: str, ncols: int) -> dict[str, list[float]]:
    """公报正文中的分省表：从 start 到 stop 之间，"省 名 数 数 …" 逐行抽出 ncols 个数。"""
    i = text.index(start)
    table = text[i:text.index(stop, i)]
    num = r"(-?[\d.]+)"
    out = {}
    for m in re.finditer(r"([一-鿿](?: ?[一-鿿]){1,2}) " + " ".join([num] * ncols), table):
        key = province_of(m.group(1))
        if key and key not in out:
            out[key] = [float(x) for x in m.groups()[1:]]
    missing = set(MAINLAND) - set(out)
    if missing:
        raise ValueError(f"bulletin table {start!r}: provinces missing {sorted(missing)}")
    return out
