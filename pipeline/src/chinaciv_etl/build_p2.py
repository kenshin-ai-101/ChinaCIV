"""
Build P2 province- and prefecture-level structure and economy lenses on the native M1 grid.

[INPUT]: 依赖 build_p1.build 的阶段无关构建流程（格网摘要核对、种子哈希核对、hex_columns/products/report 接口），
         依赖 seed_p2.SEEDERS 登记的来源模块与 data_seed/p2 种子
[OUTPUT]: data_products/p2/ 下 hex_lenses 与 coverage.json（及来源模块的 products）
[POS]: P2 正常构建入口（python -m chinaciv_etl.build_p2），与 build_p1 并列，须在 build_all 之前运行
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from .build_all import PIPELINE_ROOT
from .build_p1 import build
from .p2.originals import SEED_ROOT
from .seed_p2 import SEEDERS

OUTPUT = PIPELINE_ROOT / "data_products/p2"

if __name__ == "__main__":
    build(SEEDERS, SEED_ROOT, OUTPUT)
