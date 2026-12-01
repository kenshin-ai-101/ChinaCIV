"""
[INPUT]: 依赖 archive 的原件登记与确定性写出，依赖 rasterio 的 /vsizip/ 读取 WorldClim 2.1 bio zip
[OUTPUT]: 对外提供 SOURCE、SEED_TIF、render_seed(manifest, check)、read_seed()（解码为 °C 与 mm 的两波段数组）、hex_columns()、LENS_SPECS（precip、temp_mean）
[POS]: p1 气候来源。658 MB 原 zip 不入库，只登记 URL/日期/哈希；种子是 bio1（年均温）与 bio12（年降水）
       的中国窗口 int16 GeoTIFF（温度 ×10），由本模块从原 zip 逐字节重建。格网采样在 geo_layers.sample_worldclim
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import tempfile
from pathlib import Path

import numpy as np
import rasterio
from rasterio.windows import from_bounds

from .archive import SEED_ROOT, Original, ensure_original, emit

SOURCE = "worldclim"
SEED_TIF = SEED_ROOT / SOURCE / "wc2.1_2.5m_bio1_bio12_china_int16.tif"
# 南界取南海插图框 2.4°N，三沙各格也能就地采样
BBOX_WGS84 = (72.0, 2.4, 136.5, 54.5)
NODATA = -32768
BANDS = (("bio_1", 10.0, "BIO1 年均气温，单位 0.1 °C"), ("bio_12", 1.0, "BIO12 年降水量，单位 mm"))


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    orig = Original(**manifest["originals"]["bio_zip"])
    zip_path = ensure_original(orig)
    layers, tfm, crs = [], None, None
    for name, scale, _ in BANDS:
        with rasterio.open(f"/vsizip/{zip_path}/wc2.1_2.5m_{name}.tif") as src:
            win = from_bounds(*BBOX_WGS84, src.transform).round_offsets().round_lengths()
            arr = src.read(1, window=win, masked=True)
            tfm, crs = src.window_transform(win), src.crs
        out = np.full(arr.shape, NODATA, dtype=np.int16)
        ok = ~np.ma.getmaskarray(arr) & np.isfinite(arr.filled(np.nan))
        out[ok] = np.round(arr.data[ok].astype(np.float64) * scale).astype(np.int16)
        layers.append(out)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / SEED_TIF.name
        with rasterio.open(path, "w", driver="GTiff", height=layers[0].shape[0], width=layers[0].shape[1],
                           count=len(BANDS), dtype="int16", crs=crs, transform=tfm, nodata=NODATA,
                           compress="deflate", predictor=2, tiled=True) as dst:
            dst.write(np.stack(layers))
            for i, (_, _, desc) in enumerate(BANDS, start=1):
                dst.set_band_description(i, desc)
        payload = path.read_bytes()
    return {SEED_TIF.name: emit(SEED_TIF, payload, check)}


def read_seed() -> tuple[np.ndarray, object]:
    """返回 (2, H, W) float64：[0] 年均温 °C，[1] 年降水 mm；缺测为 NaN。"""
    with rasterio.open(SEED_TIF) as src:
        raw = src.read()
        stack = raw.astype(np.float64)
        stack[raw == NODATA] = np.nan
        for i, (_, scale, _) in enumerate(BANDS):
            stack[i] /= scale
        return stack, src.transform


def hex_columns(hex_df, lattice) -> dict:
    from ..spatial.geo_layers import sample_worldclim
    clim = sample_worldclim(hex_df)
    return {"precip_mm": clim["precip_mm"].to_numpy(), "temp_c": clim["temp_c"].to_numpy()}


# ----------------------------------------------------------------------------
# 发布规格：(视角 id, 产物列, 中文名, 英文名, 分组, 单位, 格式, 色带, 优劣, 说明, 色阶, 色带域)
# ----------------------------------------------------------------------------
CATEGORY = "climate"
USED_FOR = "年均降水量与年均气温视角"
LENS_SPECS = [
    ("precip", "precip_mm", "年均降水量（秦岭淮河线）", "Annual Precipitation", "climate", "毫米 / 年", "mm", "precip",
     "neutral",
     "WorldClim v2.1 1970—2000 年降水常年值，格心 ±12.5 km 窗口内陆地像元均值。800 mm 线大致沿秦岭—淮河，400 mm 线与胡焕庸线相伴。色带 100—1,900 mm 线性。",
     "linear", (100.0, 1900.0)),
    ("temp_mean", "temp_c", "年均气温", "Mean Annual Temperature", "climate", "°C", "degc", "temp", "neutral",
     "WorldClim v2.1 1970—2000 年均气温常年值，格心 ±12.5 km 窗口内陆地像元均值。色带 −8—26 °C 线性。",
     "linear", (-8.0, 26.0)),
]
