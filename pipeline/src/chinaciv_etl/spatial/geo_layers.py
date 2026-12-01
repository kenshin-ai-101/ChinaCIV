"""
Spatial sampling (ETOPO1, EarthEnv 1-km Land Cover, WorldPop 1-km, WorldClim) & DataV vector overlays.

[INPUT]: 依赖 data_raw 的 ETOPO/EarthEnv/WorldPop 栅格与 DataV、HydroSHEDS 矢量，依赖 p1.climate 的 WorldClim 种子
[OUTPUT]: 对外提供 sample_etopo、sample_landcover、sample_worldpop、window_means、sample_worldclim、build_vector_art_layers
[POS]: 格网的栅格采样与美术矢量层。window_means 是格心 ±12.5 km 窗口均值的唯一实现，WorldClim 与 PM2.5 共用
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import geopandas as gpd
import numpy as np
import polars as pl
import pyproj
import rasterio
from rasterio.transform import rowcol
from scipy.spatial import cKDTree
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon, box as shapely_box, shape
from shapely.ops import unary_union

from ..grid.hex_grid import CRS_CHINA, MAIN_MIN_LAT, SCS_WGS84_BOUNDS
from ..provinces_seed import PROVINCE_BY_ADCODE

_T_CHINA = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)

# Hu Huanyong Line (黑河 Heihe -> 腾冲 Tengchong) classic geographic reference line
HU_LINE_WGS84 = [(127.528, 50.245), (98.491, 25.020)]

# Beijing–Hangzhou Grand Canal schematic authentic route coordinates (for water system enrichment)
GRAND_CANAL_WGS84 = [
    (116.65, 39.90), (117.18, 39.14), (116.84, 38.30), (116.36, 37.45),
    (115.98, 36.45), (116.58, 35.41), (117.30, 34.80), (118.00, 34.35),
    (118.95, 33.60), (119.42, 32.39), (119.95, 31.78), (120.62, 31.30),
    (120.16, 30.28),
]


def _project_pt_km(lon: float, lat: float) -> tuple[float, float]:
    xm, ym = _T_CHINA.transform(lon, lat)
    return xm / 1000.0, ym / 1000.0


def _project_to_scs_inset(lon: float, lat: float, scs: dict) -> tuple[float, float]:
    nx, ny = _project_pt_km(lon, lat)
    ox = scs["origin_x"]
    oy = scs["origin_y"]
    sc = scs["scale"]
    return ox + (nx - scs["native_min_x"]) * sc, oy + (ny - scs["native_min_y"]) * sc


def sample_etopo(hex_df: pl.DataFrame, raw_dir: Path) -> pl.DataFrame:
    """Attach mean elevation (m), peak elevation (m), local relief (m) & 4-tier relief_cls from NOAA ETOPO 2022 60s GeoTIFF."""
    n = len(hex_df)
    tif_path = raw_dir / "etopo/etopo2022_china_60s.tif"
    if not tif_path.exists():
        raise FileNotFoundError(tif_path)

    lon_arr = hex_df["lon"].to_numpy()
    lat_arr = hex_df["lat"].to_numpy()
    elev_mean = np.full(n, np.nan, dtype=np.float64)
    elev_max = np.zeros(n, dtype=np.float64)
    elev_range = np.zeros(n, dtype=np.float64)

    with rasterio.open(tif_path) as src:
        arr = src.read(1).astype(np.float64)
        h_img, w_img = arr.shape
        px_deg_x = abs(src.transform.a)
        px_deg_y = abs(src.transform.e)
        hw_y = max(1, int(round((12.5 / 111.0) / px_deg_y)))

        for i in range(n):
            lon, lat = float(lon_arr[i]), float(lat_arr[i])
            row_c, col_c = src.index(lon, lat)
            cos_lat = max(0.35, math.cos(math.radians(lat)))
            hw_x = max(1, int(round((12.5 / (111.0 * cos_lat)) / px_deg_x)))
            r0 = max(0, row_c - hw_y)
            r1 = min(h_img, row_c + hw_y + 1)
            c0 = max(0, col_c - hw_x)
            c1 = min(w_img, col_c + hw_x + 1)
            if r0 >= r1 or c0 >= c1:
                continue
            patch = arr[r0:r1, c0:c1]
            valid = patch[np.isfinite(patch)]
            if valid.size == 0:
                continue
            elev_mean[i] = max(0.0, float(np.mean(valid)))
            elev_max[i] = max(0.0, float(np.max(valid)))
            elev_range[i] = float(np.max(valid) - np.min(valid))

    # Calibrated for China's iconic 3-step ladder topography:
    # 0 = Plains/Basins (华北/东北/长江中下游平原, 四川盆地, 塔里木盆地)
    # 1 = Hills/Plateaus/Terraces (江南丘陵, 黄土高原, 云贵喀斯特, 内蒙古高原)
    # 2 = Mountains (秦岭, 太行, 武夷, 南岭, 大兴安岭, 天山, 祁连山, 横断山)
    # 3 = High Alpine Snow Peaks (青藏高原 4300m+, 喜马拉雅, 昆仑, 喀喇昆仑, 念青唐古拉, 贡嘎)
    relief_cls = np.zeros(n, dtype=np.int32)
    relief_cls[(elev_range >= 240) | ((elev_mean >= 950) & (elev_range >= 140))] = 1
    relief_cls[(elev_range >= 680) | ((elev_mean >= 2200) & (elev_range >= 350))] = 2
    relief_cls[(elev_mean >= 4350) | ((elev_mean >= 3400) & (elev_range >= 1350)) | (elev_max >= 5100)] = 3

    print(
        f"[etopo2022] Sampled {tif_path.name} ({w_img}x{h_img} px) -> max hex elev {np.nanmax(elev_mean):.0f}m (peak {elev_max.max():.0f}m), "
        f"hills={(relief_cls == 1).sum():,}, mtns={(relief_cls == 2).sum():,}, alpine={(relief_cls == 3).sum():,}"
    )
    return hex_df.with_columns([
        pl.Series("elev_m", np.round(elev_mean, 1)),
        pl.Series("elev_max", np.round(elev_max, 1)),
        pl.Series("relief_m", np.round(elev_range, 1)),
        pl.Series("relief_cls", relief_cls),
    ])


def sample_landcover(hex_df: pl.DataFrame, raw_dir: Path) -> pl.DataFrame:
    """Sample EarthEnv 12-band 1-km Consensus Land Cover into fractional shares, 12-class cover, and 8-class biome.

    EarthEnv bands (1-based):
      1: Evergreen/Deciduous Needleleaf Trees -> evergreen
      2: Evergreen Broadleaf Trees -> evergreen
      3: Deciduous Broadleaf Trees -> deciduous
      4: Mixed/Other Trees -> mixed
      5: Shrubs -> shrub
      6: Herbaceous Vegetation -> grass
      7: Cultivated & Managed Vegetation -> crop
      8: Regularly Flooded Vegetation -> wetland
      9: Urban/Built-up -> developed
     10: Snow/Ice -> ice
     11: Barren -> barren
     12: Open Water -> water
    """
    n = len(hex_df)
    tif_path = raw_dir / "landcover/china_landcover_1km.tif"
    cols = {
        k: np.full(n, np.nan, dtype=np.float64)
        for k in ["forest", "decid", "everg", "mixed", "crop", "pasture", "farmland", "developed", "wetland", "shrub", "grass", "barren", "ice", "water"]
    }

    lon_arr = hex_df["lon"].to_numpy()
    lat_arr = hex_df["lat"].to_numpy()
    elev_arr = hex_df["elev_m"].to_numpy()

    if tif_path.exists():
        with rasterio.open(tif_path) as src:
            # Read all 12 bands (shape: 12 x H x W), values 0..100
            cube = src.read().astype(np.float32)
            _, h_img, w_img = cube.shape
            px_deg_x = abs(src.transform.a)
            px_deg_y = abs(src.transform.e)
            hw_y = max(1, int(round((12.5 / 111.0) / px_deg_y)))

            for i in range(n):
                lon, lat = float(lon_arr[i]), float(lat_arr[i])
                row_c, col_c = src.index(lon, lat)
                cos_lat = max(0.35, math.cos(math.radians(lat)))
                hw_x = max(1, int(round((12.5 / (111.0 * cos_lat)) / px_deg_x)))
                r0 = max(0, row_c - hw_y)
                r1 = min(h_img, row_c + hw_y + 1)
                c0 = max(0, col_c - hw_x)
                c1 = min(w_img, col_c + hw_x + 1)
                if r0 >= r1 or c0 >= c1:
                    continue
                patch = cube[:, r0:r1, c0:c1]  # 12 x ph x pw
                means = np.mean(patch, axis=(1, 2))  # 0..100 per class
                tot_all = float(np.sum(means))
                if tot_all <= 1e-3:
                    continue
                wat = float(means[11]) / tot_all
                land_sum = float(np.sum(means[:11]))
                cols["water"][i] = wat
                if land_sum <= 1e-3:
                    for k in cols:
                        if k != "water":
                            cols[k][i] = 0.0
                    continue
                f_ev = float(means[0] + means[1]) / land_sum
                f_de = float(means[2]) / land_sum
                f_mx = float(means[3]) / land_sum
                cols["everg"][i] = f_ev
                cols["decid"][i] = f_de
                cols["mixed"][i] = f_mx
                cols["forest"][i] = f_ev + f_de + f_mx
                cols["shrub"][i] = float(means[4]) / land_sum
                cols["grass"][i] = float(means[5]) / land_sum
                cols["crop"][i] = float(means[6]) / land_sum
                # Pasture proxy: alpine/steppe herbaceous share where cropland is low (for visual variety)
                cols["pasture"][i] = 0.0
                cols["farmland"][i] = cols["crop"][i]
                cols["wetland"][i] = float(means[7]) / land_sum
                cols["developed"][i] = float(means[8]) / land_sum
                cols["ice"][i] = float(means[9]) / land_sum
                cols["barren"][i] = float(means[10]) / land_sum
        print(f"[landcover] Sampled EarthEnv 1-km 12-band China raster across {n:,} hexes")
    else:
        print("[landcover] WARNING: china_landcover_1km.tif not found")

    # Classify into 12-class cover (matching HexRenderer COVER_RGB 0..11) and 8-class biome (0..7)
    # Cover: 0=None, 1=Deciduous, 2=Evergreen, 3=Mixed, 4=Scrub, 5=Grassland, 6=Pasture, 7=Cropland, 8=Wetland, 9=Urban, 10=Barren, 11=Ice
    biome = np.zeros(n, dtype=np.int32)
    cover = np.zeros(n, dtype=np.int32)
    for i in range(n):
        f = 0.0 if np.isnan(cols["forest"][i]) else cols["forest"][i]
        fd = 0.0 if np.isnan(cols["decid"][i]) else cols["decid"][i]
        fe = 0.0 if np.isnan(cols["everg"][i]) else cols["everg"][i]
        cr = 0.0 if np.isnan(cols["crop"][i]) else cols["crop"][i]
        d = 0.0 if np.isnan(cols["developed"][i]) else cols["developed"][i]
        w = 0.0 if np.isnan(cols["wetland"][i]) else cols["wetland"][i]
        s = 0.0 if np.isnan(cols["shrub"][i]) else cols["shrub"][i]
        g = 0.0 if np.isnan(cols["grass"][i]) else cols["grass"][i]
        b = 0.0 if np.isnan(cols["barren"][i]) else cols["barren"][i]
        ic = 0.0 if np.isnan(cols["ice"][i]) else cols["ice"][i]
        wt = 0.0 if np.isnan(cols["water"][i]) else cols["water"][i]

        # Biome (0=Grassland, 1=Cropland, 2=Forest, 3=Arid/Desert, 4=Wetland, 5=Urban, 6=Alpine/Ice, 7=Water)
        if wt > 0.72:
            biome[i] = 7
        elif d >= 0.16:
            biome[i] = 5
        elif ic >= 0.12 or elev_arr[i] >= 4600:
            biome[i] = 6
        elif w >= 0.22:
            biome[i] = 4
        elif f >= 0.34 and f >= cr and f >= b:
            biome[i] = 2
        elif cr >= 0.34 and cr >= b:
            biome[i] = 1
        elif (b + s) >= 0.45:
            biome[i] = 3
        elif g >= 0.28:
            biome[i] = 0
        else:
            scores = [g, cr, f, b + s, w, d, ic]
            biome[i] = int(np.argmax(scores))

        # 12-class cover
        if np.isnan(cols["forest"][i]):
            cover[i] = 0
        elif ic >= 0.14 or elev_arr[i] >= 4900:
            cover[i] = 11
        elif d >= 0.18:
            cover[i] = 9
        else:
            fam_scores = [
                (f, "forest"),
                (s * 1.15, "scrub"),
                (g, "grass"),
                (cr * 1.1, "crop"),
                (w * 1.4, "wetland"),
                (d * 1.8, "urban"),
                (b * 1.05, "barren"),
                (ic * 1.4, "ice"),
            ]
            best_fam = max(fam_scores, key=lambda kv: kv[0])[1]
            if best_fam == "forest":
                if fd >= fe and fd >= 0.52 * max(f, 1e-6):
                    cover[i] = 1
                elif fe >= fd and fe >= 0.52 * max(f, 1e-6):
                    cover[i] = 2
                else:
                    cover[i] = 3
            elif best_fam == "scrub":
                cover[i] = 4
            elif best_fam == "grass":
                cover[i] = 5
            elif best_fam == "crop":
                cover[i] = 7
            elif best_fam == "wetland":
                cover[i] = 8
            elif best_fam == "urban":
                cover[i] = 9
            elif best_fam == "barren":
                cover[i] = 10
            elif best_fam == "ice":
                cover[i] = 11
            else:
                cover[i] = 5

    return hex_df.with_columns([
        pl.Series("lc_forest", np.round(cols["forest"], 4)),
        pl.Series("lc_crop", np.round(cols["crop"], 4)),
        pl.Series("lc_pasture", np.round(cols["pasture"], 4)),
        pl.Series("lc_farmland", np.round(cols["farmland"], 4)),
        pl.Series("lc_grass", np.round(cols["grass"], 4)),
        pl.Series("lc_shrub", np.round(cols["shrub"], 4)),
        pl.Series("lc_wetland", np.round(cols["wetland"], 4)),
        pl.Series("lc_developed", np.round(cols["developed"], 4)),
        pl.Series("lc_barren", np.round(cols["barren"], 4)),
        pl.Series("lc_water", np.round(cols["water"], 4)),
        pl.Series("biome", biome),
        pl.Series("cover", cover),
    ])


def sample_worldpop(hex_df: pl.DataFrame, raw_dir: Path) -> pl.DataFrame:
    """Sum WorldPop 1-km population inside each 25 km hex (CHN + HKG + MAC + TWN), calibrated per province to official 2024 totals."""
    n = len(hex_df)
    raw_pop = np.zeros(n, dtype=np.float64)
    lon_arr = hex_df["lon"].to_numpy()
    lat_arr = hex_df["lat"].to_numpy()
    prov_arr = hex_df["prov_adcode"].to_list()

    wp_files = [
        raw_dir / "worldpop/chn_ppp_2020_1km.tif",
        raw_dir / "worldpop/hkg_ppp_2020_1km.tif",
        raw_dir / "worldpop/mac_ppp_2020_1km.tif",
        raw_dir / "worldpop/twn_ppp_2020_1km.tif",
    ]
    for fp in wp_files:
        if not fp.exists():
            continue
        with rasterio.open(fp) as src:
            arr = src.read(1)
            nodata = src.nodata
            bounds = src.bounds
            h_img, w_img = arr.shape
            px_deg_x = abs(src.transform.a)
            px_deg_y = abs(src.transform.e)
            hw_y = max(1, int(round((12.5 / 111.0) / px_deg_y)))

            # Filter hexes inside raster bbox
            cand = np.where(
                (lon_arr >= bounds.left - 0.15)
                & (lon_arr <= bounds.right + 0.15)
                & (lat_arr >= bounds.bottom - 0.15)
                & (lat_arr <= bounds.top + 0.15)
            )[0]
            for i in cand:
                lon, lat = float(lon_arr[i]), float(lat_arr[i])
                row_c, col_c = src.index(lon, lat)
                cos_lat = max(0.35, math.cos(math.radians(lat)))
                hw_x = max(1, int(round((12.5 / (111.0 * cos_lat)) / px_deg_x)))
                r0 = max(0, row_c - hw_y)
                r1 = min(h_img, row_c + hw_y + 1)
                c0 = max(0, col_c - hw_x)
                c1 = min(w_img, col_c + hw_x + 1)
                if r0 >= r1 or c0 >= c1:
                    continue
                patch = arr[r0:r1, c0:c1]
                mask = np.isfinite(patch) & (patch > 0)
                if nodata is not None:
                    mask &= patch != nodata
                if np.any(mask):
                    # Adjust square window sum by exact hex-to-square area ratio (~0.866)
                    raw_pop[i] += float(np.sum(patch[mask])) * 0.866
        print(f"[worldpop] Sampled {fp.name} ({len(cand):,} candidate hexes)")

    # Calibrate each province's hex population sum to match authoritative 2024 official population
    cal_pop = raw_pop.copy()
    by_prov: dict[str, list[int]] = {}
    for i, pad in enumerate(prov_arr):
        by_prov.setdefault(pad, []).append(i)

    for pad, idxs in by_prov.items():
        seed = PROVINCE_BY_ADCODE.get(pad)
        if not seed:
            continue
        target_pop = seed.pop_2024_wan * 10_000.0
        cur_sum = float(np.sum(raw_pop[idxs]))
        if cur_sum > 100.0:
            scale = target_pop / cur_sum
            cal_pop[idxs] = raw_pop[idxs] * scale
        else:
            cal_pop[idxs] = target_pop / max(1, len(idxs))

    land_km2 = np.maximum(1.0, hex_df["land_km2"].to_numpy())
    pop_density = cal_pop / land_km2
    print(f"[worldpop] Calibrated 34-province population: total {cal_pop.sum()/1e8:.3f} 亿, max hex density {pop_density.max():.0f}/km²")
    return hex_df.with_columns([
        pl.Series("pop", np.round(cal_pop, 1)),
        pl.Series("pop_density", np.round(pop_density, 2)),
    ])


# ----------------------------------------------------------------------------
# 栅格窗口均值：与 ETOPO 同一 ±12.5 km 格心窗口，取有效像元均值
# 窗口内全是缺测像元的格（远海小岛）保持 NaN，前端渲染为「无观测」，不做外推
# ----------------------------------------------------------------------------
def window_means(stack: np.ndarray, transform, lon_arr: np.ndarray, lat_arr: np.ndarray) -> np.ndarray:
    """(B, H, W) 经纬度栅格 → (B, n) 格心窗口均值；以第 0 波段是否有限判定像元有效。"""
    bands, h_img, w_img = stack.shape
    px_deg_x, px_deg_y = abs(transform.a), abs(transform.e)
    hw_y = max(1, int(round((12.5 / 111.0) / px_deg_y)))
    out = np.full((bands, len(lon_arr)), np.nan, dtype=np.float64)
    for i, (lon, lat) in enumerate(zip(lon_arr, lat_arr)):
        row_c, col_c = rowcol(transform, float(lon), float(lat))
        hw_x = max(1, int(round((12.5 / (111.0 * max(0.35, math.cos(math.radians(lat))))) / px_deg_x)))
        r0, r1 = max(0, row_c - hw_y), min(h_img, row_c + hw_y + 1)
        c0, c1 = max(0, col_c - hw_x), min(w_img, col_c + hw_x + 1)
        if r0 >= r1 or c0 >= c1:
            continue
        patch = stack[:, r0:r1, c0:c1]
        valid = np.isfinite(patch[0])
        if valid.any():
            out[:, i] = patch[:, valid].mean(axis=1)
    return out


def sample_worldclim(hex_df: pl.DataFrame) -> pl.DataFrame:
    """Attach temp_c (bio1, °C) and precip_mm (bio12, mm/yr) from the archived WorldClim China seed."""
    from ..p1.climate import read_seed  # 种子由 seed_p1 从原 zip 重建

    stack, transform = read_seed()
    temp_c, precip_mm = window_means(stack, transform, hex_df["lon"].to_numpy(), hex_df["lat"].to_numpy())
    ok = np.isfinite(temp_c)
    print(
        f"[worldclim] {ok.sum():,}/{len(hex_df):,} hexes, "
        f"temp {np.nanmin(temp_c):.1f}..{np.nanmax(temp_c):.1f} °C, precip {np.nanmin(precip_mm):.0f}..{np.nanmax(precip_mm):.0f} mm"
    )
    return hex_df.with_columns([
        pl.Series("temp_c", np.round(temp_c, 2)),
        pl.Series("precip_mm", np.round(precip_mm, 1)),
    ])


def _geom_to_polylines_km(geom, simplify_km: float = 3.0) -> list[list[list[float]]]:
    out = []
    if geom is None or geom.is_empty:
        return out
    lines = list(geom.geoms) if isinstance(geom, MultiLineString) else ([geom] if isinstance(geom, LineString) else [])
    for ln in lines:
        coords = list(ln.coords)
        if len(coords) < 2:
            continue
        pts = [_project_pt_km(float(x), float(y)) for x, y in coords]
        ls = LineString(pts).simplify(simplify_km, preserve_topology=False)
        if isinstance(ls, LineString) and len(ls.coords) >= 2:
            out.append([[round(x, 1), round(y, 1)] for x, y in ls.coords])
    return out


def build_vector_art_layers(hex_df: pl.DataFrame, grid_meta: dict, raw_dir: Path) -> tuple[pl.DataFrame, dict]:
    """Build DataV borders, strictly-differenced neighbor fog-of-war, rivers, lakes, Hu Line & SCS inset art."""
    scs = grid_meta["insets"]["SCS"]
    art: dict = {
        "neighbor_land": [],
        "state_borders": [],
        "rivers": [],
        "grand_canal": [],
        "lakes": [],
        "hu_line": [[round(x, 1), round(y, 1)] for x, y in (_project_pt_km(lon, lat) for lon, lat in HU_LINE_WGS84)],
        "scs_coast": [],
        "scs_nine_dash": [],
        "scs_islands": [],
        "roads_primary": [],
        "roads_secondary": [],
        "rail_main": [],
    }

    # 1. Load DataV China provinces & Nine-Dash Line ('100000_JD')
    nat_path = raw_dir / "mnr_boundaries/china_100000_full.json"
    nat_raw = json.loads(nat_path.read_text(encoding="utf-8"))

    main_clip_wgs = shapely_box(70.0, MAIN_MIN_LAT, 138.0, 56.0)
    scs_clip_wgs = shapely_box(*SCS_WGS84_BOUNDS)

    china_main_polys = []
    china_all_polys = []

    for feat in nat_raw.get("features", []):
        props = feat.get("properties") or {}
        adcode = str(props.get("adcode") or "")
        geom = shape(feat["geometry"]) if feat.get("geometry") else None
        if geom is None or geom.is_empty:
            continue
        if not geom.is_valid:
            geom = geom.buffer(0)

        if adcode == "100000_JD":
            # Extract Nine-Dash Line segments inside SCS inset!
            jd_scs = geom.intersection(scs_clip_wgs)
            polys = list(jd_scs.geoms) if isinstance(jd_scs, MultiPolygon) else ([jd_scs] if isinstance(jd_scs, Polygon) else [])
            for poly in polys:
                coords = list(poly.exterior.coords)
                if len(coords) < 2:
                    continue
                # Extract major axis / outer polyline of each dash
                pts = [_project_to_scs_inset(float(lon), float(lat), scs) for lon, lat in coords]
                # Simplify polygon/dash to clean stroke or filled dash polygon
                ls = LineString(pts).simplify(1.2, preserve_topology=False)
                if len(ls.coords) >= 2:
                    art["scs_nine_dash"].append([[round(x, 1), round(y, 1)] for x, y in ls.coords])
            continue

        if adcode not in PROVINCE_BY_ADCODE:
            continue

        china_all_polys.append(geom)
        clipped_main = geom.intersection(main_clip_wgs)
        if not clipped_main.is_empty:
            china_main_polys.append(clipped_main)
            polys = list(clipped_main.geoms) if isinstance(clipped_main, MultiPolygon) else ([clipped_main] if isinstance(clipped_main, Polygon) else [])
            for poly in polys:
                if poly.area < 0.008:
                    continue
                pts = [_project_pt_km(float(lon), float(lat)) for lon, lat in poly.exterior.coords]
                if len(pts) >= 4:
                    simp = LineString(pts).simplify(2.8, preserve_topology=False)
                    if len(simp.coords) >= 4:
                        art["state_borders"].append({
                            "fips": adcode,
                            "abbr": PROVINCE_BY_ADCODE[adcode].abbr,
                            "pts": [[round(x, 1), round(y, 1)] for x, y in simp.coords],
                        })

        # Also extract South China Sea coastal context (Guangdong, Guangxi, Hainan, Taiwan, Fujian, HK, MO) for SCS inset
        clipped_scs = geom.intersection(scs_clip_wgs)
        if not clipped_scs.is_empty:
            polys = list(clipped_scs.geoms) if isinstance(clipped_scs, MultiPolygon) else ([clipped_scs] if isinstance(clipped_scs, Polygon) else [])
            for poly in polys:
                if poly.area >= 0.004:
                    pts = [_project_to_scs_inset(float(lon), float(lat), scs) for lon, lat in poly.exterior.coords]
                    if len(pts) >= 4:
                        simp = LineString(pts).simplify(2.0, preserve_topology=False)
                        if len(simp.coords) >= 4:
                            art["scs_coast"].append([[round(x, 1), round(y, 1)] for x, y in simp.coords])
                else:
                    # Small island / reef inside South China Sea
                    c = poly.centroid
                    ix, iy = _project_to_scs_inset(float(c.x), float(c.y), scs)
                    art["scs_islands"].append([round(ix, 1), round(iy, 1)])

    china_union_wgs = unary_union(china_all_polys).buffer(0)
    print(
        f"[geo_layers] Projected {len(art['state_borders'])} DataV province rings | "
        f"SCS inset: {len(art['scs_nine_dash'])} nine-dash segments, {len(art['scs_coast'])} coast rings, {len(art['scs_islands'])} islets"
    )

    # 2. Neighboring countries fog-of-war backdrop — STRICTLY DIFFERENCED by DataV China union!
    # Compliance redline: Natural Earth never defines or overlaps Chinese territory.
    ne_countries = raw_dir / "natural_earth/ne_50m_admin_0_countries.geojson"
    if ne_countries.exists():
        cgdf = gpd.read_file(ne_countries)
        view_box_wgs = shapely_box(55.0, 5.0, 152.0, 66.0)
        scs_neighbor_box = shapely_box(*SCS_WGS84_BOUNDS)
        for _, row in cgdf.iterrows():
            iso = str(row.get("ISO_A3") or row.get("ADM0_A3") or "")
            name = str(row.get("ADMIN") or "")
            # Exclude China, Taiwan, Hong Kong, Macao (handled by DataV boundaries)
            if iso in ("CHN", "TWN", "HKG", "MAC") or "China" in name or "Taiwan" in name:
                continue
            geom = row.geometry
            if geom is None or geom.is_empty:
                continue
            if not geom.is_valid:
                geom = geom.buffer(0)
            clipped = geom.intersection(view_box_wgs)
            if clipped.is_empty:
                continue
            # Strictly subtract DataV China territory (zero overlap in Zangnan / Aksai Chin / Taiwan / islands!)
            safe_neighbor = clipped.difference(china_union_wgs)
            if safe_neighbor.is_empty:
                continue
            polys = list(safe_neighbor.geoms) if isinstance(safe_neighbor, MultiPolygon) else ([safe_neighbor] if isinstance(safe_neighbor, Polygon) else [])
            for poly in polys:
                if poly.area < 0.08:
                    continue
                pts = [_project_pt_km(float(lon), float(lat)) for lon, lat in poly.exterior.coords]
                if len(pts) >= 4:
                    simp = LineString(pts).simplify(8.0, preserve_topology=False)
                    if len(simp.coords) >= 4:
                        art["neighbor_land"].append([[round(x, 1), round(y, 1)] for x, y in simp.coords])
        print(f"[geo_layers] Projected {len(art['neighbor_land'])} DataV-clipped neighboring land polygons")

    # 3. Major Chinese Rivers from HydroRIVERS Asia (filtered to major arteries) + Grand Canal
    has_river = np.zeros(len(hex_df), dtype=np.int8)
    hr_zip = raw_dir / "hydrosheds/HydroRIVERS_v10_as_shp.zip"
    if hr_zip.exists():
        # Fast spatial bbox read over China
        hr = gpd.read_file(f"zip://{hr_zip}!HydroRIVERS_v10_as_shp/HydroRIVERS_v10_as.shp", bbox=(73.0, 18.0, 135.5, 53.8))
        # Select major rivers: Strahler order >= 6 or mean discharge >= 350 m³/s (crisp, clean national hydrography!)
        major = hr[(hr["ORD_STRA"] >= 6) | (hr["DIS_AV_CMS"] >= 350.0)].copy()
        major = major[major.geometry.intersects(china_union_wgs)]
        # Clip cleanly to DataV China land boundary + tiny coastal buffer
        china_buf = china_union_wgs.buffer(0.08)
        rivers_projected = []
        for geom in major.geometry:
            cg = geom.intersection(china_buf)
            if cg.is_empty:
                continue
            rivers_projected.extend(_geom_to_polylines_km(cg, simplify_km=3.2))
        art["rivers"] = rivers_projected
        print(f"[geo_layers] HydroRIVERS Asia extracted {len(art['rivers'])} major China river segments")
    else:
        ne_riv = raw_dir / "natural_earth/ne_50m_rivers_lake_centerlines.geojson"
        if ne_riv.exists():
            rgdf = gpd.read_file(ne_riv)
            rgdf = rgdf[rgdf.geometry.intersects(china_union_wgs)]
            for geom in rgdf.geometry:
                art["rivers"].extend(_geom_to_polylines_km(geom.intersection(china_union_wgs), simplify_km=3.0))

    # Grand Canal (京杭大运河)
    art["grand_canal"] = [[round(x, 1), round(y, 1)] for x, y in (_project_pt_km(lon, lat) for lon, lat in GRAND_CANAL_WGS84)]

    # Mark fresh-water hexes within 18 km of major rivers or Grand Canal
    river_pts = [pt for line in art["rivers"] for pt in line] + art["grand_canal"]
    if river_pts:
        rtree = cKDTree(np.array(river_pts, dtype=np.float64))
        hxy = np.column_stack([hex_df["native_x_km"].to_numpy(), hex_df["native_y_km"].to_numpy()])
        dists, _ = rtree.query(hxy)
        has_river[dists <= 18.0] = 1
    print(f"[geo_layers] Tagged {int(has_river.sum()):,} fresh-water hexes")

    # 4. Major Chinese Lakes (Natural Earth 1:50m clipped to DataV China union)
    lake_path = raw_dir / "natural_earth/ne_50m_lakes.geojson"
    if lake_path.exists():
        lk_gdf = gpd.read_file(lake_path)
        lk_gdf = lk_gdf[lk_gdf.geometry.intersects(china_union_wgs)]
        for _, row in lk_gdf.iterrows():
            geom = row.geometry
            if geom is None or geom.is_empty:
                continue
            polys = list(geom.geoms) if isinstance(geom, MultiPolygon) else ([geom] if isinstance(geom, Polygon) else [])
            for poly in polys:
                if poly.area < 0.015:
                    continue
                pts = [_project_pt_km(float(lon), float(lat)) for lon, lat in poly.exterior.coords]
                if len(pts) >= 4:
                    simp = LineString(pts).simplify(2.2, preserve_topology=False)
                    if len(simp.coords) >= 4:
                        art["lakes"].append({
                            "name": str(row.get("name") or ""),
                            "pts": [[round(x, 1), round(y, 1)] for x, y in simp.coords],
                        })
        print(f"[geo_layers] Projected {len(art['lakes'])} major China lakes")

    hex_df = hex_df.with_columns(pl.Series("has_river", has_river))
    return hex_df, art
