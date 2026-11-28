"""25 km equal-area hexagonal grid builder for China (China Albers Equal-Area Conic) + South China Sea inset."""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

import geopandas as gpd
import numpy as np
import polars as pl
import pyproj
from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.strtree import STRtree

from ..provinces_seed import PROVINCE_BY_ADCODE, PROVINCES_34, SCS_ARCHIPELAGOS

SQRT3 = math.sqrt(3.0)
HEX_SPACING_KM = 25.0
HEX_RADIUS_KM = HEX_SPACING_KM / SQRT3  # ~14.4337567 km (center-to-vertex for pointy-top)
HEX_AREA_KM2 = 1.5 * SQRT3 * HEX_RADIUS_KM * HEX_RADIUS_KM  # 541.265877 km^2

# Standard China Albers Equal-Area Conic projection (25°N & 47°N standard parallels, 105°E central meridian)
CRS_CHINA = "+proj=aea +lat_1=25 +lat_2=47 +lat_0=0 +lon_0=105 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"

# Main map south latitude cutoff: includes complete Hainan Island (18.1°N+), Taiwan, Diaoyu Is., Mainland China.
# Islands south of 17.8°N (Xisha/Zhongsha/Nansha) are displayed in the bottom-right South China Sea Brass Inset.
MAIN_MIN_LAT = 17.8

# Geographic bounding box of the South China Sea brass inset frame (WGS84)
SCS_WGS84_BOUNDS = (105.0, 2.4, 122.8, 23.6)  # (west, south, east, north)

# Municipalities / SARs whose sub-features in DataV are urban districts rather than separate prefecture cities
UNIFIED_MUNICIPALITIES = {"110000", "120000", "310000", "500000", "810000", "820000"}


def pointy_hex_polygon(cx_m: float, cy_m: float, r_m: float) -> Polygon:
    pts = []
    for i in range(6):
        ang = math.radians(60 * i - 30)
        pts.append((cx_m + r_m * math.cos(ang), cy_m + r_m * math.sin(ang)))
    return Polygon(pts)


def _clean_geom(geom):
    if geom is None or geom.is_empty:
        return None
    if not geom.is_valid:
        geom = geom.buffer(0)
    return geom if not geom.is_empty else None


def _load_provincial_and_prefecture_units(raw_dir: Path) -> tuple[gpd.GeoDataFrame, gpd.GeoDataFrame, dict[str, dict]]:
    """Load 34 provinces + prefecture-level units from DataV GeoJSON."""
    mnr_dir = raw_dir / "mnr_boundaries"
    nat_path = mnr_dir / "china_100000_full.json"
    nat_raw = json.loads(nat_path.read_text(encoding="utf-8"))

    prov_rows = []
    pref_rows = []
    pref_meta: dict[str, dict] = {}

    for feat in nat_raw.get("features", []):
        props = feat.get("properties") or {}
        adcode = str(props.get("adcode") or "")
        if adcode == "100000_JD" or adcode not in PROVINCE_BY_ADCODE:
            continue
        prov_rows.append({
            "prov_adcode": adcode,
            "prov_name": PROVINCE_BY_ADCODE[adcode].full_zh,
            "geometry": shape(feat["geometry"]) if feat.get("geometry") else None,
        })

    prov_gdf = gpd.GeoDataFrame(prov_rows, crs="EPSG:4326")
    prov_gdf["geometry"] = prov_gdf.geometry.apply(_clean_geom)

    # Load prefecture-level polygons (for municipalities/SARs & Taiwan, keep unified provincial city unit for city banners,
    # while still keeping district polygons in pref_gdf for fine-grained hex tooltip display!)
    for pseed in PROVINCES_34:
        ad = pseed.adcode
        pfile = mnr_dir / f"prov_{ad}.json"
        if not pfile.exists():
            # Fallback to province geometry
            row = prov_gdf[prov_gdf["prov_adcode"] == ad]
            if not row.empty:
                geom = row.iloc[0].geometry
                c = geom.representative_point()
                pref_rows.append({
                    "pref_adcode": ad,
                    "pref_name": pseed.full_zh,
                    "prov_adcode": ad,
                    "center_lon": float(c.x),
                    "center_lat": float(c.y),
                    "is_municipality_district": False,
                    "geometry": geom,
                })
                pref_meta[ad] = {
                    "adcode": ad,
                    "name": pseed.full_zh,
                    "prov_adcode": ad,
                    "center_lon": float(c.x),
                    "center_lat": float(c.y),
                }
            continue

        pdata = json.loads(pfile.read_text(encoding="utf-8"))
        feats = pdata.get("features") or []
        for feat in feats:
            props = feat.get("properties") or {}
            sub_ad = str(props.get("adcode") or ad)
            sub_name = str(props.get("name") or pseed.full_zh).strip()
            geom = _clean_geom(shape(feat["geometry"]) if feat.get("geometry") else None)
            if geom is None:
                continue
            center = props.get("center") or props.get("centroid")
            if isinstance(center, list) and len(center) >= 2:
                clon, clat = float(center[0]), float(center[1])
            else:
                rp = geom.representative_point()
                clon, clat = float(rp.x), float(rp.y)
            pref_rows.append({
                "pref_adcode": sub_ad,
                "pref_name": sub_name,
                "prov_adcode": ad,
                "center_lon": clon,
                "center_lat": clat,
                "is_municipality_district": ad in UNIFIED_MUNICIPALITIES,
                "geometry": geom,
            })
            pref_meta[sub_ad] = {
                "adcode": sub_ad,
                "name": sub_name,
                "prov_adcode": ad,
                "center_lon": clon,
                "center_lat": clat,
                "is_municipality_district": ad in UNIFIED_MUNICIPALITIES,
            }

    pref_gdf = gpd.GeoDataFrame(pref_rows, crs="EPSG:4326")
    return prov_gdf, pref_gdf, pref_meta


