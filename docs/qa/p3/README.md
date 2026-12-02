# P3 前端骨架移植 · 浏览器目检记录（2026-12-01）

> 父级: [docs/progress.md](../../progress.md) · 蓝图: [docs/design_plan.md](../../design_plan.md) · 差距盘点: [docs/gap_survey_vs_usaciv.md](../../gap_survey_vs_usaciv.md)

环境：`npm run build`（`tsc -b && vite build`）产物经本地静态服务器在 `127.0.0.1:4319` 提供，无头 Chrome（Playwright `channel="chrome"` + WebGL2，视口 `1600 × 1000`）加载全部 6 份 JSON（`meta`、`world_hex`、`states`、`cities`、`layers`、`counties`），逐模块截图并校验控制台 **0 报错**。

| 截图 | 检查项 | 结论 |
| --- | --- | --- |
| [01_topbar_popover.png](01_topbar_popover.png) | 顶栏全国总量胶囊与下钻弹窗：点击「金 GDP」展开全国 KPI、三产占比条与省级梯队排行；顶栏单行不溢出 | 通过 |
| [02_advisors_economy.png](02_advisors_economy.png) | 内阁顾问 · 经济与产业：9 位顾问徽章切换栏、双口径切换、2024 GDP 总盘与 2023 三次产业堆叠榜 | 通过 |
| [03_advisors_people.png](03_advisors_people.png) | 内阁顾问 · 人口与迁徙：2,396 可比县 2010—2020 人口加权增速直方图（含全国 +5.8% 参考线）与省级发散条 | 通过 |
| [04_advisors_land.png](04_advisors_land.png) | 内阁顾问 · 国土与山河：三级阶梯海拔直方图（青藏 4000m 标线）、全国地表覆被占比与 34 省小倍图甜甜圈矩阵 | 通过 |
| [05_explorer_counties.png](05_explorer_counties.png) | 全维探索器 · 2,847 县：双轴可切换对数散点图（Canvas 高 DPI 渲染 + 拖拽框选联动地图）、复合筛选器、列选择器、CSV 导出与虚拟滚动全量县表 | 通过 |
| [06_state_panel_guangdong.png](06_state_panel_guangdong.png) | 升级省综合页（广东省）：8 项官方 KPI、2023 三次产业构成、WRI 发电装机结构、EarthEnv 覆被、MRDS 矿产标签与核心城市列表；修复后视角坞严格位于小地图与右侧省卡之间无重叠 | 通过 |
| [07_showdown_celadon.png](07_showdown_celadon.png) | 双城 PK 对决（上海 vs 北京，青绿宣纸日光主题）：6 维实测雷达图与指标擂台；修复后视角坞避让右侧 PK 面板，日光主题顶栏总量与 PK 胜出项对比度清晰 | 通过 |

## 首轮目检发现与当轮修复

1. **右侧抽屉打开时视角坞重叠**：首轮发现 `StatePanel`（430px）和 `ShowdownPanel`（468px）打开时，`LensDock` 仅预留 396px 且未包含 `showdown` 模式，导致左右两端分别压到小地图与右侧抽屉。已按当前模式精确设置 `LensDock` 右偏移与安全最大宽度（`showdown: right-[492px] max-w-[calc(100vw-740px)]`、`state: right-[454px] max-w-[calc(100vw-702px)]`、`city: right-[414px] max-w-[calc(100vw-662px)]`），重拍 `06`、`07` 复检通过。
2. **青绿宣纸日光主题对比度**：首轮发现顶栏 4 项产出胶囊硬编码暗夜浅色字、`ShowdownPanel` 胜出数值及激活标签在宣纸浅底上偏淡。已改用 `theme.css` 双主题语义变量（`--y-food`/`--y-prod`/`--y-science`/`--y-heritage`）与主题感知深色高对比度色值，重拍 `07` 复检通过。
3. **Favicon 404**：为 `web/index.html` 补入内联 SVG 朱印「坤」图标，控制台 0 报错。
4. **全 9 位顾问静默挂载检查**：`council`、`energy`、`economy`、`people`、`prosperity`、`knowledge`、`land`、`mega`、`commerce`、`culture` 全部在无头 Chrome 挂载验证，0 运行时异常。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
