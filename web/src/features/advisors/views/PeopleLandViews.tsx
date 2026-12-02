/**
 * [INPUT]: 依赖 AdvisorCharts、store/useAppStore、types/world、i18n
 * [OUTPUT]: 对外提供 PeopleView（人口与迁徙）、KnowledgeView（科教与创新）、LandView（国土与山河）、MegaView（重器与古都）、CultureView（气候与防灾）
 * [POS]: 9 位内阁顾问中的「人口、科教、山河、重器与防灾」五席；重器与古都 100% 合规（零涉密军事数据），完全基于已入库真实公开数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { useL } from '../../../i18n';
import { WONDER_CATEGORY_COLORS } from '../../../engine/overlay/p5Wonders';
import type { WonderCategory } from '../../../types/world';
import {
  BrushScatter,
  CalloutNote,
  DivergingBarList,
  fmtCount3,
  fmtMw,
  fmtSignedPct,
  fmtYiCny,
  InteractiveHistogram,
  KpiTiles,
  LinkedBarList,
  MapPickerBar,
  SectionTitle,
  Segmented,
  ShareBar,
  SmallMultiplesDonuts,
  SortableTable,
  SourcesFooter,
  SwatchLegend,
  type ScatterPoint,
} from '../AdvisorCharts';
import type { AdvisorViewProps } from './WealthViews';

const LC_KEYS = [
  { key: 'forest', zh: '林地', en: 'Forest', color: '#3E8F5B' },
  { key: 'crop', zh: '耕地', en: 'Cropland', color: '#C2B14E' },
  { key: 'grass', zh: '草原', en: 'Grassland', color: '#8EA85A' },
  { key: 'shrub', zh: '灌丛', en: 'Shrub', color: '#B49A64' },
  { key: 'wetland', zh: '湿地', en: 'Wetland', color: '#458B84' },
  { key: 'developed', zh: '城镇', en: 'Built-Up', color: '#8C8882' },
];

const REGION_COLOR: Record<string, string> = {
  华东: '#3A6FB8',
  华南: '#3E9965',
  华北: '#C84B3E',
  华中: '#D9A73E',
  西南: '#D47436',
  西北: '#8D54B5',
  东北: '#2FA19E',
};

/** 5. 人口与迁徙顾问 (People & Migration) */
export const PeopleView: React.FC<AdvisorViewProps> = ({ meta, states, counties, stateHexMap, statScope, onFlyTo }) => {
  const { locale, isEn, L } = useL();
  const { setBrushed, openState, setLens, activeLensId } = useAppStore();
  const [subTab, setSubTab] = useState<'growth' | 'structure'>('growth');

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const countyRows = counties?.rows ?? [];
  const compCounties = useMemo(() => countyRows.filter((c) => c.growth != null && c.pop20 >= 50_000), [countyRows]);

  const topGainers = useMemo(
    () =>
      [...compCounties]
        .sort((a, b) => (b.growth ?? 0) - (a.growth ?? 0))
        .slice(0, 10)
        .map((c) => ({
          id: c.code,
          label: c.name,
          sublabel: `${c.prov_abbr} · ${fmtCount3(c.pop20, locale)}`,
          value: c.growth!,
          valueText: fmtSignedPct(c.growth),
          hexIds: c.hex_ids,
          x: c.x,
          y: c.y,
        })),
    [compCounties, locale],
  );

  const topLosers = useMemo(
    () =>
      [...compCounties]
        .sort((a, b) => (a.growth ?? 0) - (b.growth ?? 0))
        .slice(0, 10)
        .map((c) => ({
          id: c.code,
          label: c.name,
          sublabel: `${c.prov_abbr} · ${fmtCount3(c.pop20, locale)}`,
          value: c.growth!,
          valueText: fmtSignedPct(c.growth),
          hexIds: c.hex_ids,
          x: c.x,
          y: c.y,
        })),
    [compCounties, locale],
  );

  const histValues = useMemo(
    () =>
      countyRows
        .filter((c) => c.growth != null)
        .map((c) => ({ val: c.growth!, weight: c.pop20, pop: c.pop20, hexIds: c.hex_ids })),
    [countyRows],
  );

  const provGrowth = useMemo(
    () =>
      [...states]
        .filter((s) => s.pop_growth_pct != null)
        .sort((a, b) => (b.pop_growth_pct ?? 0) - (a.pop_growth_pct ?? 0)),
    [states],
  );

  const provAging = useMemo(
    () =>
      [...states]
        .filter((s) => s.aging_65 != null)
        .sort((a, b) => (b.aging_65 ?? 0) - (a.aging_65 ?? 0)),
    [states],
  );

  const countyByCode = useMemo(() => new Map(countyRows.map((c) => [c.code, c])), [countyRows]);

  const sample25 = meta.nation.census_2025_sample;

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('2025 常住人口', '2025 Population'), value: fmtCount3(agg.population, locale), sub: `${agg.provinces} ${L('省', 'prov')}`, color: '#C46A4F' },
          { label: L('十年净增 (2010–20)', '10-Yr Growth'), value: fmtSignedPct(agg.pop_growth_10yr, 2), sub: L('大陆 31 省普查口径', 'Mainland 31 census'), color: '#4FB8B0' },
          {
            label: L('2025 老龄化 (65+)', 'Age 65+ (2025 1%)'),
            value: sample25 ? `${(sample25.age_65p_pct * 100).toFixed(2)}%` : agg.aging_65_pct != null ? `${(agg.aging_65_pct * 100).toFixed(1)}%` : '–',
            sub: sample25 ? `${L('城镇化', 'Urb')} ${(sample25.urbanization_pct * 100).toFixed(2)}%` : agg.urbanization_pct != null ? `${L('城镇化', 'Urb')} ${(agg.urbanization_pct * 100).toFixed(1)}%` : '',
          },
        ]}
      />

      {sample25 && (
        <CalloutNote>
          <b>{L('2025 年全国 1% 人口抽样调查基准（2025-11-01）：', '2025 1% National Population Sample Survey (2025-11-01): ')}</b>
          {L(
            `全国人口 ${(sample25.pop_wan / 10000).toFixed(4)} 亿 · 0–14 岁 ${(sample25.age_0_14_pct * 100).toFixed(2)}% · 65+ 岁 ${(sample25.age_65p_pct * 100).toFixed(2)}%（较七普 13.50% +2.37pp）· 城镇化 ${(sample25.urbanization_pct * 100).toFixed(2)}% · 性别比 ${sample25.sex_ratio.toFixed(2)} · 大学及以上 ${(sample25.college_wan / 10000).toFixed(2)} 亿（${(sample25.college_pct * 100).toFixed(2)}%）。分省结构与县域增速保持七普/六普实测口径。`,
            `National ${(sample25.pop_wan / 10000).toFixed(4)}×10⁸ · Age 0–14 ${(sample25.age_0_14_pct * 100).toFixed(2)}% · Age 65+ ${(sample25.age_65p_pct * 100).toFixed(2)}% (+2.37pp vs 2020) · Urban ${(sample25.urbanization_pct * 100).toFixed(2)}% · Sex ratio ${sample25.sex_ratio.toFixed(2)} · College+ ${(sample25.college_wan / 10000).toFixed(2)}×10⁸ (${(sample25.college_pct * 100).toFixed(2)}%). Provincial & county breakdowns remain 2020/2010 Census.`,
          )}
        </CalloutNote>
      )}

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'density', label: L('人口密度', 'Density') },
          { value: 'pop_growth', label: L('十年增速', '10-Yr Growth') },
          { value: 'aging_65', label: L('老龄化', 'Age 65+') },
          { value: 'sex_ratio', label: L('性别比', 'Sex Ratio') },
        ]}
      />

      <Segmented
        value={subTab}
        onChange={(v) => setSubTab(v as 'growth' | 'structure')}
        options={[
          { value: 'growth', label: L('十年增速与县域极核', '10-Yr Growth Leaders') },
          { value: 'structure', label: L('省级老龄化与城镇化', 'Aging & Urbanization') },
        ]}
      />

      {subTab === 'growth' ? (
        <>
          <SectionTitle title={L('2,396 可比县 2010–2020 人口增速分布（人口加权）', 'County 10-Yr Growth Distribution (Pop-Weighted)')} />
          <InteractiveHistogram
            values={histValues}
            weighted
            domain={[-0.35, 0.45]}
            marker={{ value: 0.0578, label: L('全国 +5.8%', 'Nat +5.8%') }}
            fmt="pct_signed"
            unitLabel={L('县', 'counties')}
            ramp="pop_growth"
            onHoverRange={(hexSet) => setBrushed(hexSet)}
          />

          <SectionTitle title={L('省级十年人口增速发散榜（六普→七普）', 'Provincial 10-Yr Growth (2010–2020)')} />
          <DivergingBarList
            rows={provGrowth.map((s) => ({
              id: s.fips,
              label: isEn ? s.name_en : s.short_name,
              sublabel: fmtCount3(s.pop_2020, locale),
              value: s.pop_growth_pct!,
              valueText: fmtSignedPct(s.pop_growth_pct),
            }))}
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(id) => openState(id)}
          />

          <SectionTitle title={L('县级增长极核 Top 10（≥5 万人，悬停高亮）', 'Fastest-Growing Counties Top 10 (≥50K)')} />
          <DivergingBarList
            rows={topGainers}
            maxAbs={1.0}
            onHover={(code) => {
              const c = code ? countyByCode.get(code) : null;
              setBrushed(c ? new Set(c.hex_ids) : null);
            }}
            onClick={(code) => {
              const c = countyByCode.get(code);
              if (c) onFlyTo(c.x, c.y, 1.4);
            }}
          />

          <SectionTitle title={L('县级收缩最深 Top 10（≥5 万人）', 'Fastest-Shrinking Counties Top 10 (≥50K)')} />
          <DivergingBarList
            rows={topLosers}
            maxAbs={0.5}
            onHover={(code) => {
              const c = code ? countyByCode.get(code) : null;
              setBrushed(c ? new Set(c.hex_ids) : null);
            }}
            onClick={(code) => {
              const c = countyByCode.get(code);
              if (c) onFlyTo(c.x, c.y, 1.4);
            }}
          />
        </>
      ) : (
        <>
          <SectionTitle title={L('七普省级老龄化率（65 岁及以上）排行', 'Provincial Age 65+ Share (2020 Census)')} />
          <LinkedBarList
            rows={provAging.map((s) => ({
              id: s.fips,
              label: isEn ? s.name_en : s.short_name,
              sublabel: s.urbanization != null ? `${L('城镇', 'Urb')} ${(s.urbanization * 100).toFixed(0)}% · ${L('性别比', 'Sex')} ${s.sex_ratio?.toFixed(1) ?? '–'}` : undefined,
              value: s.aging_65!,
              valueText: `${(s.aging_65! * 100).toFixed(2)}%`,
              color: s.aging_65! >= 0.14 ? '#B8623F' : '#3F7F7A',
            }))}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['census7_county', 'nbs_census7_structure', 'worldpop_china']}
        notes={[
          L('大陆 31 省七普常住人口合计 1,409,778,724 人；2,396 县可比增速（含 593 县来源回溯口径，详见 M2 文档），451 县因区划不可比留空。', 'Mainland 31 2020 Census total = 1,409,778,724; 2,396 comparable counties, 451 left null due to boundary changes.'),
        ]}
      />
    </div>
  );
};

