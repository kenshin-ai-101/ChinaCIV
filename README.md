# 《坤舆九州志 · TERRA SINICA》

> **基于中国真实公开地理、普查与经济数据打造的 25 km 等面积《文明》风格中华国情策略沙盘**

## Milestone 1 · 本地学习版

- **地图与统计口径**。主图与南海插图合计覆盖 34 个省级行政区、345 座城市。顶栏默认汇总大陆 31 省市、337 城，可切换至含港澳台的全口径。
- **25 km 等面积六边形**。China Albers 投影采用 25°、47° 双标准纬线与 105° 中央经线，格心距 25 km，完整单格面积约 541.27 km²。此次构建共有 18,361 格，其中 152 格按 0.48 倍显示在南海插图中。插图保留各格的原始经纬度和行政归属。
- **地形与五个数据视角**。NOAA ETOPO 2022、EarthEnv 和 WorldPop 分别提供海拔、地表覆被与人口估算。支持人口密度、海拔、森林、耕地和城镇建设用地五个视角。高程、覆被使用格心附近的栅格窗口，人口估算按省级种子表校准。河湖来自 HydroRIVERS 与 Natural Earth，京杭大运河使用示意折线。

底图取自阿里云 DataV.GeoAtlas（高德开放平台数据）。来源页标注仅供学习交流，图号为 GS(2025)5996号。六边形概化与南海插图重绘后的项目成图，其公开发布授权与审图状态尚待确认。[来源页](https://datav.aliyun.com/portal/school/atlas/atlas_publish)

- **WebGL2 + Canvas2D 双主题引擎**：
  - **墨青鎏金暗夜海图**（`ink_gold`，默认）：深海墨青渐变、无缝手绘水波、沿海三层松石蓝浅海晕光、12 种中国传统矿物色省界内带；
  - **千里江山·青绿宣纸舆图**（`celadon_scroll`，按 `T` 一键切换）：熟宣米黄青白海面、石青石绿矿物山水配色、浓墨暖白描边省名；
  - **中华特色手绘地貌与 3D 城阙**：青藏雪峰、云贵桂喀斯特锥状峰林、黄土高原台塬与西北丹霞、塔克拉玛干沙丘、南方稻田 vs 北方麦田、**北京天安门 + 天坛祈年殿首都 3D 地标**与历代古都城垣细节。
- **中英界面与来源查询**。顶栏可切换语言，《坤舆百科》列出底图出处与各视角的数据源。

## 快速运行

仓库已包含五份前端数据，可直接启动沙盘。需要从原始数据重建时，再运行 ETL。

### 重建数据

```bash
cd pipeline
uv sync
uv run python -m chinaciv_etl.fetch_all
uv run python -m chinaciv_etl.build_all
uv run python -m unittest discover -s tests
```

### 启动前端沙盘

```bash
cd web
npm ci
npm run dev
```

打开浏览器访问 `http://localhost:5175` 即可体验。快捷键：`T` 切换墨青鎏金 / 千里江山青绿双主题，`L` 切换数据视角，`WASD`/方向键平移，`+`/`-` 或双击缩放，`/` 搜索 34 省与 345 城。

构建与浏览器验收记录、两套主题全景及三张地貌局部图见[项目进度](docs/progress.md)。


## M2 · 七普分县人口与县域格网

2020 年 11 月 1 日零时，京津冀 199 个县级单元共有 110,369,339 名常住人口。按六位县级代码和名称匹配 M1 所用的 DataV areas_v3 县界（2021 年 5 月版），再按 WorldPop 权重将各县人口分配到 25 km 格网。[七普种子表](pipeline/data_seed/census7_county/residents_2020.csv) · [来源清单](pipeline/data_seed/census7_county/manifest.json)

[京津冀格网人口表](pipeline/data_products/m2/jingjinji_hex_population.parquet) 每格一行，共 473 格，`hex_id` 对应 M1 的 `world_hex.json` 数组下标。`beijing_residents`、`tianjin_residents`、`hebei_residents` 分列三地分配到该格的人数，`region_residents` 汇总其中有权重的交片。127 格同时与区外县界相交（`touches_outside_region`），这些格子只计入京津冀一侧。省份与格子没有交集时贡献为 0。区域内缺少有效权重的交片数记入 `missing_raster_pieces`，某省或全区域在该格的交片全部缺测时，对应人数留空。

[全国县域格网交叉表](pipeline/data_products/m2/hex_county_crosswalk.parquet) 每行对应一个县与一个格子的交集，支持用 Polars 或 DuckDB 按 `hex_id` 或 `county_code` 查询。

| 字段 | 口径 |
| --- | --- |
| `area_km2` | 县界与完整六边形在 China Albers 投影下的实际交集面积，南海使用原始坐标 |
| `fraction_of_hex`、`fraction_of_county` | 交集面积除以完整六边形面积、完整县界面积 |
| `share_of_mapped_hex`、`share_of_covered_county` | 按格、按县分别在已覆盖交集面积内归一化，组内和为 1 |
| `worldpop_mass`、`county_pop_weight` | 交片内 WorldPop 2020 估算人口及其在本县有效交片中的占比，边缘像元按相交比例计入 |
| `residents_2020_allocated` | 以交片人口权重分配的七普人数，采用最大余数法取整，逐县回加等于种子表人数 |

未接入七普的县保留几何记录，人口字段为 `null`。京津冀有 5 个交片缺少有效人口像元，涉及滨海新区、黄骅市、滦南县和乐亭县。各县总人口按本县有观测的交片分配。原始县界局部重叠，单格原始面积比例之和最高为 1.0179。需要格内相对面积时使用 `share_of_mapped_hex`。[覆盖报告](pipeline/data_products/m2/coverage.json)

### 京津冀十年人口增速（2010—2020）

十年增速 = (七普 − 六普) ÷ 六普，两期都是常住人口，按 2020 年县级区划比较。京津冀合计从 104,404,802 人增至 110,369,339 人，增长 5.71%。其中北京增长 11.63%，天津增长 7.17%，河北增长 3.84%。

六普来源分三类：北京取自行政区划网按 2020 区划回溯的县级表，天津取自天津六普公报，河北取自 City Population 回溯的分县表。原件、SHA-256 和区划对齐说明都在 [`data_seed/census6_county/`](pipeline/data_seed/census6_county/manifest.json)。河北县级回溯数需要先经过核对，满足任一条件即可：乡镇两期小计与县级数完全相同，或当地七普公报给出的两期人数与种子一致。177 个区县可计算增速，覆盖 2020 年常住人口的 89.0%。另有 22 个河北区县因乡镇 2010 数不全或公报范围不同而留空，它们仍计入三地合计。逐县原因见 [增速口径与缺失清单](docs/m2_pop_growth.md)。

[县级增速表](pipeline/data_products/m2/jingjinji_county_growth.parquet) 列出两期人数、`comparison_basis`、`missing_reason` 和 `pop_growth`。格网人口表新增 `pop_growth` 与 `growth_missing_pieces` 两列：格内增速是各县增速按交片七普人数加权的平均值，只要有一个交片缺少增速，该格就留空。前端"十年人口增速"视角只显示完全位于京津冀内的 242 格。

在完成 M1 数据构建后，运行以下命令可重建交叉表与增速，验证逐县人口守恒，并把增速视角发布到前端。

```bash
cd pipeline
uv run python -m chinaciv_etl.fetch_counties
uv run python -m chinaciv_etl.seed_census6 --check   # 从归档原件逐字节重建六普种子
uv run python -m chinaciv_etl.build_census7
uv run python -m chinaciv_etl.build_all              # 读取 M2 产物，写入 pop_growth 视角
uv run python -m unittest discover -s tests
```
