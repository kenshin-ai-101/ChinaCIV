"""
[INPUT]: 依赖 p4.caac_airports（2025 枢纽机场坐标与吞吐量）、p4.mot_ports（2025 主要港口坐标与吞吐量）与真实已投运工程参数表，
         依赖 p1.lattice 的 to_albers_km 与 p1.archive 的 csv_bytes/emit
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、products(boundary)、frontend_layer()、LENS_SPECS（空）
[POS]: P4 多模国家大动脉来源（48 条真实已投运主干通道：14 条八纵八横高铁干线、12 条国内核心民航干线、10 条沿海/长江/运河/西江黄金水道、
       12 条西电东送特高压直流与西气东输干线），全部使用真实公开工程参数与 2025 官方枢纽指标，零合成流量
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import math

import numpy as np
import polars as pl

from ..p1.archive import csv_bytes, emit
from ..p1.lattice import to_albers_km
from . import SEED_ROOT, caac_airports, mot_ports

SOURCE = "national_corridors"
SEED_DIR = SEED_ROOT / SOURCE
SEED = SEED_DIR / "corridors_2025.csv"

HEADER = [
    "id", "mode", "name_zh", "name_en",
    "from_zh", "from_en", "from_lon", "from_lat",
    "to_zh", "to_en", "to_lon", "to_lat",
    "length_km", "metric_zh", "metric_en", "spec_zh", "spec_en", "weight", "curve_sign",
]

# 48 real-world commissioned multimodal corridors (zero synthetic traffic; real engineering specs & 2025 hub totals)
# tuple: (id, mode, name_zh, name_en, from_zh, from_en, flon, flat, to_zh, to_en, tlon, tlat, length_km, metric_zh, metric_en, spec_zh, spec_en, weight, curve_sign)
_CORRIDORS: list[tuple] = [
    # ==================== 1. 高铁主干大动脉 (14 条，八纵八横真实已投运干线) ====================
    ("hsr_jinghu", "hsr", "京沪高铁", "Beijing–Shanghai HSR", "北京", "Beijing", 116.379, 39.865, "上海", "Shanghai", 121.320, 31.194, 1318, "设计时速 350 km/h · 营业 1,318 km", "350 km/h · 1,318 km", "八纵八横·京沪通道（最快 4h18m）", "Jinghu Trunk (fastest 4h18m)", 10, -1),
    ("hsr_jingguang", "hsr", "京广高铁", "Beijing–Guangzhou HSR", "北京", "Beijing", 116.322, 39.895, "广州", "Guangzhou", 113.269, 22.989, 2298, "设计时速 350 km/h · 营业 2,298 km", "350 km/h · 2,298 km", "纵贯华北—华中—华南最长南北干线", "Longest N–S 350 km/h backbone", 10, 1),
    ("hsr_hukun", "hsr", "沪昆高铁", "Shanghai–Kunming HSR", "上海", "Shanghai", 121.320, 31.194, "昆明", "Kunming", 102.860, 24.805, 2252, "设计时速 350 km/h · 营业 2,252 km", "350 km/h · 2,252 km", "横贯长三角—华中—西南东西大动脉", "East–Southwest 350 km/h trunk", 9, -1),
    ("hsr_jingha", "hsr", "京哈高铁", "Beijing–Harbin HSR", "北京", "Beijing", 116.506, 39.946, "哈尔滨", "Harbin", 126.572, 45.706, 1198, "设计时速 350 km/h · 营业 1,198 km", "350 km/h · 1,198 km", "进出关高寒高铁干线（京沈—哈大）", "Cold-climate NE trunk", 8, -1),
    ("hsr_yanjiang", "hsr", "沿江高铁（沪汉蓉）", "Yangtze River HSR (Shanghai–Chengdu)", "上海", "Shanghai", 121.320, 31.194, "成都", "Chengdu", 104.141, 30.630, 1985, "时速 250–350 km/h · 约 1,985 km", "250–350 km/h · 1,985 km", "串联南京—合肥—武汉—重庆—成都", "Links Nanjing, Wuhan, Chongqing & Chengdu", 9, 1),
    ("hsr_guangshen", "hsr", "广深港高铁", "Guangzhou–Shenzhen–HK HSR", "广州", "Guangzhou", 113.269, 22.989, "香港", "Hong Kong", 114.165, 22.304, 142, "设计时速 350 km/h · 营业 142 km", "350 km/h · 142 km", "粤港澳大湾区核心高铁动脉（西九龙）", "Greater Bay Area core express", 8, 1),
    ("hsr_chengyu", "hsr", "成渝高铁", "Chengdu–Chongqing HSR", "成都", "Chengdu", 104.141, 30.630, "重庆", "Chongqing", 106.550, 29.607, 308, "运营时速 350 km/h · 营业 308 km", "350 km/h · 308 km", "成渝双城经济圈 1 小时公交化快线", "Chengdu–Chongqing 1h shuttle", 8, 1),
    ("hsr_longhai", "hsr", "徐兰—兰新高铁", "Xuzhou–Lanzhou–Urumqi HSR", "郑州", "Zhengzhou", 113.778, 34.759, "乌鲁木齐", "Urumqi", 87.529, 43.841, 2960, "时速 250–350 km/h · 约 2,960 km", "250–350 km/h · 2,960 km", "新亚欧大陆桥核心高速铁路通道", "New Eurasian Land Bridge HSR", 8, 1),
    ("hsr_coastal", "hsr", "沿海高铁（杭深线）", "Southeast Coastal HSR", "杭州", "Hangzhou", 120.213, 29.995, "深圳", "Shenzhen", 114.029, 22.609, 1450, "时速 250–350 km/h · 约 1,450 km", "250–350 km/h · 1,450 km", "串联宁波—温州—福州—厦门—深圳", "Links Ningbo, Fuzhou, Xiamen & Shenzhen", 8, -1),
    ("hsr_xicheng", "hsr", "西成高铁", "Xi'an–Chengdu HSR", "西安", "Xi'an", 108.939, 34.376, "成都", "Chengdu", 104.141, 30.630, 658, "设计时速 250 km/h · 营业 658 km", "250 km/h · 658 km", "首条穿越秦岭的高速铁路（桥隧比 92%）", "First HSR crossing Qinling Mtns", 7, 1),
    ("hsr_guiguang", "hsr", "贵广高铁", "Guiyang–Guangzhou HSR", "贵阳", "Guiyang", 106.674, 26.620, "广州", "Guangzhou", 113.269, 22.989, 857, "提质时速 300 km/h · 营业 857 km", "300 km/h · 857 km", "西南喀斯特山地直通珠三角干线", "Southwest karst to Pearl River Delta", 7, 1),
    ("hsr_hefu", "hsr", "合福高铁", "Hefei–Fuzhou HSR", "合肥", "Hefei", 117.291, 31.797, "福州", "Fuzhou", 119.321, 26.115, 852, "设计时速 350 km/h · 营业 852 km", "350 km/h · 852 km", "京福通道南段（穿皖南—武夷山）", "Beijing–Fuzhou southern trunk", 7, -1),
    ("hsr_jingzhang", "hsr", "京张—呼张高铁", "Beijing–Zhangjiakou–Hohhot HSR", "北京", "Beijing", 116.353, 39.944, "呼和浩特", "Hohhot", 111.771, 40.822, 461, "智能复兴号 350 km/h · 约 461 km", "350 km/h · 461 km", "京津冀至内蒙古草原快速客运通道", "Beijing–Inner Mongolia express", 6, 1),
    ("hsr_zhengyu", "hsr", "郑渝高铁", "Zhengzhou–Chongqing HSR", "郑州", "Zhengzhou", 113.778, 34.759, "重庆", "Chongqing", 106.550, 29.607, 1068, "设计时速 350 km/h · 营业 1,068 km", "350 km/h · 1,068 km", "中原直达三峡与成渝双城圈干线", "Central Plains to Three Gorges & Chongqing", 7, -1),

    # ==================== 2. 国内干线民航走廊 (12 条，锚定 CAAC 2025 枢纽机场) ====================
    ("air_pek_sha", "air", "京沪空中快线", "Beijing–Shanghai Air Shuttle", "北京/首都", "Beijing PEK", 116.585, 40.080, "上海/虹桥", "Shanghai SHA", 121.336, 31.198, 1075, "航距 1,075 km · PEK 7,074万 / SHA 5,015万", "1,075 km · PEK 70.7M / SHA 50.2M", "中国商务客流最密集空中快线", "China's busiest business air shuttle", 10, 1),
    ("air_pek_can", "air", "京广航空干线", "Beijing–Guangzhou Air Trunk", "北京/首都", "Beijing PEK", 116.585, 40.080, "广州/白云", "Guangzhou CAN", 113.299, 23.392, 1889, "航距 1,889 km · PEK 7,074万 / CAN 8,358万", "1,889 km · PEK 70.7M / CAN 83.6M", "华北—华南双超级枢纽黄金干线", "North–South twin mega-hub corridor", 10, -1),
    ("air_pek_szx", "air", "京深航空干线", "Beijing–Shenzhen Air Trunk", "北京/大兴", "Beijing PKX", 116.411, 39.510, "深圳/宝安", "Shenzhen SZX", 113.811, 22.639, 1900, "航距 1,900 km · PKX 5,361万 / SZX 6,649万", "1,900 km · PKX 53.6M / SZX 66.5M", "京津冀—粤港澳科创金融直飞动脉", "Beijing–Shenzhen tech & finance trunk", 9, 1),
    ("air_pek_ctu", "air", "京蓉航空干线", "Beijing–Chengdu Air Trunk", "北京/首都", "Beijing PEK", 116.585, 40.080, "成都/天府", "Chengdu TFU", 104.441, 30.312, 1545, "航距 1,545 km · 成都双场合计 9,021万", "1,545 km · Chengdu 90.2M dual-hub", "华北—西南核心进出川空中走廊", "North–Southwest primary air artery", 9, -1),
    ("air_sha_szx", "air", "沪深空中快线", "Shanghai–Shenzhen Air Trunk", "上海/浦东", "Shanghai PVG", 121.805, 31.143, "深圳/宝安", "Shenzhen SZX", 113.811, 22.639, 1218, "航距 1,218 km · PVG 8,499万 / SZX 6,649万", "1,218 km · PVG 85.0M / SZX 66.5M", "长三角—珠三角客货双冠空中通道", "Yangtze–Pearl Delta pax & cargo trunk", 9, 1),
    ("air_sha_can", "air", "沪广空中快线", "Shanghai–Guangzhou Air Trunk", "上海/虹桥", "Shanghai SHA", 121.336, 31.198, "广州/白云", "Guangzhou CAN", 113.299, 23.392, 1185, "航距 1,185 km · CAN 8,358万 / 244万吨货", "1,185 km · CAN 83.6M / 2.44M t", "华东—华南核心高频民航干线", "East–South China core air corridor", 9, -1),
    ("air_pvg_ctu", "air", "沪蓉航空干线", "Shanghai–Chengdu Air Trunk", "上海/浦东", "Shanghai PVG", 121.805, 31.143, "成都/天府", "Chengdu TFU", 104.441, 30.312, 1656, "航距 1,656 km · PVG 8,499万 / TFU 5,669万", "1,656 km · PVG 85.0M / TFU 56.7M", "长江经济带东西两端核心航线", "Yangtze Belt east–west air trunk", 8, 1),
    ("air_can_ctu", "air", "广蓉航空干线", "Guangzhou–Chengdu Air Trunk", "广州/白云", "Guangzhou CAN", 113.299, 23.392, "成都/双流", "Chengdu CTU", 103.947, 30.579, 1230, "航距 1,230 km · CAN 8,358万 / CTU 3,352万", "1,230 km · CAN 83.6M / CTU 33.5M", "华南—西南最大客流跨区通道", "South–Southwest main air route", 8, 1),
    ("air_pek_kmg", "air", "京昆航空干线", "Beijing–Kunming Air Trunk", "北京/大兴", "Beijing PKX", 116.411, 39.510, "昆明/长水", "Kunming KMG", 102.929, 25.102, 2080, "航距 2,080 km · KMG 4,971万", "2,080 km · KMG 49.7M", "通往西南门户与南亚东南亚枢纽", "Gateway to Yunnan & SE Asia", 7, -1),
    ("air_pek_urc", "air", "京乌空中走廊", "Beijing–Urumqi Air Corridor", "北京/首都", "Beijing PEK", 116.585, 40.080, "乌鲁木齐/天山", "Urumqi URC", 87.474, 43.907, 2415, "航距 2,415 km · URC 2,923万", "2,415 km · URC 29.2M", "华北直通亚欧门户西向大通道", "Capital to NW Eurasian gateway", 8, 1),
    ("air_pvg_hrb", "air", "沪哈航空干线", "Shanghai–Harbin Air Trunk", "上海/浦东", "Shanghai PVG", 121.805, 31.143, "哈尔滨/太平", "Harbin HRB", 126.250, 45.623, 1665, "航距 1,665 km · HRB 2,465万", "1,665 km · HRB 24.7M", "长三角—东北北端直飞主干线", "Yangtze Delta to Northeast trunk", 7, 1),
    ("air_can_hgh", "air", "广杭航空干线", "Guangzhou–Hangzhou Air Trunk", "广州/白云", "Guangzhou CAN", 113.299, 23.392, "杭州/萧山", "Hangzhou HGH", 120.434, 30.230, 1030, "航距 1,030 km · HGH 5,046万", "1,030 km · HGH 50.5M", "珠三角—杭州湾数字商贸空中快线", "Pearl Delta–Hangzhou Bay shuttle", 7, 1),

    # ==================== 3. 沿海与内河黄金水道 (10 条，锚定 MOT 2025 主要港口) ====================
    ("sea_bohai_yz", "maritime", "环渤海—长三角海运干线", "Bohai Rim–Yangtze Delta Sea Lane", "天津/唐山港", "Tianjin / Tangshan", 118.140, 38.960, "上海/宁波舟山港", "Shanghai / Ningbo", 122.066, 30.626, 1180, "2025 宁波舟山 14.32亿t · 唐山 8.84亿t", "2025 Ningbo 1.43B t · Tangshan 884M t", "北煤南运、铁矿石与南北集装箱主航道", "Coal, ore & coastal container backbone", 10, -1),
    ("sea_bohai_sd", "maritime", "渤海湾—胶东半岛航道", "Bohai–Shandong Sea Lane", "大连/营口港", "Dalian / Yingkou", 121.662, 38.926, "青岛/日照港", "Qingdao / Rizhao", 120.220, 36.020, 380, "2025 青岛 7.41亿t / 3,289万TEU", "2025 Qingdao 741M t / 32.9M TEU", "东北出海口与山东港口群联动航道", "NE China gateway to Shandong ports", 8, -1),
    ("sea_yz_haixi", "maritime", "长三角—海峡西岸航线", "Yangtze Delta–Taiwan Strait Lane", "宁波舟山港", "Ningbo-Zhoushan", 121.885, 29.938, "厦门/福州港", "Xiamen / Fuzhou", 118.065, 24.492, 740, "2025 宁波 4,387万TEU · 厦门 1,251万TEU", "2025 Ningbo 43.9M · Xiamen 12.5M TEU", "东南沿海深水集装箱外贸主通道", "SE coastal container trunk", 9, -1),
    ("sea_haixi_prd", "maritime", "海峡西岸—珠三角航线", "Taiwan Strait–Pearl Delta Lane", "厦门港", "Xiamen Port", 118.065, 24.492, "深圳/广州港", "Shenzhen / Guangzhou", 114.270, 22.565, 520, "2025 深圳 3,541万TEU · 广州 2,768万TEU", "2025 Shenzhen 35.4M · Guangzhou 27.7M TEU", "华东至粤港澳世界级集装箱干线", "SE China to Greater Bay container lane", 9, -1),
    ("sea_prd_beibu", "maritime", "珠三角—北部湾/洋浦航线", "Pearl Delta–Beibu Gulf / Yangpu", "广州/湛江港", "Guangzhou / Zhanjiang", 113.662, 22.668, "北部湾/洋浦港", "Beibu Gulf / Yangpu", 108.605, 21.695, 680, "2025 北部湾 4.86亿t · 洋浦 331万TEU(+65%)", "2025 Beibu 486M t · Yangpu +65% TEU", "西部陆海新通道海上枢纽联动航线", "New Western Land-Sea Corridor maritime link", 8, -1),
    ("riv_yz_lower", "maritime", "长江下游深水黄金水道", "Lower Yangtze Deep Waterway", "上海港", "Shanghai Port", 122.066, 30.626, "南京港", "Nanjing Port", 118.920, 32.165, 390, "2025 上海 5,506万TEU · 苏州 6.13亿t/1,021万TEU", "2025 Shanghai 55.1M · Suzhou 613M t", "12.5 米深水航道直达南京（串联苏州/南通/镇江）", "12.5m deep channel via Suzhou & Zhenjiang", 10, 1),
    ("riv_yz_mid", "maritime", "长江中游黄金水道", "Middle Yangtze Golden Waterway", "南京港", "Nanjing Port", 118.920, 32.165, "武汉港", "Wuhan Port", 114.542, 30.668, 630, "2025 芜湖 1.65亿t · 九江 2.41亿t · 武汉 1.47亿t", "2025 Wuhu 165M · Jiujiang 241M · Wuhan 147M t", "江海直达中游亿吨港群（马鞍山/芜湖/九江/武汉）", "River-sea shipping via Wuhu & Jiujiang", 9, -1),
    ("riv_yz_upper", "maritime", "长江上游—三峡黄金水道", "Upper Yangtze & Three Gorges Waterway", "武汉港", "Wuhan Port", 114.542, 30.668, "重庆/宜宾港", "Chongqing / Yibin", 106.798, 29.615, 1120, "2025 岳阳 1.43亿t · 宜昌 1.56亿t · 重庆 1.44亿t", "2025 Yueyang 143M · Yichang 156M · Chongqing 144M t", "经岳阳、荆州、宜昌三峡船闸直抵成渝", "Via Three Gorges locks to Chongqing", 8, 1),
    ("riv_canal", "maritime", "京杭大运河苏鲁水运段", "Grand Canal Freight Corridor", "济宁港", "Jining Port", 116.585, 35.388, "杭州/湖州港", "Hangzhou / Huzhou", 120.215, 30.328, 720, "2025 济宁 1.16亿t · 嘉兴内河 1.56亿t · 湖州 1.50亿t", "2025 Jining 116M · Jiaxing 156M · Huzhou 150M t", "北煤南运、建材与集装箱内河纵贯动脉", "North–South inland canal freight spine", 7, -1),
    ("riv_xijiang", "maritime", "珠江—西江黄金水道", "Pearl–Xijiang Golden Waterway", "广州/佛山港", "Guangzhou / Foshan", 113.145, 23.015, "梧州/贵港/南宁港", "Wuzhou / Guigang", 109.612, 23.095, 580, "2025 梧州 1.32亿t · 佛山 1.06亿t · 贵港 0.86亿t", "2025 Wuzhou 132M · Foshan 106M · Guigang 86M t", "华南第二大内河航运大动脉", "South China's 2nd largest river corridor", 7, 1),

    # ==================== 4. 西电东送特高压与西气东输能源走廊 (12 条，真实已投运工程参数) ====================
    ("en_zhundong_wannan", "energy", "准东—皖南 ±1100kV 特高压", "Changji–Guquan ±1100kV UHVDC", "新疆准东（昌吉）", "Changji, Xinjiang", 87.308, 44.011, "安徽皖南（古泉）", "Guquan, Anhui", 118.759, 30.941, 3293, "±1100 kV · 输电 12,000 MW · 全长 3,293 km", "±1100 kV · 12 GW · 3,293 km", "全球电压最高、容量最大、距离最长特高压直流", "World's highest-voltage & longest UHVDC", 10, 1),
    ("en_baihetan_js", "energy", "白鹤滩—江苏 ±800kV 特高压", "Baihetan–Jiangsu ±800kV UHVDC", "四川白鹤滩", "Baihetan, Sichuan", 102.905, 27.224, "江苏苏州（虞城）", "Suzhou, Jiangsu", 120.752, 31.653, 2080, "±800 kV · 输电 8,000 MW · 全长 2,080 km", "±800 kV · 8 GW · 2,080 km", "金沙江白鹤滩水电外送长三角核心绿电通道", "Baihetan hydro to Jiangsu clean-power trunk", 9, -1),
    ("en_baihetan_zj", "energy", "白鹤滩—浙江 ±800kV 特高压", "Baihetan–Zhejiang ±800kV UHVDC", "四川白鹤滩", "Baihetan, Sichuan", 102.905, 27.224, "浙江杭州（浙北）", "Hangzhou, Zhejiang", 119.950, 30.390, 2121, "±800 kV · 输电 8,000 MW · 全长 2,121 km", "±800 kV · 8 GW · 2,121 km", "年送清洁水电超 300 亿千瓦时至浙江", "30 TWh/yr clean hydro to Zhejiang", 9, 1),
    ("en_jinping_sunan", "energy", "锦屏—苏南 ±800kV 特高压", "Jinping–Sunan ±800kV UHVDC", "四川凉山（锦屏）", "Jinping, Sichuan", 101.640, 28.230, "江苏苏州（同里）", "Sunan, Jiangsu", 120.720, 31.160, 2059, "±800 kV · 输电 7,200 MW · 全长 2,059 km", "±800 kV · 7.2 GW · 2,059 km", "雅砻江水电外送华东主力直流工程", "Yalong River hydro to East China", 8, 1),
    ("en_xiluodu_zj", "energy", "溪洛渡—浙西 ±800kV 特高压", "Xiluodu–Zhexi ±800kV UHVDC", "四川宜宾（溪洛渡）", "Xiluodu, Sichuan", 103.650, 28.260, "浙江金华（浙西）", "Jinhua, Zhejiang", 119.650, 29.080, 1653, "±800 kV · 输电 8,000 MW · 全长 1,653 km", "±800 kV · 8 GW · 1,653 km", "金沙江下游清洁水电直供浙江中部", "Lower Jinsha hydro to Zhejiang", 8, -1),
    ("en_xiangjiaba_sh", "energy", "向家坝—上海 ±800kV 特高压", "Xiangjiaba–Shanghai ±800kV UHVDC", "四川宜宾（向家坝）", "Xiangjiaba, Sichuan", 104.395, 28.645, "上海奉贤", "Shanghai", 121.474, 30.918, 1907, "±800 kV · 输电 6,400 MW · 全长 1,907 km", "±800 kV · 6.4 GW · 1,907 km", "世界首条商业投运 ±800kV 特高压直流示范工程", "World's 1st commercial ±800kV UHVDC", 8, 1),
    ("en_qingyu", "energy", "青海—河南 ±800kV 青豫直流", "Qinghai–Henan ±800kV Green UHVDC", "青海海南州", "Hainan, Qinghai", 100.620, 36.280, "河南驻马店", "Zhumadian, Henan", 114.022, 32.980, 1563, "±800 kV · 输电 8,000 MW · 全长 1,563 km", "±800 kV · 8 GW · 1,563 km", "世界首条专为光伏/风电/水电清洁能源建设的远距特高压", "World's 1st 100% renewables UHVDC", 9, -1),
    ("en_kunliulong", "energy", "昆柳龙 ±800kV 多端柔性直流", "Kunliulong ±800kV Multi-Terminal UHVDC", "云南昆北（乌东德）", "Kunming / Wudongde", 102.630, 26.330, "广东龙门（粤港澳）", "Guangdong (GBA)", 114.250, 23.730, 1452, "±800 kV · 输电 8,000 MW · 全长 1,452 km", "±800 kV · 8 GW · 1,452 km", "乌东德水电直供广西柳北与粤港澳大湾区", "Wudongde hydro to Guangxi & GBA", 8, 1),
    ("en_shanbei_wh", "energy", "陕北—武汉 ±800kV 特高压", "N. Shaanxi–Wuhan ±800kV UHVDC", "陕西榆林", "Yulin, Shaanxi", 109.734, 38.285, "湖北武汉", "Wuhan, Hubei", 114.305, 30.593, 1137, "±800 kV · 输电 8,000 MW · 全长 1,137 km", "±800 kV · 8 GW · 1,137 km", "陕北煤电风光基地外送华中主干通道", "N. Shaanxi power base to Central China", 7, -1),
    ("en_longdong_sd", "energy", "陇东—山东 ±800kV 特高压", "E. Gansu–Shandong ±800kV UHVDC", "甘肃庆阳", "Qingyang, Gansu", 107.643, 35.709, "山东泰安", "Tai'an, Shandong", 117.087, 36.200, 926, "±800 kV · 输电 8,000 MW · 全长 926 km", "±800 kV · 8 GW · 926 km", "首个「风光火储一体化」大型外送特高压（2025 投运）", "1st integrated wind-solar-storage UHVDC (2025)", 8, 1),
    ("en_wegp1", "energy", "西气东输一线", "West–East Gas Pipeline I", "新疆轮南（塔里木）", "Lunnan, Tarim Basin", 84.250, 41.780, "上海白鹤", "Shanghai", 121.120, 31.260, 4000, "年输气 170 亿 m³ · 干线约 4,000 km", "17 bcm/yr · ~4,000 km", "塔里木盆地天然气横贯十省直抵长三角", "Tarim Basin gas across 10 provinces to Shanghai", 9, -1),
    ("en_wegp2", "energy", "西气东输二线（中亚—粤港）", "West–East Gas Pipeline II", "新疆霍尔果斯", "Khorgos, Xinjiang", 80.410, 44.210, "广州/香港", "Guangzhou / HK", 113.264, 23.129, 4978, "年输气 300 亿 m³ · 干线 4,978 km", "30 bcm/yr · 4,978 km", "首条引进中亚天然气直通珠三角与香港的能源大动脉", "Central Asia gas backbone to Pearl Delta & HK", 9, 1),
]


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rows = [
        [
            cid, mode, nzh, nen,
            fzh, fen, f"{flon:.4f}", f"{flat:.4f}",
            tzh, ten, f"{tlon:.4f}", f"{tlat:.4f}",
            str(length), mzh, men, szh, sen, str(w), str(cs),
        ]
        for (cid, mode, nzh, nen, fzh, fen, flon, flat, tzh, ten, tlon, tlat, length, mzh, men, szh, sen, w, cs) in _CORRIDORS
    ]
    rows.sort(key=lambda r: (r[1], -int(r[17]), r[0]))
    return {SEED.name: emit(SEED, csv_bytes(HEADER, rows), check)}


def load() -> pl.DataFrame:
    return pl.read_csv(
        SEED,
        schema_overrides={"from_lon": pl.Float64, "from_lat": pl.Float64, "to_lon": pl.Float64, "to_lat": pl.Float64, "length_km": pl.Int64, "weight": pl.Int64, "curve_sign": pl.Int64},
    )


def products(boundary) -> tuple[dict[str, pl.DataFrame], dict]:
    df = load()
    by_mode = dict(df.group_by("mode").len().sort("mode").iter_rows())
    return {"corridors": df}, {"corridors": df.height, "by_mode": by_mode}


def frontend_layer(corr_df: pl.DataFrame) -> dict:
    fx, fy = to_albers_km(corr_df["from_lon"], corr_df["from_lat"])
    tx, ty = to_albers_km(corr_df["to_lon"], corr_df["to_lat"])
    items = []
    for i, r in enumerate(corr_df.iter_rows(named=True)):
        x0, y0 = float(fx[i]), float(fy[i])
        x1, y1 = float(tx[i]), float(ty[i])
        dx, dy = x1 - x0, y1 - y0
        dist = math.hypot(dx, dy) or 1.0
        # Gentle quadratic Bezier bulge perpendicular to chord (11% of chord, capped 160 km)
        bulge = min(160.0, dist * 0.11) * float(r["curve_sign"])
        cx = (x0 + x1) * 0.5 - (dy / dist) * bulge
        cy = (y0 + y1) * 0.5 + (dx / dist) * bulge
        items.append({
            "id": r["id"],
            "mode": r["mode"],
            "name_zh": r["name_zh"],
            "name_en": r["name_en"],
            "from_zh": r["from_zh"],
            "from_en": r["from_en"],
            "to_zh": r["to_zh"],
            "to_en": r["to_en"],
            "length_km": int(r["length_km"]),
            "metric_zh": r["metric_zh"],
            "metric_en": r["metric_en"],
            "spec_zh": r["spec_zh"],
            "spec_en": r["spec_en"],
            "weight": int(r["weight"]),
            "p0": [round(x0, 1), round(y0, 1)],
            "cp": [round(cx, 1), round(cy, 1)],
            "p1": [round(x1, 1), round(y1, 1)],
        })
    return {
        "count": len(items),
        "modes": [
            {"id": "hsr", "zh": "高铁干线", "en": "HSR Trunk", "color": "#2BB8A0"},
            {"id": "air", "zh": "民航干线", "en": "Air Trunk", "color": "#58B4E8"},
            {"id": "maritime", "zh": "黄金水道", "en": "Maritime / River", "color": "#3A7FD5"},
            {"id": "energy", "zh": "西电东送 / 西气东输", "en": "UHVDC / Gas", "color": "#E8B84B"},
        ],
        "items": items,
    }


CATEGORY = "transport"
USED_FOR = "48 条多模国家大动脉弧线（高铁/民航/黄金水道/特高压与西气东输），地图悬停高亮与商贸顾问"
LENS_SPECS: list = []
