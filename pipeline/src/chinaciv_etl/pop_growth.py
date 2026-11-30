"""
Sixth-to-seventh census comparisons on the existing county and hex keys.

[INPUT]: 依赖 data_seed/census6_county 的六普基期种子与清单（经 seed_census6.verify_archive 校验原件），
         依赖 build_census7 传入的七普县表与县格交叉表
[OUTPUT]: 对外提供 county_growth()、hex_growth()、growth_rate()、published_hex_rates()
[POS]: M2 十年增速的唯一口径源。build_census7 调用它写县表与格网列，build_all 只读取已发布格网，
       京津冀内部逐格按七普交片人数加权；跨区外县界的格子不进入前端
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
from pathlib import Path

import polars as pl

from .fetch_all import sha256_file
from .seed_census6 import verify_archive

SEED = Path(__file__).resolve().parents[2] / "data_seed/census6_county"


def county_growth(census7):
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    path = SEED / "residents_2010.csv"
    if sha256_file(path) != manifest["csv_sha256"]:
        raise ValueError("Sixth census seed checksum mismatch")
    verify_archive(manifest)
    base = pl.read_csv(path, schema={
        "county_code": pl.String, "county_name": pl.String, "reported_residents_2010": pl.Int64,
        "township_observed_2010": pl.Int64, "township_observed_2020": pl.Int64, "source_id": pl.String,
    }).rename({"source_id": "source_2010"})
    census7 = census7.filter(pl.col("county_code").str.slice(0, 2).is_in(["11", "12", "13"]))
    counties = base.join(census7.rename({"source_id": "source_2020"}), on=["county_code", "county_name"],
                         how="inner", validate="1:1").sort("county_code")
    if counties.height != base.height or counties.height != census7.height:
        raise ValueError("Census county codes or names differ")
    reported = pl.col("reported_residents_2010")
    current = pl.col("residents_2020")
    if counties.filter(reported.is_null() | (reported < 0)).height:
        raise ValueError("Invalid reported sixth census population")
    totals = {}
    for prefix, control in manifest["controls"].items():
        rows = counties.filter(pl.col("county_code").str.starts_with(prefix))
        counts = rows.select(reported.sum(), current.sum()).row(0)
        if list(counts) != control:
            raise ValueError(f"Census population control mismatch for {prefix}: {counts}")
        totals[prefix] = dict(residents_2010=counts[0], residents_2020=counts[1])
    region = counties.select(reported.sum(), current.sum()).row(0)
    totals["jingjinji"] = dict(residents_2010=region[0], residents_2020=region[1])
    for row in totals.values():
        row["total_growth"] = (row["residents_2020"] - row["residents_2010"]) / row["residents_2010"]
    hebei = pl.col("county_code").str.starts_with("13")
    reconciled = ((reported == pl.col("township_observed_2010"))
                  & (current == pl.col("township_observed_2020"))).fill_null(False)
    bulletins = pl.DataFrame([
        {"county_code": code, "bulletin_2010": entry["residents_2010"], "bulletin_2020": entry["residents_2020"]}
        for code, entry in manifest["county_bulletins"].items()
    ])
    counties = counties.join(bulletins, on="county_code", how="left", validate="1:1")
    paired = ((reported == pl.col("bulletin_2010")) & (current == pl.col("bulletin_2020"))).fill_null(False)
    comparable = ~hebei | paired | reconciled
    counties = counties.with_columns(
        pl.when(comparable).then(reported).alias("residents_2010"),
        pl.when(~comparable & (pl.col("bulletin_2020") != current)).then(pl.lit("bulletin_scope_differs"))
        .when(~comparable).then(pl.lit("township_totals_unreconciled"))
        .when(reported == 0).then(pl.lit("zero_baseline")).alias("missing_reason"),
        pl.when(~hebei).then(pl.col("source_2010"))
        .when(paired).then(pl.lit("county_bulletin"))
        .when(reconciled).then(pl.lit("township_sums")).alias("comparison_basis"),
    )
    baseline = pl.col("residents_2010")
    counties = counties.with_columns(growth_rate(baseline, current).alias("pop_growth"))
    return counties, totals


def growth_rate(baseline, current):
    return pl.when(baseline > 0).then((current - baseline) / baseline)


def hex_growth(crosswalk, counties):
    """Mean county rate weighted by 2020 residents on each in-region piece."""
    pieces = crosswalk.select("hex_id", "county_code", "residents_2020_allocated").join(
        counties.select("county_code", "pop_growth"), on="county_code", validate="m:1",
    )
    people = pl.col("residents_2020_allocated")
    rate = pl.col("pop_growth")
    missing = people.is_null() | ((people > 0) & rate.is_null())
    return pieces.group_by("hex_id").agg(
        missing.sum().alias("growth_missing_pieces"),
        pl.when(~missing.any() & (people.sum() > 0)).then((people * rate).sum() / people.sum())
        .round(12).alias("pop_growth"),
    ).sort("hex_id")


def published_hex_rates(products, grid_digest, hex_ids):
    """Load complete-coverage rates for the exact M1 grid, when M2 is available."""
    report_path = products / "coverage.json"
    if not report_path.exists():
        return None
    report = json.loads(report_path.read_bytes())
    if "pop_growth" not in report or report["grid_input_digest"] != grid_digest:
        print("[pop_growth] Run build_census7 for this grid to publish the growth lens")
        return None
    path = products / "jingjinji_hex_population.parquet"
    if sha256_file(path) != report["jingjinji"]["parquet_sha256"]:
        raise ValueError("Regional census grid checksum mismatch")
    grid = pl.read_parquet(path).filter(~pl.col("touches_outside_region"))
    rates = dict(grid.select("hex_id", "pop_growth").iter_rows())
    return [rates.get(h) for h in hex_ids]
