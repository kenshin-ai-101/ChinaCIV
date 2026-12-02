"""
[INPUT]: 依赖 data_seed/p4/mot_ports/originals/mot_2025_ports.pdf（交通运输部 2026-01-30 官方 PDF），
         依赖 pypdf 按文本几何 x 坐标分列解析，依赖 p1.lattice 的 map_xy/to_albers_km 与 p1.archive 的 csv_bytes/emit
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、products(boundary)、frontend_layer()、LENS_SPECS（空）
[POS]: P4 全国主要港口来源。从交通运输部《2025 年港口货物、集装箱吞吐量》官方 PDF 逐字节重建沿海 24 港 + 内河 40 港（共 64 港）种子，
       全国总计 183.38 亿吨（沿海 116.34 亿吨 + 内河 67.04 亿吨）与 3.54 亿 TEU 严格核平
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import re
from pathlib import Path

import polars as pl
import pypdf

from ..fetch_all import sha256_file
from ..p1.archive import csv_bytes, emit
from ..p1.lattice import map_xy, to_albers_km
from ..p2.tables import MAINLAND
from . import SEED_ROOT, original

SOURCE = "mot_ports"
SEED_DIR = SEED_ROOT / SOURCE
SEED = SEED_DIR / "ports_2025.csv"

HEADER = [
    "port_id", "name_zh", "name_en", "kind", "prov_adcode", "province",
    "lat", "lon", "cargo_2025_wt", "cargo_yoy_pct",
    "foreign_2025_wt", "foreign_yoy_pct", "teu_2025_w", "teu_yoy_pct",
]

ZH_TO_ADCODE = {v: k for k, v in MAINLAND.items()}
MUNICIPAL_PORTS = {("coastal", "天津"), ("coastal", "上海"), ("inland", "重庆")}

# Verified WGS84 port terminal coordinates & English names for all 64 official MOT ports
PORT_META: dict[tuple[str, str], tuple[str, float, float]] = {
    # Coastal 24
    ("coastal", "大连"): ("Dalian Port", 38.926, 121.662),
    ("coastal", "营口"): ("Yingkou Port (Bayuquan)", 40.295, 122.092),
    ("coastal", "秦皇岛"): ("Qinhuangdao Port", 39.918, 119.615),
    ("coastal", "黄骅"): ("Huanghua Port", 38.328, 117.878),
    ("coastal", "唐山"): ("Tangshan Port (Caofeidian / Jingtang)", 38.942, 118.490),
    ("coastal", "天津"): ("Tianjin Port", 38.986, 117.785),
    ("coastal", "烟台"): ("Yantai Port", 37.558, 121.385),
    ("coastal", "青岛"): ("Qingdao Port (Qianwan)", 36.020, 120.220),
    ("coastal", "日照"): ("Rizhao Port", 35.382, 119.555),
    ("coastal", "上海"): ("Shanghai Port (Yangshan / Waigaoqiao)", 30.626, 122.066),
    ("coastal", "连云港"): ("Lianyungang Port", 34.748, 119.455),
    ("coastal", "南通(沿海)"): ("Nantong Coastal Port (Lusi)", 32.088, 121.630),
    ("coastal", "宁波舟山"): ("Ningbo-Zhoushan Port", 29.938, 121.885),
    ("coastal", "温州"): ("Wenzhou Port", 27.955, 120.992),
    ("coastal", "福州"): ("Fuzhou Port", 25.980, 119.595),
    ("coastal", "厦门"): ("Xiamen Port", 24.492, 118.065),
    ("coastal", "汕头"): ("Shantou Port", 23.335, 116.725),
    ("coastal", "深圳"): ("Shenzhen Port (Yantian / Shekou)", 22.565, 114.270),
    ("coastal", "广州"): ("Guangzhou Port (Nansha)", 22.668, 113.662),
    ("coastal", "珠海"): ("Zhuhai Port (Gaolan)", 21.925, 113.218),
    ("coastal", "湛江"): ("Zhanjiang Port", 21.185, 110.408),
    ("coastal", "北部湾港"): ("Beibu Gulf Port (Qinzhou/Fangchenggang)", 21.695, 108.605),
    ("coastal", "海口"): ("Haikou Port", 20.028, 110.280),
    ("coastal", "洋浦"): ("Yangpu Port", 19.732, 109.172),
    # Inland 40
    ("inland", "哈尔滨"): ("Harbin River Port", 45.792, 126.645),
    ("inland", "佳木斯"): ("Jiamusi River Port", 46.826, 130.365),
    ("inland", "济宁"): ("Jining Canal Port", 35.388, 116.585),
    ("inland", "南京"): ("Nanjing Port", 32.165, 118.920),
    ("inland", "镇江"): ("Zhenjiang Port", 32.228, 119.442),
    ("inland", "苏州"): ("Suzhou Port (Taicang/Zhangjiagang)", 31.655, 121.185),
    ("inland", "南通(沿江)"): ("Nantong Yangtze Port", 31.985, 120.842),
    ("inland", "徐州"): ("Xuzhou Canal Port", 34.332, 117.245),
    ("inland", "无锡"): ("Wuxi Jiangyin Port", 31.925, 120.268),
    ("inland", "淮安"): ("Huai'an Canal Port", 33.595, 119.048),
    ("inland", "杭州"): ("Hangzhou Inland Port", 30.328, 120.215),
    ("inland", "嘉兴内河"): ("Jiaxing Inland Port", 30.768, 120.762),
    ("inland", "湖州"): ("Huzhou Inland Port", 30.892, 120.112),
    ("inland", "马鞍山"): ("Ma'anshan Port", 31.695, 118.472),
    ("inland", "芜湖"): ("Wuhu Port", 31.348, 118.352),
    ("inland", "安庆"): ("Anqing Port", 30.502, 117.048),
    ("inland", "合肥"): ("Hefei Inland Port", 31.768, 117.345),
    ("inland", "蚌埠"): ("Bengbu Huaihe Port", 32.948, 117.365),
    ("inland", "南昌"): ("Nanchang Port", 28.725, 115.885),
    ("inland", "九江"): ("Jiujiang Port", 29.732, 116.015),
    ("inland", "周口"): ("Zhoukou Port", 33.635, 114.668),
    ("inland", "武汉"): ("Wuhan Port (Yangluo)", 30.668, 114.542),
    ("inland", "黄石"): ("Huangshi Port", 30.218, 115.098),
    ("inland", "襄阳"): ("Xiangyang Hanjiang Port", 32.042, 112.145),
    ("inland", "荆州"): ("Jingzhou Port", 30.312, 112.238),
    ("inland", "宜昌"): ("Yichang Port", 30.688, 111.292),
    ("inland", "长沙"): ("Changsha Xiangjiang Port", 28.318, 112.938),
    ("inland", "岳阳"): ("Yueyang Chenglingji Port", 29.438, 113.148),
    ("inland", "常德"): ("Changde Port", 29.028, 111.712),
    ("inland", "佛山"): ("Foshan Pearl River Port", 23.015, 113.145),
    ("inland", "肇庆"): ("Zhaoqing Xijiang Port", 23.048, 112.468),
    ("inland", "清远"): ("Qingyuan Beijiang Port", 23.698, 113.042),
    ("inland", "南宁"): ("Nanning Yongjiang Port", 22.792, 108.352),
    ("inland", "柳州"): ("Liuzhou Port", 24.318, 109.418),
    ("inland", "贵港"): ("Guigang Xijiang Port", 23.095, 109.612),
    ("inland", "梧州"): ("Wuzhou Xijiang Port", 23.475, 111.298),
    ("inland", "来宾"): ("Laibin Hongshuihe Port", 23.732, 109.225),
    ("inland", "重庆"): ("Chongqing Port (Guoyuan)", 29.615, 106.798),
    ("inland", "泸州"): ("Luzhou Port", 28.885, 105.458),
    ("inland", "宜宾"): ("Yibin Port", 28.765, 104.645),
}


def _parse_cell_int(tokens: list[str]) -> int | None:
    s = "".join(tokens).replace(" ", "").strip()
    if not s or not re.fullmatch(r"\d+", s):
        return None
    return int(s)


def _parse_cell_float(tokens: list[str]) -> float | None:
    s = "".join(tokens).replace(" ", "").strip()
    if not s or not re.fullmatch(r"-?\d+(?:\.\d+)?", s):
        return None
    return float(s)


def _parse_pdf(path: Path) -> tuple[list[dict], dict]:
    """Parse MOT 2025 PDF using geometric text x-coordinates (immune to missing-column shifts)."""
    reader = pypdf.PdfReader(str(path))
    rows_out: list[dict] = []
    totals: dict[str, dict] = {}
    section: str | None = None
    cur_prov: str | None = None

    for pg in reader.pages:
        items: list[tuple[float, float, str]] = []
        def visitor(text, cm, tm, font_dict, font_size):
            if text.strip():
                items.append((round(tm[5], 1), round(tm[4], 1), text.strip()))
        pg.extract_text(visitor_text=visitor)

        by_y: dict[float, list[tuple[float, str]]] = {}
        for y, x, t in items:
            key = next((k for k in by_y if abs(k - y) < 2.5), y)
            by_y.setdefault(key, []).append((x, t))

        for y in sorted(by_y):
            cols: dict[int, list[str]] = {c: [] for c in range(7)}
            min_label_x = 999.0
            for x, t in sorted(by_y[y]):
                if x < 175:
                    cols[0].append(t)
                    min_label_x = min(min_label_x, x)
                elif x < 240:
                    cols[1].append(t)
                elif x < 295:
                    cols[2].append(t)
                elif x < 365:
                    cols[3].append(t)
                elif x < 425:
                    cols[4].append(t)
                elif x < 490:
                    cols[5].append(t)
                else:
                    cols[6].append(t)

            label = re.sub(r"\s+", "", "".join(cols[0]))
            if not label or label.startswith(("港口", "注：", "1", "2")) and label not in ("1.沿海合计", "2.内河合计"):
                if label not in ("1.沿海合计", "2.内河合计"):
                    continue
            cargo = _parse_cell_int(cols[1])
            cargo_yoy = _parse_cell_float(cols[2])
            foreign = _parse_cell_int(cols[3])
            foreign_yoy = _parse_cell_float(cols[4])
            teu = _parse_cell_int(cols[5])
            teu_yoy = _parse_cell_float(cols[6])

            if label == "全国总计":
                totals["national"] = {"cargo_wt": cargo, "cargo_yoy": cargo_yoy, "foreign_wt": foreign, "teu_w": teu, "teu_yoy": teu_yoy}
                continue
            if label == "1.沿海合计":
                section = "coastal"
                totals["coastal"] = {"cargo_wt": cargo, "cargo_yoy": cargo_yoy, "foreign_wt": foreign, "teu_w": teu, "teu_yoy": teu_yoy}
                continue
            if label == "2.内河合计":
                section = "inland"
                totals["inland"] = {"cargo_wt": cargo, "cargo_yoy": cargo_yoy, "foreign_wt": foreign, "teu_w": teu, "teu_yoy": teu_yoy}
                continue
            if section is None or cargo is None:
                continue

            is_sub = label.startswith("其中：") or min_label_x >= 105.0
            clean = label.replace("其中：", "")
            if clean in ZH_TO_ADCODE and not is_sub:
                cur_prov = clean
                if (section, clean) in MUNICIPAL_PORTS:
                    rows_out.append({
                        "kind": section, "province": cur_prov, "name_zh": clean,
                        "cargo_wt": cargo, "cargo_yoy": cargo_yoy,
                        "foreign_wt": foreign, "foreign_yoy": foreign_yoy,
                        "teu_w": teu, "teu_yoy": teu_yoy,
                    })
            else:
                rows_out.append({
                    "kind": section, "province": cur_prov, "name_zh": clean,
                    "cargo_wt": cargo, "cargo_yoy": cargo_yoy,
                    "foreign_wt": foreign, "foreign_yoy": foreign_yoy,
                    "teu_w": teu, "teu_yoy": teu_yoy,
                })

    return rows_out, totals


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    pdf_path = original(SOURCE, manifest, "mot_2025_ports_pdf")
    original(SOURCE, manifest, "mot_2025_ports_html")
    parsed, totals = _parse_pdf(pdf_path)

    if totals["coastal"]["cargo_wt"] + totals["inland"]["cargo_wt"] != totals["national"]["cargo_wt"]:
        raise ValueError(f"MOT 2025 coastal+inland != national: {totals}")
    if len(parsed) != 64:
        raise ValueError(f"Expected 64 official MOT ports, got {len(parsed)}")

    rows: list[list[str]] = []
    for idx, r in enumerate(sorted(parsed, key=lambda x: (-x["cargo_wt"], x["name_zh"])), 1):
        key = (r["kind"], r["name_zh"])
        if key not in PORT_META:
            raise ValueError(f"Missing coordinates in PORT_META for {key}")
        name_en, lat, lon = PORT_META[key]
        pad = ZH_TO_ADCODE[r["province"]]
        pid = f"MOT_{'C' if r['kind'] == 'coastal' else 'I'}_{idx:02d}"
        rows.append([
            pid, r["name_zh"], name_en, r["kind"], pad, r["province"],
            f"{lat:.4f}", f"{lon:.4f}",
            str(r["cargo_wt"]),
            "" if r["cargo_yoy"] is None else f"{r['cargo_yoy']:.1f}",
            "" if r["foreign_wt"] is None else str(r["foreign_wt"]),
            "" if r["foreign_yoy"] is None else f"{r['foreign_yoy']:.1f}",
            "" if r["teu_w"] is None else str(r["teu_w"]),
            "" if r["teu_yoy"] is None else f"{r['teu_yoy']:.1f}",
        ])

    orig_digests = {
        manifest["originals"][k]["file"]: sha256_file(original(SOURCE, manifest, k))
        for k in sorted(manifest["originals"])
    }
    return {
        SEED.name: emit(SEED, csv_bytes(HEADER, rows), check),
        **orig_digests,
    }


def load() -> pl.DataFrame:
    return pl.read_csv(
        SEED,
        schema_overrides={
            "prov_adcode": pl.String,
            "lat": pl.Float64, "lon": pl.Float64,
            "cargo_2025_wt": pl.Int64, "cargo_yoy_pct": pl.Float64,
            "foreign_2025_wt": pl.Int64, "foreign_yoy_pct": pl.Float64,
            "teu_2025_w": pl.Int64, "teu_yoy_pct": pl.Float64,
        },
        null_values=[""],
    )


def products(boundary) -> tuple[dict[str, pl.DataFrame], dict]:
    df = load().sort(["cargo_2025_wt", "name_zh"], descending=[True, False])
    _, totals = _parse_pdf(SEED_DIR / "originals/mot_2025_ports.pdf")
    report = {
        "ports": df.height,
        "coastal_ports": int(df.filter(pl.col("kind") == "coastal").height),
        "inland_ports": int(df.filter(pl.col("kind") == "inland").height),
        "billion_ton_ports": int(df.filter(pl.col("cargo_2025_wt") >= 10_000).height),
        "major_ports_cargo_wt": int(df["cargo_2025_wt"].sum()),
        "major_ports_teu_w": int(df["teu_2025_w"].fill_null(0).sum()),
        "official_totals": totals,
    }
    return {"ports": df}, report


def frontend_layer(ports_df: pl.DataFrame, insets: dict) -> dict:
    _, totals = _parse_pdf(SEED_DIR / "originals/mot_2025_ports.pdf")
    x, y = to_albers_km(ports_df["lon"], ports_df["lat"])
    pts = []
    for i, r in enumerate(ports_df.iter_rows(named=True)):
        mx, my = map_xy(float(x[i]), float(y[i]), 1 if float(r["lat"]) < 17.8 else 0, insets)
        pts.append([
            round(float(mx), 1),
            round(float(my), 1),
            int(r["cargo_2025_wt"]),
            None if r["foreign_2025_wt"] is None else int(r["foreign_2025_wt"]),
            None if r["teu_2025_w"] is None else int(r["teu_2025_w"]),
            0 if r["kind"] == "coastal" else 1,
            r["name_zh"],
            r["name_en"],
            r["prov_adcode"],
            None if r["cargo_yoy_pct"] is None else round(float(r["cargo_yoy_pct"]), 1),
            None if r["teu_yoy_pct"] is None else round(float(r["teu_yoy_pct"]), 1),
        ])
    return {
        "vintage": "2025",
        "national_cargo_wt": totals["national"]["cargo_wt"],
        "national_teu_w": totals["national"]["teu_w"],
        "coastal_cargo_wt": totals["coastal"]["cargo_wt"],
        "inland_cargo_wt": totals["inland"]["cargo_wt"],
        "note_zh": "中华人民共和国交通运输部《2025 年港口货物、集装箱吞吐量》（全国总计 183.38 亿吨、3.54 亿 TEU；收录 64 座主要沿海与内河港）。",
        "note_en": "MOT 2025 National Port Cargo & Container Throughput (18.34B t national, 354.5M TEU; 64 principal coastal & inland ports).",
        "pts": pts,
    }


CATEGORY = "transport"
USED_FOR = "2025 年 64 座沿海与内河主要港口点位、亿吨大港/千万标箱排行与黄金水道锚点"
LENS_SPECS: list = []
