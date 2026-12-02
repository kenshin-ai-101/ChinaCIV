"""
[INPUT]: 依赖 p4 各来源模块（caac_airports、mot_ports、national_corridors）的 render_seed() 与 data_seed/p4/<来源>/manifest.json
[OUTPUT]: 命令行 `python -m chinaciv_etl.seed_p4 [--check] [来源 ...]`；对外提供 SEEDERS（P4 来源登记表）
[POS]: P4 点位与大动脉种子生成器入口，复用 seed_p1.cli 同一套归档与逐字节 --check 流程
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from .p4 import SEED_ROOT, caac_airports, mot_ports, national_corridors
from .seed_p1 import cli

SEEDERS = {m.SOURCE: m for m in (caac_airports, mot_ports, national_corridors)}

if __name__ == "__main__":
    cli(__doc__, SEEDERS, SEED_ROOT, "seed_p4")
