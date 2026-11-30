"""
County/grid contracts exercised against the published products (no raw downloads).

[INPUT]: 依赖 data_products/m2 的交叉表、格网人口与 coverage.json，依赖七普种子与 seed_census7
[OUTPUT]: CountyCrosswalkTest：交叉表几何与键、逐县人口守恒、逐省官方控制、栅格边缘、格网逐格加总、种子对齐规则
[POS]: M2 人口分配的回归闸门，与 test_m2_growth（增速）并列
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import hashlib
import json
import unittest

import numpy as np
import polars as pl
import pyproj
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from shapely.geometry import Polygon

from chinaciv_etl.build_census7 import OUTPUT, SEED, allocate, load_seed, pixel_mass
from chinaciv_etl.seed_census7 import align_units, province_controls, reconcile_prefectures, render_seed, verify_archive
from chinaciv_etl.build_all import WEB_DATA_DIR
from chinaciv_etl.grid.hex_grid import CRS_CHINA


class CountyCrosswalkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = OUTPUT / "hex_county_crosswalk.parquet"
        cls.frame = pl.read_parquet(cls.path)
        cls.report = json.loads((OUTPUT / "coverage.json").read_bytes())
        cls.world = json.loads((WEB_DATA_DIR / "world_hex.json").read_bytes())

    def test_geometry_and_keys(self):
        df = self.frame
        self.assertEqual(df.height, df.unique(["county_code", "hex_id"]).height)
        self.assertGreater(df["area_km2"].min(), 0)
        self.assertLessEqual(df["fraction_of_hex"].max(), 1 + 1e-8)
        # 2,844 个县级面 + 东莞、中山、儋州、嘉峪关 4 个不设县的地级市面
        self.assertEqual(df["county_code"].n_unique(), 2848)
        self.assertEqual(set(self.report["prefecture_cities_without_counties"]), {"441900", "442000", "460400", "620200"})
        self.assertTrue(set(self.report["prefecture_cities_without_counties"]) <= set(df["county_code"]))
        self.assertTrue(set(df["county_code"].str.slice(0, 2)).isdisjoint({"71", "81", "82"}))
        self.assertTrue(0 <= df["hex_id"].min() <= df["hex_id"].max() < self.world["n"])
        # Sansha must use the native grid even though its frontend cells are transformed.
        ids = df.filter(pl.col("county_code").str.starts_with("4603"))["hex_id"]
        self.assertTrue(any(self.world["reg"][h] == 1 for h in ids))
        for key, weight in [("county_code", "share_of_covered_county"), ("hex_id", "share_of_mapped_hex")]:
            np.testing.assert_allclose(df.group_by(key).agg(pl.col(weight).sum())[weight], 1)
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), self.report["parquet_sha256"])

    def test_county_population_conservation_and_missingness(self):
        seed = load_seed().sort("county_code")
        code = pl.col("county_code")
        covered = self.frame.filter(code.is_in(seed["county_code"].to_list()))
        totals = covered.group_by("county_code").agg(
            pl.col("residents_2020_allocated").sum(), pl.col("county_pop_weight").sum()
        ).sort("county_code")
        self.assertEqual(totals["county_code"].to_list(), seed["county_code"].to_list())
        self.assertEqual(totals["residents_2020_allocated"].to_list(), seed["residents_2020"].to_list())
        np.testing.assert_allclose(totals["county_pop_weight"], 1)
        uncovered = self.frame.filter(~code.is_in(seed["county_code"].to_list()))
        self.assertEqual(uncovered["residents_2020_allocated"].null_count(), uncovered.height)
        by_raster = covered.filter(~code.is_in(self.report["area_weighted_counties"]))
        self.assertTrue((by_raster["worldpop_mass"].is_null() == by_raster["residents_2020_allocated"].is_null()).all())
        # 落在 WorldPop 栅格外的县（南海诸岛）退回按交片面积分配，交片全部有人数
        by_area = covered.filter(code.is_in(self.report["area_weighted_counties"]))
        self.assertEqual(by_area["residents_2020_allocated"].null_count(), 0)
        np.testing.assert_allclose(by_area.group_by("county_code").agg(pl.col("county_pop_weight").sum())["county_pop_weight"], 1)

    def test_fractional_raster_edges_and_nodata(self):
        projection = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)

        def strip(west, east):
            corners = [(west, 40), (east, 40), (east, 39.99), (west, 39.99)]
            return Polygon([projection.transform(lon, lat) for lon, lat in corners])

        with MemoryFile() as memory, memory.open(
            driver="GTiff", width=3, height=1, count=1, dtype="float32",
            crs="EPSG:4326", transform=from_origin(116, 40, 0.01, 0.01), nodata=-99999,
        ) as raster:
            raster.write(np.array([[100, 400, -99999]], dtype=np.float32), 1)
            # Half the first pixel plus the entire second pixel.
            self.assertAlmostEqual(pixel_mass(raster, strip(116.005, 116.02)), 450, delta=0.05)
            self.assertIsNone(pixel_mass(raster, strip(116.021, 116.029)))

    def test_hex_population(self):
        path = OUTPUT / "hex_population.parquet"
        grid = pl.read_parquet(path)
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), self.report["hex_population"]["parquet_sha256"])
        seed = load_seed()
        censused = set(seed["county_code"])
        inside, outside = {}, set()
        for h, code, pop in self.frame.select("hex_id", "county_code", "residents_2020_allocated").iter_rows():
            if code in censused:
                inside.setdefault(h, []).append((code[:2], pop))
            else:
                outside.add(h)
        self.assertEqual(grid["hex_id"].to_list(), sorted(inside))
        self.assertEqual(grid["residents_2020"].sum(), seed["residents_2020"].sum())
        for row in grid.iter_rows(named=True):
            pieces = inside[row["hex_id"]]
            counts = [n for _, n in pieces if n is not None]
            self.assertEqual(row["residents_2020"], sum(counts) if counts else None)
            self.assertEqual(row["missing_raster_pieces"], len(pieces) - len(counts))
            self.assertEqual(row["provinces"], len({p for p, _ in pieces}))
            self.assertEqual(row["touches_uncensused"], row["hex_id"] in outside)

    def test_province_totals_match_national_bulletin(self):
        manifest = json.loads((SEED / "manifest.json").read_bytes())
        official = province_controls(SEED / manifest["province_controls"]["file"])
        seed = load_seed()
        for source, entry in manifest["sources"].items():
            rows = seed.filter(pl.col("source_id") == source)
            self.assertEqual(rows["residents_2020"].sum(), official[entry["province"]], source)
        # 大陆 31 省全部接入；合计等于全国 14.12 亿减现役军人 200 万
        self.assertEqual({e["province"] for e in manifest["sources"].values()}, set(official) - {"全国"})
        self.assertEqual(seed["residents_2020"].sum(), 1411778724 - 2000000)
        self.assertEqual(seed.height, 2847)
        self.assertEqual(set(manifest["no_census"]), {"350527"})

    def test_seed_rebuilds_and_alignment_rules(self):
        manifest = json.loads((SEED / "manifest.json").read_bytes())
        verify_archive(manifest, read_documents=True)
        self.assertEqual(render_seed(), (SEED / "residents_2020.csv").read_bytes())
        source = {"a1": ("甲", 10), "a2": ("乙", 5), "b": ("丙", 7)}
        units = {"a": {"name": "新甲", "parts": ["a1", "a2"]}, "z": {"name": "外省", "parts": ["z1"]}}
        self.assertEqual(align_units(source, units), {"a": ("新甲", 15), "b": ("丙", 7)})
        with self.assertRaises(ValueError):
            align_units({"a1": ("甲", 1)}, units)
        # 估算县按人数比例吸收差额，最大余数法补齐，市合计等于控制数
        counties = {"9901": ("实", 100), "9902": ("估", 1000), "9903": ("估", 3000)}
        out = reconcile_prefectures(counties, {"99": {"resident_total": 4097, "estimated": ["9902", "9903"]}})
        self.assertEqual(out["9901"], ("实", 100))
        self.assertEqual(sum(n for _, n in out.values()), 4097)
        self.assertEqual([out["9902"][1], out["9903"][1]], [999, 2998])

    def test_integer_rounding(self):
        self.assertEqual(allocate(3, [1, 1, 0]).tolist(), [2, 1, 0])
        with self.assertRaises(ValueError):
            allocate(3, [0, 0])
