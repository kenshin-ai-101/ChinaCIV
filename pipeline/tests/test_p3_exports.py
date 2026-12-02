"""P3 export invariants: states, cities, counties, and national aggregates."""
from __future__ import annotations

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEB_DATA = ROOT / "web/public/data"


class P3ExportTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.meta = json.loads((WEB_DATA / "meta.json").read_text(encoding="utf-8"))
        cls.states = json.loads((WEB_DATA / "states.json").read_text(encoding="utf-8"))
        cls.cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
        cls.counties = json.loads((WEB_DATA / "counties.json").read_text(encoding="utf-8"))

    def test_states_enriched_and_honest_nulls(self) -> None:
        self.assertEqual(len(self.states), 34)
        by_fips = {s["fips"]: s for s in self.states}

        # Mainland 31 must have full official P2 census7, 2024–2025 economy/R&D & 2024 3-sector GDP
        mainland = [s for s in self.states if s["is_mainland"]]
        self.assertEqual(len(mainland), 31)
        for s in mainland:
            self.assertIsNotNone(s["pop_2024"], s["name"])
            self.assertIsNotNone(s["pop_2020"], s["name"])
            self.assertIsNotNone(s["pop_growth_pct"], s["name"])
            self.assertIsNotNone(s["aging_65"], s["name"])
            self.assertIsNotNone(s["urbanization"], s["name"])
            self.assertIsNotNone(s["college_pct"], s["name"])
            self.assertIsNotNone(s["income_cny"], s["name"])
            self.assertIsNotNone(s["fiscal_yi"], s["name"])
            self.assertIsNotNone(s["rd_yi"], s["name"])
            self.assertIsNotNone(s["gdp_2024_yi"], s["name"])
            self.assertIsNotNone(s["primary_yi"], s["name"])
            self.assertIsNotNone(s["secondary_yi"], s["name"])
            self.assertIsNotNone(s["tertiary_yi"], s["name"])

        # HK/MO/TW stay strictly null for mainland-only official series (zero fabrication)
        for code in ("710000", "810000", "820000"):
            s = by_fips[code]
            self.assertIsNone(s["aging_65"])
            self.assertIsNone(s["income_cny"])
            self.assertIsNone(s["primary_yi"])
        # Taiwan HSR stations stays null (outside Geofabrik China extract)
        self.assertIsNone(by_fips["710000"]["hsr_stations"])
        self.assertIsNone(by_fips["710000"]["hsr_km_median"])

        # National census7 pop sum must match M2/P2 exactly
        self.assertEqual(sum(s["pop_2020"] for s in mainland), 1_409_778_724)
        self.assertEqual(self.meta["nation"]["mainland_31"]["pop_2020"], 1_409_778_724)

    def test_cities_have_p2_gdp_and_aksu_excluded(self) -> None:
        by_id = {c["id"]: c for c in self.cities}
        with_gdp = [c for c in self.cities if c["gdp_yi_cny"] is not None]
        self.assertGreaterEqual(len(with_gdp), 330)
        # Aksu (652900) was excluded for Wikipedia transcription error -> must remain None
        self.assertIsNone(by_id["652900"]["gdp_yi_cny"])
        self.assertIsNone(by_id["652900"]["gdp_per_cap_cny"])
        # Chengdu (510100) and Suzhou (320500) match verified P2 values
        self.assertEqual(by_id["510100"]["gdp_per_cap_cny"], 98149)
        self.assertEqual(by_id["320500"]["gdp_per_cap_cny"], 186024)
        # Municipalities & SARs upgraded to 2025 official GDP
        self.assertEqual(by_id["110000"]["gdp_year"], "2025")
        self.assertEqual(by_id["310000"]["gdp_year"], "2025")
        # Taiwan cities keep hsr_stations as None
        self.assertIsNone(by_id["710100"]["hsr_stations"])

    def test_counties_payload_integrity(self) -> None:
        rows = self.counties["rows"]
        self.assertEqual(self.counties["count"], 2847)
        self.assertEqual(len(rows), 2847)
        self.assertEqual(self.counties["comparable_count"], 2396)
        self.assertEqual(self.counties["total_pop20"], 1_409_778_724)
        # Sorted strictly by county_code for byte determinism
        codes = [r["code"] for r in rows]
        self.assertEqual(codes, sorted(codes))
        # Every county must have valid hex_ids on grid
        self.assertTrue(all(len(r["hex_ids"]) > 0 for r in rows))

    def test_nation_summary_aggregates(self) -> None:
        m31 = self.meta["nation"]["mainland_31"]
        self.assertGreater(m31["gdp_yi_cny"], 1_390_000)
        self.assertGreater(m31["primary_yi"], 90_000)
        self.assertGreater(m31["secondary_yi"], 480_000)
        self.assertGreater(m31["tertiary_yi"], 750_000)
        self.assertAlmostEqual(m31["fiscal_yi"], 119_272.25, places=2)
        self.assertAlmostEqual(m31["rd_yi"], 39_287.7, places=1)
        self.assertGreater(m31["power_wri_mw"], 1_300_000)
        self.assertEqual(len(self.meta["nation"]["top_power_plants"]), 30)
        sample = self.meta["nation"]["census_2025_sample"]
        self.assertEqual(sample["vintage"], "2025-11-01")
        self.assertEqual(sample["pop_wan"], 140545.0)


if __name__ == "__main__":
    unittest.main()
