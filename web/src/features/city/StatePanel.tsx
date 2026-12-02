/**
 * [INPUT]: 依赖 types/world 的 StateRecord/CityRecord、store/useAppStore、features/lenses/lensConfig 格式化
 * [OUTPUT]: 对外提供 StatePanel（省级综合总览抽屉）
 * [POS]: 替代早期简版省详情卡，完整展示 34 省 2025 宏观与 R&D、2024 三产/收入/财政、七普结构、WRI/2022 装机、MRDS 矿产与核心城市
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React from 'react';
import { ArrowRight, Mountain, Scale, TrainFront, X, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatGdpCny, formatMetric, formatPopZh } from '../lenses/lensConfig';
import { useL } from '../../i18n';
import type { CityRecord, StateRecord } from '../../types/world';

interface StatePanelProps {
  state: StateRecord;
  cities: CityRecord[];
}

const LC_BARS: { key: string; zh: string; en: string; color: string }[] = [
  { key: 'forest', zh: '林地', en: 'Forest', color: '#3E8F5B' },
  { key: 'crop', zh: '耕地', en: 'Cropland', color: '#C2B14E' },
  { key: 'grass', zh: '草原', en: 'Grassland', color: '#8EA85A' },
  { key: 'shrub', zh: '灌丛', en: 'Shrub', color: '#B49A64' },
  { key: 'wetland', zh: '湿地', en: 'Wetland', color: '#458B84' },
  { key: 'developed', zh: '城镇', en: 'Built-Up', color: '#8C8882' },
];

const FUEL_ZH: Record<string, [string, string, string]> = {
  Coal: ['煤电', 'Coal', '#7c6f64'],
  Hydro: ['水电', 'Hydro', '#2f7896'],
  Wind: ['风电', 'Wind', '#4fb8b0'],
  Solar: ['光伏', 'Solar', '#e8b048'],
  Gas: ['气电', 'Gas', '#c97a4a'],
  Nuclear: ['核电', 'Nuclear', '#a466c4'],
  Oil: ['油电', 'Oil', '#524a46'],
  Geothermal: ['地热', 'Geothermal', '#c85050'],
};

export const StatePanel: React.FC<StatePanelProps> = ({ state, cities }) => {
  const { locale, isEn, L } = useL();
  const { closeSidePanel, openCity, openShowdown } = useAppStore();

  const cityById = new Map(cities.map((c) => [c.id, c]));
  const topCities = state.top_cities.map((id) => cityById.get(id)).filter((c): c is CityRecord => Boolean(c));
  const powerEntries = Object.entries(state.power_mw_by_fuel ?? {}).sort((a, b) => b[1] - a[1]);
  const totMw = state.power_total_mw ?? powerEntries.reduce((s, [, v]) => s + v, 0);
  const mineEntries = Object.entries(state.mines_by_group ?? {}).sort((a, b) => b[1] - a[1]);

  const secTot = (state.primary_yi ?? 0) + (state.secondary_yi ?? 0) + (state.tertiary_yi ?? 0);
  const hasSectors = state.primary_yi != null && state.secondary_yi != null && state.tertiary_yi != null && secTot > 0;

  return (
    <aside className="atlas-panel-brass fixed top-14 right-3 bottom-3 z-30 w-[min(430px,calc(100vw-24px))] rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/75 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)]" style={{ color: 'var(--brass-bright)' }}>
              {state.abbr} · {isEn ? state.region_en : state.region_name}
            </span>
            {!state.is_mainland && (
              <span className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--brass)] opacity-85">
                {L('独立统计口径', 'Independent Official Series')}
              </span>
            )}
          </div>
          <h2 className="font-display text-lg font-bold m-0 mt-1" style={{ color: 'var(--brass-bright)' }}>
            {isEn ? `${state.name_en} (${state.name})` : state.name}
          </h2>
          <div className="text-[10.5px] opacity-65 mt-0.5">
            {L(`省会 / 驻地：${state.capital}`, `Capital: ${state.capital_en}`)} · GB {state.fips}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => openShowdown('state', state.fips, state.fips === '440000' ? '320000' : '440000')}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--brass-soft)] border border-[var(--brass)]/50 cursor-pointer"
            style={{ color: 'var(--brass-bright)' }}
          >
            <Scale className="w-3.5 h-3.5" /> {L('双省 PK', 'VS')}
          </button>
          <button type="button" onClick={closeSidePanel} className="p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* 8 Core Official KPIs */}
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              l: L('2025 常住人口', '2025 Population'),
              v: formatPopZh(state.pop, locale),
              sub: `${state.density} ${L('人/km²', '/km²')}${state.pop_growth_pct != null ? ` · 10yr ${formatMetric(state.pop_growth_pct, 'pct_signed', locale)}` : ''}`,
            },
            {
              l: L('2025 地区生产总值', '2025 Nominal GDP'),
              v: formatGdpCny(state.gdp_yi_cny, locale),
              sub: `${L('人均', 'Per cap')} ¥${(state.gdp_per_cap_cny / 1e4).toFixed(2)}${L('万', '×10K')}`,
              gold: true,
            },
            {
              l: L('老龄化 / 城镇化 (七普)', 'Age 65+ / Urban (2020)'),
              v: state.aging_65 != null && state.urbanization != null
                ? `${(state.aging_65 * 100).toFixed(1)}% / ${(state.urbanization * 100).toFixed(1)}%`
                : L('无观测', 'No data'),
              sub: state.sex_ratio != null ? `${L('性别比', 'Sex Ratio')} ${state.sex_ratio.toFixed(1)}` : undefined,
            },
            {
              l: L('大专及以上学历 (七普)', 'College+ Share (2020)'),
              v: formatMetric(state.college_pct, 'pct', locale),
              sub: state.college_pop != null ? formatPopZh(state.college_pop, locale) : undefined,
            },
            {
              l: L('人均可支配收入 (2024)', 'Disposable Income (2024)'),
              v: formatMetric(state.income_cny, 'cny', locale),
              sub: state.fiscal_per_cap != null ? `${L('人均财政', 'Fiscal/c')} ¥${state.fiscal_per_cap.toLocaleString()}` : undefined,
            },
            {
              l: L('R&D 研发强度 (2025)', 'R&D Intensity (2025)'),
              v: state.rd_intensity != null ? `${(state.rd_intensity * 100).toFixed(2)}%` : L('无观测', 'No data'),
              sub: state.rd_yi != null ? formatGdpCny(state.rd_yi, locale) : undefined,
            },
            {
              l: L('高铁站 / 民航机场', 'HSR / Airports (2025)'),
              v: state.hsr_stations != null ? `${state.hsr_stations} ${L('站', 'HSR')}${state.airports_count != null ? ` · ${state.airports_count} ${L('机场', 'apts')}` : ''}` : L('无观测', 'No data'),
              sub: state.airports_pax_2025
                ? `${L('2025 航空', '2025 Air')} ${(state.airports_pax_2025 / 1e4).toFixed(0)}${L('万人次', '0K')}`
                : state.hsr_km_median != null
                  ? `${L('高铁中位', 'Med.')} ${state.hsr_km_median.toFixed(0)} km`
                  : L('OSM 中国分区不含台湾', 'Excl. TW in OSM extract'),
            },
            {
              l: state.ports_cargo_2025_wt ? L('2025 主要港口吞吐', '2025 Major Ports') : L('海拔 / 降水 / PM2.5', 'Elev / Precip / PM2.5'),
              v: state.ports_cargo_2025_wt
                ? `${(state.ports_cargo_2025_wt / 10000).toFixed(2)} ${L('亿吨', '×10⁸t')}`
                : `${Math.round(state.elev_mean_m).toLocaleString()} m`,
              sub: state.ports_cargo_2025_wt
                ? `${state.ports_count ?? 0}${L('港', 'p')} · ${state.ports_teu_2025_w ? `${state.ports_teu_2025_w.toLocaleString()}${L('万TEU', '0K TEU')}` : `${Math.round(state.elev_mean_m)}m`}`
                : `${state.precip_mm != null ? `${Math.round(state.precip_mm)}mm` : '–'} · PM2.5 ${state.pm25 != null ? state.pm25.toFixed(0) : '–'}`,
            },
          ].map((x) => (
            <div key={x.l} className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
              <div className="text-[10px] opacity-65 truncate">{x.l}</div>
              <div className="font-mono-num text-sm font-bold mt-0.5" style={x.gold ? { color: 'var(--y-gold)' } : undefined}>
                {x.v}
              </div>
              {x.sub && <div className="text-[10px] opacity-60 font-mono-num truncate mt-0.5">{x.sub}</div>}
            </div>
          ))}
        </div>

        {/* 2024 Three-Sector GDP Composition */}
        {hasSectors && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span>{L('三次产业增加值构成（2024 年鉴核实数）', 'Three-Sector GDP Mix (2024 Yearbook)')}</span>
              <span className="font-mono-num opacity-75">{formatGdpCny(state.gdp_2024_yi ?? secTot, locale)}</span>
            </div>
            <div className="h-3 rounded-full overflow-hidden flex bg-black/25 gap-[1px]">
              <div style={{ width: `${(state.primary_yi! / secTot) * 100}%`, background: '#6E9A3C' }} title={L('第一产业', 'Primary')} />
              <div style={{ width: `${(state.secondary_yi! / secTot) * 100}%`, background: '#D98A2B' }} title={L('第二产业', 'Secondary')} />
              <div style={{ width: `${(state.tertiary_yi! / secTot) * 100}%`, background: '#3A6FB8' }} title={L('第三产业', 'Tertiary')} />
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
              {[
                { l: L('一产 · 粮', 'Primary'), v: state.primary_yi!, c: '#6E9A3C' },
                { l: L('二产 · 产', 'Secondary'), v: state.secondary_yi!, c: '#D98A2B' },
                { l: L('三产 · 服', 'Tertiary'), v: state.tertiary_yi!, c: '#3A6FB8' },
              ].map((s) => (
                <div key={s.l} className="p-1.5 rounded-lg bg-[var(--surface-paper-subtle)]/55 border border-[var(--border-hairline)]">
                  <div className="flex items-center gap-1 text-[9.5px] opacity-75">
                    <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: s.c }} />
                    {s.l}
                  </div>
                  <div className="font-mono-num font-bold mt-0.5">{((s.v / secTot) * 100).toFixed(1)}%</div>
                  <div className="font-mono-num text-[9.5px] opacity-60">{formatGdpCny(s.v, locale)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Power Capacity (WRI v1.3.0 + Official 2022 if available) */}
        {totMw > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
            <div className="font-display font-bold text-xs flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                {L('发电装机（WRI v1.3 登记）', 'Mapped Power (WRI v1.3)')}
              </span>
              <span className="font-mono-num">{(totMw / 1000).toFixed(1)} GW · {state.power_plants_count ?? 0}{L('站', '')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {powerEntries.slice(0, 6).map(([fuel, mw]) => {
                const fm = FUEL_ZH[fuel];
                return (
                  <div key={fuel} className="flex items-center justify-between px-2 py-1 rounded bg-[var(--surface-paper-subtle)]/55 text-[11px]">
                    <span className="flex items-center gap-1.5 truncate pr-1">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: fm?.[2] ?? '#888' }} />
                      <span className="opacity-80">{isEn ? (fm?.[1] ?? fuel) : (fm?.[0] ?? fuel)}</span>
                    </span>
                    <span className="font-mono-num font-semibold shrink-0">{(mw / 1000).toFixed(1)} GW</span>
                  </div>
                );
              })}
            </div>
            {state.official_power_2022 && (
              <div className="px-2.5 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-[10.5px]">
                <b>{L('2022 省公报官方装机：', '2022 Official Communique: ')}</b>
                {state.official_power_2022.total_mw != null && `${(state.official_power_2022.total_mw / 1000).toFixed(1)} GW · `}
                {state.official_power_2022.clean_share != null && `${L('清洁占比', 'Clean')} ${(state.official_power_2022.clean_share * 100).toFixed(1)}%`}
                <span className="opacity-70 ml-1">({state.official_power_2022.basis})</span>
              </div>
            )}
          </div>
        )}

        {/* Land Cover & Minerals */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-[11px] font-bold flex items-center gap-1 opacity-85">
            <Mountain className="w-3.5 h-3.5" />
            {L('地表覆被构成（EarthEnv 1km）', 'Land Cover Mix (EarthEnv 1km)')}
          </div>
          <div className="h-2.5 rounded-full overflow-hidden flex bg-black/25">
            {LC_BARS.map((b) => {
              const v = (state.land_cover[b.key] ?? 0) * 100;
              if (v < 0.8) return null;
              return <div key={b.key} style={{ width: `${v}%`, background: b.color }} title={`${isEn ? b.en : b.zh}: ${v.toFixed(1)}%`} />;
            })}
          </div>
          <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[10.5px]">
            {LC_BARS.map((b) => (
              <div key={b.key} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: b.color }} />
                <span className="opacity-75">{isEn ? b.en : b.zh}</span>
                <b className="font-mono-num ml-auto">{((state.land_cover[b.key] ?? 0) * 100).toFixed(0)}%</b>
              </div>
            ))}
          </div>
          {mineEntries.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              <span className="text-[10px] opacity-65 mr-1">{L(`MRDS 矿产 (${state.mines_count}处)：`, `MRDS (${state.mines_count}):`)}</span>
              {mineEntries.slice(0, 5).map(([g, cnt]) => (
                <span key={g} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] font-mono-num">
                  {g} {cnt}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Major Cities in Province */}
        {topCities.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
            <div className="font-display font-bold text-xs flex items-center gap-1">
              <TrainFront className="w-3.5 h-3.5" style={{ color: 'var(--brass)' }} />
              {L('省内主要城市', 'Major Cities in Province')}
            </div>
            <div className="space-y-1">
              {topCities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openCity(c.id)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--surface-paper-subtle)]/55 hover:bg-[var(--surface-paper-hover)] border border-[var(--border-hairline)] cursor-pointer transition"
                >
                  <span className="font-semibold flex items-center gap-1 truncate">
                    {c.is_capital ? '★ ' : ''}{isEn ? c.name_en : c.name}
                    <ArrowRight className="w-3 h-3 opacity-55" />
                  </span>
                  <span className="font-mono-num text-[10.5px] opacity-80 shrink-0">
                    {formatPopZh(c.pop, locale)}
                    {c.gdp_yi_cny != null && ` · ${formatGdpCny(c.gdp_yi_cny, locale)}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="p-2.5 rounded-lg border border-[var(--border-hairline)] text-[10px] opacity-75 leading-relaxed">
          <b>{L('官方统计口径：', 'Official Sources: ')}</b>
          {isEn ? state.stat_note_en : state.stat_note_zh}
        </div>
      </div>
    </aside>
  );
};