/** 6. 科教与创新顾问 (Knowledge & Science) */
export const KnowledgeView: React.FC<AdvisorViewProps> = ({ meta, states, layers, stateHexMap, statScope, onFlyTo }) => {
  const { locale, isEn, L } = useL();
  const { setBrushed, openState, openCity, setLens, activeLensId, setLayer, setHoveredWonder } = useAppStore();

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const valid = useMemo(() => states.filter((s) => s.rd_intensity != null && s.college_pct != null), [states]);
  const uniWonders = useMemo(
    () => (layers?.wonders?.items ?? []).filter((w) => w.category === 'university'),
    [layers],
  );

  const eduTotals = useMemo(() => {
    let college = 0, bachelor = 0, master = 0, doctor = 0;
    for (const s of valid) {
      if (s.edu_breakdown) {
        college += s.edu_breakdown.college;
        bachelor += s.edu_breakdown.bachelor;
        master += s.edu_breakdown.master;
        doctor += s.edu_breakdown.doctor;
      }
    }
    return { college, bachelor, master, doctor };
  }, [valid]);

  const scatterPts = useMemo<ScatterPoint[]>(
    () =>
      valid.map((s) => ({
        id: s.fips,
        label: isEn ? s.name_en : s.short_name,
        x: s.college_pct!,
        y: s.rd_intensity!,
        r: s.rd_yi ?? 10,
        color: REGION_COLOR[s.region_name] ?? '#4A86D6',
        hexIds: stateHexMap.get(s.fips) ?? [],
      })),
    [valid, isEn, stateHexMap],
  );

  const labelSet = useMemo(
    () => new Set(['110000', '310000', '120000', '440000', '320000', '330000', '610000', '420000', '510000']),
    [],
  );

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('2025 R&D 经费', '2025 Total R&D'), value: fmtYiCny(agg.rd_yi, locale), sub: L('31 省公报合计', '31-prov communique'), color: '#4A86D6' },
          {
            label: L('大学及以上 (2025 1%)', 'College+ (2025 1%)'),
            value: meta.nation.census_2025_sample ? fmtCount3(meta.nation.census_2025_sample.college_wan * 1e4, locale) : fmtCount3(agg.college_pop, locale),
            sub: meta.nation.census_2025_sample ? `${(meta.nation.census_2025_sample.college_pct * 100).toFixed(2)}% ${L('全国占比', 'national')}` : agg.college_pct != null ? `${(agg.college_pct * 100).toFixed(1)}% ${L('常住人口', 'of pop')}` : '',
          },
          { label: L('研究生人口 (七普)', 'Master & PhD'), value: fmtCount3(eduTotals.master + eduTotals.doctor, locale), sub: `${L('博士', 'PhD')} ${fmtCount3(eduTotals.doctor, locale)}`, color: '#9A7BC9' },
        ]}
      />

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'rd_intensity', label: L('R&D 强度', 'R&D % GDP') },
          { value: 'college_pct', label: L('大专及以上', 'College+ %') },
        ]}
      />

      <SectionTitle title={L('七普高等教育 4 级构成（大陆 31 省）', 'Higher Education Breakdown (2020 Census)')} />
      <ShareBar
        segments={[
          { key: 'c', label: L('大学专科', 'Junior College'), value: eduTotals.college, color: '#689FAF', valueText: fmtCount3(eduTotals.college, locale) },
          { key: 'b', label: L('大学本科', 'Bachelor'), value: eduTotals.bachelor, color: '#4A86D6', valueText: fmtCount3(eduTotals.bachelor, locale) },
          { key: 'm', label: L('硕士研究生', 'Master'), value: eduTotals.master, color: '#8D54B5', valueText: fmtCount3(eduTotals.master, locale) },
          { key: 'd', label: L('博士研究生', 'Doctorate'), value: eduTotals.doctor, color: '#E8C574', valueText: fmtCount3(eduTotals.doctor, locale) },
        ]}
      />

      <SectionTitle title={L('学历占比 vs R&D 研发强度（气泡 = R&D 经费）', 'College+ Share vs R&D Intensity (Size = R&D Spend)')} />
      <BrushScatter
        points={scatterPts}
        xLabel={L('大专及以上占比 (七普)', 'College+ Share')}
        yLabel={L('R&D 占 GDP 强度 (2025)', 'R&D % of GDP (2025)')}
        xFmt="pct"
        yFmt="pct"
        labelIds={labelSet}
        onHoverPoint={(p) => setBrushed(p?.hexIds ? new Set(p.hexIds) : null)}
        onClickPoint={(p) => openState(p.id)}
      />

      <SectionTitle title={L('2025 省级 R&D 投入强度与经费排行', '2025 Provincial R&D Intensity & Spend')} />
      <LinkedBarList
        rows={[...valid]
          .sort((a, b) => (b.rd_intensity ?? 0) - (a.rd_intensity ?? 0))
          .map((s) => ({
            id: s.fips,
            label: isEn ? s.name_en : s.short_name,
            sublabel: `${fmtYiCny(s.rd_yi, locale)} · ${L('学历', 'Col')} ${(s.college_pct! * 100).toFixed(1)}%`,
            value: s.rd_intensity!,
            valueText: `${(s.rd_intensity! * 100).toFixed(2)}%`,
            color: '#4A86D6',
          }))}
        ranked
        compact
        onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
        onClick={(r) => openState(r.id)}
      />

      {uniWonders.length > 0 && (
        <>
          <SectionTitle
            title={L(`Top ${uniWonders.length} 顶尖研究型高校奇观（每城 ≤ 2 座）`, `Top ${uniWonders.length} Research University Wonders`)}
            right={
              <button
                type="button"
                onClick={() => setLayer('wonders', true)}
                className="text-[10px] px-2 py-0.5 rounded border border-[var(--brass)]/60 bg-[var(--brass-soft)] cursor-pointer"
              >
                {L('点亮奇观', 'Show Wonders')}
              </button>
            }
          />
          <div className="grid grid-cols-2 gap-1.5">
            {uniWonders.map((u) => (
              <button
                key={u.id}
                type="button"
                onMouseEnter={() => setHoveredWonder(u.id)}
                onMouseLeave={() => setHoveredWonder(null)}
                onClick={() => {
                  setLayer('wonders', true);
                  onFlyTo(u.x, u.y, 1.5);
                  if (u.city_id) openCity(u.city_id);
                }}
                className="text-left p-2 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper-subtle)]/65 transition cursor-pointer"
              >
                <div className="text-[11px] font-bold truncate" style={{ color: '#6AA3EF' }}>
                  {isEn ? u.name_en : u.name_zh}
                </div>
                <div className="text-[9.5px] opacity-70 truncate mt-0.5">{isEn ? u.place_en : u.place_zh}</div>
              </button>
            ))}
          </div>
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['nbs_provincial_2025', 'nbs_census7_structure', 'china_wonders']}
        notes={[
          L('R&D 经费与强度取国家统计局《2025 年全国科技经费投入统计公报》附表 2；全国大学及以上人口基准取 2025 年 1% 抽样公报，高等教育 4 级分层取七普年鉴表 1-6；15 座顶尖高校奇观按教育部双一流名录与全口径 34 省（含香港大学）公开收录。', 'R&D from 2025 NBS Communique; national college+ benchmark from 2025 1% Sample Survey, 4-tier degrees from 2020 Census Table 1-6; 15 University Wonders from MOE Double First-Class + HKU.'),
        ]}
      />
    </div>
  );
};

