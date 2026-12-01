"""
[INPUT]: 依赖 p2 各来源模块的 render_seed()，依赖 data_seed/p2/<来源>/manifest.json 的入库原件登记，依赖 seed_p1 的 run/cli
[OUTPUT]: 命令行 `python -m chinaciv_etl.seed_p2 [--check] [来源 ...]`；对外提供 SEEDERS（P2 来源登记表）
[POS]: P2 种子生成器入口，与 seed_p1 同一套流程（seed_p1.cli），只换登记表与种子根 data_seed/p2。
       新增来源只在 SEEDERS 加一行
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from .p2 import census_structure, clean_power, prefecture_gdp, provincial_economy
from .p2.originals import SEED_ROOT
from .seed_p1 import cli

SEEDERS = {m.SOURCE: m for m in (census_structure, provincial_economy, prefecture_gdp, clean_power)}

if __name__ == "__main__":
    cli(__doc__, SEEDERS, SEED_ROOT, "seed_p2")
