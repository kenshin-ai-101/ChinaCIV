"""
[INPUT]: 依赖 data_products/p1 的 coverage.json、hex_lenses 与点位产物（先核格网摘要与 parquet 哈希），
         依赖 seed_p1.SEEDERS 登记的来源模块所声明的 LENS_SPECS、CATEGORY、USED_FOR、frontend_layer()，
         依赖 data_seed/p1 清单的出处元数据
[OUTPUT]: 对外提供 lens_specs()、published_p1(products, grid_digest, hex_df, insets) → (视角数组, 视角规格, 来源记录, 图层字典) 或 None
[POS]: P1 产物到前端 JSON 的唯一出口，被 build_all 调用，与 pop_growth.published_hex_rates 同一契约：
       产物缺失或格网摘要不符就不发布。本模块不认识任何具体来源，口径与色带域都由来源模块自己声明
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import json
from pathlib import Path

import polars as pl

from ..fetch_all import sha256_file
from .archive import load_manifest

# LENS_SPECS 元组：(视角 id, 产物列, 中文名, 英文名, 分组, 单位, 格式, 色带, 优劣, 说明, 色阶, 色带域)


def _registry() -> dict:
    from ..seed_p1 import SEEDERS  # 延迟导入：seed_p1 → p1 各模块，避免循环
    return SEEDERS


def lens_specs() -> list[tuple[str, tuple]]:
    """[(来源, 规格元组)]，按登记顺序。"""
    return [(name, spec) for name, module in _registry().items() for spec in module.LENS_SPECS]


def _source_record(name: str, module) -> dict:
    m = load_manifest(name)
    return {"id": name, "category": module.CATEGORY, "title": m["title"], "title_en": m["title"],
            "publisher": m["publisher"], "homepage": m["homepage"], "vintage": m["vintage"],
            "used_for": module.USED_FOR, "files_count": len(m["seed_files"])}


def published_p1(products: Path, grid_digest: str, hex_df: pl.DataFrame, insets: dict):
    report_path = products / "coverage.json"
    if not report_path.exists():
        return None
    report = json.loads(report_path.read_bytes())
    if report["grid_input_digest"] != grid_digest:
        print("[p1] Run build_p1 for this grid to publish P1 lenses")
        return None
    for name, digest in report["parquet_sha256"].items():
        if sha256_file(products / f"{name}.parquet") != digest:
            raise ValueError(f"P1 product checksum mismatch: {name}")
    lenses = pl.read_parquet(products / "hex_lenses.parquet")
    if lenses["hex_id"].to_list() != hex_df["hex_id"].to_list():
        raise ValueError("P1 hex lenses do not match the grid")

    arrays, specs, sources, layers = {}, [], [], {}
    for name, module in _registry().items():
        published = False
        for lid, col, zh, en, grp, unit, fmt, ramp, higher, desc, scale, domain in module.LENS_SPECS:
            if col not in lenses.columns:
                continue  # 产物早于来源登记，等 build_p1 重跑
            arrays[lid] = [None if v is None else round(float(v), 3) for v in lenses[col].to_list()]
            specs.append((lid, zh, en, grp, unit, fmt, ramp, higher, name, desc, scale, domain, "hex"))
            published = True
        if hasattr(module, "frontend_layer"):
            layers[module.LAYER_KEY] = module.frontend_layer(products, hex_df, insets)
            published = True
        if published:
            sources.append(_source_record(name, module))
    return arrays, specs, sources, layers
