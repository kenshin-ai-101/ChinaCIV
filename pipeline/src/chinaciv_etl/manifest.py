"""Milestone 1 direct open download manifest for Terra Sinica (坤舆九州志)."""
from __future__ import annotations

from dataclasses import dataclass, field

from .provinces_seed import PROVINCES_34


@dataclass(frozen=True)
class SourceFile:
    rel_path: str
    url: str
    optional: bool = False


@dataclass(frozen=True)
class DataSourceSpec:
    id: str
    category: str
    title: str
    title_en: str
    publisher: str
    homepage: str
    vintage: str
    used_for: str
    files: tuple[SourceFile, ...] = field(default_factory=tuple)


# Aliyun DataV GeoAtlas areas_v3 (data provided by AMap / 高德开放平台; incl. 34 provinces + Nine-Dash Line "100000_JD").
# NOTE: DataV states the data is for study/exchange only; any public release must display the AMap copyright
# and the AMap 审图号 shown on https://datav.aliyun.com/portal/school/atlas/atlas_publish at release time.
_DATAV_BASE = "https://geo.datav.aliyun.com/areas_v3/bound"
_DATAV_PROVINCE_FILES = [
    SourceFile("mnr_boundaries/china_100000_full.json", f"{_DATAV_BASE}/100000_full.json"),
] + [
    SourceFile(
        f"mnr_boundaries/prov_{p.adcode}.json",
        f"{_DATAV_BASE}/{p.adcode}.json" if p.adcode == "710000" else f"{_DATAV_BASE}/{p.adcode}_full.json",
        optional=(p.adcode in ("710000", "810000", "820000")),
    )
    for p in PROVINCES_34
]

SOURCES_M1: list[DataSourceSpec] = [
    DataSourceSpec(
        id="mnr_standard_boundaries",
        category="geo",
        title="DataV.GeoAtlas 行政区划边界与南海断续线",
        title_en="DataV.GeoAtlas Administrative Boundaries and South China Sea Dashes",
        publisher="阿里云 DataV.GeoAtlas（数据来源：高德开放平台；来源页标注仅供学习交流）",
        homepage="https://datav.aliyun.com/portal/school/atlas/atlas_publish",
        vintage="areas_v3",
        used_for="China Albers 25 km 六边形陆地裁剪、34 省界内带、南海诸岛黄铜插图框与地市空间交集矩阵",
        files=tuple(_DATAV_PROVINCE_FILES),
    ),
    DataSourceSpec(
        id="etopo_copernicus_dem",
        category="geo",
        title="NOAA ETOPO 2022 60弧秒（~1.8 km）全球数字高程模型（中国陆域子集）",
        title_en="NOAA ETOPO 2022 60-arcsec (~1.8 km) Global Relief Model (China Subset)",
        publisher="NOAA NCEI",
        homepage="https://www.ncei.noaa.gov/products/etopo-global-relief-model",
        vintage="2022 v1",
        used_for="三级阶梯海拔高度、NW 山体阴影、青藏雪峰雪线与地形起伏分级",
        # Window-fetched directly via rasterio /vsicurl/ in fetch_all.py into data_raw/etopo/etopo2022_china_60s.tif
        files=(),
    ),
    DataSourceSpec(
        id="earthenv_landcover",
        category="geo",
        title="EarthEnv Global 1-km Consensus Land Cover（12 类中国地表覆被栅格）",
        title_en="EarthEnv Global 1-km Consensus Land Cover (12-Class China Subset)",
        publisher="EarthEnv / Yale & UConn (Tuanmu & Jetz)",
        homepage="https://www.earthenv.org/landcover",
        vintage="Consensus 1-km",
        used_for="12 类地表覆被着色（针叶/常绿/落叶/混交林、灌丛、草原、耕地、湿地、建成区、冰雪、荒漠）及森林/耕地/城镇视角",
        # Window-fetched directly via rasterio /vsicurl/ in fetch_all.py into data_raw/landcover/china_landcover_1km.tif
        files=(),
    ),
    DataSourceSpec(
        id="worldpop_china",
        category="geo",
        title="WorldPop 1km 中国人口空间分布栅格（含港澳台）",
        title_en="WorldPop 1-km Population Distribution Grid (China incl. HK, MO, TW)",
        publisher="WorldPop / University of Southampton",
        homepage="https://hub.worldpop.org/",
        vintage="2020 (UN-adjusted / 1km)",
        used_for="25 km 六边形高精度人口分布、胡焕庸线人口密度视角与地市主城区锚点校准",
        files=(
            SourceFile(
                "worldpop/chn_ppp_2020_1km.tif",
                "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/CHN/chn_ppp_2020_1km_Aggregated.tif",
            ),
            SourceFile(
                "worldpop/hkg_ppp_2020_1km.tif",
                "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/HKG/hkg_ppp_2020_1km_Aggregated.tif",
                optional=True,
            ),
            SourceFile(
                "worldpop/mac_ppp_2020_1km.tif",
                "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/MAC/mac_ppp_2020_1km_Aggregated.tif",
                optional=True,
            ),
            SourceFile(
                "worldpop/twn_ppp_2020_1km.tif",
                "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/TWN/twn_ppp_2020_1km_Aggregated.tif",
                optional=True,
            ),
        ),
    ),
    DataSourceSpec(
        id="hydrorivers_china",
        category="geo",
        title="HydroSHEDS HydroRIVERS Asia & Natural Earth 1:50m 湖泊（长江、黄河、珠江、大运河及五大湖）",
        title_en="HydroRIVERS Asia & Natural Earth 1:50m Lakes (China Hydrography)",
        publisher="WWF / McGill HydroSHEDS & Natural Earth",
        homepage="https://www.hydrosheds.org/",
        vintage="v10 / 2024",
        used_for="中国主要江河双层河岸渲染、五大淡水湖与青海湖、六边形淡水加成标记",
        files=(
            SourceFile(
                "hydrosheds/HydroRIVERS_v10_as_shp.zip",
                "https://data.hydrosheds.org/file/HydroRIVERS/HydroRIVERS_v10_as_shp.zip",
            ),
            SourceFile(
                "natural_earth/ne_50m_lakes.geojson",
                "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson",
            ),
            SourceFile(
                "natural_earth/ne_50m_rivers_lake_centerlines.geojson",
                "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_rivers_lake_centerlines.geojson",
                optional=True,
            ),
        ),
    ),
    DataSourceSpec(
        id="natural_earth_neighbors",
        category="geo",
        title="Natural Earth 1:50m 周边邻国陆地轮廓（经 DataV 边界差集裁剪）",
        title_en="Natural Earth 1:50m Neighboring Land Backdrop (Clipped to DataV Boundaries)",
        publisher="Natural Earth",
        homepage="https://www.naturalearthdata.com/",
        vintage="2024",
        used_for="国界外周边陆地暗化背景（战争迷雾），与 DataV 边界做几何差集",
        files=(
            SourceFile(
                "natural_earth/ne_50m_admin_0_countries.geojson",
                "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson",
            ),
        ),
    ),
]
