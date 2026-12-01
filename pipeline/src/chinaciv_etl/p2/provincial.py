"""
[INPUT]: 依赖 polars，依赖 tables.MAINLAND 的 31 省代码
[OUTPUT]: 对外提供 hex_by_province(hex_df, values) 省值铺到格、outward_domain(values, step) 色带定域、
          load_csv(path) 读省级种子
[POS]: p2 省级口径视角的共用层。省级视角的格值就是格所属省（hex_grid 的主导省 prov_adcode）的省值，
       跨省界格只取主导省；港澳台与无主导省的格留空（大陆 31 省口径）。色带域统一由 outward_domain 按 31 省实际分布外扩取整
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import math
from pathlib import Path

import polars as pl

from .tables import MAINLAND


def hex_by_province(hex_df: pl.DataFrame, values: dict[str, float | None]) -> pl.Series:
    """省值 → 格值。未在 values 里的省（港澳台）留空。"""
    return pl.Series([values.get(p) if p in MAINLAND else None for p in hex_df["prov_adcode"].to_list()],
                     dtype=pl.Float64)


def outward_domain(values, step: float) -> tuple[float, float]:
    """色带域：31 省最小、最大值分别向下、向上取整到 step，保证没有一个省被截到端色。"""
    vals = [v for v in values if v is not None]
    lo = math.floor(round(min(vals) / step, 9)) * step
    hi = math.ceil(round(max(vals) / step, 9)) * step
    return (round(lo, 6), round(hi, 6))


def load_csv(path: Path) -> pl.DataFrame:
    return pl.read_csv(path, schema_overrides={"prov_adcode": pl.String}, infer_schema_length=None)
