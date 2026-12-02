# 坤舆九州志 · TERRA SINICA - 基于真实公开数据的 25 km 等面积中华国情策略沙盘
Python 3.12 + uv + Polars/GeoPandas/rasterio（ETL）→ 紧凑 JSON → React 19 + Vite 6 + WebGL2/Canvas2D + Zustand（前端）

<directory>
pipeline/ - 离线 ETL：抓取、种子固化、格网与县域交叉、P1 直链视角、P2 结构与经济视角、产物发布 (5子目录: src/chinaciv_etl（含 p1/、p2/）, data_seed, data_products, config, tests)
web/ - 沙盘前端，只消费 web/public/data/*.json，见 web/CLAUDE.md (src 子目录: components, engine, features/{lenses,advisors,explorer,city,showdown}, store, i18n, types)
docs/ - 设计定稿、里程碑进度与验收记录、M2/P1/P2 口径说明、对标 UsaCIV 差距盘点 (子目录: screenshots M1 验收截图, qa/{m2,p1,p2,p3} 浏览器目检记录)
</directory>

<config>
pipeline/pyproject.toml - ETL 依赖与 Python 版本锁定（uv.lock 精确版本）
pipeline/config/sources.yaml - 全部数据源登记：出处、年份、许可、覆盖口径
web/package.json - 前端依赖；`npm run build` = tsc -b + vite build
</config>

数据流: fetch_* → data_raw/（不入库）+ data_seed/（入库种子与原件）→ build_census7 → data_products/m2；seed_p1 → data_seed/p1 → build_p1 → data_products/p1；seed_p2 → data_seed/p2 → build_p2 → data_products/p2；三者 → build_all → web/public/data
法则: 极简·稳定·导航·版本精确；产物须两次重建字节一致
