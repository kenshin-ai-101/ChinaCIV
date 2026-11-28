"""Acceptance checks for the five M1 products, runnable without downloading raw data."""
import json
import math
import unittest
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "web/public/data"


class M1BundleTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        def load(name):
            return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))

        cls.meta = load("meta")
        cls.world = load("world_hex")
        cls.cities = load("cities")
        cls.states = load("states")
        cls.layers = load("layers")

    def test_grid_and_scopes(self):
        n = self.world["n"]
        self.assertTrue(17_800 <= n <= 18_400)
        self.assertEqual(n, self.meta["hex_count"])
        self.assertEqual(sum(s["hex_count"] for s in self.states), n)
        columns = [v for v in self.world.values() if isinstance(v, list)]
        columns.extend(self.world["lenses"].values())
        columns.extend(self.world["pct"].values())
        self.assertTrue(all(len(col) == n for col in columns))
        self.assertEqual({s["fips"] for s in self.states}, set(self.world["st"]))
        for scope, count in [("mainland_31", 31), ("all_34", 34)]:
            states = [s for s in self.states if count == 34 or s["is_mainland"]]
            cities = [c for c in self.cities if count == 34 or c["is_mainland"]]
            summary = self.meta["nation"][scope]
            self.assertEqual(len(states), count)
            self.assertEqual(summary["provinces"], count)
            self.assertEqual(len(cities), summary["cities"])
            self.assertEqual(sum(s["pop"] for s in states), summary["population"])
        for name in ("world_hex", "meta", "cities", "states", "layers"):
            self.assertLessEqual((DATA / f"{name}.json").stat().st_size, 4_500_000)

    def test_city_anchors(self):
        owners = self.world["cbsa"]
        city_ids = {c["id"] for c in self.cities}
        self.assertEqual(len(city_ids), len(self.cities))
        self.assertEqual({c for c in owners if c}, city_ids)
        for city in self.cities:
            h = city["anchor_hex_id"]
            self.assertIn(h, city["hex_ids"])
            self.assertTrue(all(owners[i] == city["id"] for i in city["hex_ids"]))
            self.assertEqual(self.world["st"][h], city["prov_adcode"])
            self.assertEqual((city["x"], city["y"]), (self.world["x"][h], self.world["y"][h]))

    def test_published_25_km_lattice(self):
        spacing = 25
        row_spacing = spacing * math.sqrt(3) / 2
        radius = spacing / math.sqrt(3)
        self.assertAlmostEqual(self.meta["hex_radius_km"], radius)
        inset = self.meta["insets"]["SCS"]
        cells = set()
        for x, y, region, draw_radius in zip(*(self.world[k] for k in ("x", "y", "reg", "r"))):
            scale = 1
            if region == inset["region_id"]:
                scale = inset["scale"]
                x = (x - inset["origin_x"]) / scale + inset["native_min_x"]
                y = (y - inset["origin_y"]) / scale + inset["native_min_y"]
            r = round(y / row_spacing)
            q = round(x / spacing - r / 2)
            # Public centers are rounded to 0.1 km, inset offsets to 0.01 km.
            tolerance = 0.055 / scale + 0.005
            self.assertAlmostEqual(x, spacing * (q + r / 2), delta=tolerance)
            self.assertAlmostEqual(y, r * row_spacing, delta=tolerance)
            self.assertAlmostEqual(draw_radius, radius * scale, delta=0.005)
            cells.add((q, r))
        self.assertEqual(len(cells), self.world["n"])

    def test_island_coverage(self):
        w = self.world
        anchor = next(a for a in self.meta["island_anchors"] if a["name_zh"] == "钓鱼岛")
        h = anchor["hex_id"]
        self.assertEqual(w["st"][h], "710000")
        self.assertLess(abs(w["lon"][h] - 123.47), 0.15)
        self.assertLess(abs(w["lat"][h] - 25.75), 0.15)
        inset = self.meta["insets"]["SCS"]
        left, bottom, right, top = inset["box"]
        city = next(c for c in self.cities if c["id"] == "460300")
        h = city["anchor_hex_id"]
        seat = next(a for a in inset["anchors"] if a["id"] == "sansha")
        self.assertLess(abs(w["lon"][h] - seat["lon"]), 0.15)
        self.assertLess(abs(w["lat"][h] - seat["lat"]), 0.15)
        for i in city["hex_ids"]:
            self.assertEqual(w["reg"][i], inset["region_id"])
            self.assertTrue(left < w["x"][i] < right and bottom < w["y"][i] < top)
        self.assertTrue(self.layers["scs_nine_dash"])
        self.assertTrue(self.layers["scs_islands"])
        self.assertTrue(any(c["prov_adcode"] == "710000" for c in self.cities))
