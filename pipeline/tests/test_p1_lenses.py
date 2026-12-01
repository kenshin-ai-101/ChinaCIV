"""
Recompute every P1 lens and point product from the archived seeds.

[INPUT]: 依赖 seed_p1.SEEDERS 登记的来源与 data_seed/p1 种子清单、data_products/p1 产物与 coverage.json、
         data_work 的 M1 格网缓存、web/public/data 的 world_hex.json / meta.json / layers.json
[OUTPUT]: P1LensTest：种子哈希与原件逐字节重建、点阵定位、逐视角暴力回算与地理常识、电厂与矿产归省、前端数组一致；
          未登记的来源对应测试自动跳过
[POS]: P1 直链视角的回归闸门，与 test_m1_bundle、test_m2_* 并列
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
import json
import unittest

import numpy as np
import polars as pl

from chinaciv_etl.build_all import WEB_DATA_DIR, WORK_DIR
from chinaciv_etl.build_p1 import OUTPUT, hex_lenses
from chinaciv_etl.fetch_all import sha256_file
from chinaciv_etl.p1.archive import Original, load_manifest, verify_seed_files
from chinaciv_etl.p1.lattice import HexLattice, to_albers_km
from chinaciv_etl.p1.publish import lens_specs
from chinaciv_etl.seed_p1 import SEEDERS

GRID = pl.read_parquet(WORK_DIR / "hex_grid.parquet")
LATTICE = HexLattice(GRID)
REPORT = json.loads((OUTPUT / "coverage.json").read_bytes())
LENSES = pl.read_parquet(OUTPUT / "hex_lenses.parquet")


def requires(source):
    return unittest.skipUnless(source in SEEDERS, f"{source} not registered in seed_p1.SEEDERS")


def _value(col, lon, lat):
    return LENSES.filter(pl.col("hex_id") == int(LATTICE.locate([lon], [lat])[0]))[col].item()


class P1LensTest(unittest.TestCase):
    # ------------------------------------------------------------------ 种子
    def test_seed_hashes_match_manifests(self):
        for source in SEEDERS:
            self.assertTrue(verify_seed_files(source)["seed_files"], source)

    def test_seeds_rebuild_from_originals(self):
        """原件在 data_raw/p1 时逐字节重建；不在时跳过（大原件不入库，由清单哈希登记）。"""
        rebuilt = 0
        for source, module in SEEDERS.items():
            manifest = load_manifest(source)
            if not all(Original(**o).path.exists() for o in manifest["originals"].values()):
                continue
            self.assertEqual(module.render_seed(manifest, check=True), manifest["seed_files"], source)
            rebuilt += 1
        if rebuilt == 0:
            self.skipTest("no P1 originals in data_raw/p1")

    # ------------------------------------------------------------------ 空间索引与产物
    def test_lattice_locates_every_center(self):
        self.assertTrue(np.array_equal(LATTICE.locate_km(LATTICE.x, LATTICE.y), LATTICE.hex_id))
        self.assertEqual(int(LATTICE.locate([0.0], [0.0])[0]), -1)

    def test_products_match_report_and_grid(self):
        self.assertEqual(REPORT["grid_input_digest"], json.loads((WORK_DIR / "grid_meta.json").read_text())["input_digest"])
        self.assertEqual(set(REPORT["seed_files"]), set(SEEDERS))
        for name, digest in REPORT["parquet_sha256"].items():
            self.assertEqual(sha256_file(OUTPUT / f"{name}.parquet"), digest, name)
        self.assertEqual(LENSES["hex_id"].to_list(), GRID["hex_id"].to_list())

    def test_hex_lenses_recompute(self):
        self.assertTrue(hex_lenses(GRID).equals(LENSES))

    # ------------------------------------------------------------------ 逐来源
    @requires("worldclim")
    def test_climate_sanity(self):
        self.assertGreater(_value("temp_c", 110.33, 20.03), 22)       # 海口
        self.assertLess(_value("temp_c", 91.1, 33.0), 0)              # 藏北
        self.assertLess(_value("precip_mm", 89.19, 42.95), 60)        # 吐鲁番
        self.assertGreater(_value("precip_mm", 113.26, 23.13), 1500)  # 广州

    @requires("acag_pm25")
    def test_pm25_sanity(self):
        self.assertGreater(_value("pm25", 115.5, 38.0), 2 * _value("pm25", 91.1, 33.0))  # 华北平原 vs 藏北
        self.assertEqual(LENSES.filter(pl.col("pm25").is_null()).join(GRID, on="hex_id")["region"].unique().to_list(), [1])

    @requires("usgs_eq")
    def test_seismic_counts_brute_force(self):
        from chinaciv_etl.p1 import seismic
        ev = seismic.load_events()
        self.assertTrue(all(e["time"] >= "1920" and float(e["mag"]) >= seismic.MIN_MAG for e in ev))
        ex, ey = to_albers_km([float(e["longitude"]) for e in ev], [float(e["latitude"]) for e in ev])
        rows = LENSES.sample(200, seed=7)
        for i, got in zip(LATTICE.row_of(rows["hex_id"]), rows["seismic_m45_50km"]):
            self.assertEqual(got, int((np.hypot(ex - LATTICE.x[i], ey - LATTICE.y[i]) <= seismic.RADIUS_KM).sum()))
        self.assertGreater(_value("seismic_m45_50km", 103.48, 31.0), 20)  # 汶川

    @requires("ibtracs")
    def test_typhoon_counts_distinct_storms(self):
        from chinaciv_etl.p1 import typhoon
        x, y, g = typhoon.densified_track()
        rows = LENSES.filter(pl.col("typhoon_storms_200km") > 0).sample(100, seed=3)
        for i, got in zip(LATTICE.row_of(rows["hex_id"]), rows["typhoon_storms_200km"]):
            near = np.hypot(x - LATTICE.x[i], y - LATTICE.y[i]) <= typhoon.RADIUS_KM
            self.assertEqual(got, len(set(g[near].tolist())))
        years = typhoon.SEASONS[1] - typhoon.SEASONS[0] + 1
        self.assertTrue(np.allclose(LENSES["typhoon_per_year"], (LENSES["typhoon_storms_200km"] / years).round(3)))
        self.assertGreater(_value("typhoon_per_year", 110.33, 20.03), 1.0)    # 海口
        self.assertEqual(_value("typhoon_storms_200km", 87.6, 43.8), 0)       # 乌鲁木齐

    @requires("osm_rail")
    def test_hsr_stations(self):
        from chinaciv_etl.p1 import rail
        st = rail.load_stations()
        overrides = {o["name"] for o in load_manifest("osm_rail")["station_overrides"]}
        self.assertTrue(all(float(s["dist_to_hsr_m"]) <= rail.STATION_BUFFER_M for s in st if s["name"] not in overrides))
        self.assertFalse(any(s["name"].endswith("场") for s in st))
        funnel = REPORT["sources"]["osm_rail"]["funnel"]
        steps = [v for k, v in sorted(funnel.items()) if k[0].isdigit() and "overrides" not in k]
        self.assertEqual(funnel["4b_manifest_overrides_added"], len(overrides))
        self.assertEqual(steps, sorted(steps, reverse=True))  # 漏斗逐步收紧
        self.assertEqual(steps[-1], len(st))
        # 国铁集团 2024-11：高铁车站超 1,300 座；本口径须落在其 1.0—1.25 倍内，超出即需重新拆解
        self.assertTrue(1300 <= len(st) <= 1625, len(st))
        names = {s["name"] for s in st}
        for hub in (*overrides, "北京南", "上海虹桥", "广州南", "汉口", "成都东", "西安北", "香港西九龍 Hong Kong West Kowloon"):
            self.assertIn(hub, names)
        self.assertLess(_value("hsr_km", 116.39, 39.9), 15)       # 北京
        self.assertGreater(_value("hsr_km", 91.13, 29.65), 150)   # 拉萨（无高铁）
        self.assertIsNone(_value("hsr_km", 121.0, 23.7))          # 台湾不在 OSM 中国分区，留空

    @requires("wri_power")
    def test_power_tables(self):
        from chinaciv_etl.p1 import power
        plants = pl.read_parquet(OUTPUT / "power_plants.parquet")
        self.assertEqual(plants.height, power.load_plants().height)
        self.assertTrue((plants.filter(pl.col("country") == "TWN")["prov_adcode"] == "710000").all())
        provs = pl.read_parquet(OUTPUT / "power_provinces.parquet")
        self.assertEqual(provs.height, 31)
        mainland = plants.filter(power.is_mainland())
        self.assertAlmostEqual(provs["total_mw"].sum(), mainland["capacity_mw"].sum(), delta=0.05)  # 逐省取 0.001 MW
        for r in provs.iter_rows(named=True):
            self.assertAlmostEqual(r["wri_clean_share"], r["clean_mw"] / r["total_mw"])
        check = REPORT["sources"]["wri_power"]["national_check_vs_nea_2019"]
        self.assertEqual(check["by_type"]["全口径"]["nea_2019_mw"], 2010660.0)
        self.assertLess(check["by_type"]["并网风电"]["coverage"], 0.3)  # 漏登是不发布省级占比的理由，变了要重新评估
        self.assertNotIn("clean_energy_share", [spec[0] for _, spec in lens_specs()])
        layer = json.loads((WEB_DATA_DIR / "layers.json").read_bytes())["power_plants"]
        self.assertEqual(len(layer["pts"]), plants.height)
        self.assertIn("v1.3.0", layer["note_zh"])

    @requires("usgs_mrds")
    def test_mines_tables(self):
        from chinaciv_etl.p1 import mines
        deposits = pl.read_parquet(OUTPUT / "mines.parquet")
        self.assertEqual(deposits.height, REPORT["sources"]["usgs_mrds"]["deposits"])
        self.assertTrue((deposits.filter(pl.col("country") == "Taiwan")["prov_adcode"] == "710000").all())
        provs = pl.read_parquet(OUTPUT / "mine_provinces.parquet")
        self.assertEqual(provs["deposits"].sum(), deposits.filter(pl.col("prov_adcode").is_not_null()).height)
        self.assertEqual(mines.group_of("Iron")[0], "ferrous")
        self.assertEqual(mines.group_of(None)[0], "unspecified")

    # ------------------------------------------------------------------ 前端
    def test_frontend_arrays(self):
        world = json.loads((WEB_DATA_DIR / "world_hex.json").read_bytes())
        meta = {m["id"]: m for m in json.loads((WEB_DATA_DIR / "meta.json").read_bytes())["lenses"]}
        published = 0
        for _, (lid, col, *_, scale, domain) in lens_specs():
            expect = [None if v is None else round(float(v), 3) for v in LENSES[col].to_list()]
            self.assertEqual(world["lenses"][lid], expect, lid)
            self.assertEqual((meta[lid]["scale"], meta[lid]["domain"]), (scale, list(domain)))
            published += 1
        self.assertGreater(published, 0)


if __name__ == "__main__":
    unittest.main()
