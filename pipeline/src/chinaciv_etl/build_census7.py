"""
Build M2 county intersections on the native M1 grid and allocate verified census totals.

[INPUT]: 依赖 build_all 的 M1 格网与 WorldPop 栅格，依赖 fetch_counties 的 DataV 县界，
         依赖 data_seed/census7_county 七普种子与清单，依赖 pop_growth 的六普—七普增速与口径开关
[OUTPUT]: data_products/m2/ 下的 hex_county_crosswalk、hex_population、county_growth 三份 parquet 与 coverage.json
[POS]: M2 正常构建入口（python -m chinaciv_etl.build_census7 [--comparability retrocast|strict]），
       产物经临时目录原子替换；之后再运行 build_all 才会把增速发布到前端。
       不设县的东莞、中山、儋州、嘉峪关以地级市面作为县级单元进入交叉表
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import argparse
import hashlib
import json
import tempfile
from pathlib import Path

import geopandas as gpd
import numpy as np
import polars as pl
import pyproj
import rasterio
from rasterio.errors import WindowError
from rasterio.features import geometry_window
import shapely
from shapely.geometry import shape

from .build_all import PIPELINE_ROOT, RAW_DIR, WORK_DIR, WEB_DATA_DIR
from .fetch_counties import child_file, provincial_features
from .fetch_all import sha256_file
from .pop_growth import MODES, SEED as GROWTH_SEED, county_growth, hex_growth, province_summary
from .grid.hex_grid import CRS_CHINA, HEX_AREA_KM2, HEX_RADIUS_KM, grid_input_digest, pointy_hex_polygon

SEED = PIPELINE_ROOT / "data_seed/census7_county"
OUTPUT = PIPELINE_ROOT / "data_products/m2"
TO_WGS = pyproj.Transformer.from_crs(CRS_CHINA, "EPSG:4326", always_xy=True)


def load_seed():
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    path = SEED / "residents_2020.csv"
    if hashlib.sha256(path.read_bytes()).hexdigest() != manifest["csv_sha256"]:
        raise ValueError("Census seed checksum mismatch")
    seed = pl.read_csv(path, schema={"county_code": pl.String, "county_name": pl.String,
                                    "residents_2020": pl.Int64, "source_id": pl.String})
    if (seed.null_count().row(0) != (0, 0, 0, 0) or seed["county_code"].n_unique() != seed.height
            or seed["residents_2020"].min() < 0 or set(seed["source_id"]) != set(manifest["sources"])):
        raise ValueError("Invalid or duplicate census rows")
    for source, spec in manifest["sources"].items():
        rows = seed.filter(pl.col("source_id") == source)
        if (rows.height != spec["county_count"] or rows["residents_2020"].sum() != spec["resident_total"]
                or not all(c.startswith(spec["region_code"][:2]) for c in rows["county_code"])):
            raise ValueError(f"Census totals or region mismatch for {source}")
    return seed


def load_counties():
    records, city_leaves = [], {}
    digest = hashlib.sha256()
    for parent in provincial_features():
        p = parent["properties"]
        features = [parent]
        if p["childrenNum"]:
            path = RAW_DIR / child_file(p["adcode"]).rel_path
            content = path.read_bytes()
            digest.update(path.name.encode())
            digest.update(content)
            features = json.loads(content)["features"]
            if len(features) != p["childrenNum"] or any(
                str(f["properties"]["parent"]["adcode"]) != str(p["adcode"]) for f in features
            ):
                raise ValueError(f"Incomplete or wrong children in {path}")
        for feature in features:
            props = feature["properties"]
            code = str(props["adcode"])
            if code.endswith("00") and props["level"] == "city":
                city_leaves[code] = props["name"]  # 不设县的地级市，整市作为县级单元
            records.append({"county_code": code, "county_name": props["name"], "geometry": shape(feature["geometry"])})
    counties = gpd.GeoDataFrame(records, crs="EPSG:4326").to_crs(CRS_CHINA)
    counties.geometry = counties.geometry.make_valid()
    if counties.county_code.duplicated().any() or (counties.area <= 0).any():
        raise ValueError("County boundaries must be unique, positive-area geometries")
    return counties.sort_values("county_code").reset_index(drop=True), city_leaves, digest.hexdigest()


def pixel_mass(src, projected_piece):
    """Sum valid WorldPop counts, prorating edge pixels by overlap in raster coordinates."""
    geom = shapely.transform(
        shapely.segmentize(projected_piece, 1000),
        lambda xy: np.column_stack(TO_WGS.transform(xy[:, 0], xy[:, 1])),
    )
    try:
        window = geometry_window(src, [geom])
    except WindowError:
        return None
    patch = src.read(1, window=window, masked=True)
    row, col = np.nonzero(~np.ma.getmaskarray(patch) & np.isfinite(patch.data) & (patch.data >= 0))
    aff = src.window_transform(window)
    west = aff.c + col * aff.a
    north = aff.f + row * aff.e
    pixels = shapely.box(west, north + aff.e, west + aff.a, north)
    area = shapely.area(shapely.intersection(pixels, geom))
    if not np.any(area > 0):
        return None
    return float(np.dot(patch.data[row, col], area) / abs(aff.a * aff.e))


def allocate(total, weights):
    """Largest remainder, with ties resolved by the input's ascending hex ID."""
    weights = np.asarray(weights, dtype=float)
    if np.any(~np.isfinite(weights)) or np.any(weights < 0) or weights.sum() <= 0:
        raise ValueError("Allocation requires observed positive population mass")
    expected = total * (weights / weights.sum())
    people = np.floor(expected).astype(np.int64)
    order = np.argsort(-(expected - people), kind="stable")
    people[order[:int(total - people.sum())]] += 1
    return people


