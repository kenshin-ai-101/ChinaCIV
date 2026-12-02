"""
[INPUT]: 依赖公开工信部国家级先进制造业集群、国家金融中心、综合性国家科学中心/高新区、公开民用航天/大科学重镇名录，
         并结合 P1/P2/P4/P5 实测产出（CAAC 2025 机场、MOT 2025 港口、WRI 电厂、OSM 高铁站、60 座奇观、古都与省会标记）
[OUTPUT]: 对外提供 SOURCE、render_seed()、load()、products(boundary)、enrich_cities_p5()、DISTRICT_CATALOG
[POS]: P5 10 类城市特色城区（Districts）与 345 城《城市指挥视图》数据底座；每座城市点亮的每个城区均附带可审计的确定性依据（reason_zh/en）
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
"""
from __future__ import annotations

import math

import polars as pl

from ..p1.archive import csv_bytes, emit
from ..p1.lattice import map_xy, to_albers_km
from . import SEED_ROOT

SOURCE = "city_districts"
SEED_DIR = SEED_ROOT / SOURCE
SEED_CATALOG = SEED_DIR / "district_catalog.csv"
SEED_DESIGNATIONS = SEED_DIR / "city_public_designations.csv"

CATALOG_HEADER = ["id", "name_zh", "name_en", "color", "rule_zh", "rule_en"]
DESIG_HEADER = ["city_id", "district_id", "basis_zh", "basis_en"]

DISTRICT_CATALOG: list[tuple[str, str, str, str, str, str]] = [
    ("capital", "古都政务", "Capital & Civic", "#D9A441", "首都、省会/直辖市/特区或中国历史古都", "National/provincial capital, SAR or historical capital"),
    ("tech", "科创硅谷", "Science & Tech", "#4E89D8", "综合性国家科学中心、驻地顶尖高校奇观或国家高新科创重镇", "National science center, Top-15 university or tech hub"),
    ("mfg", "精密智造", "Advanced Mfg", "#D17B47", "工信部国家级先进制造业集群核心承载城市", "MIIT National Advanced Manufacturing Cluster core city"),
    ("finance", "金融中心", "Financial Hub", "#C9A84C", "证券/期货交易所所在地或区域性国际金融中心", "Stock/futures exchange or regional financial center"),
    ("aviation", "航空枢纽", "Aviation Hub", "#58B4E8", "CAAC 2025 机场年旅客吞吐量 ≥ 1,000 万人次或港澳台国际门户", "CAAC 2025 airport pax ≥ 10M or HK/MO/TW gateway"),
    ("seaport", "深水海港", "Deep Seaport", "#3A7FD5", "交通运输部 2025 沿海主要港口或香港/高雄国际深水港", "MOT 2025 principal coastal port or HK/Kaohsiung port"),
    ("logistics", "商贸物流", "Rail & River Hub", "#2BB8A0", "MOT 2025 亿吨级内河港、OSM ≥ 12 座高铁站或国家陆港枢纽", "MOT 2025 major inland port, ≥12 HSR stations or national logistics hub"),
    ("energy", "能源矿都", "Energy & Minerals", "#E07A5F", "WRI 入图装机 ≥ 6 GW 或国家大型煤炭/油气/水电/稀土基地", "WRI mapped power ≥ 6 GW or major national energy/mineral base"),
    ("tourism", "文旅名城", "Culture & Tourism", "#4EA874", "境内存有自然/人文中华奇观或国家历史文化/世界遗产旅游名城", "Hosts a Natural/Cultural Wonder or premier heritage tourism city"),
    ("aerospace", "航天重器", "Aerospace & Science", "#9B7CE2", "当代超级工程奇观、公开民用航天发射/制造基地或大科学装置重镇", "Mega-Project Wonder, public civil aerospace or big-science hub"),
]

