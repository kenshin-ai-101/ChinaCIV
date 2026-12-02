"""
[INPUT]: 依赖 p1.archive 的 PIPELINE_ROOT
[OUTPUT]: 对外提供 SEED_ROOT（data_seed/p5）
[POS]: p5 包原件与种子底座，与 p4/__init__.py 同构；P5 归档 60 座中华奇观名录与 10 类特色城区公开认定规则
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from ..p1.archive import PIPELINE_ROOT

SEED_ROOT = PIPELINE_ROOT / "data_seed/p5"