def population_columns(src, pieces, total, areas):
    """按 WorldPop 质量分配；全县没有正质量时（南海诸岛落在栅格外）退回按交片面积分配，返回是否退回。"""
    masses = [pixel_mass(src, piece) for piece in pieces]
    observed = [i for i, mass in enumerate(masses) if mass is not None]
    weights = np.array([masses[i] for i in observed])
    by_area = weights.sum() <= 0 if len(weights) else True
    if by_area:
        observed, weights = list(range(len(pieces))), np.asarray(areas, dtype=float)
    counts = allocate(total, weights)
    weight_total = weights.sum()
    people = [None] * len(pieces)
    shares = [None] * len(pieces)
    for i, weight, count in zip(observed, weights, counts):
        people[i] = int(count)
        shares[i] = float(weight / weight_total)
    return masses, shares, people, by_area


def load_hexes():
    grid = pl.read_parquet(WORK_DIR / "hex_grid.parquet").sort("hex_id")
    meta = json.loads((WORK_DIR / "grid_meta.json").read_bytes())
    world = json.loads((WEB_DATA_DIR / "world_hex.json").read_bytes())
    if (grid_input_digest(RAW_DIR) != meta.get("input_digest") or grid["hex_id"].to_list() != list(range(world["n"]))
            or any(round(x, 1) != wx or round(y, 1) != wy for (x, y), wx, wy in
                   zip(grid.select("map_x", "map_y").iter_rows(), world["x"], world["y"]))):
        raise ValueError("Rebuild M1 first: grid inputs or published hex identifiers differ")
    hexes = np.array([pointy_hex_polygon(x * 1000, y * 1000, HEX_RADIUS_KM * 1000)
                      for x, y in grid.select("native_x_km", "native_y_km").iter_rows()])
    tree = shapely.STRtree(hexes)
    return hexes, tree, meta["input_digest"]


def hex_population(crosswalk, censused):
    """逐格七普人口：只加总有普查数的县交片；含未普查县（金门或尚未接入的省）交片的格子打标。"""
    has_census = pl.col("county_code").is_in(censused)
    pieces = crosswalk.with_columns((~has_census).any().over("hex_id").alias("touches_uncensused")).filter(has_census)
    pop = pl.col("residents_2020_allocated")
    return pieces.group_by("hex_id").agg(
        pl.when(pop.count() > 0).then(pop.sum()).alias("residents_2020"),
        pl.col("county_code").str.slice(0, 2).n_unique().cast(pl.UInt8).alias("provinces"),
        pop.null_count().alias("missing_raster_pieces"),
        pl.col("touches_uncensused").first(),
    ).sort("hex_id")


