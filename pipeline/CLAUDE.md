# pipeline/
> L2 | 父级: /CLAUDE.md

成员清单
src/chinaciv_etl/fetch_all.py: M1 原始数据下载与 SHA-256 清单（data_raw/ 不入库），提供 sha256_file
src/chinaciv_etl/fetch_counties.py: DataV areas_v3 县级子边界抓取
src/chinaciv_etl/build_all.py: M1 主构建入口，生成格网、视角数组与五份前端 JSON；若 M2 产物与当前格网摘要匹配，追加 pop_growth 视角
src/chinaciv_etl/build_census7.py: M2 构建入口，县格交叉表、七普人口按 WorldPop 分配、调用 pop_growth 写增速，原子替换 data_products/m2
src/chinaciv_etl/pop_growth.py: 六普—七普增速唯一口径源：总量控制、河北乡镇核平/县公报可比判定、交片人数加权格网增速
src/chinaciv_etl/seed_census6.py: 六普种子生成器，从 data_seed/census6_county/sources 原件逐字节重建 residents_2010.csv 并核验公报正文
src/chinaciv_etl/grid/hex_grid.py: China Albers 25 km 六边形格网；其源码参与 grid_input_digest，改动会使全部格网缓存与 M2 产物失效
src/chinaciv_etl/spatial/geo_layers.py: 高程、覆被、WorldPop 采样与矢量美术层
src/chinaciv_etl/manifest.py、provinces_seed.py: M1 来源清单与省市种子
data_seed/census7_county/: 七普分县种子与来源清单（京津公报、河北 City Population）
data_seed/census6_county/: 六普基期种子、来源清单、sources/ 原件（北京 XZQH 表、天津六普公报、河北分县与 11 张乡镇表、17 份县级七普公报）
data_products/m2/: 交叉表、京津冀格网人口与增速、县级增速表、coverage.json（含 22 个缺失县原因）
config/sources.yaml: 数据源登记
tests/: test_m1_bundle（格网与前端包）、test_m2_counties（人口分配守恒）、test_m2_growth（增速回算与种子重建）

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
