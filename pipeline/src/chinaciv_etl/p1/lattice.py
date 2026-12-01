"""
[INPUT]: 依赖 grid/hex_grid 的 CRS_CHINA 与 HEX_RADIUS_KM，依赖 M1 格网表的 q/r 轴坐标与 native 平面坐标
[OUTPUT]: 对外提供 to_albers_km()、HexLattice（点 → 格 id 的立方取整定位、格心 KD 树、按半径计数、最近点距离）、assign_provinces()、map_xy()
[POS]: p1 包的空间索引。M1 格网是 China Albers 平面上的规则尖顶六边形点阵（南海插图格仍保留真实 native 坐标），
       因此任意经纬度点都能 O(1) 定位到格，无需多边形求交；邻域统计统一在 native 平面上以 km 计
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import math

import numpy as np
import polars as pl
import pyproj
from scipy.spatial import cKDTree

from ..grid.hex_grid import CRS_CHINA, HEX_RADIUS_KM

_TO_AEA = pyproj.Transformer.from_crs("EPSG:4326", CRS_CHINA, always_xy=True)


def to_albers_km(lon, lat) -> tuple[np.ndarray, np.ndarray]:
    x, y = _TO_AEA.transform(np.asarray(lon, dtype=np.float64), np.asarray(lat, dtype=np.float64))
    return np.asarray(x) / 1000.0, np.asarray(y) / 1000.0


class HexLattice:
    """M1 格网的点阵视图。hex_df 至少含 hex_id、q、r、native_x_km、native_y_km。"""

    def __init__(self, hex_df: pl.DataFrame):
        self.hex_id = hex_df["hex_id"].to_numpy()
        self.x = hex_df["native_x_km"].to_numpy()
        self.y = hex_df["native_y_km"].to_numpy()
        self._by_axial = {(int(q), int(r)): int(h) for q, r, h in
                          zip(hex_df["q"].to_numpy(), hex_df["r"].to_numpy(), self.hex_id)}
        self._row = {int(h): i for i, h in enumerate(self.hex_id)}
        self.tree = cKDTree(np.column_stack([self.x, self.y]))
        # 自检：格心反算回自身，保证轴坐标公式与 hex_grid 一致
        probe = self.locate_km(self.x[:50], self.y[:50])
        if not np.array_equal(probe, self.hex_id[:50]):
            raise ValueError("Hex lattice formula disagrees with grid q/r")

    def locate_km(self, x_km, y_km) -> np.ndarray:
        """平面点 → 所在格 hex_id；落在格网外（海上、境外）为 -1。"""
        x = np.asarray(x_km, dtype=np.float64) / HEX_RADIUS_KM
        y = np.asarray(y_km, dtype=np.float64) / HEX_RADIUS_KM
        qf = math.sqrt(3) / 3 * x - y / 3
        rf = 2 / 3 * y
        sf = -qf - rf
        q, r, s = np.round(qf), np.round(rf), np.round(sf)
        dq, dr, ds = np.abs(q - qf), np.abs(r - rf), np.abs(s - sf)
        fix_q = (dq > dr) & (dq > ds)
        fix_r = ~fix_q & (dr > ds)
        q = np.where(fix_q, -r - s, q)
        r = np.where(fix_r, -q - s, r)
        return np.array([self._by_axial.get((int(a), int(b)), -1) for a, b in zip(q, r)], dtype=np.int64)

    def locate(self, lon, lat) -> np.ndarray:
        return self.locate_km(*to_albers_km(lon, lat))

    def row_of(self, hex_ids) -> np.ndarray:
        return np.array([self._row[int(h)] for h in hex_ids], dtype=np.int64)

    def count_within(self, x_km, y_km, radius_km: float, groups=None) -> np.ndarray:
        """每格格心 radius_km 内的点数；给出 groups 时同组只计一次（如同一台风的多个路径点）。"""
        pts = cKDTree(np.column_stack([np.asarray(x_km), np.asarray(y_km)]))
        hits = self.tree.query_ball_tree(pts, r=radius_km)
        if groups is None:
            return np.array([len(h) for h in hits], dtype=np.int64)
        g = np.asarray(groups)
        return np.array([len(set(g[h].tolist())) if h else 0 for h in hits], dtype=np.int64)

    def nearest_km(self, x_km, y_km) -> tuple[np.ndarray, np.ndarray]:
        """每格格心到最近一个点的直线距离（km）及该点下标。"""
        d, i = cKDTree(np.column_stack([np.asarray(x_km), np.asarray(y_km)])).query(np.column_stack([self.x, self.y]))
        return d, i


# ----------------------------------------------------------------------------
# 点 → 省：DataV 34 省面（M1 同一份边界）内点直接归属；落在海上的点（海上风电、海岛电厂）
# 归入 max_km 内最近的省面，再远则留空并由调用方报告
# ----------------------------------------------------------------------------
def assign_provinces(lon, lat, boundary_path, max_km: float = 60.0) -> list[str | None]:
    import json

    import geopandas as gpd
    from shapely.geometry import shape

    feats = json.loads(boundary_path.read_text(encoding="utf-8"))["features"]
    provs = gpd.GeoDataFrame(
        [{"prov_adcode": str(f["properties"]["adcode"]), "geometry": shape(f["geometry"])}
         for f in feats if str(f["properties"]["adcode"]).isdigit()],
        crs="EPSG:4326",
    ).to_crs(CRS_CHINA)
    provs["geometry"] = provs.geometry.make_valid()
    x, y = to_albers_km(lon, lat)
    pts = gpd.GeoDataFrame(geometry=gpd.points_from_xy(x * 1000.0, y * 1000.0), crs=CRS_CHINA)
    joined = gpd.sjoin_nearest(pts, provs, how="left", max_distance=max_km * 1000.0, distance_col="dist_m")
    joined = joined[~joined.index.duplicated(keep="first")]  # 恰在两省界线上的点取第一个
    return [None if (isinstance(v, float) or v is None) else v for v in joined["prov_adcode"].tolist()]


def map_xy(native_x: float, native_y: float, region: int, insets: dict) -> tuple[float, float]:
    """native Albers km → 前端地图坐标：南海插图格（region=1）内按插图框缩放平移，其余不变。"""
    if region == 1:
        scs = insets["SCS"]
        return (scs["origin_x"] + (native_x - scs["native_min_x"]) * scs["scale"],
                scs["origin_y"] + (native_y - scs["native_min_y"]) * scs["scale"])
    return native_x, native_y
