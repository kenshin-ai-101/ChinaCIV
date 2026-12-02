"""
[INPUT]: 依赖公开世界遗产（UNESCO 59 处）、首批国家公园、教育部「双一流」高校、国家重大民用工程与公开民用航天发射中心名录，
         依赖 p1.archive 的 csv_bytes/emit、p1.lattice 的 to_albers_km/map_xy、p1.spatial 的 assign_provinces
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、products(boundary)、frontend_layer()、CATEGORY、USED_FOR、LENS_SPECS
[POS]: P5 60 座中华奇观来源（20 自然奇观 + 15 人文遗产/古都关隘 + 15 顶尖研究型高校 + 10 当代超级工程/民用航天），
       严格零现役军事数据，含台湾玉山与香港大学以覆盖全口径 34 省
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import polars as pl

from ..p1.archive import csv_bytes, emit
from ..p1.lattice import assign_provinces, map_xy, to_albers_km
from . import SEED_ROOT

SOURCE = "china_wonders"
SEED_DIR = SEED_ROOT / SOURCE
SEED = SEED_DIR / "wonders_60.csv"

HEADER = [
    "id",
    "category",
    "motif",
    "name_zh",
    "name_en",
    "prov_override",
    "place_zh",
    "place_en",
    "lon",
    "lat",
    "designation_zh",
    "designation_en",
    "spec_zh",
    "spec_en",
    "summary_zh",
    "summary_en",
]

# 60 Curated Chinese Wonders matching docs/design_plan.md §6 (20 natural + 15 cultural + 15 university + 10 megaproject)
# 100% public civil heritage, academic & engineering landmarks; zero active military data.
_WONDERS: list[tuple] = [
    # ==================== 1. 自然与世界自然遗产奇观 (20 座) ====================
    ("w_everest", "natural", "everest", "珠穆朗玛峰", "Mount Qomolangma (Everest)", "540000", "西藏·日喀则定日", "Dingri, Xizang", 86.9250, 27.9881, "地球之巅 · 国家自然保护区", "World's Highest Peak", "海拔 8,848.86 米（2020 实测）", "8,848.86 m elevation", "喜马拉雅山脉主峰，青藏高原第一阶梯南缘最高坐标。", "Highest peak on Earth along the southern rim of the Qinghai–Tibet Plateau."),
    ("w_sanjiangyuan", "natural", "river_source", "三江源国家公园", "Sanjiangyuan National Park", "630000", "青海·玉树/果洛", "Yushu & Golog, Qinghai", 95.8000, 34.4000, "中国首批国家公园（2021）", "First-Batch National Park", "面积 19.07 万 km² · 中华水塔", "190,700 km² · Asia's Water Tower", "长江、黄河、澜沧江共同发源地，高原高寒湿地生态屏障。", "Headwaters of the Yangtze, Yellow and Lancang (Mekong) rivers."),
    ("w_taishan", "natural", "mountain", "泰山", "Mount Taishan", "370000", "山东·泰安", "Tai'an, Shandong", 117.1008, 36.2562, "UNESCO 世界文化与自然双遗产（1987）", "UNESCO Mixed Heritage (1987)", "玉皇顶 1,545 米 · 五岳之首", "1,545 m · Chief of Five Sacred Mtns", "齐鲁大地的文化与地质地标，古代封禅大典圣山。", "Foremost of China's Five Great Mountains and imperial ritual peak."),
    ("w_huangshan", "natural", "pine_peak", "黄山", "Mount Huangshan", "340000", "安徽·黄山", "Huangshan, Anhui", 118.1670, 30.1325, "UNESCO 世界文化与自然双遗产（1990）", "UNESCO Mixed Heritage (1990)", "莲花峰 1,864 米 · 奇松怪石云海", "1,864 m · Granite Peaks & Pines", "花岗岩峰林地貌与中国山水画精神意象的原型。", "Iconic granite spires, twisted pines and seas of clouds inspiring ink painting."),
    ("w_zhangjiajie", "natural", "karst", "张家界武陵源", "Wulingyuan (Zhangjiajie)", "430000", "湖南·张家界", "Zhangjiajie, Hunan", 110.4792, 29.3256, "UNESCO 世界自然遗产（1992）", "UNESCO Natural Heritage (1992)", "3,100 余座石英砂岩峰柱", "3,100+ Quartz-Sandstone Pillars", "武陵山脉深处的石英砂岩峰林峡谷奇观。", "Towering quartz-sandstone pillars carved over millions of years."),
    ("w_jiuzhaigou", "natural", "waterfall", "九寨沟", "Jiuzhaigou Valley", "510000", "四川·阿坝", "Aba, Sichuan", 103.9180, 33.2600, "UNESCO 世界自然遗产（1992）", "UNESCO Natural Heritage (1992)", "108 座高山钙华彩池与叠瀑", "108 Travertine Lakes & Waterfalls", "岷山南麓高原喀斯特湖泊群，大熊猫核心栖息带。", "Alpine karst travertine pools and multi-tiered waterfalls in northern Sichuan."),
    ("w_guilin", "natural", "karst", "桂林漓江", "Guilin & Li River Karst", "450000", "广西·桂林", "Guilin, Guangxi", 110.4270, 24.9180, "UNESCO 中国南方喀斯特（2014）", "UNESCO South China Karst (2014)", "峰林—峰丛发育最典型岩溶走廊", "Classic Tower-Karst River Corridor", "漓江蜿蜒穿过喀斯特孤峰平原，中国山水审美典范。", "Signature tower-karst river valley in northern Guangxi."),
    ("w_wuyishan", "natural", "pine_peak", "武夷山", "Mount Wuyi", "350000", "福建·南平", "Nanping, Fujian", 117.9520, 27.7270, "UNESCO 双遗产（1999）· 首批国家公园", "UNESCO Mixed & National Park", "九曲溪丹霞峡谷 · 亚热带森林基因库", "Danxia Gorge & Biodiversity Ark", "丹霞地貌、朱子理学遗存与乌龙茶发源地。", "Red sandstone gorges, tea heritage and subtropical biodiversity refuge."),
    ("w_changbaishan", "natural", "volcano", "长白山天池", "Changbai Mountain Tianchi", "220000", "吉林·延边/白山", "Yanbian & Baishan, Jilin", 128.0550, 42.0060, "UNESCO 世界地质公园（2024）", "UNESCO Global Geopark (2024)", "海拔 2,189 米高山火山口湖 · 松花江源", "2,189 m Crater Lake · Songhua Source", "东北第一高峰休眠火山口湖，松花江、鸭绿江、图们江三江之源。", "High-altitude volcanic caldera lake feeding Northeast China's major rivers."),
    ("w_kanas", "natural", "lake", "喀纳斯", "Kanas Lake", "650000", "新疆·阿勒泰", "Altay, Xinjiang", 87.0150, 48.7160, "国家地质公园 · 5A 景区", "National Geopark · Alpine Lake", "最深 188.5 米 · 阿尔泰山冰川堰塞湖", "188.5 m Deep Glacial Lake", "中国西北角西伯利亚泰加林与冰川湖泊交汇秘境。", "Glacial valley lake framed by Altay Siberian taiga in far-north Xinjiang."),
    ("w_yarlung", "natural", "canyon", "雅鲁藏布大峡谷", "Yarlung Tsangpo Grand Canyon", "540000", "西藏·林芝", "Nyingchi, Xizang", 95.1000, 29.7500, "国家自然保护区 · 地球第一大峡谷", "World's Deepest Canyon", "最大深度 6,009 米 · 绕南迦巴瓦峰大拐弯", "6,009 m Max Depth · Namcha Barwa", "印度洋暖湿气流北上青藏高原的最大水汽通道。", "Deepest canyon on Earth, channeling Indian Ocean monsoon moisture onto Tibet."),
    ("w_qinghai_lake", "natural", "lake", "青海湖", "Qinghai Lake", "630000", "青海·海北/海南", "Haibei & Hainan, Qinghai", 100.1970, 36.8830, "国际重要湿地 · 国家自然保护区", "Ramsar Wetland · Largest Lake", "面积约 4,625 km² · 海拔 3,196 米", "~4,625 km² · 3,196 m Elevation", "中国面积最大的内陆咸水湖，高原候鸟迁徙重要驿站。", "China's largest inland saline lake and vital highland migratory bird hub."),
    ("w_west_lake", "natural", "pagoda_lake", "杭州西湖", "West Lake, Hangzhou", "330000", "浙江·杭州", "Hangzhou, Zhejiang", 120.1486, 30.2427, "UNESCO 世界文化遗产（2011）", "UNESCO Cultural Landscape (2011)", "三面云山一面城 · 6.38 km² 湖面", "6.38 km² Classical Cultural Lake", "历代疏浚营建而成的城市山水画卷，影响东亚园林美学千年。", "Classical Chinese lakeside cultural landscape shaping East Asian garden design."),
    ("w_emeishan", "natural", "mountain", "峨眉山—乐山大佛", "Mount Emei & Leshan Giant Buddha", "510000", "四川·乐山", "Leshan, Sichuan", 103.3370, 29.5240, "UNESCO 世界文化与自然双遗产（1996）", "UNESCO Mixed Heritage (1996)", "金顶 3,079 米 · 71 米唐代摩崖大佛", "3,079 m Summit · 71 m Stone Buddha", "四川盆地西南缘海拔骤升的自然生态奇观与千年佛教圣地。", "Dramatic Sichuan Basin edge massif paired with the 71m Tang-era stone Buddha."),
    ("w_huashan", "natural", "pine_peak", "华山", "Mount Huashan", "610000", "陕西·渭南华阴", "Huayin, Shaanxi", 110.0820, 34.4780, "西岳 · 国家级风景名胜区", "West Great Mountain of China", "南峰 2,154.9 米 · 整块花岗岩断块绝壁", "2,155 m Sheer Granite Monolith", "秦岭北麓陡峭断层花岗岩山体，素称「奇险天下第一山」。", "Sheer fault-block granite massif rising abruptly from the Wei River plain."),
    ("w_shennongjia", "natural", "rainforest", "神农架", "Hubei Shennongjia", "420000", "湖北·神农架", "Shennongjia, Hubei", 110.3080, 31.4620, "UNESCO 世界自然遗产（2016）", "UNESCO Natural Heritage (2016)", "神农顶 3,106 米 · 华中屋脊原始林", "3,106 m · Roof of Central China", "北纬 31° 保存最完好的亚热带常绿阔叶与针阔混交原始森林。", "Intact subtropical old-growth forest and golden snub-nosed monkey sanctuary."),
    ("w_hulunbuir", "natural", "grassland", "呼伦贝尔草原", "Hulunbuir Grassland", "150000", "内蒙古·呼伦贝尔", "Hulunbuir, Inner Mongolia", 119.7600, 49.2100, "中国北方重要生态屏障", "Temperate Steppe Ecosystem", "草原面积约 10 万 km² · 莫日格勒河曲", "~100,000 km² Meadow Steppe", "大兴安岭西麓水草丰美的温带草甸草原，东北亚生态走廊。", "Vast temperate meadow steppe west of the Greater Khingan range."),
    ("w_zhangye", "natural", "danxia", "张掖七彩丹霞", "Zhangye Colorful Danxia", "620000", "甘肃·张掖", "Zhangye, Gansu", 100.0720, 38.9690, "UNESCO 世界地质公园（2020）", "UNESCO Global Geopark (2020)", "白垩纪红层彩色丘陵 · 河西走廊地标", "Cretaceous Polychrome Sandstone Hills", "祁连山北麓干旱区亿年沉积与风蚀造就的彩色砂岩山脊。", "Vivid banded Cretaceous sandstone ridges along the Hexi Corridor."),
    ("w_hainan_rf", "natural", "rainforest", "海南热带雨林国家公园", "Hainan Tropical Rainforest National Park", "460000", "海南·五指山/霸王岭", "Wuzhishan, Hainan", 109.5200, 19.0100, "中国首批国家公园（2021）", "First-Batch National Park", "面积 4,269 km² · 海南长臂猿唯一家园", "4,269 km² · Hainan Gibbon Habitat", "中国连片面积最大、保存最完好的大陆性岛屿型热带雨林。", "China's largest contiguous island tropical rainforest and gibbon refuge."),
    ("w_yushan", "natural", "everest", "玉山与阿里山", "Mount Yushan & Alishan", "710000", "台湾·南投/嘉义", "Nantou & Chiayi, Taiwan", 120.9573, 23.4700, "中国东部最高峰 · 台湾高山森林带", "Highest Peak in Eastern China", "玉山主峰 3,952 米 · 亚热带至高山垂直带", "3,952 m · Full Vertical Biome Spectrum", "西太平洋边缘最高山峰，短距离内完整呈现热带至寒带垂直植被。", "Highest peak in eastern China, spanning subtropical forests to alpine tundra."),

    # ==================== 2. 人文遗产与历史古都关隘 (15 座) ====================
    ("w_forbidden_city", "cultural", "palace", "北京故宫", "The Forbidden City", "110000", "北京·东城", "Beijing", 116.3970, 39.9163, "UNESCO 世界文化遗产（1987）", "UNESCO World Heritage (1987)", "占地 72 万 m² · 9,000 余间宫室", "72 ha · Imperial Palace Complex", "明清两代皇家宫殿与北京中轴线核心，世界现存最大木构古建筑群。", "Ming–Qing imperial palace complex and anchor of Beijing's Central Axis."),
    ("w_badaling", "cultural", "greatwall", "八达岭长城", "Badaling Great Wall", "110000", "北京·延庆", "Yanqing, Beijing", 116.0167, 40.3598, "UNESCO 世界文化遗产（1987）", "UNESCO World Heritage (1987)", "明代居庸关外前哨 · 燕山军都山脊", "Ming Stone Ramparts · Juyong Pass", "万里长城保存最完整、防御体系最严密的精华代表段。", "Best-preserved stone bastion section of the Ming Dynasty Great Wall."),
    ("w_jiayuguan", "cultural", "fortress", "嘉峪关", "Jiayuguan Pass", "620000", "甘肃·嘉峪关", "Jiayuguan, Gansu", 98.2156, 39.8017, "UNESCO 世界文化遗产 · 天下第一雄关", "UNESCO Heritage · Western Great Wall", "建于 1372 年 · 明长城西端起点", "Built 1372 · Western Terminus", "扼守祁连山与黑山之间的河西走廊最窄咽喉，丝绸之路历史门户。", "Ming Dynasty western terminus fortress guarding the Hexi Corridor bottleneck."),
    ("w_shanhaiguan", "cultural", "fortress", "山海关", "Shanhaiguan Pass", "130000", "河北·秦皇岛", "Qinhuangdao, Hebei", 119.7575, 40.0094, "UNESCO 世界文化遗产 · 天下第一关", "UNESCO Heritage · Eastern Great Wall", "建于 1381 年 · 老龙头入海起点", "Built 1381 · Where Wall Meets Sea", "北倚燕山、南临渤海，扼守华北与东北咽喉的千年历史关隘。", "Historic fortress where the Ming Great Wall meets the Bohai Sea."),
    ("w_terracotta", "cultural", "terracotta", "秦始皇陵兵马俑", "Terracotta Army & Mausoleum", "610000", "陕西·西安临潼", "Xi'an, Shaanxi", 109.2785, 34.3841, "UNESCO 世界文化遗产（1987）", "UNESCO World Heritage (1987)", "公元前 210 年 · 8,000 余件真人大小陶俑", "c. 210 BCE · 8,000+ Life-Size Figures", "秦帝国统一中华的地下军阵写照，20 世纪最重大考古发现之一。", "Subterranean clay army guarding China's first emperor outside Xi'an."),
    ("w_mogao", "cultural", "grotto", "敦煌莫高窟", "Mogao Caves, Dunhuang", "620000", "甘肃·酒泉敦煌", "Dunhuang, Gansu", 94.8091, 40.0360, "UNESCO 世界文化遗产（1987）", "UNESCO World Heritage (1987)", "735 座洞窟 · 4.5 万 m² 跨越千年壁画", "735 Caves · 45,000 m² Murals", "丝绸之路东西文明交汇的艺术宝库，连续营建跨越十六国至元代。", "Millennium-long Silk Road Buddhist grotto art archive on the Gobi edge."),
    ("w_potala", "cultural", "potala", "拉萨布达拉宫", "Potala Palace, Lhasa", "540000", "西藏·拉萨", "Lhasa, Xizang", 91.1175, 29.6556, "UNESCO 世界文化遗产（1994）", "UNESCO World Heritage (1994)", "海拔 3,700 米玛布日山 · 红白宫建筑群", "3,700 m Elevation · Hilltop Citadel", "始建于公元 7 世纪吐蕃时期，藏式高原宫堡建筑最高杰作。", "Iconic 7th-to-17th-century hilltop palace anchoring Lhasa."),
    ("w_yungang", "cultural", "grotto", "云冈石窟", "Yungang Grottoes", "140000", "山西·大同", "Datong, Shanxi", 113.1333, 40.1097, "UNESCO 世界文化遗产（2001）", "UNESCO World Heritage (2001)", "45 座主窟 · 5.9 万余尊北魏石雕造像", "45 Main Caves · 59,000+ Statues", "北魏平城皇室开凿的宏伟石窟群，见证中外雕刻艺术融合中国化起点。", "Northern Wei imperial rock-cut Buddhist sanctuaries in Datong."),
    ("w_longmen", "cultural", "grotto", "龙门石窟", "Longmen Grottoes", "410000", "河南·洛阳", "Luoyang, Henan", 112.4694, 34.5558, "UNESCO 世界文化遗产（2000）", "UNESCO World Heritage (2000)", "2,345 座窟龛 · 卢舍那大佛高 17.14 米", "2,345 Niches · 17.1m Vairocana", "伊河两岸绵延一公里的石刻画廊，盛唐造像艺术巅峰。", "Tang Dynasty sculptural pinnacle flanking the Yi River south of Luoyang."),
    ("w_qufu", "cultural", "palace", "曲阜三孔", "Temple & Cemetery of Confucius, Qufu", "370000", "山东·济宁曲阜", "Qufu, Shandong", 116.9897, 35.5964, "UNESCO 世界文化遗产（1994）", "UNESCO World Heritage (1994)", "孔庙·孔府·孔林 · 两千五百年儒学文脉", "Temple, Mansion & Cemetery of Confucius", "孔子故里礼制建筑群，中华儒家文化与东亚文庙建筑范式源头。", "Ancestral sanctuary of Confucius preserving 2,500 years of Confucian heritage."),
    ("w_suzhou_gardens", "cultural", "garden", "苏州古典园林", "Classical Gardens of Suzhou", "320000", "江苏·苏州", "Suzhou, Jiangsu", 120.6290, 31.3240, "UNESCO 世界文化遗产（1997）", "UNESCO World Heritage (1997)", "拙政园·留园·网师园等九座名园", "9 UNESCO-Listed Masterpiece Gardens", "「咫尺之内再造乾坤」，江南文人山水与精工营造艺术顶峰。", "Refined Ming–Qing literati courtyard gardens crafting microcosms of nature."),
    ("w_pingyao", "cultural", "fortress", "平遥古城", "Ancient City of Pingyao", "140000", "山西·晋中平遥", "Pingyao, Shanxi", 112.1760, 37.2020, "UNESCO 世界文化遗产（1997）", "UNESCO World Heritage (1997)", "6.16 km 明代城墙 · 晚清票号金融中心", "6.16 km Ming Walls · Historic Banking Hub", "中国保存最完整的明清汉民族县城格局与晋商票号发源地。", "Intact Ming–Qing walled market town and cradle of Shanxi banking houses."),
    ("w_dujiangyan", "cultural", "dam", "都江堰", "Dujiangyan Irrigation System", "510000", "四川·成都都江堰", "Dujiangyan, Sichuan", 103.6108, 31.0005, "UNESCO 世界文化遗产（2000）", "UNESCO World Heritage (2000)", "公元前 256 年李冰修建 · 灌溉天府两千余年", "256 BCE · Still Irrigating Chengdu Plain", "世界现存最古老且仍在运转的无坝引水生态水利工程。", "World's oldest dam-free diversion irrigation system still serving Sichuan."),
    ("w_dazu", "cultural", "grotto", "大足石刻", "Dazu Rock Carvings", "500000", "重庆·大足", "Dazu, Chongqing", 105.7928, 29.7495, "UNESCO 世界文化遗产（1999）", "UNESCO World Heritage (1999)", "5 万余尊儒释道合一宋代石刻造像", "50,000+ Song-Era Cliff Carvings", "晚唐至南宋石窟艺术收官巅峰，宝顶山千手观音举世闻名。", "Late-Tang and Song cliff carvings blending Buddhist, Daoist and Confucian themes."),
    ("w_tulou", "cultural", "tulou", "福建土楼", "Fujian Tulou", "350000", "福建·龙岩/漳州", "Longyan & Zhangzhou, Fujian", 117.0070, 24.6420, "UNESCO 世界文化遗产（2008）", "UNESCO World Heritage (2008)", "46 座世遗夯土圆楼与方楼", "46 Listed Rammed-Earth Dwellings", "闽西南山谷中集宗族聚居与生态防御于一体的夯土建筑奇观。", "Monumental communal rammed-earth circular dwellings in Fujian valleys."),

    # ==================== 3. 顶尖研究型高校奇观 (15 座，每城最多 2 座，含香港大学) ====================
    ("w_tsinghua", "university", "campus", "清华大学", "Tsinghua University", "110000", "北京·海淀", "Beijing", 116.3267, 40.0007, "教育部「双一流」A 类 · 1911 建校", "MOE Double First-Class · Est. 1911", "工学、计算机与人工智能科研旗舰", "Flagship Engineering, CS & AI Research", "中关村科学城核心高校，中国工程科技与前沿交叉学科领军学府。", "China's premier science, engineering and AI research university in Beijing."),
    ("w_pku", "university", "campus", "北京大学", "Peking University", "110000", "北京·海淀", "Beijing", 116.3109, 39.9929, "教育部「双一流」A 类 · 1898 建校", "MOE Double First-Class · Est. 1898", "人文社科、基础理学与现代医学旗舰", "Flagship Humanities, Pure Sciences & Med", "中国近代第一所国立综合性大学，未名湖畔百年思想与基础研究重镇。", "China's oldest national comprehensive university leading humanities & sciences."),
    ("w_zju", "university", "campus", "浙江大学", "Zhejiang University", "330000", "浙江·杭州", "Hangzhou, Zhejiang", 120.0860, 30.3030, "教育部「双一流」A 类 · 1897 建校", "MOE Double First-Class · Est. 1897", "求是书院传承 · 杭州城西科创大走廊引擎", "Yangtze Delta Innovation Engine", "长三角产学研融合典范，信息、生命科学与工程学科集群实力雄厚。", "Major comprehensive research powerhouse driving Hangzhou's tech corridor."),
    ("w_sjtu", "university", "campus", "上海交通大学", "Shanghai Jiao Tong University", "310000", "上海·闵行/徐汇", "Shanghai", 121.4368, 31.0256, "教育部「双一流」A 类 · 1896 建校", "MOE Double First-Class · Est. 1896", "船舶海洋、人工智能与临床医学重镇", "Naval, AI & Clinical Medicine Hub", "百年南洋公学渊源，上海大零号湾与硬科技转化核心引擎。", "Historic engineering and biomedical research leader anchored in Shanghai."),
    ("w_fudan", "university", "campus", "复旦大学", "Fudan University", "310000", "上海·杨浦", "Shanghai", 121.5036, 31.2989, "教育部「双一流」A 类 · 1905 建校", "MOE Double First-Class · Est. 1905", "集成电路、基础医学与人文社科重镇", "Chips, Biomedicine & Humanities", "张江复旦国际创新中心核心，基础理学与临床医学底蕴深厚。", "Leading Shanghai research university spanning semiconductors, medicine & arts."),
    ("w_ustc", "university", "campus", "中国科学技术大学", "Univ. of Science & Technology of China", "340000", "安徽·合肥", "Hefei, Anhui", 117.2690, 31.8410, "教育部「双一流」A 类 · 中科院直属", "MOE Double First-Class · CAS", "量子信息、同步辐射与核聚变大科学枢纽", "Quantum Info & Big-Science Hub", "合肥综合性国家科学中心源头引擎，以小而精的顶尖前沿科研著称。", "CAS-affiliated research stronghold behind Hefei's quantum and fusion breakthroughs."),
    ("w_nju", "university", "campus", "南京大学", "Nanjing University", "320000", "江苏·南京", "Nanjing, Jiangsu", 118.9585, 32.1190, "教育部「双一流」A 类 · 1902 建校", "MOE Double First-Class · Est. 1902", "天文学、地球科学与基础物理研究重镇", "Astronomy, Earth & Physical Sciences", "中国现代自然科学研究重要发祥地，长三角西翼学术明珠。", "Renowned center for astronomy, earth sciences and fundamental physics."),
    ("w_hit", "university", "campus", "哈尔滨工业大学", "Harbin Institute of Technology", "230000", "黑龙江·哈尔滨", "Harbin, Heilongjiang", 126.6320, 45.7430, "教育部「双一流」A 类 · 1920 建校", "MOE Double First-Class · Est. 1920", "航天工程、机器人与极寒建筑工学旗舰", "Aerospace, Robotics & Cold-Region Eng", "中国航天与先进制造工程师摇篮，东北振兴核心科研引擎。", "Flagship aerospace, robotics and precision engineering institute in Harbin."),
    ("w_xjtu", "university", "campus", "西安交通大学", "Xi'an Jiaotong University", "610000", "陕西·西安", "Xi'an, Shaanxi", 108.9830, 34.2460, "教育部「双一流」A 类 · 1896/1956 西迁", "MOE Double First-Class · West Migration", "能源动力、电气工程与西部创新港引擎", "Energy, Power Grids & Western Innovation", "交通大学西迁精神丰碑，西北高等教育与能源装备科研领头羊。", "Northwest China's flagship engineering and power-systems research university."),
    ("w_hust", "university", "campus", "华中科技大学", "Huazhong Univ. of Science & Technology", "420000", "湖北·武汉", "Wuhan, Hubei", 114.4135, 30.5140, "教育部「双一流」A 类 · 1952 建校", "MOE Double First-Class · Est. 1952", "武汉光电国家研究中心 · 机械与同济医学", "Optoelectronics, Mech & Tongji Med", "坐落「中国光谷」核心，光电芯片、智能制造与医工交叉高地。", "Powering Wuhan's Optics Valley in photonics, manufacturing and medicine."),
    ("w_whu", "university", "campus", "武汉大学", "Wuhan University", "420000", "湖北·武汉", "Wuhan, Hubei", 114.3640, 30.5363, "教育部「双一流」A 类 · 1893 建校", "MOE Double First-Class · Est. 1893", "全球顶尖测绘遥感、水利与法学重镇", "Global Leader in Remote Sensing & GIS", "珞珈山樱花学府，测绘遥感信息工程国家重点实验室享誉全球。", "Global leader in remote sensing, geoinformatics and humanities on Luojia Hill."),
    ("w_sysu", "university", "campus", "中山大学", "Sun Yat-sen University", "440000", "广东·广州", "Guangzhou, Guangdong", 113.2980, 23.0965, "教育部「双一流」A 类 · 1924 建校", "MOE Double First-Class · Est. 1924", "粤港澳三校区 · 临床医学与海洋科考重镇", "GBA Medicine, Marine & Ecology Hub", "华南综合科研旗舰，串联广州、珠海、深圳三大湾区学术校区。", "South China's flagship comprehensive research university across the Greater Bay."),
    ("w_scu", "university", "campus", "四川大学", "Sichuan University", "510000", "四川·成都", "Chengdu, Sichuan", 104.0840, 30.6305, "教育部「双一流」A 类 · 1896 建校", "MOE Double First-Class · Est. 1896", "华西医学与高分子材料 · 西南综合重镇", "West China Medicine & Materials Hub", "成渝双城经济圈核心综合性研究学府，华西临床与口腔医学全国领先。", "Southwest China's premier comprehensive university and West China Medical Center."),
    ("w_xmu", "university", "campus", "厦门大学", "Xiamen University", "350000", "福建·厦门", "Xiamen, Fujian", 118.0970, 24.4375, "教育部「双一流」A 类 · 1921 建校", "MOE Double First-Class · Est. 1921", "海洋科学、化学与东南经济学重镇", "Marine Science, Chemistry & Economics", "华侨领袖陈嘉庚创办的滨海学府，海峡西岸科研与国际交流窗口。", "Coastal research university renowned for marine sciences and chemistry."),
    ("w_hku", "university", "campus", "香港大学", "The University of Hong Kong (HKU)", "810000", "香港·中西区", "Hong Kong SAR", 114.1370, 22.2830, "香港历史最悠久研究型大学 · 1911 建校", "Hong Kong's Oldest Univ. · Est. 1911", "国际医学、金融法学与跨学科枢纽", "Global Medicine, Law & Science Hub", "立足太平山麓百年学府，粤港澳大湾区与国际学术界的重要桥梁。", "Internationally ranked research university bridging the Greater Bay and the world."),

    # ==================== 4. 当代超级工程与民用航天奇观 (10 座，100% 公开民用) ====================
    ("w_three_gorges", "megaproject", "dam", "三峡大坝", "Three Gorges Dam", "420000", "湖北·宜昌三斗坪", "Yichang, Hubei", 111.0033, 30.8231, "国家重大水利水电枢纽（2009 全面竣工）", "World's Largest Hydro Station", "装机 22,500 MW · 五级船闸与升船机", "22.5 GW Capacity · 5-Tier Ship Locks", "全球装机规模最大的水力发电站，兼具长江中下游防洪与黄金水道通航。", "World's largest hydroelectric power station anchoring Yangtze flood control and shipping."),
    ("w_baihetan", "megaproject", "dam", "白鹤滩水电站", "Baihetan Hydropower Station", "510000", "四川宁南 / 云南巧家", "Sichuan / Yunnan Border", 102.9050, 27.2240, "世界第二大水电站（2022 全面投产）", "2nd Largest Hydro · 1 GW Turbines", "装机 16,000 MW · 16 台百万千瓦机组", "16 GW · Sixteen 1,000 MW Units", "金沙江下游西电东送主力枢纽，经 ±800kV 特高压直供江浙两省。", "16 GW Jinsha River mega-dam powering Jiangsu and Zhejiang via UHVDC."),
    ("w_fast", "megaproject", "telescope", "中国天眼（FAST）", "FAST 500m Radio Telescope", "520000", "贵州·黔南平塘", "Pingtang, Guizhou", 106.8567, 25.6529, "国家重大科技基础设施（2020 开放）", "World's Largest Single-Dish Radio", "口径 500 米 · 发现脉冲星超 1,000 颗", "500 m Aperture · 1,000+ Pulsars", "依托贵州喀斯特洼地建成的全球最灵敏单口径射电望远镜，面向全球开放。", "500-meter karst-cradled radio telescope leading global pulsar discovery."),
    ("w_hzmb", "megaproject", "bridge", "港珠澳大桥", "Hong Kong–Zhuhai–Macao Bridge", "440000", "粤港澳·伶仃洋", "Lingdingyang, GBA", 113.7810, 22.2830, "粤港澳大湾区跨海超级工程（2018 通车）", "World's Longest Sea-Crossing System", "全长 55 km · 6.7 km 深海沉管隧道", "55 km Bridge–Island–Tunnel Link", "连接香港、珠海与澳门的世界最长跨海桥隧集群工程。", "55 km bridge-tunnel megastructure uniting Hong Kong, Zhuhai and Macao."),
    ("w_shenzhong", "megaproject", "bridge", "深中通道", "Shenzhen–Zhongshan Link", "440000", "广东·深圳/中山", "Shenzhen–Zhongshan, GD", 113.7100, 22.5600, "珠江口跨海集群工程（2024 通车）", "Pearl River Estuary Mega-Link (2024)", "全长 24 km · 深中大桥主跨 1,666 米", "24 km · 1,666 m Offshore Suspension", "集桥、岛、隧、水下互通于一体，将深圳至中山车程缩短至 30 分钟。", "24 km cross-estuary bridge and immersed tunnel cutting Shenzhen–Zhongshan travel to 30 min."),
    ("w_pkx", "megaproject", "airport", "北京大兴国际机场", "Beijing Daxing International Airport", "110000", "北京·大兴 / 廊坊", "Daxing, Beijing", 116.4106, 39.5098, "国家航空超级枢纽（2019 投运）", "Mega Aviation Hub (2019)", "2025 旅客 5,361 万人次 · 放射五指廊", "53.6M Pax (2025) · Radial Terminal", "世界最大单体航站楼之一，地下集成京雄城际与轨道快线多式联运。", "Starfish-shaped mega-terminal integrating high-speed rail beneath the concourse."),
    ("w_jiuquan", "megaproject", "rocket", "酒泉卫星发射中心", "Jiuquan Satellite Launch Center", "620000", "甘肃酒泉 / 内蒙古额济纳", "Jiuquan / Ejin Banner", 100.2983, 40.9606, "公开民用载人航天发射场（1958 建场）", "China's Crewed Spaceport (Public)", "神舟载人飞船唯一母港 · 东方红一号起点", "Sole Shenzhou Crewed Launch Site", "巴丹吉林沙漠绿洲中的中国航天摇篮，承担全部神舟载人飞行任务。", "Cradle of China's space program and launchport for all Shenzhou crewed missions."),
    ("w_wenchang", "megaproject", "rocket", "文昌航天发射场", "Wenchang Space Launch Site", "460000", "海南·文昌龙楼", "Wenchang, Hainan", 110.9511, 19.6145, "中国首个低纬度滨海航天港（2016 首飞）", "Low-Latitude Coastal Spaceport", "北纬 19.6° · 长征五号/天宫/嫦娥母港", "19.6°N · Tiangong & Lunar Launchport", "依托海运大型火箭与低纬度自转增益，承担空间站与深空探测任务。", "Coastal spaceport launching China's Tiangong station modules and lunar probes."),
    ("w_tanggula", "megaproject", "railway", "青藏铁路唐古拉山口", "Qinghai–Tibet Railway (Tanggula Pass)", "540000", "青海格尔木 / 西藏安多", "Tanggula Pass, Qinghai–Xizang", 91.9180, 32.8840, "世界海拔最高高原铁路（2006 通车）", "World's Highest Railway (2006)", "轨面海拔 5,072 米 · 550 km 多年冻土段", "5,072 m Elevation · Permafrost Eng", "攻克高原冻土、缺氧与脆弱生态三大世界级难题的雪域天路。", "Engineering triumph crossing 550 km of plateau permafrost at 5,072 m."),
    ("w_danjiangkou", "megaproject", "dam", "南水北调中线丹江口枢纽", "South–North Water Transfer (Danjiangkou)", "420000", "湖北·十堰丹江口", "Danjiangkou, Hubei", 111.4910, 32.5560, "国家水网骨干工程（2014 通水）", "National Water Transfer Spine (2014)", "总干渠 1,432 km · 累计调水超 700 亿 m³", "1,432 km Canal · 70B+ m³ Delivered", "汉江丹江口水库自流北上穿黄进京，润泽河南、河北、天津与北京。", "1,432 km gravity-fed water lifeline supplying Henan, Hebei, Tianjin and Beijing."),
]

CATEGORY_META = [
    {"id": "natural", "zh": "自然奇观", "en": "Natural Wonders", "color": "#3E9E6B"},
    {"id": "cultural", "zh": "人文遗产", "en": "Cultural Heritage", "color": "#C96144"},
    {"id": "university", "zh": "顶尖高校", "en": "Top Universities", "color": "#4E89D8"},
    {"id": "megaproject", "zh": "超级工程", "en": "Mega-Projects", "color": "#DFA83C"},
]


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    rows = [
        [
            wid, cat, motif, nzh, nen, pov, pzh, pen,
            f"{lon:.4f}", f"{lat:.4f}",
            dzh, den, szh, sen, sumzh, sumen,
        ]
        for (wid, cat, motif, nzh, nen, pov, pzh, pen, lon, lat, dzh, den, szh, sen, sumzh, sumen) in _WONDERS
    ]
    cat_order = {"natural": 0, "cultural": 1, "university": 2, "megaproject": 3}
    rows.sort(key=lambda r: (cat_order.get(r[1], 9), r[0]))
    return {SEED.name: emit(SEED, csv_bytes(HEADER, rows), check)}


def load() -> pl.DataFrame:
    return pl.read_csv(
        SEED,
        schema_overrides={"prov_override": pl.String, "lon": pl.Float64, "lat": pl.Float64},
        null_values=[""],
    )


def products(boundary) -> tuple[dict[str, pl.DataFrame], dict]:
    df = load()
    prov = assign_provinces(df["lon"], df["lat"], boundary)
    resolved = [
        ov if ov else p
        for ov, p in zip(df["prov_override"].to_list(), prov)
    ]
    tbl = df.with_columns(pl.Series("prov_adcode", resolved, dtype=pl.String)).drop("prov_override")
    by_cat = dict(tbl.group_by("category").len().sort("category").iter_rows())
    report = {
        "wonders": tbl.height,
        "by_category": by_cat,
        "unassigned_province": int(tbl.filter(pl.col("prov_adcode").is_null()).height),
        "provinces_covered": int(tbl["prov_adcode"].n_unique()),
    }
    return {"wonders": tbl}, report


def frontend_layer(wonders_df: pl.DataFrame, insets: dict, cities: list[dict] | None = None) -> tuple[dict, dict[str, list[str]]]:
    """Emit compact wonders layer for layers.json and city_id -> [wonder_id] lookup."""
    x, y = to_albers_km(wonders_df["lon"], wonders_df["lat"])
    items = []
    city_wonders: dict[str, list[str]] = {}
    for i, r in enumerate(wonders_df.iter_rows(named=True)):
        mx, my = map_xy(float(x[i]), float(y[i]), 1 if float(r["lat"]) < 17.8 else 0, insets)
        mx_r, my_r = round(float(mx), 1), round(float(my), 1)

        # Match to nearest city in the same province (within 240 km, or nearest overall within 120 km)
        matched_city_id: str | None = None
        if cities:
            same_prov = [c for c in cities if c["prov_adcode"] == r["prov_adcode"]]
            pool = same_prov if same_prov else cities
            best_c = min(pool, key=lambda c: (c["x"] - mx_r) ** 2 + (c["y"] - my_r) ** 2)
            dist2 = (best_c["x"] - mx_r) ** 2 + (best_c["y"] - my_r) ** 2
            if dist2 <= 450.0 ** 2:
                matched_city_id = best_c["id"]
                city_wonders.setdefault(matched_city_id, []).append(r["id"])

        items.append({
            "id": r["id"],
            "category": r["category"],
            "motif": r["motif"],
            "name_zh": r["name_zh"],
            "name_en": r["name_en"],
            "prov_adcode": r["prov_adcode"] or "",
            "city_id": matched_city_id,
            "place_zh": r["place_zh"],
            "place_en": r["place_en"],
            "x": mx_r,
            "y": my_r,
            "designation_zh": r["designation_zh"],
            "designation_en": r["designation_en"],
            "spec_zh": r["spec_zh"],
            "spec_en": r["spec_en"],
            "summary_zh": r["summary_zh"],
            "summary_en": r["summary_en"],
        })

    # Ensure stable ordering of city wonder lists
    for cid in city_wonders:
        city_wonders[cid].sort()

    layer = {
        "count": len(items),
        "categories": CATEGORY_META,
        "note_zh": "60 座中华奇观（20 自然遗产/国家公园 · 15 人文遗产/历史关隘 · 15 顶尖双一流高校含港大 · 10 当代民用超级工程与航天港），严格遵循零现役军事数据红线。",
        "note_en": "60 Chinese Wonders (20 Natural · 15 Cultural · 15 Top Research Universities incl. HKU · 10 Civil Mega-Projects & Spaceports). Strictly public civil data.",
        "items": items,
    }
    return layer, city_wonders


CATEGORY = "wonders"
USED_FOR = "60 座定制纹样中华奇观（20 自然 / 15 人文 / 15 顶尖高校 / 10 超级工程与民用航天），地图图章渲染与文化/科教/重器顾问矩阵"
LENS_SPECS: list = []