def build(mode="retrocast"):
    census7 = load_seed()
    growth, totals = county_growth(census7, mode)
    seed = {r["county_code"]: r for r in census7.to_dicts()}
    no_census = json.loads((SEED / "manifest.json").read_bytes())["no_census"]
    counties, city_leaves, boundary_digest = load_counties()
    names = dict(zip(counties.county_code, counties.county_name))
    for code, entry in seed.items():
        if names.get(code) != entry["county_name"]:
            raise ValueError(f"Census and boundary code/name mismatch: {entry}")
    provinces = {c[:2] for c in seed}
    gaps = [c for c in names if c[:2] in provinces and c not in seed and c not in no_census]
    if gaps:
        raise ValueError(f"Incomplete census coverage in seeded provinces: {gaps}")

    hexes, tree, grid_digest = load_hexes()
    records, coverage, missing, area_weighted = [], {}, {}, []
    raster = RAW_DIR / "worldpop/chn_ppp_2020_1km.tif"
    with rasterio.open(raster) as src:
        for county in counties.itertuples():
            code, geom = county.county_code, county.geometry
            ids = np.sort(tree.query(geom, predicate="intersects"))
            pieces = shapely.intersection(hexes[ids], geom)
            areas = shapely.area(pieces) / 1e6
            keep = areas > 0
            ids, pieces, areas = ids[keep], pieces[keep], areas[keep]
            if not len(ids):
                missing[code] = county.county_name
                if code in seed:
                    raise ValueError(f"No hex intersection for census county {code}")
                continue
            covered = float(areas.sum())
            county_area = geom.area / 1e6
            coverage[code] = covered / county_area
            if code in seed:
                masses, shares, people, by_area = population_columns(src, pieces, seed[code]["residents_2020"], areas)
                if by_area:
                    area_weighted.append(code)
            else:
                masses = shares = people = [None] * len(ids)
            for h, area, mass, share, pop in zip(ids, areas, masses, shares, people):
                records.append((int(h), code, county.county_name, area, area / HEX_AREA_KM2,
                                area / county_area, area / covered, mass, share, pop))
    crosswalk = pl.DataFrame(records, orient="row", schema={
        "hex_id": pl.UInt32, "county_code": pl.String, "county_name": pl.String,
        "area_km2": pl.Float64, "fraction_of_hex": pl.Float64, "fraction_of_county": pl.Float64,
        "share_of_covered_county": pl.Float64,
        "worldpop_mass": pl.Float64, "county_pop_weight": pl.Float64, "residents_2020_allocated": pl.Int64})
    hex_area = pl.col("area_km2").sum().over("hex_id")
    crosswalk = crosswalk.with_columns((pl.col("area_km2") / hex_area).alias("share_of_mapped_hex"))
    grid = hex_population(crosswalk, list(seed)).join(
        hex_growth(crosswalk, growth), on="hex_id", how="left", validate="1:1").sort("hex_id")
    max_hex_fraction = crosswalk.group_by("hex_id").agg(pl.col("fraction_of_hex").sum())["fraction_of_hex"].max()
    report = {"boundary_version": "DataV areas_v3", "grid_input_digest": grid_digest,
              "county_child_inputs_sha256": boundary_digest, "worldpop_sha256": sha256_file(raster),
              "census_csv_sha256": sha256_file(SEED / "residents_2020.csv"),
              "max_summed_fraction_of_hex": max_hex_fraction,
              "county_boundaries": len(counties), "counties_on_grid": len(coverage), "counties_without_hex": missing,
              "prefecture_cities_without_counties": city_leaves, "intersections": crosswalk.height,
              "hexes_with_county": crosswalk["hex_id"].n_unique(), "census_counties": len(seed),
              "seed_residents": sum(s["residents_2020"] for s in seed.values()),
              "allocated_residents": crosswalk["residents_2020_allocated"].sum(),
              "min_seed_county_area_coverage": min(coverage[c] for c in seed),
              "area_weighted_counties": area_weighted,
              "seed_pieces_without_raster": crosswalk.filter(pl.col("county_code").is_in(list(seed))
                                                             & pl.col("worldpop_mass").is_null()).height}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=OUTPUT) as tmp:
        path = Path(tmp) / "hex_county_crosswalk.parquet"
        crosswalk.write_parquet(path)
        report["parquet_sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
        grid_path = Path(tmp) / "hex_population.parquet"
        grid.write_parquet(grid_path)
        report["hex_population"] = {
            "hexes": grid.height,
            "allocated_residents": grid["residents_2020"].sum(),
            "hexes_touching_uncensused": grid["touches_uncensused"].sum(),
            "hexes_spanning_provinces": grid.filter(pl.col("provinces") > 1).height,
            "hexes_with_missing_raster_pieces": grid.filter(pl.col("missing_raster_pieces") > 0).height,
            "hexes_without_raster": grid["residents_2020"].null_count(),
            "parquet_sha256": sha256_file(grid_path),
        }
        county_path = Path(tmp) / "county_growth.parquet"
        growth.write_parquet(county_path)
        eligible = grid.filter(~pl.col("touches_uncensused") & pl.col("pop_growth").is_not_null())
        report["pop_growth"] = {
            "comparability_mode": mode,
            "csv_sha256": sha256_file(GROWTH_SEED / "residents_2010.csv"),
            "county_parquet_sha256": sha256_file(county_path),
            "population_controls": totals,
            "comparable_counties": growth["pop_growth"].count(),
            "comparison_basis": dict(growth.group_by("comparison_basis").len().drop_nulls()
                                     .sort("comparison_basis").iter_rows()),
            "missing_reasons": dict(growth.group_by("missing_reason").len().drop_nulls()
                                    .sort("missing_reason").iter_rows()),
            "provinces": province_summary(growth),
            "counties_without_rate": dict(growth.filter(pl.col("pop_growth").is_null())
                                          .select("county_code", "missing_reason").iter_rows()),
            "hex_rates": grid["pop_growth"].count(),
            "published_hex_rates": eligible.height,
        }
        stats = Path(tmp) / "coverage.json"
        stats.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
        for stale in ("jingjinji_hex_population.parquet", "jingjinji_county_growth.parquet"):
            (OUTPUT / stale).unlink(missing_ok=True)
        for product in (path, grid_path, county_path, stats):
            product.replace(OUTPUT / product.name)
    print(json.dumps({k: v for k, v in report.items() if k != "pop_growth"}, ensure_ascii=False))
    print(json.dumps({k: v for k, v in report["pop_growth"].items() if k not in ("counties_without_rate", "provinces")},
                     ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--comparability", choices=MODES, default=MODES[0],
                        help="retrocast（默认）：乡镇表无 2020 列的省照用来源回溯数并标注；strict：只用经乡镇核平或公报印证的县")
    build(parser.parse_args().comparability)


if __name__ == "__main__":
    main()