/** 7. 国土与山河顾问 (Land & Terrain) */
export const LandView: React.FC<AdvisorViewProps> = ({ meta, world, states, stateHexMap }) => {
  const { isEn, L } = useL();
  const { setBrushed, openState, setLens, activeLensId } = useAppStore();

  const nationalLC = useMemo(() => {
    const sums: Record<string, number> = { forest: 0, crop: 0, grass: 0, shrub: 0, wetland: 0, developed: 0 };
    let totArea = 0;
    for (const s of states) {
      totArea += s.land_km2;
      for (const k of Object.keys(sums)) {
        sums[k] += (s.land_cover[k] ?? 0) * s.land_km2;
      }
    }
    return { sums, totArea };
  }, [states]);

  const elevHist = useMemo(() => {
    const out: { val: number; hexIds: number[] }[] = [];
    for (let i = 0; i < world.n; i++) {
      if (world.elev[i] != null) out.push({ val: Math.max(0, world.elev[i]), hexIds: [i] });
    }
    return out;
  }, [world]);

  const donutItems = useMemo(
    () =>
      [...states]
        .sort((a, b) => b.land_km2 - a.land_km2)
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          centerText: `${Math.round(s.elev_mean_m)}m`,
          parts: LC_KEYS.map((k) => ({ key: k.key, value: s.land_cover[k.key] ?? 0, color: k.color })),
        })),
    [states, isEn],
  );

  const stepCounts = useMemo(() => {
    let low = 0, mid = 0, high = 0;
    for (let i = 0; i < world.n; i++) {
      const e = world.elev[i];
      if (e >= 3000) high++;
      else if (e >= 1000) mid++;
      else low++;
    }
    return { low, mid, high };
  }, [world]);

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('青藏高寒 ≥3000m', 'Alpine ≥3000m'), value: `${Math.round((stepCounts.high / world.n) * 100)}%`, sub: `${stepCounts.high.toLocaleString()} ${L('格', 'hex')}`, color: '#DCE6EE' },
          { label: L('第二阶梯 1–3km', 'Mid Step 1–3km'), value: `${Math.round((stepCounts.mid / world.n) * 100)}%`, sub: `${stepCounts.mid.toLocaleString()} ${L('格', 'hex')}`, color: '#CCA262' },
          { label: L('东部平原丘陵 <1km', 'Lowland <1km'), value: `${Math.round((stepCounts.low / world.n) * 100)}%`, sub: `${stepCounts.low.toLocaleString()} ${L('格', 'hex')}`, color: '#6E9A3C' },
        ]}
      />

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'elevation', label: L('三级阶梯', 'Elevation') },
          { value: 'forest', label: L('森林', 'Forest') },
          { value: 'cropland', label: L('耕地', 'Cropland') },
          { value: 'precip', label: L('降水', 'Precip') },
        ]}
      />

      <SectionTitle title={L('三级阶梯海拔直方图（18,361 格，悬停高亮）', 'Three-Step Elevation Histogram (18,361 Hexes)')} />
      <InteractiveHistogram
        values={elevHist}
        domain={[0, 5200]}
        marker={{ value: 4000, label: L('青藏 4000m', 'Tibet 4000m') }}
        fmt="m"
        unitLabel={L('格', 'hexes')}
        ramp="elevation"
        onHoverRange={(hexSet) => setBrushed(hexSet)}
      />

      <SectionTitle title={L('全国地表覆被构成（EarthEnv 1km）', 'National Land Cover Composition')} />
      <ShareBar
        segments={LC_KEYS.map((k) => ({
          key: k.key,
          label: isEn ? k.en : k.zh,
          value: nationalLC.sums[k.key] ?? 0,
          color: k.color,
        }))}
      />

      <SectionTitle title={L('34 省土地配方甜甜圈（中心为均海拔，点击打开省卡）', '34-Province Land Cover Recipes (Center = Mean Elev.)')} />
      <SwatchLegend items={LC_KEYS.map((k) => ({ label: isEn ? k.en : k.zh, color: k.color }))} />
      <SmallMultiplesDonuts
        items={donutItems}
        onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
        onClick={(id) => openState(id)}
      />

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['etopo_copernicus_dem', 'earthenv_landcover', 'worldclim']}
        notes={[
          L('高程取 NOAA ETOPO 2022（60 弧秒），地表覆被取 EarthEnv 1 km 12 波段合成产品，均在 25 km 等面积格网逐格采样。', 'Elevation from NOAA ETOPO 2022 (60 arc-sec); land cover from EarthEnv 1 km Consensus dataset sampled per 25 km hex.'),
        ]}
      />
    </div>
  );
};

