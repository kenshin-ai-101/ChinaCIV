/**
 * [INPUT]: 依赖 AdvisorCharts、store/useAppStore、types/world、i18n
 * [OUTPUT]: 对外提供 EnergyView（能源与矿产）、EconomyView（经济与产业）、ProsperityView（民生与收入）、CommerceView（交通与基建）
 * [POS]: 9 位内阁顾问中的「财富与基建」四席，完全消费已核对的 P1/P2/M2 真实数据并联动主地图高亮与飞镜
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { useL } from '../../../i18n';
import {
  BrushScatter,
  CalloutNote,
  fmtCount3,
  fmtMw,
  fmtYiCny,
  InteractiveHistogram,
  KpiTiles,
  LinkedBarList,
  MapPickerBar,
  SectionTitle,
  Segmented,
  ShareBar,
  SortableTable,
  SourcesFooter,
  StackedBarList,
  SwatchLegend,
  type ScatterPoint,
} from '../AdvisorCharts';
import { formatMetric } from '../../lenses/lensConfig';
import type {
  CityRecord,
  CountiesDataset,
  MapLayersData,
  StateRecord,
  StatScope,
  WorldHexData,
  WorldMeta,
} from '../../../types/world';

export interface AdvisorViewProps {
  meta: WorldMeta;
  world: WorldHexData;
  cities: CityRecord[];
  states: StateRecord[];
  allStates: StateRecord[];
  layers: MapLayersData | null;
  counties: CountiesDataset | null;
  stateHexMap: Map<string, number[]>;
  statScope: StatScope;
  onFlyTo: (x: number, y: number, scale: number) => void;
}

const FUEL_SPEC = [
  { key: 'Coal', zh: '煤电', en: 'Coal', color: '#7c6f64' },
  { key: 'Hydro', zh: '水电', en: 'Hydro', color: '#2f7896' },
  { key: 'Wind', zh: '风电', en: 'Wind', color: '#4fb8b0' },
  { key: 'Solar', zh: '光伏', en: 'Solar', color: '#e8b048' },
  { key: 'Gas', zh: '气电', en: 'Gas', color: '#c97a4a' },
  { key: 'Nuclear', zh: '核电', en: 'Nuclear', color: '#a466c4' },
  { key: 'Oil', zh: '油电', en: 'Oil', color: '#524a46' },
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

/** 1. 能源与矿产顾问 (Energy & Resources) */
export const EnergyView: React.FC<AdvisorViewProps> = ({ meta, states, stateHexMap, statScope }) => {
  const { isEn, L } = useL();
  const { setBrushed, openState, setLayer, layers: toggles } = useAppStore();
  const [mineTab, setMineTab] = useState<'power' | 'mines'>('power');

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const fuels = agg.power_by_fuel ?? [];

  const provPowerRows = useMemo(
    () =>
      [...states]
        .filter((s) => (s.power_total_mw ?? 0) > 0)
        .sort((a, b) => (b.power_total_mw ?? 0) - (a.power_total_mw ?? 0))
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: `${s.power_plants_count ?? 0}${L('座', '')}`,
          total: s.power_total_mw ?? 0,
          totalText: fmtMw(s.power_total_mw),
          parts: s.power_mw_by_fuel ?? {},
        })),
    [states, isEn, L],
  );

  const officialProvRows = useMemo(
    () =>
      states
        .filter((s) => s.official_power_2022)
        .sort((a, b) => (b.official_power_2022?.clean_share ?? 0) - (a.official_power_2022?.clean_share ?? 0)),
    [states],
  );

  const mineGroupTotals = useMemo(() => {
    const acc = new Map<string, number>();
    for (const s of states) {
      for (const [g, cnt] of Object.entries(s.mines_by_group ?? {})) {
        acc.set(g, (acc.get(g) ?? 0) + cnt);
      }
    }
    const palette = ['#C84B3E', '#D47436', '#D9A73E', '#6E9A3C', '#2FA19E', '#3A6FB8', '#8D54B5', '#C85086', '#7c6f64', '#52B2D4', '#86A83A', '#AA5E3A'];
    return [...acc.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([g, cnt], i) => ({
        id: g,
        label: g,
        value: cnt,
        valueText: `${cnt} ${L('处', '')}`,
        color: palette[i % palette.length],
      }));
  }, [states, L]);

  const mineProvRows = useMemo(
    () =>
      [...states]
        .filter((s) => (s.mines_count ?? 0) > 0)
        .sort((a, b) => (b.mines_count ?? 0) - (a.mines_count ?? 0))
        .slice(0, 14)
        .map((s) => {
          const topG = Object.entries(s.mines_by_group ?? {}).sort((a, b) => b[1] - a[1])[0];
          return {
            id: s.fips,
            label: isEn ? s.name_en : s.short_name,
            sublabel: topG ? `${topG[0]} ${topG[1]}` : undefined,
            value: s.mines_count ?? 0,
            valueText: `${s.mines_count} ${L('处', '')}`,
            color: '#D47436',
          };
        }),
    [states, isEn, L],
  );

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('WRI 登记装机', 'WRI Mapped'), value: fmtMw(agg.power_wri_mw), sub: `${(agg.power_wri_plants ?? 0).toLocaleString()} ${L('座电厂', 'plants')}`, color: '#E8B048' },
          { label: L('2022 官方入库', '2022 Official'), value: `${officialProvRows.length} ${L('省', 'prov')}`, sub: L('6 省完整 · 2 省部分', '6 full · 2 partial'), color: '#4FB8B0' },
          { label: L('MRDS 矿产记录', 'MRDS Deposits'), value: `${(agg.mines_count ?? 0).toLocaleString()}`, sub: L('12 资源组', '12 mineral groups'), color: '#D47436' },
        ]}
      />

      <div className="flex items-center justify-between gap-2">
        <Segmented
          value={mineTab}
          onChange={(v) => setMineTab(v as 'power' | 'mines')}
          options={[
            { value: 'power', label: L('电力装机结构', 'Power Grid') },
            { value: 'mines', label: L('MRDS 矿产分布', 'Mineral Groups') },
          ]}
        />
        <button
          type="button"
          onClick={() => setLayer('powerPlants', !toggles.powerPlants)}
          className={`px-2 py-1 rounded-md text-[10.5px] font-semibold border cursor-pointer transition ${
            toggles.powerPlants ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-80'
          }`}
        >
          {toggles.powerPlants ? L('✓ 电厂点位已开启', '✓ Plants Layer On') : L('在地图点亮电厂图层', 'Show Plants on Map')}
        </button>
      </div>

      {mineTab === 'power' ? (
        <>
          <SectionTitle title={L('入图电站主燃料结构（WRI v1.3.0）', 'Mapped Capacity by Fuel (WRI v1.3.0)')} />
          <ShareBar
            segments={fuels.map((f) => ({
              key: f.fuel,
              label: isEn ? f.en : f.zh,
              value: f.mw,
              color: f.color,
              valueText: fmtMw(f.mw),
            }))}
          />

          <SectionTitle title={L('省级装机堆叠排行（悬停高亮省份）', 'Provincial Capacity Stack (Hover to Highlight)')} />
          <StackedBarList
            rows={provPowerRows.slice(0, 16)}
            keys={FUEL_SPEC.map((f) => ({ key: f.key, label: isEn ? f.en : f.zh, color: f.color }))}
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(id) => openState(id)}
          />

          {officialProvRows.length > 0 && (
            <>
              <SectionTitle title={L('2022 省统计公报官方装机 vs WRI 对照（8 省）', '2022 Official Communique vs WRI (8 Prov.)')} />
              <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden text-[10.5px]">
                <table className="w-full border-collapse">
                  <thead className="bg-[var(--surface-paper-subtle)] border-b border-[var(--border-hairline)]">
                    <tr>
                      <th className="py-1.5 px-2 text-left">{L('省', 'Prov')}</th>
                      <th className="py-1.5 px-2 text-right">{L('2022 总装机', '2022 GW')}</th>
                      <th className="py-1.5 px-2 text-right">{L('官方清洁%', 'Official %')}</th>
                      <th className="py-1.5 px-2 text-right">{L('WRI 登记', 'WRI GW')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {officialProvRows.map((s) => (
                      <tr
                        key={s.fips}
                        onMouseEnter={() => setBrushed(new Set(stateHexMap.get(s.fips) ?? []))}
                        onMouseLeave={() => setBrushed(null)}
                        onClick={() => openState(s.fips)}
                        className="border-b border-white/[0.04] hover:bg-[var(--surface-paper-hover)] cursor-pointer"
                      >
                        <td className="py-1 px-2 font-medium">{isEn ? s.name_en : s.short_name}</td>
                        <td className="py-1 px-2 text-right font-mono-num">
                          {s.official_power_2022?.total_mw != null ? `${(s.official_power_2022.total_mw / 1000).toFixed(1)}` : '–'}
                        </td>
                        <td className="py-1 px-2 text-right font-mono-num text-emerald-400 font-bold">
                          {s.official_power_2022?.clean_share != null ? `${(s.official_power_2022.clean_share * 100).toFixed(1)}%` : '–'}
                        </td>
                        <td className="py-1 px-2 text-right font-mono-num opacity-70">{((s.power_total_mw ?? 0) / 1000).toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['mines', L('地图：1,092 矿产点位', 'Map: 1,092 Mines')],
              ['resourceBadges', L('地图：省级矿产资源徽章', 'Map: Prov. Resource Badges')],
            ] as const).map(([key, lbl]) => {
              const on = toggles[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLayer(key, !on)}
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border cursor-pointer transition ${
                    on ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-80 hover:opacity-100'
                  }`}
                  style={on ? { color: 'var(--brass-bright)' } : undefined}
                >
                  {on ? '✓ ' : '+ '}{lbl}
                </button>
              );
            })}
          </div>
          <SectionTitle title={L('USGS MRDS 12 大矿产资源组', 'USGS MRDS 12 Mineral Groups')} />
          <LinkedBarList rows={mineGroupTotals} compact />
          <SectionTitle title={L('矿产记录最多省份（省级资源徽章底座）', 'Top Provinces by MRDS Records')} />
          <LinkedBarList
            rows={mineProvRows}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['wri_power', 'usgs_mrds', 'official_power_capacity_2022']}
        notes={[
          L('WRI v1.3.0 于 2021 年停更，风光装机仅覆盖国家能源局 2019 年官方统计的 24%–27%，故不作省级清洁能源地图视角发布。', 'WRI v1.3.0 ceased updates in 2021 (~24–27% of official NEA wind/solar); provincial clean-share lens remains unpublished.'),
          L('USGS MRDS 停更于 2011 年，记录稀疏，仅代表历史收录矿点，不代表当前储量或产量。', 'USGS MRDS ceased updates in 2011; counts reflect cataloged deposits, not current reserves or production.'),
        ]}
      />
    </div>
  );
};

/** 2. 经济与产业顾问 (Economy & Industry) */
export const EconomyView: React.FC<AdvisorViewProps> = ({ meta, states, cities, stateHexMap, statScope, onFlyTo }) => {
  const { locale, isEn, L } = useL();
  const { setBrushed, openState, openCity, setLens, activeLensId } = useAppStore();
  const [tab, setTab] = useState<'provinces' | 'cities' | 'fiscal'>('provinces');

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;

  const provRows = useMemo(
    () =>
      [...states]
        .sort((a, b) => b.gdp_yi_cny - a.gdp_yi_cny)
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: `${L('人均', '/c')} ¥${(s.gdp_per_cap_cny / 1e4).toFixed(1)}${L('万', '0K')}`,
          total: s.gdp_yi_cny,
          totalText: fmtYiCny(s.gdp_yi_cny, locale),
          parts: {
            primary: s.primary_yi ?? 0,
            secondary: s.secondary_yi ?? 0,
            tertiary: s.tertiary_yi ?? (s.is_mainland ? 0 : s.gdp_yi_cny),
          },
        })),
    [states, isEn, locale, L],
  );

  const cityPoints = useMemo<ScatterPoint[]>(
    () =>
      cities
        .filter((c) => c.gdp_per_cap_cny != null && c.pop > 0)
        .map((c) => {
          const st = states.find((s) => s.fips === c.prov_adcode);
          return {
            id: c.id,
            label: isEn ? c.name_en : c.short_name,
            sub: `${c.state_abbr}${c.gdp_year ? ` · ${c.gdp_year}` : ''}`,
            x: c.pop,
            y: c.gdp_per_cap_cny!,
            r: Math.max(10, c.gdp_yi_cny ?? 10),
            color: REGION_COLOR[st?.region_name ?? ''] ?? '#C9A43A',
            hexIds: c.hex_ids,
            fly: [c.x, c.y],
          };
        }),
    [cities, states, isEn],
  );

  const topCityLabels = useMemo(
    () => new Set([...cities].sort((a, b) => (b.gdp_yi_cny ?? 0) - (a.gdp_yi_cny ?? 0)).slice(0, 10).map((c) => c.id)),
    [cities],
  );

  const fiscalRows = useMemo(
    () =>
      [...states]
        .filter((s) => s.fiscal_per_cap != null)
        .sort((a, b) => (b.fiscal_per_cap ?? 0) - (a.fiscal_per_cap ?? 0))
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: s.fiscal_yi != null ? fmtYiCny(s.fiscal_yi, locale) : undefined,
          value: s.fiscal_per_cap!,
          valueText: `¥${s.fiscal_per_cap!.toLocaleString()}`,
          color: '#3E9965',
        })),
    [states, isEn, locale],
  );

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('2025 GDP 总盘', '2025 Nominal GDP'), value: fmtYiCny(agg.gdp_yi_cny, locale), sub: `${L('人均', '/c')} ¥${Math.round(agg.gdp_per_cap_cny).toLocaleString()}`, color: 'var(--y-gold)' },
          { label: L('2024 三产构成', '2024 3-Sector'), value: agg.secondary_yi && agg.tertiary_yi ? `${Math.round((agg.secondary_yi / ((agg.primary_yi ?? 0) + agg.secondary_yi + agg.tertiary_yi)) * 100)}% 二产` : '–', sub: L('大陆 31 省年鉴', 'Mainland 31 yearbook') },
          { label: L('2024 地方财政', '2024 Local Fiscal'), value: fmtYiCny(agg.fiscal_yi, locale), sub: L('一般公共预算收入', 'General public budget'), color: '#3E9965' },
        ]}
      />

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'gdp_per_cap', label: L('地市人均 GDP', 'City GDP/c') },
          { value: 'fiscal_per_cap', label: L('省级人均财政', 'Fiscal/c') },
          { value: 'builtup', label: L('城镇建成', 'Built-Up') },
        ]}
      />

      <Segmented
        value={tab}
        onChange={(v) => setTab(v as 'provinces' | 'cities' | 'fiscal')}
        options={[
          { value: 'provinces', label: L('省级 GDP 与三产', 'Provinces & Sectors') },
          { value: 'cities', label: L('336 地市散点与榜', 'Cities GDP Scatter') },
          { value: 'fiscal', label: L('省级财政财力', 'Fiscal Revenue') },
        ]}
      />

      {tab === 'provinces' && (
        <>
          <SectionTitle title={L('2024 全国三次产业增加值构成（大陆 31 省）', '2024 Three-Sector Composition (Mainland 31)')} />
          <ShareBar
            segments={[
              { key: 'p', label: L('一产 · 粮', 'Primary'), value: agg.primary_yi ?? 0, color: '#6E9A3C', valueText: fmtYiCny(agg.primary_yi, locale) },
              { key: 's', label: L('二产 · 产', 'Secondary'), value: agg.secondary_yi ?? 0, color: '#D98A2B', valueText: fmtYiCny(agg.secondary_yi, locale) },
              { key: 't', label: L('三产 · 服', 'Tertiary'), value: agg.tertiary_yi ?? 0, color: '#3A6FB8', valueText: fmtYiCny(agg.tertiary_yi, locale) },
            ]}
          />
          <SectionTitle title={L('省级 2025 GDP 梯队（按 2024 三产着色）', 'Provincial 2025 GDP Ladder')} />
          <StackedBarList
            rows={provRows}
            keys={[
              { key: 'primary', label: L('一产', 'Primary'), color: '#6E9A3C' },
              { key: 'secondary', label: L('二产', 'Secondary'), color: '#D98A2B' },
              { key: 'tertiary', label: L('三产 / 港澳台总盘', 'Tertiary / SAR-TW'), color: '#3A6FB8' },
            ]}
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(id) => openState(id)}
          />
        </>
      )}

      {tab === 'cities' && (
        <>
          <SectionTitle title={L('地市常住人口 vs 人均 GDP（气泡大小 = 总 GDP）', 'City Pop vs GDP/cap (Bubble = Total GDP)')} />
          <BrushScatter
            points={cityPoints}
            xLabel={L('常住人口', 'Population')}
            yLabel={L('人均 GDP', 'GDP per Capita')}
            xFmt="int"
            yFmt="cny"
            logX
            logY
            labelIds={topCityLabels}
            onHoverPoint={(p) => setBrushed(p?.hexIds ? new Set(p.hexIds) : null)}
            onClickPoint={(p) => {
              openCity(p.id);
              if (p.fly) onFlyTo(p.fly[0], p.fly[1], 1.2);
            }}
          />
          <SwatchLegend items={Object.entries(REGION_COLOR).map(([k, color]) => ({ label: k, color }))} />
          <SortableTable
            rows={cities.filter((c) => c.gdp_yi_cny != null)}
            defaultSort="gdp"
            searchPlaceholder={L('搜索 336 座地级市...', 'Search cities...')}
            searchText={(c) => `${c.name} ${c.name_en} ${c.state_abbr}`}
            columns={[
              { key: 'name', label: L('城市', 'City'), align: 'l', value: (c) => c.short_name, render: (c) => <span className="font-medium">{isEn ? c.name_en : c.short_name} <span className="opacity-50 text-[10px]">{c.state_abbr}</span></span> },
              { key: 'gdp', label: L('GDP', 'GDP'), value: (c) => c.gdp_yi_cny, render: (c) => fmtYiCny(c.gdp_yi_cny, locale), barMax: 54000, barColor: 'rgba(201,164,58,0.22)' },
              { key: 'pc', label: L('人均', '/Cap'), value: (c) => c.gdp_per_cap_cny, render: (c) => (c.gdp_per_cap_cny ? `¥${(c.gdp_per_cap_cny / 1e4).toFixed(1)}万` : '–') },
              { key: 'yr', label: L('年', 'Yr'), value: (c) => c.gdp_year, render: (c) => <span className="opacity-65">{c.gdp_year ?? '–'}</span> },
            ]}
            onHover={(c) => setBrushed(c ? new Set(c.hex_ids) : null)}
            onClick={(c) => openCity(c.id)}
          />
        </>
      )}

      {tab === 'fiscal' && (
        <>
          <SectionTitle title={L('2024 省级人均一般公共预算收入排行', '2024 Provincial Fiscal Revenue per Capita')} />
          <LinkedBarList
            rows={fiscalRows}
            ranked
            compact
            onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
            onClick={(r) => openState(r.id)}
          />
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['wiki_prefecture_gdp', 'nbs_provincial_2025']}
        notes={[
          L('省级 2025 GDP 为官方公报现价（31 省经 2025 官方 R&D 公报逐省核对，最大差 ≤0.005 个百分点）；三产增加值与地方财政取《中国统计年鉴—2025》（2024 核实数）；地市人均 GDP 各省 2021–2023 年份不一，阿克苏留空。', 'Provincial 2025 GDP verified vs NBS 2025 R&D communique; 3-sector & fiscal from Yearbook 2025 (2024); city GDP spans 2021–2023 (Aksu excluded).'),
        ]}
      />
    </div>
  );
};

/** 3. 民生与收入顾问 (Prosperity & Living) */
export const ProsperityView: React.FC<AdvisorViewProps> = ({ meta, states, stateHexMap, statScope }) => {
  const { isEn, locale, L } = useL();
  const { setBrushed, openState, setLens, activeLensId } = useAppStore();
  const [xAxis, setXAxis] = useState<'gdp_pc' | 'urban'>('gdp_pc');

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const mainland = useMemo(() => states.filter((s) => s.income_cny != null), [states]);
  const sortedIncome = useMemo(() => [...mainland].sort((a, b) => (b.income_cny ?? 0) - (a.income_cny ?? 0)), [mainland]);

  const scatterPts = useMemo<ScatterPoint[]>(
    () =>
      mainland.map((s) => ({
        id: s.fips,
        label: isEn ? s.name_en : s.short_name,
        x: xAxis === 'gdp_pc' ? s.gdp_per_cap_cny : (s.urbanization ?? 0),
        y: s.income_cny!,
        r: s.pop,
        color: REGION_COLOR[s.region_name] ?? '#3F9C82',
        hexIds: stateHexMap.get(s.fips) ?? [],
      })),
    [mainland, xAxis, isEn, stateHexMap],
  );

  const labelSet = useMemo(
    () => new Set(['110000', '310000', '330000', '320000', '440000', '150000', '510000', '620000', '540000']),
    [],
  );

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          { label: L('人口加权可支配收入', 'Pop-Weighted Income'), value: agg.income_weighted_cny ? `¥${agg.income_weighted_cny.toLocaleString()}` : '–', sub: L('2024 大陆 31 省', '2024 Mainland 31'), color: '#E3C15C' },
          { label: L('最高省市', 'Highest'), value: sortedIncome[0] ? `¥${sortedIncome[0].income_cny!.toLocaleString()}` : '–', sub: sortedIncome[0] ? (isEn ? sortedIncome[0].name_en : sortedIncome[0].short_name) : '' },
          { label: L('最低省区', 'Lowest'), value: sortedIncome.at(-1) ? `¥${sortedIncome.at(-1)!.income_cny!.toLocaleString()}` : '–', sub: sortedIncome.at(-1) ? (isEn ? sortedIncome.at(-1)!.name_en : sortedIncome.at(-1)!.short_name) : '' },
        ]}
      />

      <MapPickerBar
        value={activeLensId ?? ''}
        onChange={(v) => setLens(v === activeLensId ? null : v)}
        options={[
          { value: 'income', label: L('人均可支配收入', 'Income') },
          { value: 'urbanization', label: L('城镇化率', 'Urbanization') },
          { value: 'fiscal_per_cap', label: L('人均财政', 'Fiscal/c') },
        ]}
      />

      <SectionTitle
        title={L('居民收入驱动散点（31 省，气泡 = 人口）', 'Income Drivers (31 Provinces)')}
        right={
          <Segmented
            value={xAxis}
            onChange={(v) => setXAxis(v as 'gdp_pc' | 'urban')}
            options={[
              { value: 'gdp_pc', label: L('vs 人均 GDP', 'vs GDP/c') },
              { value: 'urban', label: L('vs 城镇化', 'vs Urban%') },
            ]}
          />
        }
      />

      <BrushScatter
        points={scatterPts}
        xLabel={xAxis === 'gdp_pc' ? L('2025 人均 GDP', '2025 GDP/cap') : L('七普城镇化率', 'Urbanization')}
        yLabel={L('2024 人均可支配收入', '2024 Disposable Income')}
        xFmt={xAxis === 'gdp_pc' ? 'cny' : 'pct'}
        yFmt="cny"
        labelIds={labelSet}
        onHoverPoint={(p) => setBrushed(p?.hexIds ? new Set(p.hexIds) : null)}
        onClickPoint={(p) => openState(p.id)}
      />

      <SectionTitle title={L('2024 省级全体居民人均可支配收入榜', '2024 Disposable Income by Province')} />
      <LinkedBarList
        rows={sortedIncome.map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: s.urbanization != null ? `${L('城镇', 'Urb')} ${(s.urbanization * 100).toFixed(0)}%` : undefined,
          value: s.income_cny!,
          valueText: formatMetric(s.income_cny, 'cny', locale),
          color: '#3F9C82',
        }))}
        ranked
        compact
        onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
        onClick={(r) => openState(r.id)}
      />

      <CalloutNote>
        {L(
          '说明：省级全体居民人均可支配收入与一般公共预算收入已升级至 2024 年官方年鉴核实数（2025 年全国人均可支配收入为 ¥43,377）；地市住宅均价与房价收入比暂缺公开权威直链种子，按真实性纪律严格留白。',
          'Note: Provincial disposable income & fiscal revenues upgraded to 2024 verified NBS Yearbook figures (2025 national income = ¥43,377). City home prices remain unpopulated until an authoritative public seed is archived.',
        )}
      </CalloutNote>

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['nbs_provincial_2025', 'nbs_census7_structure']}
        notes={[
          L('全体居民人均可支配收入取《中国统计年鉴—2025》表 6-18（2024 年，大陆 31 省）。', 'Disposable income from China Statistical Yearbook 2025 Table 6-18 (2024, Mainland 31).'),
        ]}
      />
    </div>
  );
};

/** 4. 交通与商贸顾问 (Commerce & Corridors — P4 Full) */
export const CommerceView: React.FC<AdvisorViewProps> = ({ meta, world, states, cities, layers, stateHexMap, statScope, onFlyTo }) => {
  const { locale, isEn, L } = useL();
  const {
    setBrushed, openState, openCity, setLens, activeLensId,
    layers: mapLayers, toggleLayer, setLayer, hoveredCorridorId, setHoveredCorridor,
  } = useAppStore();
  const [section, setSection] = useState<'corridors' | 'airports' | 'ports' | 'hsr'>('corridors');
  const [corrFilter, setCorrFilter] = useState<'all' | 'hsr' | 'air' | 'maritime' | 'energy'>('all');
  const [portKind, setPortKind] = useState<'all' | 'coastal' | 'inland'>('all');
  const [hsrSub, setHsrSub] = useState<'provinces' | 'cities'>('provinces');

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const p4 = meta.nation.p4;
  const hsrLens = world.lenses.hsr_access;
  const stateAbbrByFips = useMemo(() => new Map(states.map((s) => [s.fips, s.abbr])), [states]);

  const hexHistValues = useMemo(() => {
    if (!hsrLens) return [];
    const out: { val: number; weight: number; hexIds: number[]; pop: number }[] = [];
    for (let i = 0; i < world.n; i++) {
      const v = hsrLens[i];
      if (v != null && Number.isFinite(v) && v > 0) {
        out.push({ val: v, weight: world.pop[i] || 1, hexIds: [i], pop: world.pop[i] || 0 });
      }
    }
    return out;
  }, [hsrLens, world]);

  const provRows = useMemo(
    () =>
      [...states]
        .filter((s) => s.hsr_stations != null)
        .sort((a, b) => (b.hsr_stations ?? 0) - (a.hsr_stations ?? 0))
        .map((s) => ({
          id: s.fips,
          label: isEn ? s.name_en : s.short_name,
          sublabel: s.hsr_km_median != null ? `${L('格中位', 'Med')} ${s.hsr_km_median.toFixed(0)} km` : undefined,
          value: s.hsr_stations!,
          valueText: `${s.hsr_stations} ${L('座', '')}`,
          color: '#2FA4B8',
        })),
    [states, isEn, L],
  );

  const cityRows = useMemo(
    () =>
      [...cities]
        .filter((c) => c.hsr_stations != null && c.hsr_stations > 0)
        .sort((a, b) => (b.hsr_stations ?? 0) - (a.hsr_stations ?? 0)),
    [cities],
  );

  const corridorItems = useMemo(() => {
    const all = layers?.corridors?.items ?? [];
    return corrFilter === 'all' ? all : all.filter((c) => c.mode === corrFilter);
  }, [layers, corrFilter]);

  const airportRows = useMemo(
    () =>
      (layers?.airports?.pts ?? []).map((pt) => ({
        id: `${pt[7]}_${pt[6]}`,
        x: pt[0],
        y: pt[1],
        pax: pt[2],
        cargo: pt[3],
        mov: pt[4],
        rank: pt[5],
        name: pt[6],
        iata: pt[7],
        prov: pt[8],
        abbr: stateAbbrByFips.get(pt[8]) ?? '',
        intl: pt[9],
        yoy: pt[10],
      })),
    [layers, stateAbbrByFips],
  );

  const portRows = useMemo(() => {
    const all = (layers?.ports?.pts ?? []).map((pt) => ({
      id: `${pt[5]}_${pt[6]}`,
      x: pt[0],
      y: pt[1],
      cargo: pt[2],
      foreign: pt[3],
      teu: pt[4],
      kind: pt[5] === 0 ? 'coastal' : 'inland',
      name: pt[6],
      nameEn: pt[7],
      prov: pt[8],
      abbr: stateAbbrByFips.get(pt[8]) ?? '',
      cargoYoy: pt[9],
      teuYoy: pt[10],
    }));
    return portKind === 'all' ? all : all.filter((p) => p.kind === portKind);
  }, [layers, portKind, stateAbbrByFips]);

  const MODE_COLOR: Record<string, string> = {
    hsr: '#2BB8A0',
    air: '#58B4E8',
    maritime: '#3A7FD5',
    energy: '#E8B84B',
  };

  return (
    <div className="space-y-4">
      <KpiTiles
        items={[
          {
            label: L('2025 民航旅客', '2025 Air Pax'),
            value: p4 ? `${(p4.airports_2025.pax_total / 1e8).toFixed(2)}${L('亿', '×10⁸')}` : '–',
            sub: p4 ? `${p4.airports_2025.count}${L('座机场 · 41千万级', ' apts · 41 hubs')}` : '',
            color: '#58B4E8',
          },
          {
            label: L('2025 港口货物', '2025 Port Cargo'),
            value: p4 ? `${(p4.ports_2025.national_cargo_wt / 1e4).toFixed(1)}${L('亿吨', '×10⁸t')}` : '–',
            sub: p4 ? `${(p4.ports_2025.national_teu_w / 1e4).toFixed(2)}${L('亿 TEU', '×10⁸ TEU')}` : '',
            color: '#3A7FD5',
          },
          {
            label: L('高铁站 / 大动脉', 'HSR / Corridors'),
            value: `${(agg.hsr_stations ?? 0).toLocaleString()} / ${p4?.corridors_count ?? 48}`,
            sub: L('OSM 2026 + 4 模主干', 'OSM 2026 + 4 modes'),
            color: '#2BB8A0',
          },
        ]}
      />

      {/* Quick P4 Map Layer Toggle Strip */}
      <div className="flex flex-wrap gap-1.5">
        {([
          ['corridors', L('48 大动脉', 'Corridors')],
          ['hsrLines', L('高铁线网', 'HSR Lines')],
          ['airports', L('268 机场', 'Airports')],
          ['ports', L('64 港口', 'Ports')],
        ] as const).map(([key, lbl]) => {
          const on = mapLayers[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleLayer(key)}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border cursor-pointer transition ${
                on ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-80 hover:opacity-100'
              }`}
              style={on ? { color: 'var(--brass-bright)' } : undefined}
            >
              {on ? '✓ ' : '+ '}{lbl}
            </button>
          );
        })}
      </div>

      <Segmented
        value={section}
        onChange={(v) => setSection(v as 'corridors' | 'airports' | 'ports' | 'hsr')}
        options={[
          { value: 'corridors', label: L('国家大动脉', 'Corridors') },
          { value: 'airports', label: L('268 机场', 'Airports') },
          { value: 'ports', label: L('64 港口', 'Ports') },
          { value: 'hsr', label: L('高铁通达', 'HSR') },
        ]}
      />

      {section === 'corridors' && (
        <>
          <div className="flex flex-wrap gap-1">
            {([
              ['all', L('全部 48', 'All 48')],
              ['hsr', L('高铁 14', 'HSR 14')],
              ['air', L('民航 12', 'Air 12')],
              ['maritime', L('黄金水道 10', 'Water 10')],
              ['energy', L('西电/西气 12', 'Energy 12')],
            ] as const).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => setCorrFilter(m)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                  corrFilter === m ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-75'
                }`}
                style={corrFilter === m ? { color: 'var(--brass-bright)' } : undefined}
              >
                {lbl}
              </button>
            ))}
          </div>

          <SectionTitle title={L('多模国家大动脉总览（悬停联动地图金环高亮）', 'Multimodal Corridors (Hover to Highlight)')} />
          <div className="space-y-1 max-h-[380px] overflow-y-auto pr-0.5">
            {corridorItems.map((c) => {
              const active = hoveredCorridorId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onMouseEnter={() => {
                    if (!mapLayers.corridors) setLayer('corridors', true);
                    setHoveredCorridor(c.id);
                  }}
                  onMouseLeave={() => setHoveredCorridor(null)}
                  onClick={() => {
                    setLayer('corridors', true);
                    setHoveredCorridor(c.id);
                    onFlyTo((c.p0[0] + c.p1[0]) * 0.5, (c.p0[1] + c.p1[1]) * 0.5, 0.45);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition cursor-pointer ${
                    active ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/50 hover:bg-[var(--surface-paper-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold flex items-center gap-1.5 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: MODE_COLOR[c.mode] }} />
                      {isEn ? c.name_en : c.name_zh}
                    </span>
                    <span className="font-mono-num text-[10px] opacity-70 shrink-0">{c.length_km.toLocaleString()} km</span>
                  </div>
                  <div className="text-[10px] opacity-75 font-mono-num truncate mt-0.5">
                    {isEn ? c.metric_en : c.metric_zh}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {section === 'airports' && (
        <>
          <SectionTitle title={L('2025 全国 268 座民用运输机场吞吐榜（点击飞镜）', '2025 CAAC 268 Airports Ranking (Click to Fly)')} />
          <SortableTable
            rows={airportRows}
            defaultSort="pax"
            searchPlaceholder={L('搜索机场名或三字码 (PVG/CAN/PEK)...', 'Search airport or IATA...')}
            searchText={(a) => `${a.name} ${a.iata} ${a.abbr}`}
            columns={[
              {
                key: 'name',
                label: L('机场', 'Airport'),
                align: 'l',
                value: (a) => a.name,
                render: (a) => (
                  <span className="font-medium">
                    {a.name} <span className="opacity-55 text-[9.5px] font-mono-num">{a.iata}</span>
                  </span>
                ),
              },
              {
                key: 'pax',
                label: L('旅客(万)', 'Pax(10K)'),
                value: (a) => a.pax,
                render: (a) => (a.pax / 1e4).toFixed(1),
                barMax: 85_000_000,
                barColor: 'rgba(88,180,232,0.24)',
              },
              {
                key: 'cargo',
                label: L('货邮(万t)', 'Cargo(10Kt)'),
                value: (a) => a.cargo,
                render: (a) => (a.cargo >= 10000 ? (a.cargo / 1e4).toFixed(1) : (a.cargo / 1e4).toFixed(2)),
              },
              {
                key: 'yoy',
                label: L('同比', 'YoY'),
                value: (a) => a.yoy,
                render: (a) => (a.yoy != null ? `${a.yoy >= 0 ? '+' : ''}${a.yoy.toFixed(1)}%` : '–'),
              },
            ]}
            onClick={(a) => {
              setLayer('airports', true);
              onFlyTo(a.x, a.y, 1.3);
            }}
          />
        </>
      )}

      {section === 'ports' && (
        <>
          <div className="flex gap-1.5">
            {([
              ['all', L('全部 64 港', 'All 64')],
              ['coastal', L('沿海 24 港', 'Coastal 24')],
              ['inland', L('内河 40 港', 'Inland 40')],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPortKind(k)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                  portKind === k ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-75'
                }`}
                style={portKind === k ? { color: 'var(--brass-bright)' } : undefined}
              >
                {lbl}
              </button>
            ))}
          </div>
          <SectionTitle title={L('2025 全国主要港口货物与集装箱吞吐榜（点击飞镜）', '2025 MOT Principal Ports Ranking')} />
          <SortableTable
            rows={portRows}
            defaultSort="cargo"
            searchPlaceholder={L('搜索港口名或省份...', 'Search port...')}
            searchText={(p) => `${p.name} ${p.nameEn} ${p.abbr}`}
            columns={[
              {
                key: 'name',
                label: L('港口', 'Port'),
                align: 'l',
                value: (p) => p.name,
                render: (p) => (
                  <span className="font-medium">
                    {isEn ? p.nameEn : p.name} <span className="opacity-50 text-[9.5px]">{p.abbr}</span>
                  </span>
                ),
              },
              {
                key: 'cargo',
                label: L('货物(亿t)', 'Cargo(100Mt)'),
                value: (p) => p.cargo,
                render: (p) => (p.cargo / 1e4).toFixed(2),
                barMax: 145_000,
                barColor: 'rgba(58,127,213,0.24)',
              },
              {
                key: 'teu',
                label: L('万TEU', '10K TEU'),
                value: (p) => p.teu,
                render: (p) => (p.teu != null ? p.teu.toLocaleString() : '–'),
              },
              {
                key: 'yoy',
                label: L('同比', 'YoY'),
                value: (p) => p.cargoYoy,
                render: (p) => (p.cargoYoy != null ? `${p.cargoYoy >= 0 ? '+' : ''}${p.cargoYoy.toFixed(1)}%` : '–'),
              },
            ]}
            onClick={(p) => {
              setLayer('ports', true);
              onFlyTo(p.x, p.y, 1.3);
            }}
          />
        </>
      )}

      {section === 'hsr' && (
        <>
          <MapPickerBar
            value={activeLensId ?? ''}
            onChange={(v) => setLens(v === activeLensId ? null : v)}
            options={[
              { value: 'hsr_access', label: L('最近高铁站距离', 'Dist to HSR') },
              { value: 'density', label: L('人口密度', 'Density') },
            ]}
          />

          <SectionTitle title={L('全国人口按最近高铁站直线距离分布（对数直方图）', 'Population by Distance to Nearest HSR Station (Log)')} />
          <InteractiveHistogram
            values={hexHistValues}
            log
            weighted
            domain={[5, 1000]}
            marker={{ value: 30, label: '30 km' }}
            fmt="km"
            unitLabel={L('格', 'hexes')}
            ramp="hsr"
            onHoverRange={(hexSet) => setBrushed(hexSet)}
          />

          <Segmented
            value={hsrSub}
            onChange={(v) => setHsrSub(v as 'provinces' | 'cities')}
            options={[
              { value: 'provinces', label: L('省级高铁站排行', 'By Province') },
              { value: 'cities', label: L('地市高铁枢纽榜', 'By City') },
            ]}
          />

          {hsrSub === 'provinces' ? (
            <LinkedBarList
              rows={provRows}
              ranked
              compact
              onHover={(id) => setBrushed(id ? new Set(stateHexMap.get(id) ?? []) : null)}
              onClick={(r) => openState(r.id)}
            />
          ) : (
            <SortableTable
              rows={cityRows}
              defaultSort="stns"
              searchPlaceholder={L('搜索高铁枢纽城市...', 'Search HSR cities...')}
              searchText={(c) => `${c.name} ${c.name_en} ${c.state_abbr}`}
              columns={[
                { key: 'name', label: L('城市', 'City'), align: 'l', value: (c) => c.short_name, render: (c) => <span className="font-medium">{isEn ? c.name_en : c.short_name} <span className="opacity-50 text-[10px]">{c.state_abbr}</span></span> },
                { key: 'stns', label: L('站数', 'Stns'), value: (c) => c.hsr_stations, barMax: 35, barColor: 'rgba(47,164,184,0.25)' },
                { key: 'km', label: L('主城距站', 'Km'), value: (c) => c.hsr_km, render: (c) => (c.hsr_km != null ? `${c.hsr_km.toFixed(1)}` : '–') },
                { key: 'pop', label: L('人口', 'Pop'), value: (c) => c.pop, render: (c) => fmtCount3(c.pop, locale) },
              ]}
              onHover={(c) => setBrushed(c ? new Set(c.hex_ids) : null)}
              onClick={(c) => {
                openCity(c.id);
                onFlyTo(c.x, c.y, 1.2);
              }}
            />
          )}
        </>
      )}

      <SourcesFooter
        sources={meta.sources}
        sourceIds={['caac_airports', 'mot_ports', 'national_corridors', 'osm_rail']}
        notes={[
          L('民航取中国民航局《2025 年全国民用运输机场生产统计公报》官方 Excel（268 座在航机场，15.29 亿人次）；港口取交通运输部 2025 官方 PDF（64 座主要港口，全国 183.38 亿吨 / 3.54 亿 TEU）；48 条国家大动脉使用真实公开工程参数。', 'Airports: CAAC 2025 official Excel (268 airports, 1.529B pax); Ports: MOT 2025 official PDF (64 major ports, 18.34B t / 354.5M TEU); 48 corridors use verified real engineering specs.'),
        ]}
      />
    </div>
  );
};
