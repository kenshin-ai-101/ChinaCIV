"""County/grid contracts exercised against the published products (no raw downloads)."""
import hashlib
import json
import unittest

import numpy as np
import polars as pl
import pyproj
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from shapely.geometry import Polygon

from chinaciv_etl.build_census7 import OUTPUT, allocate, load_seed, pixel_mass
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
        self.assertEqual(df["county_code"].n_unique(), 2844)
        self.assertTrue(set(df["county_code"]).isdisjoint(self.report["prefecture_cities_without_counties"]))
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
        self.assertTrue((covered["worldpop_mass"].is_null() == covered["residents_2020_allocated"].is_null()).all())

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

    def test_integer_rounding(self):
        self.assertEqual(allocate(3, [1, 1, 0]).tolist(), [2, 1, 0])
        with self.assertRaises(ValueError):
            allocate(3, [0, 0])