/** 8. 重器与古都顾问 (Mega-Projects & Historical Capitals — 100% 合规替代军事顾问) */
export const MegaView: React.FC<AdvisorViewProps> = ({ meta, cities, layers, onFlyTo }) => {
  const { locale, isEn, L } = useL();
  const { setBrushed, openCity, setLayer, setHoveredWonder } = useAppStore();

  const topPlants = meta.nation.top_power_plants ?? [];
  const capitals = useMemo(() => cities.filter((c) => c.is_historical_capital || c.is_capital), [cities]);
  const hydroNuclear = useMemo(
    () => topPlants.filter((p) => p.fuel === 'Hydro' || p.fuel === 'Nuclear'),
    [topPlants],
  );
  const megaWonders = useMemo(
    () => (layers?.wonders?.items ?? []).filter((w) => w.category === 'megaproject'),
    [layers],
  );

  return (
    <div className="space-y-4">
      <CalloutNote>
        {L(
          '合规声明：本顾问以 10 座当代民用超级工程与公开航天发射场、30 座超级电站及八大历代古都轴线替代军事板块，100% 公开合规，严禁采集任何涉密军事信息。',
          'Compliance Note: Replaces military views with 100% public civil mega-projects, open spaceports, top hydro/nuclear stations & China’s 8 historical capitals.',
        )}
      </CalloutNote>

      <KpiTiles
        items={[
          { label: L('当代超级工程', 'Civil Mega-Projects'), value: `${megaWonders.length} ${L('座', 'sites')}`, sub: L('航天/大科学/跨海/水电', 'Space/FAST/Bridges/Dams'), color: '#DFA83C' },
          { label: L('历代古都锚点', 'Historical Capitals'), value: `${capitals.length} ${L('城', 'cities')}`, sub: L('京/安/宁/洛/杭/汴/邺/郑', 'Beijing, Xi’an, Nanjing...'), color: '#C96144' },
          { label: L('Top 30 巨型电站', 'Top 30 Mega-Plants'), value: fmtMw(topPlants.reduce((a, b) => a + b.mw, 0)), sub: `${L('含水电/核电', 'Hydro/Nuc')} ${hydroNuclear.length}${L('座', '')}`, color: '#2F7896' },
        ]}
      />

      {megaWonders.length > 0 && (
        <>
          <SectionTitle
            title={L('10 座当代大国重器与民用航天（悬停点亮图章）', '10 Contemporary Civil Mega-Projects & Spaceports')}
            right={
              <button
                type="button"
                onClick={() => setLayer('wonders', true)}
                className="text-[10px] px-2 py-0.5 rounded border border-[var(--brass)]/60 bg-[var(--brass-soft)] cursor-pointer"
              >
                {L('点亮图章', 'Show Layer')}
              </button>
            }
          />
          <div className="space-y-1.5">
            {megaWonders.map((w) => (
              <button
                key={w.id}
                type="button"
                onMouseEnter={() => setHoveredWonder(w.id)}
                onMouseLeave={() => setHoveredWonder(null)}
                onClick={() => {
                  setLayer('wonders', true);
                  onFlyTo(w.x, w.y, 1.5);
                }}
                className="w-full text-left p-2 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper-subtle)]/70 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold">
                  <span style={{ color: 'var(--brass-bright)' }}>✦ {isEn ? w.name_en : w.name_zh}</span>
                  <span className="text-[10px] opacity-65 font-normal shrink-0">{isEn ? w.place_en : w.place_zh}</span>
                </div>
                <div className="text-[10px] font-mono-num opacity-85 mt-0.5">{isEn ? w.spec_en : w.spec_zh}</div>
              </button>
            ))}
          </div>
        </>
      )}

      <SectionTitle title={L('历代古都轴线（点击飞镜俯瞰城郭）', 'Historical Capitals Axis (Click to Fly)')} />
      <div className="grid grid-cols-2 gap-1.5">
        {capitals.map((c) => (
          <button
            key={c.id}
            type="button"
            onMouseEnter={() => setBrushed(new Set(c.hex_ids))}
            onMouseLeave={() => setBrushed(null)}
            onClick={() => {
              openCity(c.id);
              onFlyTo(c.x, c.y, 1.8);
            }}
            className="text-left p-2 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper-subtle)]/65 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11.5px] font-bold">
              <span>{c.is_capital ? '★ ' : ''}{isEn ? c.name_en : c.short_name}</span>
              <span className="text-[10px] opacity-60 font-normal">{c.state_abbr}</span>
            </div>
            <div className="text-[10px] opacity-70 font-mono-num mt-0.5">
              {fmtCount3(c.pop, locale)}{c.gdp_yi_cny != null ? ` · ${fmtYiCny(c.gdp_yi_cny, locale)}` : ''}
            </div>
          </button>
        ))}
      </div>

      <SectionTitle
        title={L('入图最大 30 座超级电站（WRI v1.3 实测）', 'Top 30 Mapped Mega-Power Stations (WRI v1.3)')}
        right={
          <button
            type="button"
            onClick={() => setLayer('powerPlants', true)}
            className="text-[10px] px-2 py-0.5 rounded border border-[var(--brass)]/60 bg-[var(--brass-soft)] cursor-pointer"
          >
            {L('点亮电厂图层', 'Show Layer')}
          </button>
        }
      />
      <SortableTable
        rows={topPlants}
        defaultSort="mw"
        searchPlaceholder={L('搜索三峡 / 溪洛渡 / 大亚湾...', 'Search mega-stations...')}
        searchText={(p) => `${p.name} ${p.fuel_zh} ${p.prov_abbr}`}
        maxHeight={240}
        columns={[
          { key: 'name', label: L('电站名', 'Station'), align: 'l', value: (p) => p.name, render: (p) => <span className="font-medium truncate block max-w-[170px]">{p.name}</span> },
          { key: 'fuel', label: L('类型', 'Fuel'), align: 'l', value: (p) => p.fuel_zh, render: (p) => <span className="opacity-75">{isEn ? p.fuel : p.fuel_zh}</span> },
          { key: 'prov', label: L('省', 'Pr'), align: 'l', value: (p) => p.prov_abbr },
          { key: 'mw', label: L('装机', 'GW'), value: (p) => p.mw, render: (p) => fmtMw(p.mw), barMax: 22500, barColor: 'rgba(47,120,150,0.28)' },
        ]}
        onClick={(p) => {
          setLayer('powerPlants', true);
          onFlyTo(p.x, p.y, 1.8);
        }}
      />

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['china_wonders', 'wri_power']}
        notes={[
          L('10 座当代超级工程含公开民用载人航天发射场（酒泉/文昌）、世界最大射电望远镜 FAST、三峡/白鹤滩水电站、港珠澳大桥、深中通道、大兴机场、青藏铁路唐古拉山口与南水北调丹江口枢纽。', '10 civil mega-projects cover open spaceports (Jiuquan/Wenchang), FAST telescope, Three Gorges/Baihetan dams, HZMB, Shenzhong Link, Daxing Airport, Qinghai–Tibet Railway & Danjiangkou.'),
        ]}
      />
    </div>
  );
};