# Publicly verified official city designations (zero black-box scoring; each row states the factual basis)
_DESIGNATIONS: list[tuple[str, str, str, str]] = [
    # ---- tech (科创硅谷: 综合性国家科学中心 / 国家科创中心 / 半导体与数字高地) ----
    ("110000", "tech", "怀柔综合性国家科学中心 · 中关村国际科创中心", "Beijing Int'l Sci-Tech Center & Zhongguancun"),
    ("310000", "tech", "张江综合性国家科学中心 · 集成电路与AI高地", "Zhangjiang National Science Center & IC Hub"),
    ("440300", "tech", "粤港澳大湾区综合性国家科学中心 · 硬件与AI重镇", "Shenzhen National Science Center & Hardware Hub"),
    ("330100", "tech", "城西科创大走廊 · 数字经济与人工智能重镇", "Hangzhou Digital Economy & AI Corridor"),
    ("340100", "tech", "合肥综合性国家科学中心（量子信息/聚变能源）", "Hefei National Science Center (Quantum & Fusion)"),
    ("320500", "tech", "苏州工业园区 · 纳米技术与生物医药科创高地", "Suzhou Industrial Park · Biotech & Nanotech"),
    ("320100", "tech", "紫金山实验室 · 南京软件与基础科研重镇", "Purple Mountain Labs & Software Hub"),
    ("420100", "tech", "东湖科学城「中国光谷」· 光电子信息高地", "Wuhan Optics Valley Photonics Hub"),
    ("610100", "tech", "西安综合性科学中心 · 硬科技与半导体基地", "Xi'an Hard-Tech & Semiconductor Center"),
    ("510100", "tech", "西部（成都）科学城 · 电子信息与软件重镇", "Western Science City (Chengdu)"),
    ("440100", "tech", "广州科学城 · 人工智能与生物医药创新高地", "Guangzhou Science City & Biotech Hub"),
    ("120000", "tech", "天开高教科创园 · 信创与超算中心", "Tianjin Supercomputing & IT Innovation Hub"),
    ("370200", "tech", "崂山国家实验室 · 海洋科技与高端研发高地", "Laoshan Marine Science Lab"),
    ("430100", "tech", "岳麓山大学科技城 · 先进计算与湘江科学城", "Changsha Advanced Computing Hub"),
    ("350200", "tech", "厦门科学城 · 第三代半导体与海洋创新", "Xiamen Science City & Marine R&D"),
    ("320200", "tech", "国家传感网创新示范区 · 集成电路封测高地", "Wuxi IoT & IC Packaging Hub"),
    ("500000", "tech", "西部（重庆）科学城 · 智能网联与软件重镇", "Western Science City (Chongqing)"),
    ("441900", "tech", "松山湖科学城 · 散裂中子源与终端研发重镇", "Songshan Lake Science City"),
    ("810000", "tech", "香港科学园与河套深港科创合作区", "Hong Kong Science Park & Innovation Hub"),
    ("710100", "tech", "台北—竹科半导体与 ICT 全球研发走廊", "Taipei–Hsinchu Semiconductor & ICT Corridor"),
    ("510700", "tech", "中国（绵阳）科技城 · 核技术与电子材料", "Mianyang National Science & Tech City"),

    # ---- mfg (精密智造: 工信部国家级先进制造业集群核心承载城市) ----
    ("440300", "mfg", "工信部先进制造业集群：新一代信息通信/高端医疗器械", "MIIT Clusters: Next-Gen ICT & Medical Devices"),
    ("320500", "mfg", "工信部先进制造业集群：纳米新材料/高端纺织/生物医药", "MIIT Clusters: Nanomaterials & Biotech"),
    ("310000", "mfg", "工信部先进制造业集群：集成电路/大飞机/生物医药", "MIIT Clusters: IC, C919 Aviation & Pharma"),
    ("440100", "mfg", "工信部先进制造业集群：智能网联汽车/超高清视频", "MIIT Clusters: Connected EVs & Ultra-HD"),
    ("440600", "mfg", "工信部先进制造业集群：广佛惠智能家电/泛家居智造", "MIIT Clusters: Smart Appliances & Robotics"),
    ("441900", "mfg", "工信部先进制造业集群：广深佛莞智能装备/智能终端", "MIIT Clusters: Smart Equipment & Terminals"),
    ("330200", "mfg", "工信部先进制造业集群：磁性材料/绿色石化/汽车部件", "MIIT Clusters: Magnetic Materials & Auto Parts"),
    ("320200", "mfg", "工信部先进制造业集群：物联网/高端纺织/集成电路", "MIIT Clusters: IoT & Semiconductors"),
    ("330100", "mfg", "工信部先进制造业集群：数字安防/环杭州湾现代纺织", "MIIT Clusters: Digital Security & Smart Mfg"),
    ("320400", "mfg", "工信部先进制造业集群：新能源动力电池与高端装备", "MIIT Clusters: EV Batteries & Equipment"),
    ("370200", "mfg", "工信部先进制造业集群：智能家电/轨道交通装备", "MIIT Clusters: Smart Appliances & Rail Transit"),
    ("510100", "mfg", "工信部先进制造业集群：成渝电子信息/航空装备", "MIIT Clusters: Electronics & Aviation"),
    ("500000", "mfg", "工信部先进制造业集群：成渝电子信息/智能网联新能源车", "MIIT Clusters: Electronics & NEVs"),
    ("420100", "mfg", "工信部先进制造业集群：光电子信息/汽车智造", "MIIT Clusters: Optoelectronics & Auto"),
    ("340100", "mfg", "工信部先进制造业集群：新型显示/新能源汽车/智能语音", "MIIT Clusters: Displays & NEVs"),
    ("430100", "mfg", "工信部先进制造业集群：工程机械/新一代自主安全计算", "MIIT Clusters: Construction Machinery"),
    ("430200", "mfg", "工信部先进制造业集群：株洲轨道交通装备（世界级）", "MIIT Cluster: Zhuzhou Rail Transit"),
    ("320100", "mfg", "工信部先进制造业集群：智能电网/软件和信息服务", "MIIT Clusters: Smart Grid & Software"),
    ("120000", "mfg", "工信部先进制造业集群：京津冀集成电路/生命健康/空客总装", "MIIT Clusters: Aerospace & Biotech"),
    ("210100", "mfg", "工信部先进制造业集群：沈阳机器人与智能制造/航空装备", "MIIT Clusters: Robotics & Heavy Equipment"),
    ("220100", "mfg", "工信部先进制造业集群：长春汽车集群（一汽总部）", "MIIT Cluster: Changchun Automotive"),
    ("410100", "mfg", "工信部先进制造业集群：郑南商许超硬材料/智能终端与新能源车", "MIIT Clusters: Superhard Materials & EVs"),
    ("370100", "mfg", "工信部先进制造业集群：高端软件与重型装备制造", "MIIT Clusters: Heavy Machinery & Software"),
    ("370600", "mfg", "工信部先进制造业集群：海工装备/绿色石化与汽车", "MIIT Clusters: Offshore Eng & Chemicals"),
    ("350500", "mfg", "工信部先进制造业集群：晋江现代体育用品/鞋服智造", "MIIT Cluster: Modern Textiles & Consumer Goods"),
    ("350900", "mfg", "工信部先进制造业集群：宁德动力电池全球制造中心", "MIIT Cluster: Ningde EV Battery Hub"),
    ("320600", "mfg", "工信部先进制造业集群：通泰扬高技术船舶与海工装备", "MIIT Cluster: High-Tech Shipbuilding"),
    ("320300", "mfg", "工信部先进制造业集群：徐州工程机械制造基地", "MIIT Cluster: Xuzhou Engineering Machinery"),
    ("330300", "mfg", "工信部先进制造业集群：温州乐清电气集群", "MIIT Cluster: Wenzhou Electrical Equipment"),
    ("340200", "mfg", "长三角新能源汽车与机器人智造重镇（奇瑞总部）", "Yangtze Delta NEV & Robotics Base"),
    ("130200", "mfg", "国家精品钢铁与轨道交通装备重工业基地", "National Steel & Heavy Equipment Base"),
    ("210200", "mfg", "高端船舶海工、轴承与精密数控机床制造中心", "Shipbuilding & Precision Machine Tools"),
    ("511500", "mfg", "全球动力电池与光伏新能源制造重镇", "EV Battery & Solar Manufacturing Hub"),
    ("450200", "mfg", "西南重要新能源汽车与工程机械制造基地", "Southwest NEV & Machinery Base"),
    ("410300", "mfg", "工信部先进制造业集群：洛阳现代农机装备与轴承基地", "MIIT Cluster: Modern Agri-Machinery"),
    ("441300", "mfg", "工信部先进制造业集群：超高清视频/石化新能源", "MIIT Clusters: Electronics & Petrochemicals"),
    ("440400", "mfg", "大湾区精密制造、航空会展与集成电路设计基地", "GBA Precision Mfg & IC Design"),
    ("370700", "mfg", "工信部先进制造业集群：潍坊动力装备（潍柴总部）", "MIIT Cluster: Weifang Power Equipment"),
    ("710300", "mfg", "台湾精密机械、工具机与光学制造中枢", "Precision Machinery & Optics Hub"),

    # ---- finance (金融中心: 交易所所在地 / 国家与区域金融中心) ----
    ("310000", "finance", "国际金融中心 · 上交所/上期所/中国外汇交易中心", "Int'l Financial Center · SSE & SHFE"),
    ("110000", "finance", "国家金融管理中心 · 央行/北交所与大型金融机构总部", "National Financial Mgmt Center · BSE"),
    ("440300", "finance", "深圳证券交易所 · 创投与跨境金融核心枢纽", "Shenzhen Stock Exchange & VC Hub"),
    ("810000", "finance", "国际金融与离岸人民币中心 · 香港交易所（HKEX）", "Global Financial & Offshore RMB Hub · HKEX"),
    ("440100", "finance", "广州期货交易所 · 粤港澳绿色金融与商贸结算枢纽", "Guangzhou Futures Exchange & GBA Finance"),
    ("330100", "finance", "钱塘江金融港湾 · 金融科技与民营资本重镇", "Fintech & Private Capital Hub"),
    ("510100", "finance", "西部金融中心 · 成渝地区金融机构集聚核心", "Western China Financial Center"),
    ("500000", "finance", "西部陆海新通道跨境金融与结算中心", "Western Corridor Cross-Border Finance Hub"),
    ("120000", "finance", "北方国际航运融资租赁与金融创新运营示范区", "Northern Aviation/Shipping Leasing Hub"),
    ("320100", "finance", "泛长三角区域金融中心 · 省级金融机构总部集聚", "Regional Financial Center (Jiangsu)"),
    ("420100", "finance", "中部区域金融中心 · 全国碳排放权注册登记结算中心", "Central China Finance & National Carbon Registry"),
    ("210200", "finance", "大连商品交易所（DCE）· 东北亚大宗商品定价中心", "Dalian Commodity Exchange (DCE)"),
    ("410100", "finance", "郑州商品交易所（ZCE）· 农产品与能源期货定价中心", "Zhengzhou Commodity Exchange (ZCE)"),
    ("350200", "finance", "两岸区域性金融服务中心 · 金砖创新基地", "Cross-Strait Regional Financial Center"),
    ("820000", "finance", "中葡商贸金融服务平台 · 特色现代金融中心", "China–Lusophone Financial Platform"),
    ("710100", "finance", "台湾证券交易所 · 区域资本与科技投融资中心", "Taiwan Stock Exchange & Capital Hub"),

    # ---- aviation (补充港澳台国际航空门户；内地 41 座千万级由 CAAC 2025 实测自动点亮) ----
    ("810000", "aviation", "香港国际机场（HKG）· 全球领先国际航空客货运门户", "Hong Kong Int'l Airport · Global Cargo & Pax Hub"),
    ("820000", "aviation", "澳门国际机场（MFM）· 粤港澳大湾区航空门户", "Macao Int'l Airport · GBA Gateway"),
    ("710100", "aviation", "台北桃园/松山国际航空枢纽（TPE/TSA）", "Taipei Taoyuan / Songshan Int'l Aviation Hub"),

    # ---- seaport (补充港澳台国际深水港；内地 24 座沿海主港由 MOT 2025 实测自动点亮) ----
    ("810000", "seaport", "香港维多利亚/葵青深水集装箱自由港", "Hong Kong Deepwater Container Free Port"),
    ("710400", "seaport", "高雄港 · 台湾最大深水集装箱与远洋航运枢纽", "Port of Kaohsiung · Taiwan's Largest Seaport"),

    # ---- logistics (补充重要陆港/商贸集散中心；其余由 MOT 2025 内河港与 OSM 高铁站自动点亮) ----
    ("410100", "logistics", "米字形高铁与中欧班列陆港 · 国际航空货运枢纽", "China's Central Rail, Air-Cargo & Land-Port Hub"),
    ("610100", "logistics", "西安国际港务区 · 中欧班列（长安号）核心集结中心", "Xi'an Int'l Trade & China–Europe Rail Hub"),
    ("650100", "logistics", "丝绸之路经济带核心区 · 亚欧陆港国际物流枢纽", "Urumqi Eurasian Land-Port Hub"),
    ("330700", "logistics", "义乌全球小商品贸易与「义新欧」中欧班列枢纽", "Yiwu Global Trade & China–Europe Rail Hub"),
    ("371300", "logistics", "中国物流之都 · 华东商贸批发与公路快运核心枢纽", "Linyi National Wholesale & Road Logistics Capital"),
    ("450100", "logistics", "西部陆海新通道与面向东盟国际商贸物流门户", "ASEAN & Western Land-Sea Corridor Gateway"),

    # ---- energy (国家重点煤炭/油气/稀土/锂电矿业基地；其余由 WRI ≥6GW 自动点亮) ----
    ("150600", "energy", "国家现代能源经济示范区 · 煤炭天然气与风光大基地", "National Coal, Gas & Wind-Solar Base"),
    ("610800", "energy", "陕北国家高端能源化工基地 · 煤炭与特高压外送源头", "Northern Shaanxi Energy & UHVDC Origin"),
    ("140200", "energy", "晋北大型煤炭与风光火储外送基地", "Northern Shanxi Coal & Clean-Power Base"),
    ("650200", "energy", "新疆准噶尔油气与炼化重镇（新中国首个大油田）", "Junggar Basin Oil & Petrochemical Base"),
    ("230600", "energy", "松辽盆地大庆油田 · 中国陆上原油与页岩油核心基地", "Daqing Oilfield National Energy Base"),
    ("150200", "energy", "白云鄂博世界级稀土与绿色钢铁冶炼基地", "Bayan Obo Rare-Earth & Green-Steel Base"),
    ("360700", "energy", "中国离子型中重稀土与钨矿资源核心基地", "Southern China Heavy Rare-Earth & Tungsten Hub"),
    ("510400", "energy", "攀西国家级钒钛磁铁矿综合开发战略基地", "Panzhihua Vanadium–Titanium Strategic Base"),
    ("370500", "energy", "胜利油田与黄河口海上风电能源基地", "Shengli Oilfield & Offshore Wind Base"),
    ("652300", "energy", "准东大型煤炭基地 · ±1100kV 准东—皖南特高压起点", "Zhundong Coal & ±1100kV UHVDC Origin"),
    ("650500", "energy", "哈密国家千万千瓦级风光基地与疆电外送门户", "Hami Multi-GW Wind/Solar & Power Export Hub"),
    ("620900", "energy", "河西走廊千万千瓦级风电光伏新能源基地", "Hexi Corridor Multi-GW Wind & Solar Base"),
    ("513400", "energy", "金沙江/雅砻江国家水风光一体化清洁能源基地", "Jinsha & Yalong River Clean-Energy Base"),

    # ---- tourism (补充重要世界遗产与国家旅游名城；含奇观城市自动点亮) ----
    ("460200", "tourism", "热带滨海国际旅游消费中心 · 亚龙湾/蜈支洲", "Tropical Coastal Tourism Destination"),
    ("530700", "tourism", "UNESCO 世界文化遗产丽江古城 · 玉龙雪山", "UNESCO Old Town of Lijiang & Jade Dragon"),
    ("532900", "tourism", "苍山洱海国家级自然保护区与历史文化名城", "Cangshan–Erhai Scenic & Heritage City"),
    ("533400", "tourism", "三江并流世界自然遗产 · 香格里拉雪域文旅名城", "UNESCO Three Parallel Rivers · Shangri-La"),
    ("370200", "tourism", "海滨历史文化名城 · 崂山风景区", "Coastal Heritage City & Mount Laoshan"),
    ("350200", "tourism", "UNESCO 世界文化遗产鼓浪屿 · 海上花园城市", "UNESCO Kulangsu & Coastal Garden City"),
    ("320100", "tourism", "UNESCO 明孝陵 · 六朝十朝古都文旅名城", "UNESCO Ming Xiaoling & Six-Dynasties Heritage"),
    ("230100", "tourism", "中国冰雪文旅之都 · 中央大街历史文化名城", "China's Ice-and-Snow Cultural Capital"),
    ("820000", "tourism", "UNESCO 澳门历史城区 · 世界旅游休闲中心", "UNESCO Historic Centre of Macao"),
    ("652100", "tourism", "UNESCO 交河/高昌故城 · 丝路坎儿井文化名城", "UNESCO Jiaohe Ruins & Silk Road Oasis"),

    # ---- aerospace (公开民用航天发射/飞机制造/大科学装置重镇；严格零涉密军事数据) ----
    ("110000", "aerospace", "中国航天科技研发核心 · 怀柔综合极端条件等大科学装置", "Civil Aerospace R&D & Huairou Big-Science"),
    ("310000", "aerospace", "国产大飞机 C919 总装与上海光源（SSRF）大科学装置", "C919 Commercial Airliner & Shanghai Synchrotron"),
    ("610100", "aerospace", "中国民用大飞机研发制造与航天液体动力科研中心", "Civil Aviation & Space Propulsion R&D"),
    ("340100", "aerospace", "全超导托卡马克（EAST）与同步辐射国家大科学装置群", "EAST Fusion Reactor & Synchrotron Cluster"),
    ("230100", "aerospace", "哈工大空间环境地面模拟大科学装置与民用直升机基地", "Space-Env Big-Science & Civil Rotorcraft"),
    ("510100", "aerospace", "高海拔宇宙线观测站（LHAASO）科研与航空制造重镇", "Big-Science R&D & Civil Aviation Hub"),
    ("620900", "aerospace", "酒泉卫星发射中心（公开民用载人航天发源地）", "Jiuquan Crewed Spaceport (Public Civil)"),
    ("460100", "aerospace", "海南文昌低纬度滨海商业航天发射港门户", "Gateway to Wenchang Coastal Spaceport"),
    ("513400", "aerospace", "西昌卫星发射中心（公开北斗/探月民用发射场）", "Xichang Civil Satellite Launch Center"),
    ("522700", "aerospace", "500 米口径球面射电望远镜「中国天眼」FAST 所在地", "Home of FAST 500m Radio Telescope"),
    ("120000", "aerospace", "空客 A320 亚洲总装线与长征新一代运载火箭总装基地", "Airbus A320 Final Assembly & Civil Rockets"),
    ("441900", "aerospace", "中国散裂中子源（CSNS）国家重大科技基础设施", "China Spallation Neutron Source (CSNS)"),
    ("440400", "aerospace", "中国航展举办地与 AG600 大型水陆两栖民机基地", "Airshow China & AG600 Amphibious Aircraft"),
    ("210100", "aerospace", "民用航空发动机研发与材料科学重镇", "Civil Aero-Engine & Materials R&D"),
]


