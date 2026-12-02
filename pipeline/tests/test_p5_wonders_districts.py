"""Acceptance checks for P5 Chinese Wonders (60 custom-motif landmarks) and 10-Class City Districts."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PIPELINE = ROOT / "pipeline"
DATA = ROOT / "web/public/data"


class P5WondersDistrictsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
        cls.cities = json.loads((DATA / "cities.json").read_text(encoding="utf-8"))
        cls.layers = json.loads((DATA / "layers.json").read_text(encoding="utf-8"))

    def test_seed_p5_byte_identical(self):
        res = subprocess.run(
            [sys.executable, "-m", "chinaciv_etl.seed_p5", "--check"],
            cwd=PIPELINE,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(res.returncode, 0, msg=res.stdout + res.stderr)

    def test_60_wonders_structure_and_coverage(self):
        wonders = self.layers.get("wonders")
        self.assertIsNotNone(wonders)
        items = wonders["items"]
        self.assertEqual(wonders["count"], 60)
        self.assertEqual(len(items), 60)

        by_cat = {}
        ids = set()
        for w in items:
            ids.add(w["id"])
            by_cat[w["category"]] = by_cat.get(w["category"], 0) + 1
            self.assertTrue(w["prov_adcode"], f"Missing prov_adcode for {w['id']}")
            self.assertTrue(w["city_id"], f"Unmatched city_id for {w['id']}")
            self.assertTrue(w["motif"])
        self.assertEqual(len(ids), 60)
        self.assertEqual(by_cat, {"natural": 20, "cultural": 15, "university": 15, "megaproject": 10})

        # All-34 scope landmarks verified: Taiwan Yushan & HKU
        by_id = {w["id"]: w for w in items}
        self.assertEqual(by_id["w_yushan"]["prov_adcode"], "710000")
        self.assertEqual(by_id["w_hku"]["prov_adcode"], "810000")
        self.assertEqual(by_id["w_wenchang"]["prov_adcode"], "460000")

        # Max 2 university wonders per city
        uni_per_city = {}
        for w in items:
            if w["category"] == "university":
                uni_per_city[w["city_id"]] = uni_per_city.get(w["city_id"], 0) + 1
        self.assertLessEqual(max(uni_per_city.values()), 2)

    def test_10_city_districts_and_dual_hub_accuracy(self):
        p5 = self.meta["nation"].get("p5")
        self.assertIsNotNone(p5)
        self.assertEqual(p5["wonders_count"], 60)
        self.assertEqual(len(p5["district_catalog"]), 10)
        valid_ids = {d["id"] for d in p5["district_catalog"]}

        by_cid = {c["id"]: c for c in self.cities}
        self.assertEqual(len(self.cities), 345)

        for c in self.cities:
            self.assertIn("districts", c)
            self.assertIn("wonders", c)
            for d in c["districts"]:
                self.assertIn(d["id"], valid_ids)
                self.assertTrue(d["reason_zh"])
                self.assertTrue(d["reason_en"])

        # Dual-hub cities carry full combined 2025 passenger totals
        bj = by_cid["110000"]
        sh = by_cid["310000"]
        cd = by_cid["510100"]
        nb = by_cid["330200"]
        hk = by_cid["810000"]

        self.assertGreater(bj["airports_pax_2025"], 120_000_000)  # PEK + PKX = 124.36M
        self.assertGreater(sh["airports_pax_2025"], 130_000_000)  # PVG + SHA = 135.15M
        self.assertGreater(cd["airports_pax_2025"], 85_000_000)   # TFU + CTU = 90.21M
        self.assertGreater(nb["ports_cargo_2025_wt"], 140_000)    # Ningbo-Zhoushan 14.32亿吨

        # Honesty: non-mainland cities keep mainland-only CAAC/MOT counts as None
        self.assertIsNone(hk["airports_pax_2025"])
        self.assertIsNone(hk["ports_cargo_2025_wt"])

        # Key megacity districts check
        sh_d = {d["id"] for d in sh["districts"]}
        self.assertTrue({"capital", "tech", "mfg", "finance", "aviation", "seaport", "aerospace"}.issubset(sh_d))

    def test_bundle_size_and_sources_audit(self):
        self.assertEqual(self.meta["milestone"], "P5")
        src_ids = {s["id"] for s in self.meta["sources"]}
        self.assertIn("china_wonders", src_ids)
        self.assertIn("city_districts", src_ids)
        for name in ("meta", "world_hex", "states", "cities", "layers", "counties"):
            self.assertLessEqual((DATA / f"{name}.json").stat().st_size, 4_500_000)


if __name__ == "__main__":
    unittest.main()
