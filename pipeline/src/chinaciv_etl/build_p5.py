"""
Build P5 Chinese Wonders (60 custom-motif landmarks) and 10-Class City District catalog
on the native M1 grid.

[INPUT]: 依赖 data_work 格网摘要与 DataV 省界、seed_p5.SEEDERS 登记的 P5 来源种子、P4 2025 机场/港口产物
[OUTPUT]: data_products/p5/ 下 wonders/district_catalog/city_designations.parquet 与 coverage.json；
          对外提供 OUTPUT、build()、published_p5() 供 build_all.py 发布至 layers.json / cities.json / meta.json
[POS]: P5 正常构建入口（python -m chinaciv_etl.build_p5），与 build_p1 / build_p2 / build_p4 并列，须在 build_all 之前运行
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import json
import shutil
import tempfile
from pathlib import Path

import polars as pl

from .build_all import PIPELINE_ROOT, RAW_DIR, WORK_DIR
from .fetch_all import sha256_file
from .grid.hex_grid import grid_input_digest
from .p1.archive import load_manifest, verify_seed_files
from .p5 import SEED_ROOT, districts, wonders
from .seed_p5 import SEEDERS

OUTPUT = PIPELINE_ROOT / "data_products/p5"
BOUNDARY = RAW_DIR / "mnr_boundaries/china_100000_full.json"


def build() -> None:
    meta = json.loads((WORK_DIR / "grid_meta.json").read_text(encoding="utf-8"))
    digest = grid_input_digest(RAW_DIR)
    if meta.get("input_digest") != digest:
        raise SystemExit("Grid cache is stale: run build_all first")

    seeds = {name: verify_seed_files(name, SEED_ROOT)["seed_files"] for name in SEEDERS}
    tables: dict[str, pl.DataFrame] = {}
    sections: dict[str, dict] = {}
    for name, module in SEEDERS.items():
        produced, sections[name] = module.products(BOUNDARY)
        tables.update(produced)

    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        paths: dict[str, Path] = {}
        for name, table in tables.items():
            p = Path(tmp) / f"{name}.parquet"
            table.write_parquet(p, statistics=False)
            paths[name] = p

        report = {
            "grid_input_digest": digest,
            "seed_files": seeds,
            "parquet_sha256": {name: sha256_file(p) for name, p in paths.items()},
            "sources": sections,
        }
        cov_path = Path(tmp) / "coverage.json"
        cov_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        for stale in OUTPUT.glob("*.parquet"):
            if stale.stem not in tables:
                stale.unlink()
        for prod in (*paths.values(), cov_path):
            shutil.move(prod, OUTPUT / prod.name)

    print(json.dumps(sections, ensure_ascii=False, indent=2))


def published_p5(
    product_dir: Path,
    p4_dir: Path,
    grid_digest: str,
    insets: dict,
    cities: list[dict],
) -> tuple[dict, list[dict], dict] | None:
    """Verify P5 products against current grid_digest, enrich cities in-place, and return (layers_dict, sources_meta, nation_p5)."""
    cov_path = product_dir / "coverage.json"
    if not cov_path.exists():
        print("[p5] Run build_p5 for this grid to publish P5 wonders & districts")
        return None
    cov = json.loads(cov_path.read_text(encoding="utf-8"))
    if cov.get("grid_input_digest") != grid_digest:
        print("[p5] Run build_p5 for this grid to publish P5 wonders & districts")
        return None

    for name, expected in cov.get("parquet_sha256", {}).items():
        p = product_dir / f"{name}.parquet"
        if not p.exists() or sha256_file(p) != expected:
            print(f"[p5] Stale or missing {name}.parquet; run build_p5")
            return None

    wonders_df = pl.read_parquet(product_dir / "wonders.parquet")
    desig_df = pl.read_parquet(product_dir / "city_designations.parquet")

    airports_df = pl.read_parquet(p4_dir / "airports.parquet") if (p4_dir / "airports.parquet").exists() else None
    ports_df = pl.read_parquet(p4_dir / "ports.parquet") if (p4_dir / "ports.parquet").exists() else None

    wonders_layer, city_wonders = wonders.frontend_layer(wonders_df, insets, cities)
    district_summary = districts.enrich_cities_p5(
        cities, desig_df, wonders_layer, city_wonders, airports_df, ports_df, insets
    )

    by_cat = dict(wonders_df.group_by("category").len().sort("category").iter_rows())
    sources_meta = []
    for name, module in SEEDERS.items():
        m = load_manifest(name, SEED_ROOT)
        sources_meta.append({
            "id": name,
            "category": module.CATEGORY,
            "title": m["title"],
            "title_en": m["title"],
            "publisher": m["publisher"],
            "homepage": m["homepage"],
            "vintage": m["vintage"],
            "used_for": module.USED_FOR,
            "files_count": len(m["seed_files"]),
        })

    nation_p5 = {
        "wonders_count": wonders_df.height,
        "wonders_by_category": by_cat,
        **district_summary,
    }
    return {"wonders": wonders_layer}, sources_meta, nation_p5


if __name__ == "__main__":
    build()