def render_seed(manifest: dict, check: bool) -> dict[str, str]:
    cat_rows = [list(row) for row in DISTRICT_CATALOG]
    desig_rows = sorted([list(row) for row in _DESIGNATIONS], key=lambda r: (r[0], r[1]))
    return {
        SEED_CATALOG.name: emit(SEED_CATALOG, csv_bytes(CATALOG_HEADER, cat_rows), check),
        SEED_DESIGNATIONS.name: emit(SEED_DESIGNATIONS, csv_bytes(DESIG_HEADER, desig_rows), check),
    }


def load() -> tuple[pl.DataFrame, pl.DataFrame]:
    cat_df = pl.read_csv(SEED_CATALOG)
    desig_df = pl.read_csv(SEED_DESIGNATIONS, schema_overrides={"city_id": pl.String})
    return cat_df, desig_df


def products(boundary) -> tuple[dict[str, pl.DataFrame], dict]:
    cat_df, desig_df = load()
    by_dist = dict(desig_df.group_by("district_id").len().sort("district_id").iter_rows())
    report = {
        "district_types": cat_df.height,
        "public_designations": desig_df.height,
        "designated_cities": int(desig_df["city_id"].n_unique()),
        "by_district": by_dist,
    }
    return {"district_catalog": cat_df, "city_designations": desig_df}, report


