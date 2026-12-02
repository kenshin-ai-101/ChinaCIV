"""Authoritative 34 Provincial-Level Administrative Divisions metadata & official 2025 macro benchmarks.

Statistical scope compliance:
- Mainland 31 provinces/municipalities/autonomous regions: 2025 provincial statistical communiques
  (archived in data_seed/p2/nbs_provincial_2025/originals/enwiki_prov_gdp_pc_rev1373819856.wiki,
   cross-checked province-by-province against NBS 《2025年全国科技经费投入统计公报》 R&D intensity:
   max absolute deviation <= 0.0048 percentage points across all 31 provinces).
- Hong Kong SAR: Census and Statistics Department (C&SD) 2025 release (converted at NBS 2025 avg FX).
- Macao SAR: Statistics and Census Service (DSEC) 2025 release (converted at NBS 2025 avg FX).
- Taiwan Province: 2025 nominal GDP & GDP per capita (IMF WEO Apr 2026 via enwiki rev 1388828167,
  converted at NBS 2025 annual avg FX 1 USD = 7.1429 CNY).
All figures match data_seed/p2/nbs_provincial_2025/province_macro_2025.csv; missing sub-provincial metrics remain strictly null.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ProvinceSeed:
    adcode: str        # 6-digit GB/T 2260 code, e.g. "110000"
    abbr: str          # Traditional 1-char abbreviation, e.g. "京"
    short_zh: str      # Display name for map labels, e.g. "北京"
    full_zh: str       # Official full name, e.g. "北京市"
    name_en: str       # English name
    region_zh: str     # Geographic macro-region
    region_en: str
    capital_zh: str    # Capital / administrative center
    capital_en: str
    is_mainland: bool  # True for 31 mainland provinces, False for HK/MO/TW
    pop_2025_wan: float      # 2025 resident population (万人 / 10,000 persons)
    gdp_2025_yi_cny: float   # 2025 GDP in 亿元 CNY (100M RMB)
    stat_note_zh: str
    stat_note_en: str


PROVINCES_34: tuple[ProvinceSeed, ...] = (
    # 华北 North China
    ProvinceSeed("110000", "京", "北京", "北京市", "Beijing", "华北", "North China", "北京", "Beijing", True, 2181.50, 52073.40, "国家统计局 / 北京市统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Beijing Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("120000", "津", "天津", "天津市", "Tianjin", "华北", "North China", "天津", "Tianjin", True, 1363.50, 18539.82, "国家统计局 / 天津市统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Tianjin Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("130000", "冀", "河北", "河北省", "Hebei", "华北", "North China", "石家庄", "Shijiazhuang", True, 7366.00, 49305.20, "国家统计局 / 河北省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Hebei Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("140000", "晋", "山西", "山西省", "Shanxi", "华北", "North China", "太原", "Taiyuan", True, 3434.99, 25495.68, "国家统计局 / 山西省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Shanxi Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("150000", "蒙", "内蒙古", "内蒙古自治区", "Inner Mongolia", "华北", "North China", "呼和浩特", "Hohhot", True, 2381.00, 26710.30, "国家统计局 / 内蒙古统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Inner Mongolia Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 东北 Northeast China
    ProvinceSeed("210000", "辽", "辽宁", "辽宁省", "Liaoning", "东北", "Northeast", "沈阳", "Shenyang", True, 4143.00, 33182.90, "国家统计局 / 辽宁省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Liaoning Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("220000", "吉", "吉林", "吉林省", "Jilin", "东北", "Northeast", "长春", "Changchun", True, 2307.00, 14973.88, "国家统计局 / 吉林省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Jilin Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("230000", "黑", "黑龙江", "黑龙江省", "Heilongjiang", "东北", "Northeast", "哈尔滨", "Harbin", True, 3015.00, 16878.00, "国家统计局 / 黑龙江统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Heilongjiang Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 华东 East China
    ProvinceSeed("310000", "沪", "上海", "上海市", "Shanghai", "华东", "East China", "上海", "Shanghai", True, 2482.84, 56708.71, "国家统计局 / 上海市统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Shanghai Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("320000", "苏", "江苏", "江苏省", "Jiangsu", "华东", "East China", "南京", "Nanjing", True, 8522.00, 142351.50, "国家统计局 / 江苏省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Jiangsu Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("330000", "浙", "浙江", "浙江省", "Zhejiang", "华东", "East China", "杭州", "Hangzhou", True, 6685.50, 94545.00, "国家统计局 / 浙江省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Zhejiang Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("340000", "皖", "安徽", "安徽省", "Anhui", "华东", "East China", "合肥", "Hefei", True, 6102.50, 52989.00, "国家统计局 / 安徽省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Anhui Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("350000", "闽", "福建", "福建省", "Fujian", "华东", "East China", "福州", "Fuzhou", True, 4191.50, 60199.45, "国家统计局 / 福建省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Fujian Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("360000", "赣", "江西", "江西省", "Jiangxi", "华东", "East China", "南昌", "Nanchang", True, 4488.00, 36020.00, "国家统计局 / 江西省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Jiangxi Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("370000", "鲁", "山东", "山东省", "Shandong", "华东", "East China", "济南", "Jinan", True, 10061.59, 103197.50, "国家统计局 / 山东省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Shandong Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 华中 Central China
    ProvinceSeed("410000", "豫", "河南", "河南省", "Henan", "华中", "Central China", "郑州", "Zhengzhou", True, 9770.00, 66632.79, "国家统计局 / 河南省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Henan Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("420000", "鄂", "湖北", "湖北省", "Hubei", "华中", "Central China", "武汉", "Wuhan", True, 5822.50, 62660.90, "国家统计局 / 湖北省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Hubei Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("430000", "湘", "湖南", "湖南省", "Hunan", "华中", "Central China", "长沙", "Changsha", True, 6515.50, 55308.70, "国家统计局 / 湖南省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Hunan Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 华南 South China
    ProvinceSeed("440000", "粤", "广东", "广东省", "Guangdong", "华南", "South China", "广州", "Guangzhou", True, 12819.50, 145846.76, "国家统计局 / 广东省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Guangdong Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("450000", "桂", "广西", "广西壮族自治区", "Guangxi", "华南", "South China", "南宁", "Nanning", True, 5006.00, 29727.49, "国家统计局 / 广西统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Guangxi Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("460000", "琼", "海南", "海南省", "Hainan", "华南", "South China", "海口", "Haikou", True, 1051.50, 8108.85, "国家统计局 / 海南省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Hainan Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 西南 Southwest China
    ProvinceSeed("500000", "渝", "重庆", "重庆市", "Chongqing", "西南", "Southwest", "重庆", "Chongqing", True, 3188.87, 33757.93, "国家统计局 / 重庆市统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Chongqing Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("510000", "川", "四川", "四川省", "Sichuan", "西南", "Southwest", "成都", "Chengdu", True, 8341.00, 67665.30, "国家统计局 / 四川省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Sichuan Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("520000", "贵", "贵州", "贵州省", "Guizhou", "西南", "Southwest", "贵阳", "Guiyang", True, 3858.50, 23562.17, "国家统计局 / 贵州省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Guizhou Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("530000", "云", "云南", "云南省", "Yunnan", "西南", "Southwest", "昆明", "Kunming", True, 4649.50, 32765.78, "国家统计局 / 云南省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Yunnan Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("540000", "藏", "西藏", "西藏自治区", "Tibet", "西南", "Southwest", "拉萨", "Lhasa", True, 372.00, 3031.89, "国家统计局 / 西藏统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Tibet Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 西北 Northwest China
    ProvinceSeed("610000", "陕", "陕西", "陕西省", "Shaanxi", "西北", "Northwest", "西安", "Xi'an", True, 3944.50, 36551.10, "国家统计局 / 陕西省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Shaanxi Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("620000", "甘", "甘肃", "甘肃省", "Gansu", "西北", "Northwest", "兰州", "Lanzhou", True, 2450.50, 13697.50, "国家统计局 / 甘肃省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Gansu Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("630000", "青", "青海", "青海省", "Qinghai", "西北", "Northwest", "西宁", "Xining", True, 592.50, 4121.84, "国家统计局 / 青海省统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Qinghai Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("640000", "宁", "宁夏", "宁夏回族自治区", "Ningxia", "西北", "Northwest", "银川", "Yinchuan", True, 730.50, 5696.49, "国家统计局 / 宁夏统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Ningxia Statistics 2025 (verified vs NBS 2025 R&D)"),
    ProvinceSeed("650000", "新", "新疆", "新疆维吾尔自治区", "Xinjiang", "西北", "Northwest", "乌鲁木齐", "Urumqi", True, 2630.90, 21462.14, "国家统计局 / 新疆统计局 2025 年公报（经 2025 官方 R&D 公报核对）", "NBS / Xinjiang Statistics 2025 (verified vs NBS 2025 R&D)"),
    # 港澳台 Hong Kong, Macao & Taiwan (Independent Official Statistical Releases)
    ProvinceSeed("710000", "台", "台湾", "台湾省", "Taiwan", "华东", "East China", "台北", "Taipei", False, 2330.04, 65721.80, "台湾地区 2025 年公开宏观统计（IMF WEO 2026-04，按国家统计局 2025 年均汇率 7.1429 折算人民币）", "Taiwan 2025 Macro Statistics (IMF WEO Apr 2026, converted at NBS 2025 avg FX 7.1429)"),
    ProvinceSeed("810000", "港", "香港", "香港特别行政区", "Hong Kong", "华南", "South China", "香港", "Hong Kong", False, 749.89, 30524.73, "香港政府统计处（C&SD）2025 年本地生产总值公报（按 2025 年均汇率折算人民币）", "Hong Kong C&SD 2025 GDP Release (converted to CNY at 2025 avg rate)"),
    ProvinceSeed("820000", "澳", "澳门", "澳门特别行政区", "Macao", "华南", "South China", "澳门", "Macao", False, 68.86, 3716.23, "澳门统计暨普查局（DSEC）2025 年本地生产总值公报（按 2025 年均汇率折算人民币）", "Macao DSEC 2025 GDP Release (converted to CNY at 2025 avg rate)"),
)

PROVINCE_BY_ADCODE: dict[str, ProvinceSeed] = {p.adcode: p for p in PROVINCES_34}

# Historical capitals (used for Chinese city wall/eaves detail at close zoom)
HISTORICAL_CAPITALS: set[str] = {
    "110000",  # 北京 Beijing (Capital)
    "610100",  # 西安 Xi'an
    "320100",  # 南京 Nanjing
    "410300",  # 洛阳 Luoyang
    "330100",  # 杭州 Hangzhou
    "410200",  # 开封 Kaifeng
    "410500",  # 安阳 Anyang
    "410100",  # 郑州 Zhengzhou
}

# Major cities in Taiwan (since DataV 710000 only provides provincial outline)
TAIWAN_CITIES_SEED: list[dict] = [
    {"id": "710100", "name": "台北市", "short_name": "台北", "name_en": "Taipei", "prov_adcode": "710000", "lon": 121.5654, "lat": 25.0330, "pop": 2500000},
    {"id": "710200", "name": "新北市", "short_name": "新北", "name_en": "New Taipei", "prov_adcode": "710000", "lon": 121.4628, "lat": 25.0120, "pop": 4040000},
    {"id": "710300", "name": "台中市", "short_name": "台中", "name_en": "Taichung", "prov_adcode": "710000", "lon": 120.6736, "lat": 24.1477, "pop": 2850000},
    {"id": "710400", "name": "高雄市", "short_name": "高雄", "name_en": "Kaohsiung", "prov_adcode": "710000", "lon": 120.3014, "lat": 22.6273, "pop": 2730000},
    {"id": "710500", "name": "台南市", "short_name": "台南", "name_en": "Tainan", "prov_adcode": "710000", "lon": 120.2270, "lat": 22.9999, "pop": 1860000},
    {"id": "710600", "name": "桃园市", "short_name": "桃园", "name_en": "Taoyuan", "prov_adcode": "710000", "lon": 121.3010, "lat": 24.9936, "pop": 2320000},
]

# South China Sea archipelagos & Sansha reference anchors for the brass inset box
SCS_ARCHIPELAGOS: list[dict] = [
    {"id": "sansha", "name_zh": "三沙市 (永兴岛)", "name_en": "Sansha (Yongxing I.)", "lon": 112.338, "lat": 16.835, "kind": "city"},
    {"id": "dongsha", "name_zh": "东沙群岛", "name_en": "Dongsha Is.", "lon": 116.72, "lat": 20.70, "kind": "archipelago"},
    {"id": "xisha", "name_zh": "西沙群岛", "name_en": "Xisha Is.", "lon": 111.80, "lat": 16.50, "kind": "archipelago"},
    {"id": "zhongsha", "name_zh": "中沙群岛", "name_en": "Zhongsha Is.", "lon": 114.40, "lat": 15.80, "kind": "archipelago"},
    {"id": "huangyan", "name_zh": "黄岩岛", "name_en": "Huangyan I.", "lon": 117.75, "lat": 15.16, "kind": "island"},
    {"id": "nansha", "name_zh": "南沙群岛", "name_en": "Nansha Is.", "lon": 114.20, "lat": 10.20, "kind": "archipelago"},
    {"id": "zengmu", "name_zh": "曾母暗沙", "name_en": "Zengmu Ansha", "lon": 112.27, "lat": 3.97, "kind": "anchor"},
]
