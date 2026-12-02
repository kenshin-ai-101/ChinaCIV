"""
Build P4 transport/infrastructure point products (CAAC 2025 airports, MOT 2025 ports,
48 multimodal national corridors, and simplified OSM HSR skeleton) on the native M1 grid.

[INPUT]: 依赖 data_work 格网摘要与 DataV 省界、seed_p4.SEEDERS 登记的 P4 来源种子、P1 OSM 高铁线种子
[OUTPUT]: data_products/p4/ 下 airports/ports/corridors.parquet、hsr_lines.json 与 coverage.json；
          对外提供 OUTPUT、build()、published_p4() 供 build_all.py 发布至 layers.json / meta.json / states.json
[POS]: P4 正常构建入口（python -m chinaciv_etl.build_p4），与 build_p1 / build_p2 并列，须在 build_all 之前运行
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
from .p4 import SEED_ROOT, caac_airports, infra_layers, mot_ports, national_corridors
from .seed_p4 import SEEDERS

OUTPUT = PIPELINE_ROOT / "data_products/p4"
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

    hsr_polylines = infra_layers.build_hsr_lines_polylines(PIPELINE_ROOT)
    sections["hsr_lines"] = {
        "polylines": len(hsr_polylines),
        "vertices": sum(len(s) for s in hsr_polylines),
    }

    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        paths: dict[str, Path] = {}
        for name, table in tables.items():
            p = Path(tmp) / f"{name}.parquet"
            table.write_parquet(p, statistics=False)
            paths[name] = p

        hsr_path = Path(tmp) / "hsr_lines.json"
        hsr_path.write_text(json.dumps(hsr_polylines, separators=(",", ":")), encoding="utf-8")

        report = {
            "grid_input_digest": digest,
            "seed_files": seeds,
            "parquet_sha256": {name: sha256_file(p) for name, p in paths.items()},
            "hsr_lines_sha256": sha256_file(hsr_path),
            "sources": sections,
        }
        cov_path = Path(tmp) / "coverage.json"
        cov_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        for stale in OUTPUT.glob("*.parquet"):
            if stale.stem not in tables:
                stale.unlink()
        for prod in (*paths.values(), hsr_path, cov_path):
            shutil.move(prod, OUTPUT / prod.name)

    print(json.dumps(sections, ensure_ascii=False, indent=2))


def published_p4(product_dir: Path, grid_digest: str, insets: dict, states_out: list[dict]) -> tuple[dict, list[dict], dict] | None:
    """Verify P4 products against current grid_digest and return (layers_dict, sources_meta, nation_p4_stats)."""
    cov_path = product_dir / "coverage.json"
    if not cov_path.exists():
        print("[p4] Run build_p4 for this grid to publish P4 layers")
        return None
    cov = json.loads(cov_path.read_text(encoding="utf-8"))
    if cov.get("grid_input_digest") != grid_digest:
        print("[p4] Run build_p4 for this grid to publish P4 layers")
        return None

    for name, expected in cov.get("parquet_sha256", {}).items():
        p = product_dir / f"{name}.parquet"
        if not p.exists() or sha256_file(p) != expected:
            print(f"[p4] Stale or missing {name}.parquet; run build_p4")
            return None
    hsr_path = product_dir / "hsr_lines.json"
    if not hsr_path.exists() or sha256_file(hsr_path) != cov.get("hsr_lines_sha256"):
        print("[p4] Stale hsr_lines.json; run build_p4")
        return None

    airports_df = pl.read_parquet(product_dir / "airports.parquet")
    ports_df = pl.read_parquet(product_dir / "ports.parquet")
    corr_df = pl.read_parquet(product_dir / "corridors.parquet")
    hsr_lines = json.loads(hsr_path.read_text(encoding="utf-8"))

    airports_layer = caac_airports.frontend_layer(airports_df, insets)
    ports_layer = mot_ports.frontend_layer(ports_df, insets)
    corridors_layer = national_corridors.frontend_layer(corr_df)
    mines_layer = infra_layers.build_mines_layer(PIPELINE_ROOT, insets)
    prov_badges = infra_layers.build_prov_resource_badges(PIPELINE_ROOT, states_out)

    layers_out: dict = {
        "hsr_lines": hsr_lines,
        "airports": airports_layer,
        "ports": ports_layer,
        "corridors": corridors_layer,
        "prov_resources": prov_badges,
    }
    if mines_layer is not None:
        layers_out["mines"] = mines_layer

    # Enrich states_out in-place with provincial 2025 airport & port totals
    ap_by_prov: dict[str, tuple[int, int, float]] = {}
    for r in airports_df.iter_rows(named=True):
        pad = r["prov_adcode"]
        if not pad:
            continue
        cnt, pax, cgo = ap_by_prov.get(pad, (0, 0, 0.0))
        ap_by_prov[pad] = (cnt + 1, pax + int(r["pax_2025"]), cgo + float(r["cargo_2025_t"]))

    pt_by_prov: dict[str, tuple[int, int, int]] = {}
    for r in ports_df.iter_rows(named=True):
        pad = r["prov_adcode"]
        if not pad:
            continue
        cnt, cgo, teu = pt_by_prov.get(pad, (0, 0, 0))
        pt_by_prov[pad] = (cnt + 1, cgo + int(r["cargo_2025_wt"]), teu + int(r["teu_2025_w"] or 0))

    for st in states_out:
        pad = st["fips"]
        ap = ap_by_prov.get(pad)
        pt = pt_by_prov.get(pad)
        st["airports_count"] = None if not st["is_mainland"] else (ap[0] if ap else 0)
        st["airports_pax_2025"] = None if not st["is_mainland"] else (ap[1] if ap else 0)
        st["airports_cargo_2025_t"] = None if not st["is_mainland"] else (round(ap[2], 1) if ap else 0.0)
        st["ports_count"] = None if not st["is_mainland"] else (pt[0] if pt else 0)
        st["ports_cargo_2025_wt"] = None if not st["is_mainland"] else (pt[1] if pt else 0)
        st["ports_teu_2025_w"] = None if not st["is_mainland"] else (pt[2] if pt else 0)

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

    nation_p4 = {
        "airports_2025": {
            "count": airports_df.height,
            "pax_total": airports_layer["total_pax"],
            "cargo_total_t": airports_layer["total_cargo_t"],
            "over_10m": airports_layer["over_10m"],
        },
        "ports_2025": {
            "count": ports_df.height,
            "national_cargo_wt": ports_layer["national_cargo_wt"],
            "national_teu_w": ports_layer["national_teu_w"],
            "coastal_cargo_wt": ports_layer["coastal_cargo_wt"],
            "inland_cargo_wt": ports_layer["inland_cargo_wt"],
        },
        "corridors_count": corridors_layer["count"],
        "hsr_polylines": len(hsr_lines),
    }
    return layers_out, sources_meta, nation_p4


if __name__ == "__main__":
    build()
