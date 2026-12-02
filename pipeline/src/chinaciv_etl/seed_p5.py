"""
[INPUT]: 依赖 p5 来源模块（wonders、districts）的 render_seed() 与 data_seed/p5/<来源>/manifest.json
[OUTPUT]: 命令行 `python -m chinaciv_etl.seed_p5 [--check] [来源 ...]`；对外提供 SEEDERS（P5 来源登记表）
[POS]: P5 中华奇观与 10 类特色城区种子生成器入口，复用 seed_p1.cli 同一套归档与逐字节 --check 流程
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from .p5 import SEED_ROOT, districts, wonders
from .seed_p1 import cli

SEEDERS = {m.SOURCE: m for m in (wonders, districts)}

if __name__ == "__main__":
    cli(__doc__, SEEDERS, SEED_ROOT, "seed_p5")