def _match_points_to_cities(
    lons: list[float],
    lats: list[float],
    prov_adcodes: list[str | None],
    names_zh: list[str],
    insets: dict,
    cities: list[dict],
    max_dist_km: float = 160.0,
) -> list[str | None]:
    if not lons:
        return []
    xs, ys = to_albers_km(lons, lats)
    by_prov: dict[str, list[dict]] = {}
    by_short: dict[str, dict] = {}
    for c in cities:
        by_prov.setdefault(c["prov_adcode"], []).append(c)
        by_short[c["short_name"]] = c
    out: list[str | None] = []
    max_d2 = max_dist_km ** 2
    for i in range(len(lons)):
        # 1. Exact city-name prefix match (e.g., "北京/大兴" -> 北京, "成都/天府" -> 成都, "西安/咸阳" -> 西安, "宁波舟山" -> 宁波)
        nm = (names_zh[i] or "").strip()
        prefix = nm.split("/", 1)[0].replace("港", "")
        if prefix in by_short:
            out.append(by_short[prefix]["id"])
            continue
        if prefix == "宁波舟山" and "宁波" in by_short:
            out.append(by_short["宁波"]["id"])
            continue
        if prefix == "北部湾" and "钦州" in by_short:
            out.append(by_short["钦州"]["id"])
            continue
        # 2. Spatial nearest city in same province
        mx, my = map_xy(float(xs[i]), float(ys[i]), 1 if float(lats[i]) < 17.8 else 0, insets)
        pad = prov_adcodes[i] or ""
        pool = by_prov.get(pad) or cities
        best = min(pool, key=lambda c: (c["x"] - mx) ** 2 + (c["y"] - my) ** 2)
        d2 = (best["x"] - mx) ** 2 + (best["y"] - my) ** 2
        out.append(best["id"] if d2 <= max_d2 else None)
    return out


