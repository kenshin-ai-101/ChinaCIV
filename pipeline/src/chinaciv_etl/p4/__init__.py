"""
[INPUT]: 依赖 p1.archive 的 PIPELINE_ROOT 与 fetch_all.sha256_file
[OUTPUT]: 对外提供 SEED_ROOT（data_seed/p4）与 original(source, manifest, key) 入库原件核验函数
[POS]: p4 包原件底座，与 p2/originals 同构；P4 的 CAAC 2025 Excel、MOT 2025 PDF 与 OurAirports 中国子集均原样入库
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

from pathlib import Path

from ..fetch_all import sha256_file
from ..p1.archive import PIPELINE_ROOT

SEED_ROOT = PIPELINE_ROOT / "data_seed/p4"


def original(source: str, manifest: dict, key: str) -> Path:
    entry = manifest["originals"][key]
    path = SEED_ROOT / source / entry["file"]
    if not path.exists() or sha256_file(path) != entry["sha256"]:
        raise ValueError(f"Archived P4 original missing or changed: {source}/{entry['file']}")
    return path