/** 9. 奇观、文化与防灾顾问 (Wonders, Culture & Hazards) */
export const CultureView: React.FC<AdvisorViewProps> = ({ meta, world, states, layers, stateHexMap, onFlyTo }) => {
  const { isEn, L } = useL();
  const { setBrushed, openState, openCity, setLens, activeLensId, setLayer, setHoveredWonder } = useAppStore();
  const [tab, setTab] = useState<'wonders' | 'pm25' | 'seismic' | 'typhoon'>('wonders');
  const [wonderFilter, setWonderFilter] = useState<'all' | WonderCategory>('all');

  const allWonders = useMemo(() => layers?.wonders?.items ?? [], [layers]);
  const filteredWonders = useMemo(
    () => (wonderFilter === 'all' ? allWonders : allWonders.filter((w) => w.category === wonderFilter)),
    [allWonders, wonderFilter],
  );

  const pm25Hist = useMemo(() => {
    const arr = world.lenses.pm25;
    if (!arr) return [];
    const out: { val: number; weight: number; pop: number; hexIds: number[] }[] = [];
    for (let i = 0; i < world.n; i++) {
      const v = arr[i];
      if (v != null && Number.isFinite(v)) out.push({ val: v, weight: world.pop[i] || 1, pop: world.pop[i] || 0, hexIds: [i] });
    }
    return out;
  }, [world]);

  const overGbPop = useMemo(() => {
    const arr = world.lenses.pm25;
    if (!arr) return 0;
    let over = 0, tot = 0;
    for (let i = 0; i < world.n; i++) {
      const v = arr[i];
      if (v != null && Number.isFinite(v)) {
        tot += world.pop[i] || 0;
        if (v > 35) over += world.pop[i] || 0;
      }
    }
    return tot > 0 ? over / tot : 0;
  }, [world]);

  const pm25Prov = useMemo(
    () =>
      [...states]
        .filter((s) => s.pm25 != null)
        .sort((a, b) => (b.pm25 ?? 0) - (a.pm25 ?? 0))
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          value: s.pm25!,
          valueText: `${s.pm25!.toFixed(1)} µg/m³`,
          color: s.pm25! > 35 ? '#C2593A' : '#6FA58A',
        })),
    [states, isEn],
  );

  const seismicProv = useMemo(
    () =>
      [...states]
        .filter((s) => (s.seismic_max ?? 0) > 0)
        .sort((a, b) => (b.seismic_max ?? 0) - (a.seismic_max ?? 0))
        .slice(0, 18)
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: s.seismic_mean != null ? `${L('格均', 'Avg')} ${s.seismic_mean.toFixed(1)}` : undefined,
          value: s.seismic_max!,
          valueText: `${L('峰值', 'Peak')} ${Math.round(s.seismic_max!)}${L('次', '')}`,
          color: '#DB6D3A',
        })),
    [states, isEn, L],
  );

  const typhoonProv = useMemo(
    () =>
      [...states]
        .filter((s) => (s.typhoon_max ?? 0) > 0)
        .sort((a, b) => (b.typhoon_max ?? 0) - (a.typhoon_max ?? 0))
        .slice(0, 16)
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: s.typhoon_mean != null ? `${L('省均', 'Avg')} ${s.typhoon_mean.toFixed(2)}/${L('年', 'yr')}` : undefined,
          value: s.typhoon_max!,
          valueText: `${s.typhoon_max!.toFixed(2)} ${L('个/年', '/yr')}`,
          color: '#45A2B8',
        })),
    [states, isEn, L],
  );

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('中华奇观总数', 'Chinese Wonders'), value: `${allWonders.length} ${L('座', '')}`, sub: L('20自 · 15文 · 15校 · 10重', '20 Nat·15 Cul·15 Uni·10 Mega'), color: '#DFA83C' },
          { label: L('超国标二级人口', 'Pop > 35 µg/m³'), value: `${(overGbPop * 100).toFixed(1)}%`, sub: L('ACAG 2023 PM2.5', 'ACAG 2023 PM2.5'), color: '#C2593A' },
          { label: L('地震 / 台风极值', 'Seismic / Typhoon'), value: `${seismicProv[0]?.label ?? '–'} · ${typhoonProv[0]?.label ?? '–'}`, sub: L('USGS / CMA 实测', 'USGS / CMA'), color: '#45A2B8' },
        ]}
      />

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'pm25', label: 'PM2.5' },
          { value: 'seismic_risk', label: L('地震频次', 'Seismic') },
          { value: 'typhoon_freq', label: L('台风频次', 'Typhoon') },
          { value: 'temp_mean', label: L('年均气温', 'Temp') },
        ]}
      />

      <Segmented
        value={tab}
        onChange={(v) => setTab(v as 'wonders' | 'pm25' | 'seismic' | 'typhoon')}
        options={[
          { value: 'wonders', label: L(`60 座奇观`, '60 Wonders') },
          { value: 'pm25', label: L('PM2.5', 'PM2.5') },
          { value: 'seismic', label: L('地震带', 'Seismic') },
          { value: 'typhoon', label: L('台风', 'Typhoons') },
        ]}
      />

      {tab === 'wonders' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex flex-wrap gap-1">
              {([
                ['all', `全部 ${allWonders.length}`, `All ${allWonders.length}`, '#D9A73E'],
                ['natural', '自然 20', 'Natural 20', WONDER_CATEGORY_COLORS.natural],
                ['cultural', '人文 15', 'Cultural 15', WONDER_CATEGORY_COLORS.cultural],
                ['university', '高校 15', 'Univ. 15', WONDER_CATEGORY_COLORS.university],
                ['megaproject', '重器 10', 'Mega 10', WONDER_CATEGORY_COLORS.megaproject],
              ] as const).map(([cat, zh, en, col]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWonderFilter(cat)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                    wonderFilter === cat ? 'text-white' : 'border-[var(--border-hairline)] opacity-75 hover:opacity-100'
                  }`}
                  style={wonderFilter === cat ? { background: col, borderColor: col } : undefined}
                >
                  {L(zh, en)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLayer('wonders', true)}
              className="text-[10px] px-2 py-0.5 rounded border border-[var(--brass)]/60 bg-[var(--brass-soft)] cursor-pointer"
            >
              {L('地图显隐', 'Show')}
            </button>
          </div>

          <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
            {filteredWonders.map((w) => (
              <button
                key={w.id}
                type="button"
                onMouseEnter={() => setHoveredWonder(w.id)}
                onMouseLeave={() => setHoveredWonder(null)}
                onClick={() => {
                  setLayer('wonders', true);
                  onFlyTo(w.x, w.y, 1.45);
                  if (w.city_id) openCity(w.city_id);
                }}
                className="w-full text-left p-2.5 rounded-xl border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper-subtle)]/70 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[12px] font-bold flex items-center gap-1.5 truncate">
                    <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: WONDER_CATEGORY_COLORS[w.category] }} />
                    {isEn ? w.name_en : w.name_zh}
                  </span>
                  <span className="text-[10px] opacity-65 shrink-0">{isEn ? w.place_en : w.place_zh}</span>
                </div>
                <div className="text-[10px] font-semibold mt-0.5" style={{ color: 'var(--y-gold)' }}>
                  {isEn ? w.designation_en : w.designation_zh}
                </div>
                <div className="text-[10px] opacity-80 mt-0.5 line-clamp-1">{isEn ? w.spec_en : w.spec_zh}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'pm25' && (
        <>
          <SectionTitle title={L('2023 年均 PM2.5 人口加权分布（虚线为国标 35 µg/m³）', '2023 PM2.5 Pop-Weighted Distribution (GB = 35)')} />
          <InteractiveHistogram
            values={pm25Hist}
            weighted
            domain={[10, 65]}
            marker={{ value: 35, label: 'GB 35' }}
            fmt="dec1"
            unitLabel={L('格', 'hexes')}
            ramp="pm25"
            onHoverRange={(hexSet) => setBrushed(hexSet)}
          />
          <SectionTitle title={L('省级格网年均 PM2.5 排行（含自然沙尘）', 'Provincial Mean PM2.5 (incl. Dust)')} />
          <LinkedBarList
            rows={pm25Prov}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      {tab === 'seismic' && (
        <>
          <SectionTitle title={L('USGS 1920–2025 M≥4.5 地震 50 km 格峰值排行', 'USGS 1920–2025 M4.5+ Peak Hex Counts')} />
          <LinkedBarList
            rows={seismicProv}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      {tab === 'typhoon' && (
        <>
          <SectionTitle title={L('CMA 1950–2025 热带风暴及以上 200 km 影响频次', 'CMA 1950–2025 Typhoon Exposure (/yr)')} />
          <LinkedBarList
            rows={typhoonProv}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['china_wonders', 'acag_pm25', 'usgs_eq', 'ibtracs']}
        notes={[
          L('60 座中华奇观涵盖 20 自然遗产/国家公园、15 人文遗产/关隘、15 顶尖双一流高校（含香港大学）与 10 当代民用超级工程；PM2.5 含自然沙尘；地震计 USGS 百年 M≥4.5 频次；台风取 CMA 76 年季最佳路径。', '60 Chinese Wonders (20 Natural, 15 Cultural, 15 Top Universities incl. HKU, 10 Civil Mega-Projects); PM2.5 includes natural dust; USGS M4.5+ seismic counts; CMA 1950–2025 typhoon tracks.'),
        ]}
      />
    </div>
  );
};
