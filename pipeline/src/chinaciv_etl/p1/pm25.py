"""
[INPUT]: 依赖 archive 的原件登记与写出，依赖 rasterio 的 netCDF 驱动，依赖 geo_layers.window_means 的格心窗口均值
[OUTPUT]: 对外提供 SOURCE、SEED_NC、render_seed(manifest, check)、hex_pm25(hex_df)、hex_columns()、LENS_SPECS（pm25）
[POS]: p1 PM2.5 来源。ACAG V6.GL.02.04 亚洲 0.1° 年均值（2023）原件仅 1.1 MB，原样入库即种子；
       采样与 WorldClim 同一 ±12.5 km 窗口，来源以 -999 标记的缺测像元不参与均值
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import numpy as np
import polars as pl
import rasterio

from .archive import SEED_ROOT, Original, emit, ensure_original

SOURCE = "acag_pm25"
SEED_NC = SEED_ROOT / SOURCE / "V6GL02.04.CNNPM25.0p10.AS.202301-202312.nc"


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    out = {}
    for key, spec in manifest["originals"].items():
        path = ensure_original(Original(**spec))
        out[path.name] = emit(SEED_ROOT / SOURCE / path.name, path.read_bytes(), check)
    return out


def hex_pm25(hex_df: pl.DataFrame) -> np.ndarray:
    from ..spatial.geo_layers import window_means

    with rasterio.open(SEED_NC) as src:
        arr = src.read(1).astype(np.float64)
        transform = src.transform
    arr[(arr < 0) | (arr > 1e30)] = np.nan  # -999 与 netCDF 填充值
    return window_means(arr[None], transform, hex_df["lon"].to_numpy(), hex_df["lat"].to_numpy())[0]


def hex_columns(hex_df, lattice) -> dict:
    return {"pm25": np.round(hex_pm25(hex_df), 2)}


CATEGORY = "climate"
USED_FOR = "年均 PM2.5 视角"
LENS_SPECS = [
    ("pm25", "pm25", "年均 PM2.5", "Annual PM2.5", "climate", "µg/m³", "dec1", "pm25", "bad",
     "ACAG V6.GL.02.04 卫星反演 2023 年地表 PM2.5 年均浓度（0.1°），格心 ±12.5 km 窗口均值。色带 10—60 µg/m³ 线性，中点为国标二级限值 35。",
     "linear", (10.0, 60.0)),
]
