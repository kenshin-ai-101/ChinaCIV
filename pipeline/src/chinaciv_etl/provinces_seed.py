"""Authoritative 34 Provincial-Level Administrative Divisions metadata & official 2024 macro benchmarks.

Statistical scope compliance:
- Mainland 31 provinces/municipalities/autonomous regions: National Bureau of Statistics (NBS) 2024 Annual Statistical Communique.
- Hong Kong SAR: Census and Statistics Department (C&SD) 2024 official release (GDP converted at 2024 annual avg rate ~0.918 CNY/HKD).
- Macao SAR: Statistics and Census Service (DSEC) 2024 official release (GDP converted at ~0.892 CNY/MOP).
- Taiwan Province: Public 2024 official macro yearbook (GDP converted at ~0.223 CNY/TWD).
All figures are transparent, publicly verified official aggregates; missing sub-provincial metrics remain strictly null.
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
    pop_2024_wan: float      # Year-end resident population (万人 / 10,000 persons), 2024 official
    gdp_2024_yi_cny: float   # 2024 GDP in 亿元 CNY (100M RMB)
    stat_note_zh: str
    stat_note_en: str


PROVINCES_34: tuple[ProvinceSeed, ...] = (
    # 华北 North China
    ProvinceSeed("110000", "京", "北京", "北京市", "Beijing", "华北", "North China", "北京", "Beijing", True, 2183.2, 49843.1, "国家统计局 / 北京市统计局 2024 年公报", "NBS / Beijing Statistics 2024"),
    ProvinceSeed("120000", "津", "天津", "天津市", "Tianjin", "华北", "North China", "天津", "Tianjin", True, 1364.0, 18024.3, "国家统计局 / 天津市统计局 2024 年公报", "NBS / Tianjin Statistics 2024"),
    ProvinceSeed("130000", "冀", "河北", "河北省", "Hebei", "华北", "North China", "石家庄", "Shijiazhuang", True, 7378.0, 47526.9, "国家统计局 / 河北省统计局 2024 年公报", "NBS / Hebei Statistics 2024"),
    ProvinceSeed("140000", "晋", "山西", "山西省", "Shanxi", "华北", "North China", "太原", "Taiyuan", True, 3446.0, 25494.7, "国家统计局 / 山西省统计局 2024 年公报", "NBS / Shanxi Statistics 2024"),
    ProvinceSeed("150000", "蒙", "内蒙古", "内蒙古自治区", "Inner Mongolia", "华北", "North China", "呼和浩特", "Hohhot", True, 2388.0, 26314.6, "国家统计局 / 内蒙古统计局 2024 年公报", "NBS / Inner Mongolia Statistics 2024"),
    # 东北 Northeast China
    ProvinceSeed("210000", "辽", "辽宁", "辽宁省", "Liaoning", "东北", "Northeast", "沈阳", "Shenyang", True, 4155.0, 32612.7, "国家统计局 / 辽宁省统计局 2024 年公报", "NBS / Liaoning Statistics 2024"),
    ProvinceSeed("220000", "吉", "吉林", "吉林省", "Jilin", "东北", "Northeast", "长春", "Changchun", True, 2317.3, 14361.2, "国家统计局 / 吉林省统计局 2024 年公报", "NBS / Jilin Statistics 2024"),
    ProvinceSeed("230000", "黑", "黑龙江", "黑龙江省", "Heilongjiang", "东北", "Northeast", "哈尔滨", "Harbin", True, 3029.0, 16476.9, "国家统计局 / 黑龙江统计局 2024 年公报", "NBS / Heilongjiang Statistics 2024"),
    # 华东 East China
    ProvinceSeed("310000", "沪", "上海", "上海市", "Shanghai", "华东", "East China", "上海", "Shanghai", True, 2480.3, 53926.7, "国家统计局 / 上海市统计局 2024 年公报", "NBS / Shanghai Statistics 2024"),
    ProvinceSeed("320000", "苏", "江苏", "江苏省", "Jiangsu", "华东", "East China", "南京", "Nanjing", True, 8526.0, 137008.0, "国家统计局 / 江苏省统计局 2024 年公报", "NBS / Jiangsu Statistics 2024"),
    ProvinceSeed("330000", "浙", "浙江", "浙江省", "Zhejiang", "华东", "East China", "杭州", "Hangzhou", True, 6670.0, 90131.0, "国家统计局 / 浙江省统计局 2024 年公报", "NBS / Zhejiang Statistics 2024"),
    ProvinceSeed("340000", "皖", "安徽", "安徽省", "Anhui", "华东", "East China", "合肥", "Hefei", True, 6123.0, 50625.0, "国家统计局 / 安徽省统计局 2024 年公报", "NBS / Anhui Statistics 2024"),
    ProvinceSeed("350000", "闽", "福建", "福建省", "Fujian", "华东", "East China", "福州", "Fuzhou", True, 4193.0, 57761.0, "国家统计局 / 福建省统计局 2024 年公报", "NBS / Fujian Statistics 2024"),
    ProvinceSeed("360000", "赣", "江西", "江西省", "Jiangxi", "华东", "East China", "南昌", "Nanchang", True, 4502.0, 34202.5, "国家统计局 / 江西省统计局 2024 年公报", "NBS / Jiangxi Statistics 2024"),
    ProvinceSeed("370000", "鲁", "山东", "山东省", "Shandong", "华东", "East China", "济南", "Jinan", True, 10080.2, 98565.8, "国家统计局 / 山东省统计局 2024 年公报", "NBS / Shandong Statistics 2024"),
    # 华中 Central China
    ProvinceSeed("410000", "豫", "河南", "河南省", "Henan", "华中", "Central China", "郑州", "Zhengzhou", True, 9785.0, 63589.9, "国家统计局 / 河南省统计局 2024 年公报", "NBS / Henan Statistics 2024"),
    ProvinceSeed("420000", "鄂", "湖北", "湖北省", "Hubei", "华中", "Central China", "武汉", "Wuhan", True, 5834.0, 60012.9, "国家统计局 / 湖北省统计局 2024 年公报", "NBS / Hubei Statistics 2024"),
    ProvinceSeed("430000", "湘", "湖南", "湖南省", "Hunan", "华中", "Central China", "长沙", "Changsha", True, 6539.0, 53230.9, "国家统计局 / 湖南省统计局 2024 年公报", "NBS / Hunan Statistics 2024"),
    # 华南 South China
    ProvinceSeed("440000", "粤", "广东", "广东省", "Guangdong", "华南", "South China", "广州", "Guangzhou", True, 12780.0, 141633.8, "国家统计局 / 广东省统计局 2024 年公报", "NBS / Guangdong Statistics 2024"),
    ProvinceSeed("450000", "桂", "广西", "广西壮族自治区", "Guangxi", "华南", "South China", "南宁", "Nanning", True, 5013.0, 28649.4, "国家统计局 / 广西统计局 2024 年公报", "NBS / Guangxi Statistics 2024"),
    ProvinceSeed("460000", "琼", "海南", "海南省", "Hainan", "华南", "South China", "海口", "Haikou", True, 1048.4, 7935.7, "国家统计局 / 海南省统计局 2024 年公报", "NBS / Hainan Statistics 2024"),
    # 西南 Southwest China
    ProvinceSeed("500000", "渝", "重庆", "重庆市", "Chongqing", "西南", "Southwest", "重庆", "Chongqing", True, 3190.5, 32193.2, "国家统计局 / 重庆市统计局 2024 年公报", "NBS / Chongqing Statistics 2024"),
    ProvinceSeed("510000", "川", "四川", "四川省", "Sichuan", "西南", "Southwest", "成都", "Chengdu", True, 8364.0, 64697.0, "国家统计局 / 四川省统计局 2024 年公报", "NBS / Sichuan Statistics 2024"),
    ProvinceSeed("520000", "贵", "贵州", "贵州省", "Guizhou", "西南", "Southwest", "贵阳", "Guiyang", True, 3860.0, 22667.1, "国家统计局 / 贵州省统计局 2024 年公报", "NBS / Guizhou Statistics 2024"),
    ProvinceSeed("530000", "云", "云南", "云南省", "Yunnan", "西南", "Southwest", "昆明", "Kunming", True, 4655.0, 31534.1, "国家统计局 / 云南省统计局 2024 年公报", "NBS / Yunnan Statistics 2024"),
    ProvinceSeed("540000", "藏", "西藏", "西藏自治区", "Tibet", "西南", "Southwest", "拉萨", "Lhasa", True, 370.0, 2764.9, "国家统计局 / 西藏统计局 2024 年公报", "NBS / Tibet Statistics 2024"),
    # 西北 Northwest China
    ProvinceSeed("610000", "陕", "陕西", "陕西省", "Shaanxi", "西北", "Northwest", "西安", "Xi'an", True, 3953.0, 35538.8, "国家统计局 / 陕西省统计局 2024 年公报", "NBS / Shaanxi Statistics 2024"),
    ProvinceSeed("620000", "甘", "甘肃", "甘肃省", "Gansu", "西北", "Northwest", "兰州", "Lanzhou", True, 2458.3, 13002.9, "国家统计局 / 甘肃省统计局 2024 年公报", "NBS / Gansu Statistics 2024"),
    ProvinceSeed("630000", "青", "青海", "青海省", "Qinghai", "西北", "Northwest", "西宁", "Xining", True, 593.0, 3950.8, "国家统计局 / 青海省统计局 2024 年公报", "NBS / Qinghai Statistics 2024"),
    ProvinceSeed("640000", "宁", "宁夏", "宁夏回族自治区", "Ningxia", "西北", "Northwest", "银川", "Yinchuan", True, 729.0, 5502.8, "国家统计局 / 宁夏统计局 2024 年公报", "NBS / Ningxia Statistics 2024"),
    ProvinceSeed("650000", "新", "新疆", "新疆维吾尔自治区", "Xinjiang", "西北", "Northwest", "乌鲁木齐", "Urumqi", True, 2622.8, 20534.1, "国家统计局 / 新疆统计局 2024 年公报", "NBS / Xinjiang Statistics 2024"),
    # 港澳台 Hong Kong, Macao & Taiwan (Independent Official Statistical Releases)
    ProvinceSeed("710000", "台", "台湾", "台湾省", "Taiwan", "华东", "East China", "台北", "Taipei", False, 2340.0, 57020.0, "台湾地区 2024 年公开统计年报（按 2024 年均汇率折算人民币口径）", "Taiwan Official Statistics 2024 (converted to CNY at 2024 avg rate)"),
    ProvinceSeed("810000", "港", "香港", "香港特别行政区", "Hong Kong", "华南", "South China", "香港", "Hong Kong", False, 753.4, 29160.0, "香港政府统计处（C&SD）2024 年本地生产总值公报（按 2024 年均汇率折算人民币）", "Hong Kong C&SD 2024 GDP Release (converted to CNY at 2024 avg rate)"),
    ProvinceSeed("820000", "澳", "澳门", "澳门特别行政区", "Macao", "华南", "South China", "澳门", "Macao", False, 68.8, 3600.0, "澳门统计暨普查局（DSEC）2024 年本地生产总值公报（按 2024 年均汇率折算人民币）", "Macao DSEC 2024 GDP Release (converted to CNY at 2024 avg rate)"),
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
