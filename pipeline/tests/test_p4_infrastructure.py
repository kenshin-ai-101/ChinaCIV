"""
P4 acceptance tests: CAAC 2025 airports, MOT 2025 ports, 48 multimodal corridors,
OSM HSR skeleton, MRDS mines point layer & provincial resource badges.
"""
from __future__ import annotations

import json
import unittest
from pathlib import Path

from chinaciv_etl.build_all import WEB_DATA_DIR
from chinaciv_etl.build_p4 import OUTPUT
from chinaciv_etl.p1.archive import verify_seed_files
from chinaciv_etl.p4 import SEED_ROOT
from chinaciv_etl.seed_p4 import SEEDERS


class P4InfrastructureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.cov = json.loads((OUTPUT / "coverage.json").read_text(encoding="utf-8"))
        cls.meta = json.loads((WEB_DATA_DIR / "meta.json").read_text(encoding="utf-8"))
        cls.layers = json.loads((WEB_DATA_DIR / "layers.json").read_text(encoding="utf-8"))
        cls.states = json.loads((WEB_DATA_DIR / "states.json").read_text(encoding="utf-8"))

    def test_seeds_rebuild_from_archived_originals(self) -> None:
        for source, module in SEEDERS.items():
            manifest = verify_seed_files(source, SEED_ROOT)
            self.assertEqual(module.render_seed(manifest, check=True), manifest["seed_files"], source)
            self.assertEqual(self.cov["seed_files"][source], manifest["seed_files"], source)

    def test_caac_2025_airports_exact_official_totals(self) -> None:
        ap = self.layers["airports"]
        self.assertEqual(len(ap["pts"]), 268)
        self.assertEqual(ap["total_pax"], 1_529_045_687)
        self.assertAlmostEqual(ap["total_cargo_t"], 21_864_226.4, places=0)
        self.assertEqual(ap["over_10m"], 41)
        # #1 Shanghai Pudong, #2 Guangzhou Baiyun, #3 Beijing Capital
        self.assertEqual(ap["pts"][0][7], "PVG")
        self.assertEqual(ap["pts"][0][2], 84_994_548)
        self.assertEqual(ap["pts"][1][7], "CAN")
        self.assertEqual(ap["pts"][2][7], "PEK")

    def test_mot_2025_ports_exact_official_totals(self) -> None:
        pt = self.layers["ports"]
        self.assertEqual(len(pt["pts"]), 64)
        self.assertEqual(pt["national_cargo_wt"], 1_833_806)
        self.assertEqual(pt["coastal_cargo_wt"] + pt["inland_cargo_wt"], pt["national_cargo_wt"])
        self.assertEqual(pt["national_teu_w"], 35_447)
        # #1 cargo Ningbo-Zhoushan (143,192 万吨); Shanghai TEU (5,506 万TEU)
        self.assertEqual(pt["pts"][0][6], "宁波舟山")
        self.assertEqual(pt["pts"][0][2], 143_192)
        sh = next(p for p in pt["pts"] if p[6] == "上海")
        self.assertEqual(sh[4], 5_506)

    def test_corridors_hsr_mines_and_badges(self) -> None:
        corr = self.layers["corridors"]
        self.assertEqual(corr["count"], 48)
        self.assertEqual(len(corr["items"]), 48)
        modes = {c["mode"] for c in corr["items"]}
        self.assertEqual(modes, {"hsr", "air", "maritime", "energy"})

        self.assertGreaterEqual(len(self.layers["hsr_lines"]), 500)
        self.assertEqual(self.layers["mines"]["count"], 1092)
        self.assertGreaterEqual(len(self.layers["prov_resources"]), 30)

        # Mainland states have airport/port totals; HK/MO/TW stay strictly null
        by_fips = {s["fips"]: s for s in self.states}
        self.assertGreater(by_fips["310000"]["airports_pax_2025"], 130_000_000)
        self.assertGreater(by_fips["330000"]["ports_cargo_2025_wt"], 150_000)
        for code in ("710000", "810000", "820000"):
            self.assertIsNone(by_fips[code]["airports_pax_2025"])
            self.assertIsNone(by_fips[code]["ports_cargo_2025_wt"])

        # layers.json stays compact well below 4.5 MB
        self.assertLessEqual((WEB_DATA_DIR / "layers.json").stat().st_size, 2_000_000)


if __name__ == "__main__":
    unittest.main()
