# P4 浏览器端到端验收记录（点位、高铁网、48 条多模国家大动脉与省资源徽章）

2026-12-02，在无头 Chrome（1440 × 900，WebGL2 SwiftShader，`web/dist` 生产构建）对 P4 全量新增图层与交互进行端到端验证，全部 5 场景通过且 **0 控制台/页面报错**。

## 验收场景与截图

| 场景 | 内容与核验要点 | 结果 | 截图 |
| :--- | :--- | :--- | :--- |
| 1 | **交通与商贸顾问 + 48 条多模大动脉 + 京沪高铁悬停金环高亮**：2025 民航 `15.29亿`、2025 港口 `183.4亿吨`、大动脉图例左对齐避让南海插图 | PASS | [01_corridors_commerce.png](01_corridors_commerce.png) |
| 2 | **CAAC 268 民航机场 + MOT 64 港口 + OSM 855 段高铁线网**：上海浦东 `PVG`、宁波舟山 `14.32亿吨` 可排序检索、41 千万级枢纽与 39 亿吨港金框标记 | PASS | [02_airports_ports_hsr.png](02_airports_ports_hsr.png) |
| 3 | **能源与矿产顾问 + USGS MRDS 1,092 矿点 + 32 省资源徽章**：12 资源组着色菱形点位与各省 Top 3 矿产圆徽（`Fe`/`Cu`/`W`/`RE` 等），图例避让南海插图 | PASS | [03_mines_resource_badges.png](03_mines_resource_badges.png) |
| 4 | **青绿宣纸主题 + 48 大动脉 + 双栏 13 项图层开关**：浅色宣纸底图上 4 模虚线/点划线与中点徽章清晰可读，双栏图层弹窗一屏完整展示全部 13 项且不遮挡南海插图 | PASS | [04_celadon_corridors.png](04_celadon_corridors.png) |
| 5 | **浙江省综合页（2025 民航 + 2025 MOT 港口汇总）**：展示浙江 `81 站 · 9 机场`（`8,993 万人次`）与 `2025 主要港口吞吐 19.30 亿吨（5 港 · 4,772 万 TEU）` | PASS | [05_state_zhejiang_ports.png](05_state_zhejiang_ports.png) |
