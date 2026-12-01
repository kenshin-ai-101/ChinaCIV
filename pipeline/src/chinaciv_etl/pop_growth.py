"""
Sixth-to-seventh census comparisons on the existing county and hex keys.

[INPUT]: 依赖 data_seed/census6_county 的六普基期种子与清单（经 seed_census6.verify_archive 校验原件），
         依赖 data_seed/census7_county 清单的地市估算核平名单，依赖 build_census7 传入的七普县表与县格交叉表
[OUTPUT]: 对外提供 county_growth()、province_summary()、UNVERIFIED、UNRECONCILED、hex_growth()、growth_rate()、symmetric_domain()、published_hex_rates()、MODES
[POS]: M2 十年增速的唯一口径源。build_census7 调用它写县表与格网列，build_all 只读取已发布格网。
       可比判定有 retrocast（默认）/ strict 两档口径开关，逐格按七普交片人数加权；含未普查县交片的格子不进入前端
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
from pathlib import Path

import polars as pl

from .fetch_all import sha256_file
from .seed_census6 import verify_archive

ROOT = Path(__file__).resolve().parents[2]
SEED = ROOT / "data_seed/census6_county"
CENSUS7_MANIFEST = ROOT / "data_seed/census7_county/manifest.json"
# retrocast（默认，2026-11-30 项目主人拍板）：照用 City Population 回溯 C2010，县表标 source_retrocast_unverified，
# 适用于乡镇表没有 2020 列的省（黑龙江、河南、湖南），以及六普清单 retrocast_unreconciled_provinces 所列省
# （内蒙古、海南、贵州、新疆）中乡镇小计缺数、无法核平的县。乡镇小计与来源数相矛盾的县两档都留空。
# strict：县级 C2010 须经乡镇核平或县公报印证
MODES = ("retrocast", "strict")
UNVERIFIED = ("township_2020_unavailable",)
UNRECONCILED = "township_totals_unreconciled"


def county_growth(census7, mode="retrocast"):
    if mode not in MODES:
        raise ValueError(f"Unknown comparability mode {mode}")
    manifest = json.loads((SEED / "manifest.json").read_bytes())
    path = SEED / "residents_2010.csv"
    if sha256_file(path) != manifest["csv_sha256"]:
        raise ValueError("Sixth census seed checksum mismatch")
    verify_archive(manifest)
    estimated = [c for rule in json.loads(CENSUS7_MANIFEST.read_bytes())["prefecture_reconciliation"].values()
                 for c in rule["estimated"]]
    base = pl.read_csv(path, schema={
        "county_code": pl.String, "county_name": pl.String, "reported_residents_2010": pl.Int64,
        "township_observed_2010": pl.Int64, "township_observed_2020": pl.Int64, "source_id": pl.String,
    }).rename({"source_id": "source_2010"})
    counties = base.join(census7.rename({"source_id": "source_2020"}), on=["county_code", "county_name"],
                         how="inner", validate="1:1").sort("county_code")
    if counties.height != base.height or counties.height != census7.height:
        raise ValueError("Census county codes or names differ")
    reported = pl.col("reported_residents_2010")
    current = pl.col("residents_2020")
    if counties.filter(reported < 0).height:
        raise ValueError("Invalid reported sixth census population")
    totals = {}
    for prefix, control in manifest["controls"].items():
        rows = counties.filter(pl.col("county_code").str.starts_with(prefix))
        counts = rows.select(reported.sum(), current.sum()).row(0)
        if list(counts) != control:
            raise ValueError(f"Census population control mismatch for {prefix}: {counts}")
        totals[prefix] = dict(residents_2010=counts[0], residents_2020=counts[1])
    province = pl.col("county_code").str.slice(0, 2)
    for key, rows in [("jingjinji", counties.filter(province.is_in(["11", "12", "13"]))), ("national", counties)]:
        counts = rows.select(reported.sum(), current.sum()).row(0)
        totals[key] = dict(residents_2010=counts[0], residents_2020=counts[1])
    for row in totals.values():
        row["total_growth"] = (row["residents_2020"] - row["residents_2010"]) / row["residents_2010"]
    reconciled = ((reported == pl.col("township_observed_2010"))
                  & (current == pl.col("township_observed_2020"))).fill_null(False)
    bulletins = pl.DataFrame([
        {"county_code": code, "bulletin_2010": entry["residents_2010"], "bulletin_2020": entry["residents_2020"]}
        for code, entry in manifest["county_bulletins"].items()
    ], schema={"county_code": pl.String, "bulletin_2010": pl.Int64, "bulletin_2020": pl.Int64})
    counties = counties.join(bulletins, on="county_code", how="left", validate="1:1")
    paired = ((reported == pl.col("bulletin_2010")) & (current == pl.col("bulletin_2020"))).fill_null(False)
    official = province.is_in(["11", "12"])
    verified = official | paired | reconciled
    township_2010_only = manifest["sources"]["citypopulation"]["townships_2010_only"]
    reason = (pl.when(reported.is_null()).then(pl.lit("baseline_unavailable"))
              .when(pl.col("county_code").is_in(estimated)).then(pl.lit("census7_estimated"))
              .when(verified).then(pl.lit(None, pl.String))
              .when(pl.col("bulletin_2020") != current).then(pl.lit("bulletin_scope_differs"))
              .when(province.is_in(township_2010_only)).then(pl.lit("township_2020_unavailable"))
              # 乡镇 2010 小计反超县级数、或 2020 小计与县级数不符：来源回溯数与自身乡镇表矛盾
              .when((pl.col("township_observed_2010") > reported) | (pl.col("township_observed_2020") != current))
              .then(pl.lit("township_contradicts_source"))
              .otherwise(pl.lit(UNRECONCILED)))
    counties = counties.with_columns(reason.alias("unverified_reason"))
    unverified = pl.col("unverified_reason")
    relaxed = (mode == "retrocast") & (unverified.is_in(UNVERIFIED) | (
        (unverified == UNRECONCILED) & province.is_in(manifest["retrocast_unreconciled_provinces"]["provinces"])))
    relaxed = relaxed.fill_null(False)
    comparable = unverified.is_null() | relaxed
    counties = counties.with_columns(
        pl.when(comparable).then(reported).alias("residents_2010"),
        pl.when(~comparable).then(pl.col("unverified_reason"))
        .when(reported == 0).then(pl.lit("zero_baseline")).alias("missing_reason"),
        pl.when(official).then(pl.col("source_2010"))
        .when(paired).then(pl.lit("county_bulletin"))
        .when(reconciled).then(pl.lit("township_sums"))
        .when(relaxed).then(pl.lit("source_retrocast_unverified")).alias("comparison_basis"),
    ).drop("unverified_reason")
    baseline = pl.col("residents_2010")
    counties = counties.with_columns(growth_rate(baseline, current).alias("pop_growth"))
    return counties, totals


def province_summary(counties):
    """逐省：县数、可比县数、可比县两期人口与合计增速、来源类型（报告与文档表格共用）。"""
    province = pl.col("county_code").str.slice(0, 2)
    ok = pl.col("pop_growth").is_not_null()
    table = counties.group_by(province.alias("province")).agg(
        pl.len().alias("counties"), ok.sum().alias("comparable"),
        pl.col("residents_2010").filter(ok).sum().alias("comparable_2010"),
        pl.col("residents_2020").filter(ok).sum().alias("comparable_2020"),
        pl.col("residents_2020").sum().alias("residents_2020"),
        pl.col("source_2020").unique().sort().str.join("+").alias("source_2020"),
    ).sort("province")
    return {r.pop("province"): r | {
        "comparable_growth": (r["comparable_2020"] - r["comparable_2010"]) / r["comparable_2010"]
        if r["comparable_2010"] else None,
        "comparable_share_2020": r["comparable_2020"] / r["residents_2020"]} for r in table.iter_rows(named=True)}


def symmetric_domain(rates, step=0.1):
    """发散色带定域：已发布格增速 P5、P95 绝对值取大，按 step 向上取整，对称截断使 0 落在色带正中。"""
    import numpy as np
    values = np.array([r for r in rates if r is not None])
    bound = max(abs(np.percentile(values, 5)), abs(np.percentile(values, 95)))
    bound = round(float(np.ceil(round(bound / step, 9)) * step), 6)
    return (-bound, bound)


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
    path = products / "hex_population.parquet"
    if sha256_file(path) != report["hex_population"]["parquet_sha256"]:
        raise ValueError("Census grid checksum mismatch")
    grid = pl.read_parquet(path).filter(~pl.col("touches_uncensused"))
    rates = dict(grid.select("hex_id", "pop_growth").iter_rows())
    return [rates.get(h) for h in hex_ids]