def enrich_cities_p5(
    cities: list[dict],
    desig_df: pl.DataFrame,
    wonders_layer: dict,
    city_wonders: dict[str, list[str]],
    airports_df: pl.DataFrame | None,
    ports_df: pl.DataFrame | None,
    insets: dict,
) -> dict:
    """
    Deterministically attach P5 districts (with transparent basis), wonder IDs,
    and 2025 city-level airport/port aggregates to all 345 cities in-place.
    Returns nation_p5 district statistics.
    """
    # 1. Index archived public designations: (city_id, district_id) -> (basis_zh, basis_en)
    desig_map: dict[tuple[str, str], tuple[str, str]] = {}
    for r in desig_df.iter_rows(named=True):
        desig_map[(r["city_id"], r["district_id"])] = (r["basis_zh"], r["basis_en"])

    # 2. Index wonders by ID for readable reason labels
    wonder_by_id = {w["id"]: w for w in wonders_layer["items"]}

    # 3. Map CAAC 2025 airports to cities
    ap_by_city: dict[str, list[dict]] = {}
    if airports_df is not None and airports_df.height > 0:
        cids = _match_points_to_cities(
            airports_df["lon"].to_list(),
            airports_df["lat"].to_list(),
            airports_df["prov_adcode"].to_list(),
            airports_df["name_zh"].to_list(),
            insets,
            cities,
            max_dist_km=150.0,
        )
        for cid, r in zip(cids, airports_df.iter_rows(named=True)):
            if cid:
                ap_by_city.setdefault(cid, []).append(r)

    # 4. Map MOT 2025 ports to cities
    pt_by_city: dict[str, list[dict]] = {}
    if ports_df is not None and ports_df.height > 0:
        cids = _match_points_to_cities(
            ports_df["lon"].to_list(),
            ports_df["lat"].to_list(),
            ports_df["prov_adcode"].to_list(),
            ports_df["name_zh"].to_list(),
            insets,
            cities,
            max_dist_km=120.0,
        )
        for cid, r in zip(cids, ports_df.iter_rows(named=True)):
            if cid:
                pt_by_city.setdefault(cid, []).append(r)

    # District display priority order
    dist_order = [row[0] for row in DISTRICT_CATALOG]
    district_counts: dict[str, int] = {d: 0 for d in dist_order}
    cities_with_districts = 0

    for c in cities:
        cid = c["id"]
        aps = ap_by_city.get(cid, [])
        pts = pt_by_city.get(cid, [])
        wids = city_wonders.get(cid, [])
        w_objs = [wonder_by_id[w] for w in wids if w in wonder_by_id]

        # Attach 2025 airport & port city summaries (strictly honest: null for non-mainland HK/MO/TW where CAAC/MOT don't cover)
        if c["is_mainland"]:
            ap_pax = sum(int(a["pax_2025"]) for a in aps)
            ap_cgo = round(sum(float(a["cargo_2025_t"]) for a in aps), 1)
            pt_cgo = sum(int(p["cargo_2025_wt"]) for p in pts)
            pt_teu = sum(int(p["teu_2025_w"] or 0) for p in pts)
            c["airports_count"] = len(aps)
            c["airports_pax_2025"] = ap_pax
            c["airports_cargo_2025_t"] = ap_cgo
            c["ports_count"] = len(pts)
            c["ports_cargo_2025_wt"] = pt_cgo
            c["ports_teu_2025_w"] = pt_teu
        else:
            c["airports_count"] = None
            c["airports_pax_2025"] = None
            c["airports_cargo_2025_t"] = None
            c["ports_count"] = None
            c["ports_cargo_2025_wt"] = None
            c["ports_teu_2025_w"] = None

        c["wonders"] = wids

        lit: dict[str, tuple[str, str]] = {}

        # (1) capital
        if c.get("is_capital"):
            lit["capital"] = ("中华人民共和国首都 · 六朝古都", "National Capital & Six-Dynasties Heritage")
        elif c.get("is_historical_capital") and c.get("is_prov_capital"):
            lit["capital"] = ("省级行政中心 · 中国历史古都", "Provincial Capital & Historical Capital")
        elif c.get("is_historical_capital"):
            lit["capital"] = ("中国历史古都", "Historical Capital of China")
        elif c.get("is_prov_capital"):
            if cid in ("310000", "120000", "500000"):
                lit["capital"] = ("中央直辖市", "Direct-Administered Municipality")
            elif cid in ("810000", "820000"):
                lit["capital"] = ("特别行政区", "Special Administrative Region")
            else:
                lit["capital"] = ("省级行政中心（省会/首府）", "Provincial / Regional Capital")

        # (2) tech
        uni_w = [w for w in w_objs if w["category"] == "university"]
        if (cid, "tech") in desig_map:
            bzh, ben = desig_map[(cid, "tech")]
            if uni_w:
                names_zh = "、".join(w["name_zh"] for w in uni_w)
                bzh = f"{bzh} · 高校奇观：{names_zh}"
            lit["tech"] = (bzh, ben)
        elif uni_w:
            names_zh = "、".join(w["name_zh"] for w in uni_w)
            names_en = ", ".join(w["name_en"] for w in uni_w)
            lit["tech"] = (f"驻地顶尖研究型高校奇观：{names_zh}", f"Top Research University: {names_en}")

        # (3) mfg
        if (cid, "mfg") in desig_map:
            lit["mfg"] = desig_map[(cid, "mfg")]

        # (4) finance
        if (cid, "finance") in desig_map:
            lit["finance"] = desig_map[(cid, "finance")]

        # (5) aviation (CAAC 2025 >= 10M pax OR HK/MO/TW gateway)
        ap_pax_total = sum(int(a["pax_2025"]) for a in aps)
        if ap_pax_total >= 10_000_000:
            pax_wan = round(ap_pax_total / 10_000)
            ap_names = "/".join(a["iata"] for a in sorted(aps, key=lambda x: -int(x["pax_2025"]))[:2] if a.get("iata"))
            lit["aviation"] = (
                f"2025 CAAC 千万级航空枢纽（{ap_names} · {pax_wan:,} 万人次）",
                f"2025 CAAC 10M+ Aviation Hub ({ap_names} · {ap_pax_total / 1e6:.1f}M pax)",
            )
        elif (cid, "aviation") in desig_map:
            lit["aviation"] = desig_map[(cid, "aviation")]

        # (6) seaport (MOT 2025 coastal principal port OR HK/Kaohsiung)
        coastal_pts = [p for p in pts if p["kind"] == "coastal"]
        if coastal_pts:
            cgo_yi = sum(int(p["cargo_2025_wt"]) for p in coastal_pts) / 10_000.0
            teu_w = sum(int(p["teu_2025_w"] or 0) for p in coastal_pts)
            p_names = "、".join(p["name_zh"] for p in coastal_pts[:2])
            teu_str = f" · {teu_w:,} 万 TEU" if teu_w > 0 else ""
            lit["seaport"] = (
                f"2025 沿海主港（{p_names} · {cgo_yi:.2f} 亿吨{teu_str}）",
                f"2025 Coastal Principal Port ({cgo_yi:.2f}00M t)",
            )
        elif (cid, "seaport") in desig_map:
            lit["seaport"] = desig_map[(cid, "seaport")]

        # (7) logistics (MOT 2025 inland port >= 5,000 wt OR OSM HSR >= 12 OR national logistics hub)
        inland_pts = [p for p in pts if p["kind"] == "inland"]
        inland_cgo = sum(int(p["cargo_2025_wt"]) for p in inland_pts)
        hsr_n = int(c.get("hsr_stations") or 0)
        if inland_cgo >= 5_000:
            p_names = "、".join(p["name_zh"] for p in inland_pts[:2])
            lit["logistics"] = (
                f"2025 内河主港（{p_names} · {inland_cgo / 10_000:.2f} 亿吨）" + (f" · 高铁站 {hsr_n} 座" if hsr_n >= 4 else ""),
                f"2025 Major Inland River Port ({inland_cgo / 10_000:.2f}00M t)",
            )
        elif (cid, "logistics") in desig_map:
            bzh, ben = desig_map[(cid, "logistics")]
            if hsr_n >= 4:
                bzh = f"{bzh} · 高铁站 {hsr_n} 座"
            lit["logistics"] = (bzh, ben)
        elif hsr_n >= 12:
            lit["logistics"] = (
                f"区域高铁枢纽（OSM 实测 {hsr_n} 座高铁客运站）",
                f"Regional HSR Hub ({hsr_n} OSM HSR stations)",
            )

        # (8) energy (WRI >= 6,000 MW OR archived energy/mineral base)
        pw_mw = float(c.get("power_mw") or 0.0)
        if (cid, "energy") in desig_map:
            bzh, ben = desig_map[(cid, "energy")]
            if pw_mw >= 3000.0:
                bzh = f"{bzh} · WRI 装机 {pw_mw / 1000:.1f} GW"
            lit["energy"] = (bzh, ben)
        elif pw_mw >= 6000.0:
            lit["energy"] = (
                f"电力能源枢纽（WRI 入图装机 {pw_mw / 1000:.2f} GW · {c.get('power_plants', 0)} 座电厂）",
                f"Power Generation Hub ({pw_mw / 1000:.2f} GW WRI mapped)",
            )

        # (9) tourism (hosts Natural/Cultural Wonder OR archived heritage tourism hub)
        tour_w = [w for w in w_objs if w["category"] in ("natural", "cultural")]
        if tour_w:
            names_zh = "、".join(w["name_zh"] for w in tour_w[:2])
            names_en = ", ".join(w["name_en"] for w in tour_w[:2])
            lit["tourism"] = (
                f"境内存有中华奇观：{names_zh}",
                f"Home to Wonder(s): {names_en}",
            )
        elif (cid, "tourism") in desig_map:
            lit["tourism"] = desig_map[(cid, "tourism")]

        # (10) aerospace (hosts Mega-Project Wonder OR archived civil aerospace/big-science hub)
        mega_w = [w for w in w_objs if w["category"] == "megaproject"]
        if (cid, "aerospace") in desig_map:
            bzh, ben = desig_map[(cid, "aerospace")]
            if mega_w:
                names_zh = "、".join(w["name_zh"] for w in mega_w[:2])
                bzh = f"{bzh} · 超级工程：{names_zh}"
            lit["aerospace"] = (bzh, ben)
        elif mega_w:
            names_zh = "、".join(w["name_zh"] for w in mega_w[:2])
            names_en = ", ".join(w["name_en"] for w in mega_w[:2])
            lit["aerospace"] = (
                f"当代超级工程重器：{names_zh}",
                f"Mega-Project Landmark: {names_en}",
            )

        # Emit deterministically ordered districts array
        districts_out = []
        for did in dist_order:
            if did in lit:
                rzh, ren = lit[did]
                districts_out.append({"id": did, "reason_zh": rzh, "reason_en": ren})
                district_counts[did] += 1

        c["districts"] = districts_out
        if districts_out:
            cities_with_districts += 1

    return {
        "district_catalog": [
            {"id": d, "zh": zh, "en": en, "color": col, "rule_zh": rzh, "rule_en": ren, "cities_count": district_counts[d]}
            for (d, zh, en, col, rzh, ren) in DISTRICT_CATALOG
        ],
        "cities_with_districts": cities_with_districts,
        "total_district_tags": sum(district_counts.values()),
    }


CATEGORY = "wonders"
USED_FOR = "10 类城市特色城区（Districts）公开认定底座，结合 2025 机场/港口/电厂/高铁/奇观实测数据驱动 345 城《城市指挥视图》"
LENS_SPECS: list = []
