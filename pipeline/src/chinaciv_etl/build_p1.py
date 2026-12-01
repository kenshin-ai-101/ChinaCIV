"""
Build P1 direct-link lenses and point products on the native M1 grid.

[INPUT]: 依赖 build_all 的 M1 格网缓存（data_work）与 DataV 省界，依赖 seed_p1.SEEDERS 登记的来源模块：
         先核各来源种子哈希，再调用模块的 hex_columns()（格网视角列）、products()（点位产物与报告段）、report()
[OUTPUT]: data_products/p1/ 下 hex_lenses（各来源视角列）、点位来源各自的 parquet 与 coverage.json；
          对外提供 hex_lenses()、build(registry, root, output)（build_p2 以 P2 登记表复用）
[POS]: P1 正常构建入口（python -m chinaciv_etl.build_p1），与 build_census7 并列；产物经临时目录原子替换，
       之后运行 build_all 才把视角与点位发布到前端。新增来源只需在 seed_p1.SEEDERS 登记并实现上述接口
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import json
import shutil
import tempfile
from pathlib import Path

import numpy as np
import polars as pl

from .build_all import PIPELINE_ROOT, RAW_DIR, WORK_DIR
from .fetch_all import sha256_file
from .grid.hex_grid import grid_input_digest
from .p1.archive import SEED_ROOT, verify_seed_files
from .p1.lattice import HexLattice
from .seed_p1 import SEEDERS

OUTPUT = PIPELINE_ROOT / "data_products/p1"
BOUNDARY = RAW_DIR / "mnr_boundaries/china_100000_full.json"


def _stats(values: np.ndarray) -> dict:
    v = values[np.isfinite(values)]
    return {"hexes": int(v.size), "no_data": int(values.size - v.size),
            "zero": int((v == 0).sum()),
            **{f"p{p:02d}": round(float(np.percentile(v, p)), 3) for p in (2, 5, 50, 95, 98)},
            "min": round(float(v.min()), 3), "max": round(float(v.max()), 3)}


def hex_lenses(hex_df: pl.DataFrame, registry: dict = SEEDERS) -> pl.DataFrame:
    lattice = HexLattice(hex_df)
    cols = {"hex_id": hex_df["hex_id"]}
    for module in registry.values():
        if hasattr(module, "hex_columns"):
            cols.update(module.hex_columns(hex_df, lattice))
    frame = pl.DataFrame(cols)
    floats = [c for c, t in frame.schema.items() if t == pl.Float64]
    return frame.with_columns(pl.col(c).fill_nan(None) for c in floats)


def build(registry: dict = SEEDERS, root: Path = SEED_ROOT, output: Path = OUTPUT) -> None:
    meta = json.loads((WORK_DIR / "grid_meta.json").read_text())
    digest = grid_input_digest(RAW_DIR)
    if meta.get("input_digest") != digest:
        raise SystemExit("Grid cache is stale: run build_all first")
    seeds = {name: verify_seed_files(name, root)["seed_files"] for name in registry}
    hex_df = pl.read_parquet(WORK_DIR / "hex_grid.parquet")

    lenses = hex_lenses(hex_df, registry)
    tables, sections = {"hex_lenses": lenses}, {}
    for name, module in registry.items():
        if hasattr(module, "products"):
            produced, sections[name] = module.products(BOUNDARY)
            tables.update(produced)
        elif hasattr(module, "report"):
            sections[name] = module.report()

    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as tmp:
        paths = {}
        for name, table in tables.items():
            paths[name] = Path(tmp) / f"{name}.parquet"
            table.write_parquet(paths[name], statistics=False)
        report = {
            "grid_input_digest": digest,
            "seed_files": seeds,
            "parquet_sha256": {name: sha256_file(p) for name, p in paths.items()},
            "lenses": {c: _stats(lenses[c].cast(pl.Float64).fill_null(np.nan).to_numpy())
                       for c in lenses.columns if c != "hex_id"},
            "sources": sections,
        }
        stats = Path(tmp) / "coverage.json"
        stats.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
        for stale in output.glob("*.parquet"):
            if stale.stem not in tables:
                stale.unlink()
        for product in (*paths.values(), stats):
            shutil.move(product, output / product.name)
    print(json.dumps({k: report[k] for k in ("lenses", "sources")}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    build()
