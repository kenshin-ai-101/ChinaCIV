"""
Recompute every P2 lens from the archived official originals.

[INPUT]: 依赖 seed_p2.SEEDERS 登记的来源与 data_seed/p2 入库原件、种子与清单，data_products/p2 产物与 coverage.json，
         data_work 的 M1 格网缓存，web/public/data 的 world_hex.json / meta.json
[OUTPUT]: P2LensTest：原件哈希与种子逐字节重建、各来源对官方合计的核对、省值铺格、地理常识、前端数组与口径元数据；
          未登记的来源对应测试自动跳过
[POS]: P2 结构与经济视角的回归闸门，与 test_p1_lenses 并列
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
import unittest

import polars as pl

from chinaciv_etl.build_all import WEB_DATA_DIR, WORK_DIR
from chinaciv_etl.build_p2 import OUTPUT
from chinaciv_etl.p1.archive import load_manifest, verify_seed_files
from chinaciv_etl.p1.lattice import HexLattice
from chinaciv_etl.p2.originals import SEED_ROOT
from chinaciv_etl.seed_p2 import SEEDERS

GRID = pl.read_parquet(WORK_DIR / "hex_grid.parquet")
LATTICE = HexLattice(GRID)
REPORT = json.loads((OUTPUT / "coverage.json").read_bytes())
LENSES = pl.read_parquet(OUTPUT / "hex_lenses.parquet")
BEIJING, GUANGZHOU, HONG_KONG, LHASA = (116.40, 39.91), (113.26, 23.13), (114.17, 22.32), (91.13, 29.65)


def requires(source):
    return unittest.skipUnless(source in SEEDERS, f"{source} not registered in seed_p2.SEEDERS")


def value(col, lonlat):
    return LENSES.filter(pl.col("hex_id") == int(LATTICE.locate([lonlat[0]], [lonlat[1]])[0]))[col].item()


class P2LensTest(unittest.TestCase):
    # ------------------------------------------------------------------ 种子
    def test_seeds_rebuild_from_archived_originals(self):
        """P2 原件全部入库，种子总能逐字节重建；清单哈希同时覆盖原件与种子。"""
        for source, module in SEEDERS.items():
            manifest = verify_seed_files(source, SEED_ROOT)
            self.assertEqual(module.render_seed(manifest, check=True), manifest["seed_files"], source)
            self.assertEqual(REPORT["seed_files"][source], manifest["seed_files"], source)
            for field in ("title", "publisher", "homepage", "vintage", "authority"):
                self.assertIn(field, manifest, f"{source}.{field}")

    # ------------------------------------------------------------------ 七普结构（省级）
    @requires("nbs_census7_structure")
    def test_census_structure_matches_official(self):
        from chinaciv_etl.p2 import census_structure as cs
        checks = cs.checks(load_manifest(cs.SOURCE, SEED_ROOT))
        self.assertEqual(checks["residents"], 1_409_778_724)  # 七普全国减现役军人，与 M2 县种子一致
        df = cs.load()
        self.assertEqual(df.height, 31)
        bj = df.filter(pl.col("prov_adcode") == "110000").row(0, named=True)
        self.assertEqual(round(bj["aging_65"] * 100, 2), 13.30)
        self.assertEqual(round(bj["college_pct"] * 1e5), 41980)
        self.assertEqual(df.sort("sex_ratio")[-1, "province"], "广东")
        self.assertEqual(df.sort("aging_65")[0, "province"], "西藏")
        self.assertEqual(df.sort("aging_65")[-1, "province"], "辽宁")
        self.assertEqual(df.sort("urbanization")[-1, "province"], "上海")

    @requires("nbs_census7_structure")
    def test_province_values_painted_on_hexes(self):
        from chinaciv_etl.p2 import census_structure as cs
        values = dict(zip(*cs.load().select("prov_adcode", "aging_65")))
        self.assertAlmostEqual(value("aging_65", BEIJING), values["110000"])
        self.assertIsNone(value("aging_65", HONG_KONG))  # 大陆 31 省口径，港澳台留空
        by_prov = GRID.select("hex_id", "prov_adcode").join(LENSES.select("hex_id", "aging_65"), on="hex_id")
        for prov, val in by_prov.filter(pl.col("aging_65").is_not_null()).group_by("prov_adcode").agg(
                pl.col("aging_65").unique()).iter_rows():
            self.assertEqual(val, [values[prov]], prov)

    # ------------------------------------------------------------------ 省级经济与 R&D（2024—2025）
    @requires("nbs_provincial_2025")
    def test_provincial_2025_official_totals(self):
        from chinaciv_etl.p2 import provincial_2025 as p25
        from chinaciv_etl.provinces_seed import PROVINCE_BY_ADCODE
        checks = p25.checks(load_manifest(p25.SOURCE, SEED_ROOT))
        self.assertLess(checks["rd_2025_max_intensity_gap_pp"], 0.01)
        self.assertAlmostEqual(checks["rd_2025_sum_yi"], 39287.7, places=1)
        self.assertAlmostEqual(checks["fiscal_2024_sum_yi"], 119272.25, places=2)
        self.assertEqual(checks["sample_2025_pop"]["pop_wan"], 140545.0)
        df = p25.load()
        self.assertEqual(df.sort("income")[-1, "province"], "上海")
        self.assertEqual(df.sort("income")[0, "province"], "甘肃")
        bj = df.filter(pl.col("prov_adcode") == "110000").row(0, named=True)
        self.assertAlmostEqual(bj["fiscal_per_cap"], 6372.68 * 1e8 / (2183 * 1e4))
        self.assertAlmostEqual(value("rd_intensity", BEIJING), 0.0710)
        self.assertAlmostEqual(value("rd_intensity", LHASA), 0.0027)
        self.assertIsNone(value("income", HONG_KONG))
        for r in p25.load_all_34().iter_rows(named=True):
            seed = PROVINCE_BY_ADCODE[r["prov_adcode"]]
            self.assertAlmostEqual(seed.pop_2025_wan, r["pop_2025_wan"], places=2, msg=r["province"])
            self.assertAlmostEqual(seed.gdp_2025_yi_cny, r["gdp_2025_yi"], places=2, msg=r["province"])

    # ------------------------------------------------------------------ 省级经济（2020，历史保留）
    @requires("nbs_provincial_2020")
    def test_provincial_economy_official_totals(self):
        from chinaciv_etl.p2 import provincial_economy as pe
        checks = pe.checks(load_manifest(pe.SOURCE, SEED_ROOT))
        self.assertLess(max(abs(v) for v in checks["rd_over_yearbook_gdp_minus_bulletin_pp"].values()), 0.01)
        df = pe.load()
        self.assertEqual(df.sort("income")[-1, "province"], "上海")
        self.assertEqual(df.sort("income")[0, "province"], "甘肃")
        bj = df.filter(pl.col("prov_adcode") == "110000").row(0, named=True)
        self.assertAlmostEqual(bj["fiscal_per_cap"], 5483.89 * 1e8 / 21_893_095)
        self.assertAlmostEqual(value("rd_intensity", BEIJING), 0.0644)
        self.assertAlmostEqual(value("rd_intensity", LHASA), 0.0023)

    # ------------------------------------------------------------------ 地市人均 GDP（维基，官方核对）
    @requires("wiki_prefecture_gdp")
    def test_prefecture_gdp_against_official(self):
        from chinaciv_etl.p2 import prefecture_gdp as pg
        self.assertEqual(len(pg.yearbook()), 93)  # 转录表逐行通过 一+二+三产 = GDP
        checks = pg.checks()
        # 单一年份且无省直辖县级单位的省，地市合计与年鉴省 GDP 相差在 ±2.5% 内
        for prov in ("370000", "440000", "510000", "320000", "330000", "340000", "450000"):
            self.assertLess(abs(checks[prov]["gap_pct"]), 2.5, prov)
        self.assertEqual(checks["650000"]["not_comparable"], "省内年份不一")
        df = pg.load()
        aksu = df.filter(pl.col("name_zh") == "阿克苏地区").row(0, named=True)
        self.assertTrue(aksu["excluded"])
        self.assertEqual(df.filter(pl.col("pref_adcode") == "110000")["gdp_per_cap"].item(), 190313)
        self.assertAlmostEqual(value("gdp_per_cap", BEIJING), 190313)
        self.assertAlmostEqual(value("gdp_per_cap", GUANGZHOU),
                               float(df.filter(pl.col("name_zh") == "广州市")["gdp_per_cap"].item()))
        self.assertIsNone(value("gdp_per_cap", (80.26, 41.17)))  # 阿克苏市：剔除行留空
        self.assertIsNone(value("gdp_per_cap", HONG_KONG))

    # ------------------------------------------------------------------ 省级清洁能源装机（2022，不发布）
    @requires("official_power_capacity_2022")
    def test_clean_power_coverage_gate(self):
        from chinaciv_etl.p2 import clean_power as cp
        report = cp.report()
        self.assertEqual(report["full"] + report["partial"] + report["missing"], 31)
        self.assertLess(report["full"], cp.MIN_PROVINCES_TO_PUBLISH)
        self.assertFalse(report["published"])
        self.assertEqual(cp.LENS_SPECS, [])
        meta = json.loads((WEB_DATA_DIR / "meta.json").read_bytes())
        self.assertNotIn("clean_energy_share", [m["id"] for m in meta["lenses"]])
        df = cp.load()
        gs = df.filter(pl.col("prov_adcode") == "620000").row(0, named=True)
        self.assertAlmostEqual(gs["clean_share"], round(1 - 23126.0 / 67808.0, 4))
        self.assertTrue(df.filter(pl.col("status") == "missing")["basis"].is_not_null().all())  # 每个缺失省都写了原因

    # ------------------------------------------------------------------ 前端
    def test_frontend_arrays_and_metadata(self):
        world = json.loads((WEB_DATA_DIR / "world_hex.json").read_bytes())
        meta = {m["id"]: m for m in json.loads((WEB_DATA_DIR / "meta.json").read_bytes())["lenses"]}
        published = 0
        for module in SEEDERS.values():
            digits = getattr(module, "LENS_DIGITS", 3)
            for lid, col, *_, scale, domain in module.LENS_SPECS:
                nd = digits.get(lid, 3) if isinstance(digits, dict) else digits
                expect = [None if v is None else (int(round(v)) if nd == 0 else round(float(v), nd))
                          for v in LENSES[col].to_list()]
                self.assertEqual(world["lenses"][lid], expect, lid)
                self.assertEqual((meta[lid]["scale"], meta[lid]["domain"]), (scale, list(domain)))
                self.assertEqual(meta[lid]["granularity"], module.LENS_GRANULARITY.get(lid, "hex"))
                self.assertTrue(meta[lid].get("note_zh"), lid)
                if lid == "gdp_per_cap":
                    self.assertEqual(meta[lid]["vintage_by_prov"]["340000"], "2021")
                lo, hi = domain
                vals = [v for v in LENSES[col].to_list() if v is not None]
                if module.LENS_GRANULARITY.get(lid) in ("state", "city"):  # 省级、地市级色带外扩取整，不截任何单元
                    self.assertLessEqual(lo, min(vals), lid)
                    self.assertGreaterEqual(hi, max(vals), lid)
                published += 1
        self.assertGreater(published, 0)


if __name__ == "__main__":
    unittest.main()
