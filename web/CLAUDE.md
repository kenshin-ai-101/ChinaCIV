# web/
> L2 | 父级: /CLAUDE.md

成员清单
src/App.tsx: 应用外壳，加载 public/data 六份 JSON（含 counties.json），挂载 WebGL 渲染、拾取、悬停框、视角坞、9 位内阁顾问、全维探索器、双城/双省 PK 与省/城抽屉，URL 同步状态
src/main.tsx: React 入口
src/types/world.ts: 前端数据契约（meta/world_hex/states/cities/layers/counties），与 pipeline/build_all + p3_export 导出字段一一对应
src/features/lenses/lensConfig.ts: 视角分组、色带、口径徽章、色阶换算与格式化的唯一配置源
src/features/advisors/: 9 位中国口径内阁顾问议事厅（AdvisorsPanel、15 类图表原语 AdvisorCharts、views/WealthViews 与 views/PeopleLandViews）
src/features/explorer/CountyExplorerPanel.tsx: 34 省 / 345 城 / 2,847 县全维探索器（虚拟滚动、自定义列、组合筛选、CSV 导出、高 DPI 框选散点联动地图）
src/features/city/StatePanel.tsx、CityCommandPanel.tsx: 34 省综合总览抽屉与 P5 345 城四标签《城市指挥视图》（10 类点亮特色城区及可审计依据、境内存有奇观、2025 港航/高铁/电厂指标与自动同级对标 PK）
src/features/showdown/ShowdownPanel.tsx: 双城 / 双省国力 PK 对决（6 维实测雷达图与指标擂台）
src/components/LensDock.tsx: 右下角视角坞（每组一个按钮）、40 柱直方图图例（省级/地市级口径徽章与注记）、14 项图层开关（含 60 奇观）、大动脉/矿产/电厂图例
src/components/MapTooltip.tsx: 城市、中华奇观、机场、港口、大动脉、矿点与六边形悬停框，显示当前视角值、口径徽章与逐省年份
src/components/TopBar.tsx、TopMetricPopover.tsx: 顶栏总量胶囊与全国产出下钻弹窗、模式入口、模糊搜索、双主题/双语切换
src/components/DetailDrawer.tsx、Minimap.tsx、AlmanacModal.tsx: 旧版城市抽屉保留件、小地图、《坤舆百科》全量数据源审计与奇观/城区公开方法论弹窗、快捷键指南
src/engine/: WebGL2 六边形渲染（webgl/HexRenderer）、叠加层（overlay/OverlayRenderer + overlay/p4Layers + overlay/p5Wonders 绘制 60 座定制纹样中华奇观图章）、地形精灵（sprites/terrainArt）、相机、拓扑、拾取（picking 支持城市/奇观/机场/港口/大动脉/矿点/六角格）
src/store/useAppStore.ts: Zustand 全局状态（视角、切片、图层、主题、语言、选区、顾问、探索器、PK 与双向刷选）
src/i18n/index.ts: 中英文案与 useL()
public/data/: pipeline build_all 生成的六份 JSON（只读产物，勿手改）

法则: 视角完全由 meta.lenses 驱动，新增视角只需 pipeline 声明 + 色带/坞站图标登记；缺测一律 #55534d「无观测」
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
