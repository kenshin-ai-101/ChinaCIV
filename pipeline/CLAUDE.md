# pipeline/
> L2 | 父级: /CLAUDE.md

成员清单
src/chinaciv_etl/fetch_all.py: M1 原始数据下载与 SHA-256 清单（data_raw/ 不入库），提供 sha256_file
src/chinaciv_etl/fetch_counties.py: DataV areas_v3 县级子边界抓取
src/chinaciv_etl/build_all.py: 全部前端 JSON 的唯一发布入口，生成格网、视角数组与六份前端 JSON（含 counties.json）；M2、P1、P2、P4、P5 产物与当前格网摘要匹配时，追加 pop_growth、P1/P2 视角、P3 省/市/县汇总、P4 交通大动脉与 P5 60 座奇观及 10 类特色城区
src/chinaciv_etl/p3_export.py: P3 前端骨架数据汇总层，将已核对的 M2/P1/P2 真实指标汇总至 states.json、cities.json、meta.json 与 counties.json（2,847 县），缺测留空、确定性排序
src/chinaciv_etl/build_census7.py: M2 构建入口，2,848 个县级单元（含不设县的 4 个地级市）的县格交叉表、七普人口按 WorldPop 分配、调用 pop_growth 写增速，原子替换 data_products/m2；`--comparability retrocast|strict`
src/chinaciv_etl/pop_growth.py: 六普—七普增速唯一口径源：逐省官方控制、乡镇核平/县公报可比判定、retrocast/strict 口径开关、逐省汇总、交片人数加权格网增速
src/chinaciv_etl/citypopulation.py: City Population 表格唯一解析器，判定 C2010/C2020 列，读 .html 与 gzip 归档件
src/chinaciv_etl/seed_census7.py: 七普种子生成器，从 census7_county/sources 原件逐字节重建 residents_2020.csv：京津公报、各省分县表、县界对齐单元、地市估算核平、逐省对国家统计局表 3-1
src/chinaciv_etl/seed_census6.py: 六普种子生成器，从归档原件逐字节重建 residents_2010.csv，核验县级公报正文与逐省六普/七普官方控制数
src/chinaciv_etl/seed_p1.py: P1 来源登记表 SEEDERS（新增来源只加一行）与种子生成器入口，按来源调用 p1 各模块 render_seed；`--check` 从 data_raw/p1 原件逐字节重建并比对清单哈希
src/chinaciv_etl/build_p1.py: P1 构建入口，核种子哈希后把七个来源聚合到 M1 格网与省，原子替换 data_products/p1；须在 build_all 之前运行；build(registry, root, output) 阶段无关，P2 复用
src/chinaciv_etl/seed_p2.py: P2 来源登记表 SEEDERS 与种子入口，复用 seed_p1.cli，种子根 data_seed/p2；P2 原件全部入库，--check 不依赖网络
src/chinaciv_etl/build_p2.py: P2 构建入口，以 P2 登记表调用 build_p1.build，原子替换 data_products/p2；须在 build_all 之前运行
src/chinaciv_etl/p2/originals.py: P2 原件底座：入库原件哈希核验、首次登记（下载并记 URL/UTC/字节/哈希）；登记前须查 robots.txt，对 Claude 禁止的站点不抓
src/chinaciv_etl/p2/tables.py: 国家统计局年鉴 xls 与公报网页分省表解析，省名写法统一为 adcode
src/chinaciv_etl/p2/provincial.py: 省级口径共用层：省值铺到格（主导省，港澳台留空）、色带域按 31 省分布外扩取整
src/chinaciv_etl/p2/census_structure.py: 七普省级结构（官方年鉴 xls）：老龄化、城镇化、性别比、大专及以上；省人口对 M2 县种子、比率对七普公报逐省全等
src/chinaciv_etl/p2/prefecture_gdp.py: 地市人均 GDP（英文维基固定修订，第三方）：拼音匹配加清单声明、重复值抄录错误剔除、直辖市取年鉴 2022；逐省对同年年鉴省 GDP（2022 年起年鉴只有图片，人工转录并逐行校验三产之和）
src/chinaciv_etl/p2/clean_power.py: 2022 年省统计公报的分类型发电装机与清洁占比（官方），逐省登记覆盖与缺失原因；完整口径不足 20 省，不发布视角，只与 WRI 基线对照
src/chinaciv_etl/p2/provincial_2025.py: 2024—2025 年省级宏观与 R&D 主来源（替代旧 2020 表）：34 省 2025 GDP/人口、31 省 2025 R&D 强度、2024 年鉴核实三产/人均可支配收入/一般公共预算收入与 2025-11-01 全国 1% 人口抽样调查基准；31 省 2025 GDP 经 2025 官方 R&D 公报逐省反算强度核对（最大差 ≤0.005 pp）
src/chinaciv_etl/p2/provincial_economy.py: 历史归档 2020 年省级收入/财政/R&D 解析器（已由 provincial_2025 替代）
src/chinaciv_etl/p1/archive.py: P1 归档底座（load/write_manifest、verify_seed_files 带 root 参数供 P2 复用）：原件登记与下载核验、mtime=0 的确定性 gzip、确定性 CSV、写出或 --check 比对
src/chinaciv_etl/p1/lattice.py: 格网点阵索引：经纬度点立方取整 O(1) 落格、格心邻域计数（可按组去重）、最近点距离、点 → 省（DataV 省面，海上点 60 km 内就近）
src/chinaciv_etl/p1/climate.py: WorldClim 2.1 BIO1/BIO12 中国窗口 int16 种子（原 zip 不入库）；格网采样在 geo_layers.sample_worldclim
src/chinaciv_etl/p1/pm25.py: ACAG V6.GL.02.04 2023 年 PM2.5，原件即种子，格心窗口均值
src/chinaciv_etl/p1/seismic.py: USGS 目录五段原始响应 gzip 入库 → events 种子；格心 50 km 内 M≥4.5 次数
src/chinaciv_etl/p1/typhoon.py: IBTrACS 西北太平洋 CMA 分量种子；热带风暴及以上路径加密后，格心 200 km 内不同台风数
src/chinaciv_etl/p1/rail.py: OSM 年度快照经 GDAL OSM 驱动（osmconf_rail.ini）抽高铁线与车站、pyosmium 读高铁线路关系成员；按 highspeed=yes 线、编组场、线路关系或高铁侧、同名合并逐步筛出 1,570 座高铁站（3 座 OSM 标注缺陷站由清单 station_overrides 声明）并写漏斗计数；格心到最近高铁站直线距离，台湾不在分区内留空
src/chinaciv_etl/p1/power.py: WRI 电厂中国与台湾记录种子、归省、逐省登记装机与清洁占比（P2 基线，不发布）、对国家能源局 2019 分类型核对
src/chinaciv_etl/p1/mines.py: MRDS 中国与台湾记录种子、归省、12 个资源组与逐省计数（P4 省资源徽章底座）
src/chinaciv_etl/p1/publish.py: P1、P2 产物到前端的唯一出口（published 阶段无关，published_p1 为 P1 包装），遍历登记表：各来源自带 LENS_SPECS（口径与色带域）、CATEGORY/USED_FOR、可选 frontend_layer；格网摘要或产物哈希不符即不发布
src/chinaciv_etl/grid/hex_grid.py: China Albers 25 km 六边形格网；其源码参与 grid_input_digest，改动会使全部格网缓存与 M2 产物失效
src/chinaciv_etl/spatial/geo_layers.py: 高程、覆被、WorldPop、WorldClim 采样（window_means 为格心窗口均值唯一实现）与矢量美术层
src/chinaciv_etl/manifest.py、provinces_seed.py: M1 来源清单与省市种子
data_seed/census7_county/: 七普分县种子、来源清单（县界对齐单元、地市核平、未普查县）与 sources/ 原件（京津公报 PDF、国家统计局分省表、郑州公报、28 省 City Population 分县表）
data_seed/census6_county/: 六普基期种子、来源清单、sources/ 原件（北京 XZQH 表、天津六普公报、河北分县与乡镇表、townships_cn/ 各省乡镇表 gzip 归档、17 份县级七普公报、国家统计局六普分省表）
data_seed/p1/: 七个来源各一目录（worldclim、acag_pm25、usgs_eq、ibtracs、osm_rail、wri_power、usgs_mrds），manifest.json 登记原件 URL/日期/许可/哈希与种子哈希
data_seed/p2/: P2 来源目录（nbs_census7_structure、nbs_provincial_2025（2024—2025 官方公报/年鉴原件与 province_macro_2025.csv）、wiki_prefecture_gdp、official_power_capacity_2022，及历史归档 nbs_provincial_2020），originals/ 原样入库原件，manifest.json 登记 URL/UTC/哈希、权威性与种子哈希
data_products/p2/: hex_lenses（省级、地市级视角铺格）与 coverage.json（格网摘要、种子哈希、对官方合计的核对结果、逐省值）
data_products/p1/: hex_lenses（六个格网视角）、power_plants、power_provinces、mines、mine_provinces 与 coverage.json（格网摘要、分布、覆盖率核对）
data_products/m2/: 交叉表、全国格网人口与增速（hex_population）、县级增速表（county_growth）、coverage.json（逐省汇总与全部缺失县原因）
config/sources.yaml: 数据源登记
src/chinaciv_etl/seed_p4.py: P4 来源登记表 SEEDERS（caac_airports、mot_ports、national_corridors）与种子生成器入口，复用 seed_p1.cli
src/chinaciv_etl/build_p4.py: P4 构建与发布入口（build() 生成 data_products/p4/{airports,ports,corridors}.parquet 与 hsr_lines.json；published_p4() 供 build_all 写入 layers.json、meta.json 与 states.json）
src/chinaciv_etl/p4/: P4 交通与基建来源包（caac_airports 2025 268 机场、mot_ports 2025 64 港口几何列解析、national_corridors 48 条多模国家大动脉、infra_layers 简化 OSM 高铁网/MRDS 矿产点位/32 省资源徽章）
data_seed/p4/: P4 三个来源目录（caac_airports、mot_ports、national_corridors），归档 CAAC 2025 Excel、MOT 2025 PDF、OurAirports 中国子集与 manifest.json
data_products/p4/: airports/ports/corridors.parquet、hsr_lines.json 与 coverage.json
src/chinaciv_etl/seed_p5.py: P5 来源登记表 SEEDERS（china_wonders、city_districts）与种子生成器入口，复用 seed_p1.cli
src/chinaciv_etl/build_p5.py: P5 构建与发布入口（build() 生成 data_products/p5/{wonders,district_catalog,city_designations}.parquet 与 coverage.json；published_p5() 供 build_all 写入 layers.json、cities.json 与 meta.json）
src/chinaciv_etl/p5/: P5 中华奇观与特色城区包（wonders 60 座定制纹样奇观 20+15+15+10、districts 10 类城市特色城区公开认定与 2025 机场/港口/电厂/高铁/奇观确定性触发引擎）
data_seed/p5/: P5 两个来源目录（china_wonders、city_districts），归档 manifest.json 与逐字节可重建种子 CSV
data_products/p5/: wonders/district_catalog/city_designations.parquet 与 coverage.json
tests/: test_m1_bundle（格网与前端包）、test_m2_counties（人口分配守恒、七普种子重建、逐省官方控制）、test_m2_growth（增速回算、六普种子重建、口径开关）、test_p1_lenses（P1 种子重建、逐视角回算与暴力核对、地理常识、归省、前端数组）、test_p2_lenses（P2 原件与种子重建、对官方合计核对、省值铺格、前端数组与口径元数据）、test_p3_exports（P3 省市县与全国汇总）、test_p4_infrastructure（P4 机场/港口/大动脉/高铁网/矿产与资源徽章）、test_p5_wonders_districts（P5 60 奇观、10 类特色城区与双枢纽精准归市）

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
