# P2 浏览器目检记录（2026-12-01）

> 父级: [P2 口径说明](../../p2_structure_economy.md)

环境：`npm run build` 后 `vite preview`（127.0.0.1:4317），CUA Driver 自启的隔离 Chromium（`browser_prepare`，`allow_launch: true`，`profile: isolated_new`），未连接用户浏览器，结束时 `end_session`。视角经 URL 哈希 `#lens=` 打开。

| 截图 | 检查项 | 结论 |
| --- | --- | --- |
| [aging_65.png](aging_65.png) | 老龄化视角：图例标题旁"省级"徽章、注记"省级口径（七普 2020，国家统计局）"、色带 ≤5.0%—≥18.0%；辽宁、川渝深色，西藏、新疆青色；港澳台灰色"无观测"；坞站分组按钮显示"老龄化" | 通过 |
| [gdp_per_cap_hover_luan.png](gdp_per_cap_hover_luan.png) | 地市人均 GDP：对数色带 ≤¥15,000—≥¥260,000；悬停六安市格显示 ¥43,666，下方"地市级 · 2021"（安徽为 2021 年口径，与种子 `341500,六安市,…,2021,1923.0,43666` 一致）；新疆阿克苏剔除行呈灰色 | 通过 |

发现与遗留：

- 悬停框会盖住右下图例卡的一部分（P1 起就这样，不是 P2 新引入的）。
- 隔离 Chromium 闲置几分钟就退出，绑定失效。R&D、收入、城镇化、学历视角没有单独截图，这些视角的数组与元数据由 `test_p2_lenses.test_frontend_arrays_and_metadata` 逐格核对。
- 只改 URL 哈希不会重新加载页面（App 只在挂载时读一次哈希），目检时先跳到 `about:blank` 再打开。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
