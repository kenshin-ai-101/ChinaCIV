"""
[INPUT]: 依赖 archive 的原件登记与写出，依赖 lattice 的点 → 省归属
[OUTPUT]: 对外提供 SOURCE、GROUPS、render_seed(manifest, check)、mines_table(boundary)、province_table(mines)、products(boundary)、LENS_SPECS（空）
[POS]: p1 矿产来源。USGS MRDS（2011 年起停更，csv 包 2022-08 打包）原 zip 26 MB 不入库；
       种子 deposits.csv 只留 country 为 China / Taiwan 的记录与必要字段，由本模块逐字节重建。
       每条记录按首个列出的矿种归入 12 个资源组，供 P4 省资源徽章使用；本阶段不作格网视角
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import csv
import io
import zipfile

import polars as pl

from .archive import SEED_ROOT, Original, csv_bytes, emit, ensure_original
from .lattice import assign_provinces

SOURCE = "usgs_mrds"
HEADER = ["dep_id", "site_name", "latitude", "longitude", "country", "state", "com_type",
          "commod1", "commod2", "commod3", "dev_stat", "prod_size", "dep_type", "score"]
DEPOSITS = SEED_ROOT / SOURCE / "deposits.csv"

# 资源组：(组代码, 中文名, MRDS 矿种)；未列入的矿种归「其他非金属」，一个矿种都没有的记录归「未注明」
GROUPS = (
    ("ferrous", "黑色金属", ("Iron", "Manganese", "Chromium", "Ferrochrome", "Vanadium", "Titanium")),
    ("copper", "铜", ("Copper",)),
    ("lead_zinc", "铅锌", ("Lead", "Zinc")),
    ("precious", "金银", ("Gold", "Silver")),
    ("aluminum", "铝土", ("Aluminum",)),
    ("w_sn_mo_sb", "钨锡钼锑", ("Tungsten", "Tin", "Molybdenum", "Antimony", "Bismuth", "Mercury")),
    ("ni_co", "镍钴", ("Nickel", "Cobalt")),
    ("pgm", "铂族", ("Platinum", "Palladium", "PGE", "Iridium", "Osmium", "Rhodium")),
    ("rare", "稀土与稀有金属", ("REE", "Lithium", "Niobium (Columbium)", "Tantalum", "Beryllium", "Zirconium",
                         "Thorium", "Rubidium", "Cesium", "Indium", "Gallium", "Rhenium", "Tellurium", "Selenium",
                         "Cadmium", "Strontium")),
    ("energy", "能源矿产", ("Coal", "Uranium", "Oil Shale", "Petroleum (Oil)")),
    ("chemical", "化工与非金属", ("Phosphorus-Phosphates", "Boron-Borates", "Sulfur", "Sulfur-Pyrite", "Potassium",
                             "Halite", "Sodium", "Sodium Sulfate", "Gypsum-Anhydrite", "Fluorine-Fluorite",
                             "Graphite", "Magnesite", "Barium-Barite", "Bromine", "Iodine", "Arsenic")),
)
OTHER = ("other", "其他非金属")
UNSPECIFIED = ("unspecified", "未注明")
_GROUP_OF = {c: (code, zh) for code, zh, commods in GROUPS for c in commods}


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    path = ensure_original(Original(**manifest["originals"]["mrds_zip"]))
    with zipfile.ZipFile(path) as zf, zf.open("mrds.csv") as f:
        reader = csv.DictReader(io.TextIOWrapper(f, encoding="utf-8", newline=""))
        rows = [[r[k] for k in HEADER] for r in reader if r["country"] in ("China", "Taiwan")]
    rows.sort(key=lambda r: int(r[0]))
    return {DEPOSITS.name: emit(DEPOSITS, csv_bytes(HEADER, rows), check)}


def primary_commodity(row: dict) -> str | None:
    for key in ("commod1", "commod2", "commod3"):
        if row[key]:
            return row[key].split(",")[0].strip()
    return None


def group_of(commodity: str | None) -> tuple[str, str]:
    if commodity is None:
        return UNSPECIFIED
    return _GROUP_OF.get(commodity, OTHER)


def mines_table(boundary) -> pl.DataFrame:
    deps = pl.read_csv(DEPOSITS, infer_schema_length=0).with_columns(
        pl.col("latitude").cast(pl.Float64), pl.col("longitude").cast(pl.Float64))
    prov = assign_provinces(deps["longitude"], deps["latitude"], boundary)
    prov = ["710000" if c == "Taiwan" else p for c, p in zip(deps["country"], prov)]
    primary = [primary_commodity(r) for r in deps.iter_rows(named=True)]
    groups = [group_of(c) for c in primary]
    return deps.with_columns(
        pl.Series("prov_adcode", prov, dtype=pl.String),
        pl.Series("primary_commodity", primary, dtype=pl.String),
        pl.Series("group", [g[0] for g in groups]),
        pl.Series("group_zh", [g[1] for g in groups]),
    ).sort(pl.col("dep_id").cast(pl.Int64))


def province_table(mines: pl.DataFrame) -> pl.DataFrame:
    """逐省各资源组记录数（长表），省资源徽章的数据底座。"""
    return (mines.filter(pl.col("prov_adcode").is_not_null())
            .group_by("prov_adcode", "group", "group_zh").agg(pl.len().alias("deposits"))
            .sort("prov_adcode", "deposits", "group", descending=[False, True, False]))


def products(boundary) -> tuple[dict, dict]:
    deposits = mines_table(boundary)
    report = {
        "deposits": deposits.height,
        "unassigned_province": deposits.filter(pl.col("prov_adcode").is_null())
                                       .select("dep_id", "site_name", "state", "latitude", "longitude").to_dicts(),
        "by_group": dict(deposits.group_by("group").len().sort("group").iter_rows()),
    }
    return {"mines": deposits, "mine_provinces": province_table(deposits)}, report


CATEGORY = "energy"
USED_FOR = "矿产点位与省资源组计数（P4 省资源徽章底座，本阶段不发布）"
LENS_SPECS: list = []
