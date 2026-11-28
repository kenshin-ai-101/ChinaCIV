# 《坤舆九州志》项目进度与 M1 验收记录

2026-11-27，M1 本地学习版工程验收通过。M0 设计已定稿，M2 已启动县级数据管线，M3 尚未启动。面向公众发布的底图授权与成图审核仍待核验。

## 数据构建

通过 Python 3.12 的包入口运行 `chinaciv_etl.fetch_all` 和 `chinaciv_etl.build_all`。下载清单记录了六组来源、45 份本地文件及其 SHA-256。构建从原始数据生成格网、地市交叉表、河湖与五份前端 JSON。格网缓存会随边界文件、种子表或网格代码变化而失效。

| 项目 | 本轮实测 |
| --- | --- |
| China Albers 六边形 | 18,361 格，格心距 25 km |
| 大陆统计口径 | 31 个省级行政区、337 城 |
| 含港澳台统计口径 | 34 个省级行政区、345 城 |
| 南海插图 | 152 个三沙格、7 个地名锚点，三沙市锚格中心 112.399°E、16.841°N |
| 台湾与钓鱼岛 | 台湾城市锚点、钓鱼岛标注及对应主图格均已核对 |
| 地形与数据视角 | 地形底图及人口密度、海拔、森林、耕地、城镇建设用地 5 个视角 |
| 单包大小 | 最大的 `world_hex.json` 为 2.72 MB，五份 JSON 均低于 4.5 MB |

南海插图使用缩放后的显示坐标，地市归属、采样和城市锚点匹配使用原始地理位置。现有高程与覆被裁剪范围南界为 17°N，超出采样窗口的相应视角显示无观测。地图上的格心、行政边界和海岛轮廓经过概化。

## 浏览器验收

TypeScript 类型检查、Vite 生产构建和产物回归检查通过。在 1600 × 1000 的 Chrome 窗口验证了五份数据加载、WebGL2 渲染、两套主题、视角前后切换、双语界面、统计口径、键盘搜索三沙、地图悬停与点击拾取、双击放大和南海插图。平移时连续采集 30 个动画帧，本机帧间隔中位数为 16.6 ms，P95 为 19.4 ms。生产页未捕获运行时异常。运行命令见 [README](../README.md)。

| 画面 | 截图 |
| --- | --- |
| 双主题全景 | [墨青鎏金](screenshots/01_ink_gold_overview.png) · [青绿宣纸](screenshots/02_celadon_overview.png) |
| 数据与交互 | [人口密度](screenshots/03_lens.png) · [双击放大](screenshots/04_zoom_east.png) · [六边形拾取](screenshots/05_hover.png) |
| 局部地貌与城市 | [青藏高原](screenshots/06_qinghai_tibet.png) · [广西喀斯特](screenshots/07_guangxi_karst.png) · [北京地标](screenshots/08_beijing.png) |

## 底图来源与发布状态

全国行政区划文件来自阿里云 DataV.GeoAtlas 的 `areas_v3/bound/100000_full.json`。重新读取该端点得到的 SHA-256 与本地相同，为 `99adfeded5223848bbe37a0a12f8023e11ee12161c7800521c27db42fdeac275`。来源页标注数据来自高德开放平台，更新于 2021 年 5 月，仅供学习交流，署名 © 2026 AutoNavi，图号 GS(2025)5996号。《坤舆百科》已展示出处、原图图号和项目成图的待核验状态。[DataV 来源页](https://datav.aliyun.com/portal/school/atlas/atlas_publish) · [全国边界文件](https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json)

## 后续里程碑

### M2：24 种视角与国家大动脉

首批七普种子数据取自北京、天津统计局公报，含 2020 年 11 月 1 日零时两市全部 32 个区的常住人口。逐行匹配县级代码和名称后，16 个北京区回加为 21,893,095 人，16 个天津区回加为 13,866,009 人。原始 PDF 页码、表名、年份、文件哈希与 CSV 哈希均已记录。[北京公报](https://tjj.beijing.gov.cn/zt/bjsdqcqgrkpc/qrpbjjd/202105/P020210519368891545195.pdf) · [天津公报](https://stats.tj.gov.cn/ztzl_52045/wqhg/rkpchg/zk/html/fu0102.pdf) · [种子来源清单](../pipeline/data_seed/census7_county/manifest.json)

大陆 31 省市的 2,844 个县级单元全部落格，产生 37,186 条有面积的县格交集，关联 18,257 个 M1 格。无下辖县的东莞、中山、儋州、嘉峪关在报告中单列。京津人口按交片内的 WorldPop 权重分配，其余 2,812 个县级单元的人口待补。十年增速、老龄化率、学历和城镇化率也待接入。[县域格网交叉表](../pipeline/data_products/m2/hex_county_crosswalk.parquet) · [覆盖报告](../pipeline/data_products/m2/coverage.json)

**后续工作**

- B 类种子表固化到 `pipeline/data_seed/`（附出处、年份、SHA-256）：七普分县、地市 GDP / 收入 / 房价、R&D、财政
- A 类自动源：VIIRS 夜光、WorldClim 气候、ACAG PM2.5、USGS 地震、IBTrACS 台风、OSM 高铁、WRI/GEM 电厂
- 补齐七普人口种子与县界版本对照，使用现有交叉表把县域比率按交片人口加权到格
- 补齐 24 视角配置 + 直方图切片；40–50 条多模大动脉弧线及悬停浮窗

### M3：内容与玩法
- 60 座定制纹样奇观、10 类城区、337 城《城市指挥视图》
- 9 位内阁顾问面板、2,844 县全维探索器、双城/双省 PK
- 《坤舆百科》数据源全量审计