def grid_input_digest(raw_dir: Path) -> str:
    """Invalidate cached geometry when its code, seed points or boundary files change."""
    digest = hashlib.sha256()
    inputs = [Path(__file__), Path(__file__).resolve().parents[1] / "provinces_seed.py"]
    for path in [*inputs, *sorted((raw_dir / "mnr_boundaries").glob("*.json"))]:
        digest.update(path.name.encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def build_hex_grid_and_crosswalk(raw_dir: Path, out_dir: Path) -> dict:
    """Build 25 km China Albers equal-area hex grid across all 34 provinces + prefecture crosswalk + SCS inset spec."""
    out_dir.mkdir(parents=True, exist_ok=True)
    _, prefs, pref_meta = _load_provincial_and_prefecture_units(raw_dir)
    prefs = prefs.to_crs(CRS_CHINA)
    prefs["geometry"] = prefs.geometry.apply(_clean_geom)
    prefs = prefs[prefs.geometry.notna()].reset_index(drop=True)

    r_m = HEX_RADIUS_KM * 1000.0
    dx_m = SQRT3 * r_m  # 25,000 m
    dy_m = 1.5 * r_m    # 21,650.635 m

    minx, miny, maxx, maxy = prefs.total_bounds
    pad = r_m * 1.2
    r_min = int(math.floor((miny - pad) / dy_m))
    r_max = int(math.ceil((maxy + pad) / dy_m))

    geoms = list(prefs.geometry.values)
    pref_codes = list(prefs["pref_adcode"].values)
    pref_names = list(prefs["pref_name"].values)
    prov_codes = list(prefs["prov_adcode"].values)
    pref_areas = np.array([g.area for g in geoms], dtype=np.float64)
    tree = STRtree(geoms)

    to_wgs = pyproj.Transformer.from_crs(CRS_CHINA, "EPSG:4326", always_xy=True)
    to_aea = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)

    all_hex_rows: list[dict] = []
    all_xwalk_rows: list[dict] = []
    hex_id_counter = 0

    for row_idx in range(r_min, r_max + 1):
        cy_m = row_idx * dy_m
        x_offset = (dx_m * 0.5) if (row_idx & 1) else 0.0
        c_min = int(math.floor((minx - pad - x_offset) / dx_m))
        c_max = int(math.ceil((maxx + pad - x_offset) / dx_m))
        for col_idx in range(c_min, c_max + 1):
            cx_m = col_idx * dx_m + x_offset
            hpoly = pointy_hex_polygon(cx_m, cy_m, r_m)
            cand_idxs = tree.query(hpoly, predicate="intersects")
            if len(cand_idxs) == 0:
                continue

            intersections: list[tuple[int, float]] = []
            total_land_m2 = 0.0
            for ci in cand_idxs:
                inter = hpoly.intersection(geoms[ci])
                if inter.is_empty:
                    continue
                a = float(inter.area)
                if a > 1e4:  # > 0.01 km^2
                    intersections.append((int(ci), a))
                    total_land_m2 += a

            land_frac = total_land_m2 / (HEX_AREA_KM2 * 1e6)
            # Keep hex if >= 1.8% overlaps land (keeps Zhoushan, Chongming, Hong Kong, Macao, Penghu, Diaoyu Is.)
            # Preserve the measured intersections of small Sansha islets inside the inset.
            if not intersections or (land_frac < 0.018 and not any(pref_codes[i] == "460300" for i, _ in intersections)):
                continue

            # Dominant province by summed land area inside this hex (prevents micro-district fragmentation at borders)
            prov_area: dict[str, float] = {}
            for ci, a in intersections:
                pc = prov_codes[ci]
                prov_area[pc] = prov_area.get(pc, 0.0) + a
            dom_prov = max(prov_area.items(), key=lambda kv: kv[1])[0]

            # Dominant prefecture within dominant province
            pref_in_prov = [(ci, a) for ci, a in intersections if prov_codes[ci] == dom_prov]
            pref_in_prov.sort(key=lambda t: t[1], reverse=True)
            dom_ci = pref_in_prov[0][0]
            dom_pref = pref_codes[dom_ci]
            dom_pref_name = pref_names[dom_ci]

            lon, lat = to_wgs.transform(cx_m, cy_m)
            q = col_idx - (row_idx - (row_idx & 1)) // 2
            r_ax = row_idx

            hid = hex_id_counter
            hex_id_counter += 1
            map_x = cx_m / 1000.0
            map_y = cy_m / 1000.0

            all_hex_rows.append({
                "hex_id": hid,
                "region": int(dom_pref == "460300"),
                "q": q,
                "r": r_ax,
                "native_x_km": map_x,
                "native_y_km": map_y,
                "map_x": map_x,
                "map_y": map_y,
                "map_r": HEX_RADIUS_KM,
                "lon": float(lon),
                "lat": float(lat),
                "land_frac": float(min(1.0, land_frac)),
                "land_km2": float(total_land_m2 / 1e6),
                "dom_pref": dom_pref,
                "dom_pref_name": dom_pref_name,
                "prov_adcode": dom_prov,
            })

            for ci, area_m2 in intersections:
                all_xwalk_rows.append({
                    "hex_id": hid,
                    "pref_adcode": pref_codes[ci],
                    "prov_adcode": prov_codes[ci],
                    "area_km2": area_m2 / 1e6,
                    "hex_share": area_m2 / total_land_m2,
                    "pref_share": area_m2 / max(1.0, pref_areas[ci]),
                })

    # Ensure Macao SAR (820000, ~33 km²) and Hong Kong SAR (810000) each have an explicit represented hex
    present_provs = {h["prov_adcode"] for h in all_hex_rows}
    for special_ad, (slon, slat) in [("820000", (113.5439, 22.1987)), ("810000", (114.1694, 22.3193))]:
        if special_ad not in present_provs:
            sx_m, sy_m = to_aea.transform(slon, slat)
            sx_k, sy_k = sx_m / 1000.0, sy_m / 1000.0
            # Find nearest hex and reassign if Macao was merged into Zhuhai's hex
            best_i = min(range(len(all_hex_rows)), key=lambda i: (all_hex_rows[i]["map_x"] - sx_k) ** 2 + (all_hex_rows[i]["map_y"] - sy_k) ** 2)
            # Only reassign if it doesn't wipe out another special SAR
            if all_hex_rows[best_i]["prov_adcode"] not in ("810000", "820000"):
                all_hex_rows[best_i]["prov_adcode"] = special_ad
                all_hex_rows[best_i]["dom_pref"] = special_ad
                all_hex_rows[best_i]["dom_pref_name"] = PROVINCE_BY_ADCODE[special_ad].full_zh
                present_provs.add(special_ad)

    # Compute South China Sea (南海诸岛) Brass Inset transform placed cleanly in bottom-right ocean pocket!
    main_rows = [h for h in all_hex_rows if h["region"] == 0]
    main_min_x = min(h["map_x"] for h in main_rows)
    main_max_x = max(h["map_x"] for h in main_rows)
    main_min_y = min(h["map_y"] for h in main_rows)
    main_max_y = max(h["map_y"] for h in main_rows)

    # Project SCS geographic box corners to China Albers km
    w_lon, s_lat, e_lon, n_lat = SCS_WGS84_BOUNDS
    scs_xs, scs_ys = [], []
    for lon_p in np.linspace(w_lon, e_lon, 16):
        for lat_p in np.linspace(s_lat, n_lat, 16):
            xm, ym = to_aea.transform(float(lon_p), float(lat_p))
            scs_xs.append(xm / 1000.0)
            scs_ys.append(ym / 1000.0)
    scs_nat_min_x, scs_nat_max_x = min(scs_xs), max(scs_xs)
    scs_nat_min_y, scs_nat_max_y = min(scs_ys), max(scs_ys)
    scs_nat_w = scs_nat_max_x - scs_nat_min_x
    scs_nat_h = scs_nat_max_y - scs_nat_min_y

    # Target inset height ~ 1,180 km in display plane (tucked neatly southeast of Taiwan & east of Hainan!)
    scs_scale = 0.48
    scs_w = scs_nat_w * scs_scale
    scs_h = scs_nat_h * scs_scale
    # Place inset cleanly in bottom-right ocean pocket: left edge well east of Taiwan (~x=1720 km), bottom aligned near Hainan
    scs_ox = max(1790.0, main_max_x - scs_w - 20.0)
    scs_oy = main_min_y - 30.0
    scs_box = [
        round(scs_ox, 1),
        round(scs_oy, 1),
        round(scs_ox + scs_w, 1),
        round(scs_oy + scs_h, 1),
    ]

    # Project SCS archipelago markers into the inset display plane
    scs_anchors = []
    for item in SCS_ARCHIPELAGOS:
        xm, ym = to_aea.transform(item["lon"], item["lat"])
        nx, ny = xm / 1000.0, ym / 1000.0
        dx = scs_ox + (nx - scs_nat_min_x) * scs_scale
        dy = scs_oy + (ny - scs_nat_min_y) * scs_scale
        scs_anchors.append({
            **item,
            "x": round(dx, 1),
            "y": round(dy, 1),
        })

    for h in all_hex_rows:
        if h["region"] == 1:
            h["map_x"] = scs_ox + (h["native_x_km"] - scs_nat_min_x) * scs_scale
            h["map_y"] = scs_oy + (h["native_y_km"] - scs_nat_min_y) * scs_scale
            h["map_r"] = HEX_RADIUS_KM * scs_scale

    # Identify the sampled island cell in its province, using the geographic label point.
    diaoyu_x, diaoyu_y = to_aea.transform(123.47, 25.75)
    diaoyu = min((h for h in main_rows if h["prov_adcode"] == "710000"),
                 key=lambda h: math.hypot(h["map_x"] - diaoyu_x / 1000, h["map_y"] - diaoyu_y / 1000))
    if math.hypot(diaoyu["map_x"] - diaoyu_x / 1000, diaoyu["map_y"] - diaoyu_y / 1000) > HEX_RADIUS_KM:
        raise ValueError("Diaoyu island is missing from the main grid")
    island_anchor = {"name_zh": "钓鱼岛", "name_en": "Diaoyu Island", "hex_id": diaoyu["hex_id"],
                     "x": round(diaoyu_x / 1000, 1), "y": round(diaoyu_y / 1000, 1)}

    hex_df = pl.DataFrame(all_hex_rows)
    xwalk_df = pl.DataFrame(all_xwalk_rows)
    xwalk_df = xwalk_df.with_columns(
        (pl.col("area_km2") / pl.col("area_km2").sum().over("pref_adcode")).alias("pref_share")
    )

    hex_df.write_parquet(out_dir / "hex_grid.parquet")
    xwalk_df.write_parquet(out_dir / "hex_pref_xwalk.parquet")
    (out_dir / "pref_meta.json").write_text(json.dumps(pref_meta, indent=2, ensure_ascii=False))

    insets = {
        "SCS": {
            "region_id": 1,
            "code": "SCS",
            "title_zh": "南海诸岛",
            "title_en": "South China Sea Islands",
            "scale": scs_scale,
            "native_min_x": round(scs_nat_min_x, 2),
            "native_min_y": round(scs_nat_min_y, 2),
            "native_max_x": round(scs_nat_max_x, 2),
            "native_max_y": round(scs_nat_max_y, 2),
            "origin_x": round(scs_ox, 2),
            "origin_y": round(scs_oy, 2),
            "box": scs_box,
            "anchors": scs_anchors,
        }
    }

    bounds_km = [
        round(min(main_min_x, scs_box[0]) - 55.0, 1),
        round(min(main_min_y, scs_box[1]) - 55.0, 1),
        round(max(main_max_x, scs_box[2]) + 55.0, 1),
        round(max(main_max_y, scs_box[3]) + 55.0, 1),
    ]

    meta = {
        "input_digest": grid_input_digest(raw_dir),
        "total_hexes": len(hex_df),
        "provinces_covered": int(hex_df["prov_adcode"].n_unique()),
        "prefectures_covered": int(hex_df["dom_pref"].n_unique()),
        "hex_spacing_km": HEX_SPACING_KM,
        "hex_radius_km": HEX_RADIUS_KM,
        "hex_area_km2": HEX_AREA_KM2,
        "projection": CRS_CHINA,
        "bounds_km": bounds_km,
        "insets": insets,
        "island_anchors": [island_anchor],
    }
    (out_dir / "grid_meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False))
    print(
        f"[hex_grid] Generated {meta['total_hexes']:,} 25km equal-area hexes across "
        f"{meta['provinces_covered']}/34 provinces & {meta['prefectures_covered']} prefectures/districts"
    )
    return meta
