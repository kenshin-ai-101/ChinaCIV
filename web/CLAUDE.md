# web/
> L2 | 父级: /CLAUDE.md

成员清单
src/App.tsx: 应用外壳，加载 public/data 五份 JSON，挂载 WebGL 渲染、拾取、悬停框、视角坞与抽屉，URL 同步视角与选区
src/main.tsx: React 入口
src/types/world.ts: 前端数据契约（meta/world_hex/states/cities/layers），与 pipeline/build_all 的导出字段一一对应；LensMeta 含口径徽章 granularity 与可选 note_zh/note_en、vintage_by_prov
src/features/lenses/lensConfig.ts: 视角分组、色带、口径徽章、色阶换算与格式化的唯一配置源
src/components/LensDock.tsx: 右下角视角坞（每组一个按钮）、40 柱直方图图例（省级/地市级口径徽章与注记）、图层开关、电厂图例
src/components/MapTooltip.tsx: 城市与六边形悬停框，显示当前视角值、口径徽章与逐省年份
src/components/DetailDrawer.tsx、TopBar.tsx、Minimap.tsx、AlmanacModal.tsx: 省/城详情抽屉、顶栏总量与口径切换、小地图、数据源百科
src/engine/: WebGL2 六边形渲染（webgl/HexRenderer）、叠加层（overlay/OverlayRenderer）、地形精灵（sprites/terrainArt）、相机、拓扑、拾取
src/store/useAppStore.ts: Zustand 全局状态（视角、切片、图层、主题、语言、选区）
src/i18n/index.ts: 中英文案与 useL()
public/data/: pipeline build_all 生成的五份 JSON（只读产物，勿手改）

法则: 视角完全由 meta.lenses 驱动，新增视角只需 pipeline 声明 + 色带/坞站图标登记；缺测一律 #55534d「无观测」
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
