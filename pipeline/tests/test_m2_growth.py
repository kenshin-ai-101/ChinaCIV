"""
Recompute county changes and every displayed rate from the published observations.

[INPUT]: 依赖 data_products/m2 的县表、格网、交叉表与 coverage.json，依赖 web/public/data/world_hex.json
[OUTPUT]: PopulationGrowthTest：原件→种子逐字节重建、总量控制、逐县与逐格回算、口径开关、前端数组一致
[POS]: M2 增速的回归闸门，与 test_m2_counties（人口分配）并列
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
import unittest

import polars as pl

from chinaciv_etl.build_all import WEB_DATA_DIR
from chinaciv_etl.build_census7 import OUTPUT, load_seed
from chinaciv_etl.fetch_all import sha256_file
from chinaciv_etl.pop_growth import SEED, UNRECONCILED, UNVERIFIED, county_growth, growth_rate, hex_growth, symmetric_domain
from chinaciv_etl.seed_census6 import render_seed, verify_archive


class PopulationGrowthTest(unittest.TestCase):
    def test_seed_rebuilds_from_archived_sources(self):
        verify_archive(json.loads((SEED / "manifest.json").read_bytes()), read_documents=True)
        self.assertEqual(render_seed(), (SEED / "residents_2010.csv").read_bytes())

    def test_census_pairs(self):
        report = json.loads((OUTPUT / "coverage.json").read_bytes())["pop_growth"]
        path = OUTPUT / "county_growth.parquet"
        self.assertEqual(sha256_file(path), report["county_parquet_sha256"])
        counties = pl.read_parquet(path)
        self.assertTrue(counties.select("county_code", "county_name", "residents_2020")
                        .equals(load_seed().sort("county_code").select("county_code", "county_name", "residents_2020")))
        for row in counties.iter_rows(named=True):
            base, current = row["residents_2010"], row["residents_2020"]
            if row["missing_reason"]:
                self.assertIsNone(row["pop_growth"])
            else:
                self.assertAlmostEqual(row["pop_growth"], (current - base) / base)
        for key, total in report["population_controls"].items():
            group = (counties if key == "national" else
                     counties.filter(pl.col("county_code").str.slice(0, 2).is_in(["11", "12", "13"])) if key == "jingjinji"
                     else counties.filter(pl.col("county_code").str.starts_with(key)))
            self.assertEqual(group["reported_residents_2010"].sum(), total["residents_2010"])
            self.assertEqual(group["residents_2020"].sum(), total["residents_2020"])
        total = report["population_controls"]["jingjinji"]
        self.assertEqual((total["residents_2010"], total["residents_2020"]), (104404802, 110369339))
        index = {r["county_code"]: r for r in counties.iter_rows(named=True)}
        # Xiong includes the three townships formerly counted in Renqiu.
        self.assertEqual(index["130638"]["residents_2010"], 438768)
        self.assertEqual(index["120110"]["residents_2010"], 569955)
        self.assertEqual(index["120110"]["residents_2020"], 857027)

    def test_web_and_hex_weights(self):
        counties = pl.read_parquet(OUTPUT / "county_growth.parquet")
        rates = dict(counties.select("county_code", "pop_growth").iter_rows())
        intersections = pl.read_parquet(OUTPUT / "hex_county_crosswalk.parquet")
        pieces = {}
        for h, code, population in intersections.select("hex_id", "county_code", "residents_2020_allocated").iter_rows():
            if code in rates:
                pieces.setdefault(h, []).append((population, rates[code]))
        grid = pl.read_parquet(OUTPUT / "hex_population.parquet")
        world = json.loads((WEB_DATA_DIR / "world_hex.json").read_bytes())
        expected = [None] * world["n"]
        for h, outside, missing, actual in grid.select(
            "hex_id", "touches_uncensused", "growth_missing_pieces", "pop_growth"
        ).iter_rows():
            rows = pieces[h]
            gaps = sum(n is None or (n > 0 and r is None) for n, r in rows)
            self.assertEqual(missing, gaps)
            mass = sum(n for n, _ in rows if n is not None)
            if gaps or mass == 0:
                self.assertIsNone(actual)
            else:
                self.assertAlmostEqual(actual, sum(n * r for n, r in rows if n) / mass, places=11)
                if not outside:
                    expected[h] = actual
        self.assertEqual(world["lenses"]["pop_growth"], expected)
        meta = json.loads((WEB_DATA_DIR / "meta.json").read_bytes())
        lens = next(m for m in meta["lenses"] if m["id"] == "pop_growth")
        self.assertEqual(tuple(lens["domain"]), symmetric_domain(expected))
        self.assertEqual(lens["domain"][0], -lens["domain"][1])
        self.assertGreater(sum(v is not None for v in expected), 0)
        self.assertEqual(set(grid["hex_id"]), set(pieces))

    def test_comparability_modes(self):
        report = json.loads((OUTPUT / "coverage.json").read_bytes())["pop_growth"]
        strict, _ = county_growth(load_seed(), "strict")
        relaxed, _ = county_growth(load_seed(), "retrocast")
        published = pl.read_parquet(OUTPUT / "county_growth.parquet")
        self.assertTrue(published.equals(strict if report["comparability_mode"] == "strict" else relaxed))
        moved = strict.join(relaxed, on="county_code", suffix="_r").filter(
            pl.col("pop_growth").is_null() & pl.col("pop_growth_r").is_not_null())
        listed = json.loads((SEED / "manifest.json").read_bytes())["retrocast_unreconciled_provinces"]["provinces"]
        province = pl.col("county_code").str.slice(0, 2)
        relaxable = pl.col("missing_reason").is_in(UNVERIFIED) | (
            (pl.col("missing_reason") == UNRECONCILED) & province.is_in(listed))
        self.assertTrue(moved.select(relaxable.all()).item())
        self.assertEqual(set(moved["comparison_basis_r"]), {"source_retrocast_unverified"} if moved.height else set())
        self.assertEqual(moved.height, strict.filter(relaxable).height)
        kept = relaxed.filter(pl.col("missing_reason").is_not_null())
        self.assertFalse(kept.select(relaxable.any()).item())
        # 乡镇小计与来源矛盾的县（如新疆伊宁市）即使在放宽省份也留空
        self.assertEqual(relaxed.filter(pl.col("county_code") == "654002")["missing_reason"][0],
                         "township_contradicts_source")
        self.assertEqual(strict.filter(pl.col("pop_growth").is_not_null())["comparison_basis"].null_count(), 0)
        # 郑州、平顶山估算县与无六普数的南沙区在两档口径下都不算增速
        for code in ("410104", "410122", "410184", "410403", "410422", "460302"):
            if code in strict["county_code"]:
                self.assertIsNone(relaxed.filter(pl.col("county_code") == code)["pop_growth"][0])

    def test_symmetric_domain(self):
        self.assertEqual(symmetric_domain([-0.288, 0.278] * 50 + [None]), (-0.3, 0.3))
        self.assertEqual(symmetric_domain([-0.1, 0.2] * 50), (-0.2, 0.2))

    def test_zero_baseline_and_empty_weights(self):
        cases = pl.DataFrame({"a": [0, None, 5, 5], "b": [1, 1, 0, 5]})
        self.assertEqual(cases.select(growth_rate(pl.col("a"), pl.col("b"))).to_series().to_list(),
                         [None, None, -1.0, 0.0])
        counties = pl.DataFrame({"county_code": ["a", "b"], "pop_growth": [None, 0.0]})
        pieces = pl.DataFrame({"county_code": ["a", "b", "b", "b"], "hex_id": [0, 0, 1, 2],
                               "residents_2020_allocated": [0, 5, 0, None]})
        self.assertEqual(hex_growth(pieces, counties)["pop_growth"].to_list(), [0.0, None, None])
