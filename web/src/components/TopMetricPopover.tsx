/**
 * [INPUT]: 依赖 types/world 的 StateRecord/CityRecord/WorldMeta、store/useAppStore 的 TopMetricId、features/lenses/lensConfig 格式化函数
 * [OUTPUT]: 对外提供 TopMetricPopover 与 TOP_METRIC_PILLS
 * [POS]: 顶栏全国总量指标胶囊的下钻弹窗，展示全国分项结构、省域排行与口径说明，点击省份直接打开省综合页并飞镜
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo } from 'react';
import { ArrowRight, BarChart3, X } from 'lucide-react';
import { useAppStore, type TopMetricId } from '../store/useAppStore';
import { useL } from '../i18n';
import { formatGdpCny, formatPopZh } from '../features/lenses/lensConfig';
import type { CityRecord, StateRecord, WorldMeta } from '../types/world';

interface TopMetricPopoverProps {
  metric: TopMetricId;
  meta: WorldMeta;
  states: StateRecord[];
  cities: CityRecord[];
  onClose: () => void;
}

function fmtYi(yi: number | null | undefined, locale: 'zh' | 'en'): string {
  if (yi == null || !Number.isFinite(yi)) return locale === 'en' ? 'No data' : '无观测';
  return formatGdpCny(yi, locale);
}

function fmtMw(mw: number | null | undefined): string {
  if (mw == null || !Number.isFinite(mw)) return '–';
  if (mw >= 1000) return `${(mw / 1000).toFixed(mw >= 100000 ? 0 : 1)} GW`;
  return `${Math.round(mw).toLocaleString()} MW`;
}

export const TopMetricPopover: React.FC<TopMetricPopoverProps> = ({
  metric,
  meta,
  states,
  cities,
  onClose,
}) => {
  const { locale, isEn, L } = useL();
  const { statScope, openState, openCity, openAdvisor, setLens } = useAppStore();

  const scopedStates = useMemo(
    () => (statScope === 'mainland_31' ? states.filter((s) => s.is_mainland) : states),
    [states, statScope],
  );
  const scopedCities = useMemo(
    () => (statScope === 'mainland_31' ? cities.filter((c) => c.is_mainland) : cities),
    [cities, statScope],
  );
  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;

  const content = useMemo(() => {
    const scopeLabel = statScope === 'mainland_31' ? L('大陆 31 省市', 'Mainland 31') : L('全口径 34 省', 'All 34 Prov.');

    if (metric === 'population') {
      const sorted = [...scopedStates].sort((a, b) => b.pop - a.pop);
      const maxV = sorted[0]?.pop || 1;
      return {
        title: L('人口总盘与七普结构', 'National Population & Census Structure'),
        badge: scopeLabel,
        advisorId: 'people',
        lensId: 'density',
        kpis: [
          { l: L('2025 常住人口', '2025 Population'), v: formatPopZh(agg.population, locale), sub: L(`${agg.provinces} 省 · ${agg.cities} 城`, `${agg.provinces} prov · ${agg.cities} cities`) },
          { l: L('十年增速 (六普→七普)', '10-Yr Growth (2010–20)'), v: agg.pop_growth_10yr != null ? `+${(agg.pop_growth_10yr * 100).toFixed(2)}%` : '–', sub: L('大陆 31 省普查口径', 'Mainland 31 census') },
          {
            l: L('老龄化 / 城镇化 (2025 1%抽样)', 'Age 65+ / Urban (2025 1%)'),
            v: meta.nation.census_2025_sample
              ? `${(meta.nation.census_2025_sample.age_65p_pct * 100).toFixed(2)}% / ${(meta.nation.census_2025_sample.urbanization_pct * 100).toFixed(2)}%`
              : agg.aging_65_pct != null && agg.urbanization_pct != null
                ? `${(agg.aging_65_pct * 100).toFixed(1)}% / ${(agg.urbanization_pct * 100).toFixed(1)}%`
                : '–',
            sub: L('国家统计局 2025-11 抽样公报', 'NBS 2025-11 1% Sample'),
          },
        ],
        segments: [
          { label: L('华东', 'East'), value: scopedStates.filter((s) => s.region_name === '华东').reduce((a, b) => a + b.pop, 0), color: '#3A6FB8' },
          { label: L('华中', 'Central'), value: scopedStates.filter((s) => s.region_name === '华中').reduce((a, b) => a + b.pop, 0), color: '#D9A73E' },
          { label: L('华南', 'South'), value: scopedStates.filter((s) => s.region_name === '华南').reduce((a, b) => a + b.pop, 0), color: '#3E9965' },
          { label: L('西南', 'Southwest'), value: scopedStates.filter((s) => s.region_name === '西南').reduce((a, b) => a + b.pop, 0), color: '#D47436' },
          { label: L('华北', 'North'), value: scopedStates.filter((s) => s.region_name === '华北').reduce((a, b) => a + b.pop, 0), color: '#C84B3E' },
          { label: L('西北', 'Northwest'), value: scopedStates.filter((s) => s.region_name === '西北').reduce((a, b) => a + b.pop, 0), color: '#8D54B5' },
          { label: L('东北', 'Northeast'), value: scopedStates.filter((s) => s.region_name === '东北').reduce((a, b) => a + b.pop, 0), color: '#2FA19E' },
        ],
        rows: sorted.slice(0, 8).map((s) => ({
          id: s.fips,
          kind: 'state' as const,
          label: isEn ? s.name_en : s.short_name,
          sub: s.pop_growth_pct != null ? `${s.pop_growth_pct >= 0 ? '+' : ''}${(s.pop_growth_pct * 100).toFixed(1)}%` : s.abbr,
          val: s.pop,
          max: maxV,
          valText: formatPopZh(s.pop, locale),
          color: '#C46A4F',
        })),
        note: L('常住人口取 2025 年统计公报；全国老龄化/城镇化基准取国家统计局《2025 年全国 1% 人口抽样调查主要数据公报》（2025-11-01），分省结构与十年增速取七普/六普口径。', 'Population from 2025 communiques; national aging/urbanization benchmark from NBS 2025 1% Sample Survey (2025-11-01); provincial structure & 10-yr growth from 2020/2010 censuses.'),
      };
    }

    if (metric === 'food') {
      const valid = scopedStates.filter((s) => s.primary_yi != null).sort((a, b) => (b.primary_yi ?? 0) - (a.primary_yi ?? 0));
      const maxV = valid[0]?.primary_yi || 1;
      const totCropKm2 = scopedStates.reduce((a, s) => a + s.land_km2 * (s.land_cover.crop ?? 0), 0);
      return {
        title: L('粮食 · 第一产业与耕地底座', 'Food · Primary Industry & Cropland'),
        badge: L('大陆 31 省 · 2024 年鉴核实数', 'Mainland 31 · 2024 Yearbook'),
        advisorId: 'land',
        lensId: 'cropland',
        kpis: [
          { l: L('第一产业增加值 (2024)', 'Primary GDP (2024)'), v: fmtYi(agg.primary_yi, locale), sub: L('农林牧渔业现价', 'Agri / Forestry / Fishery') },
          { l: L('耕地覆盖面积', 'Mapped Cropland'), v: `${Math.round(totCropKm2 / 1e4).toLocaleString()}${L(' 万km²', '×10⁴ km²')}`, sub: 'EarthEnv 1km' },
          { l: L('头号农业大省', 'Top Agricultural Prov.'), v: valid[0] ? (isEn ? valid[0].name_en : valid[0].short_name) : '–', sub: valid[0] ? fmtYi(valid[0].primary_yi, locale) : undefined },
        ],
        segments: [
          { label: L('第一产业', 'Primary'), value: agg.primary_yi ?? 0, color: '#6E9A3C' },
          { label: L('第二产业', 'Secondary'), value: agg.secondary_yi ?? 0, color: '#D98A2B' },
          { label: L('第三产业', 'Tertiary'), value: agg.tertiary_yi ?? 0, color: '#3A6FB8' },
        ],
        rows: valid.slice(0, 8).map((s) => ({
          id: s.fips,
          kind: 'state' as const,
          label: isEn ? s.name_en : s.short_name,
          sub: `${L('耕地', 'Crop')} ${Math.round((s.land_cover.crop ?? 0) * 100)}%`,
          val: s.primary_yi ?? 0,
          max: maxV,
          valText: fmtYi(s.primary_yi, locale),
          color: '#6E9A3C',
        })),
        note: L('第一产业增加值取《中国统计年鉴—2025》表 3-9（2024 年核实数，大陆 31 省）；港澳台该口径留空。', 'Primary industry value-added from China Statistical Yearbook 2025 Table 3-9 (2024 verified, Mainland 31).'),
      };
    }

    if (metric === 'production') {
      const valid = scopedStates.filter((s) => s.secondary_yi != null).sort((a, b) => (b.secondary_yi ?? 0) - (a.secondary_yi ?? 0));
      const maxV = valid[0]?.secondary_yi || 1;
      const secShare = agg.secondary_yi && agg.primary_yi && agg.tertiary_yi
        ? agg.secondary_yi / (agg.primary_yi + agg.secondary_yi + agg.tertiary_yi)
        : null;
      return {
        title: L('产能 · 第二产业工业底座', 'Production · Secondary Industrial Output'),
        badge: L('大陆 31 省 · 2024 年鉴核实数', 'Mainland 31 · 2024 Yearbook'),
        advisorId: 'economy',
        lensId: 'builtup',
        kpis: [
          { l: L('第二产业增加值 (2024)', 'Secondary GDP (2024)'), v: fmtYi(agg.secondary_yi, locale), sub: L('制造·建筑·采矿·电力', 'Mfg / Constr / Mining / Power') },
          { l: L('二产占三产总盘', 'Secondary Share'), v: secShare != null ? `${(secShare * 100).toFixed(1)}%` : '–', sub: L('大陆 31 省合计', 'Mainland 31 sum') },
          { l: L('头号工业大省', 'Top Industrial Prov.'), v: valid[0] ? (isEn ? valid[0].name_en : valid[0].short_name) : '–', sub: valid[0] ? fmtYi(valid[0].secondary_yi, locale) : undefined },
        ],
        segments: valid.slice(0, 6).map((s, i) => ({
          label: isEn ? s.name_en : s.short_name,
          value: s.secondary_yi ?? 0,
          color: ['#D98A2B', '#C84B3E', '#3A6FB8', '#3E9965', '#8D54B5', '#2FA19E'][i],
        })),
        rows: valid.slice(0, 8).map((s) => ({
          id: s.fips,
          kind: 'state' as const,
          label: isEn ? s.name_en : s.short_name,
          sub: s.gdp_2024_yi ? `${L('二产占比', 'Share')} ${(((s.secondary_yi ?? 0) / s.gdp_2024_yi) * 100).toFixed(1)}%` : '',
          val: s.secondary_yi ?? 0,
          max: maxV,
          valText: fmtYi(s.secondary_yi, locale),
          color: '#D98A2B',
        })),
        note: L('第二产业增加值取《中国统计年鉴—2025》表 3-9（2024 年核实数，大陆 31 省）；工业产出按官方现价人民币亿元汇总。', 'Secondary industry GDP from China Statistical Yearbook 2025 Table 3-9 (2024 verified, Mainland 31).'),
      };
    }

    if (metric === 'gold') {
      const sorted = [...scopedStates].sort((a, b) => b.gdp_yi_cny - a.gdp_yi_cny);
      const maxV = sorted[0]?.gdp_yi_cny || 1;
      const topCities = [...scopedCities].filter((c) => c.gdp_yi_cny != null).sort((a, b) => (b.gdp_yi_cny ?? 0) - (a.gdp_yi_cny ?? 0));
      return {
        title: L('金币 · 地区生产总值 (GDP) 与财力', 'Gold · Nominal GDP & Fiscal Capacity'),
        badge: scopeLabel,
        advisorId: 'economy',
        lensId: 'gdp_per_cap',
        kpis: [
          { l: L('2025 GDP 汇总', '2025 Nominal GDP'), v: fmtYi(agg.gdp_yi_cny, locale), sub: `${L('人均', 'Per cap')} ¥${Math.round(agg.gdp_per_cap_cny).toLocaleString()}` },
          { l: L('地方财政收入 (2024)', 'Local Fiscal (2024)'), v: fmtYi(agg.fiscal_yi, locale), sub: L('大陆 31 省一般公共预算', 'Mainland 31 general budget') },
          { l: L('头号经济大市', 'Top City GDP'), v: topCities[0] ? (isEn ? topCities[0].name_en : topCities[0].short_name) : '–', sub: topCities[0] ? `${fmtYi(topCities[0].gdp_yi_cny, locale)} (${topCities[0].gdp_year ?? ''})` : undefined },
        ],
        segments: [
          { label: L('第一产业 (24)', 'Primary (24)'), value: agg.primary_yi ?? 0, color: '#6E9A3C' },
          { label: L('第二产业 (24)', 'Secondary (24)'), value: agg.secondary_yi ?? 0, color: '#D98A2B' },
          { label: L('第三产业 (24)', 'Tertiary (24)'), value: agg.tertiary_yi ?? 0, color: '#C9A43A' },
        ],
        rows: sorted.slice(0, 8).map((s) => ({
          id: s.fips,
          kind: 'state' as const,
          label: isEn ? s.name_en : s.short_name,
          sub: `${L('人均', '/cap')} ¥${(s.gdp_per_cap_cny / 1e4).toFixed(1)}${L('万', '0K')}`,
          val: s.gdp_yi_cny,
          max: maxV,
          valText: fmtYi(s.gdp_yi_cny, locale),
          color: '#C9A43A',
        })),
        note: L('省级 GDP 为 2025 年现价汇总（大陆 31 省经 2025 官方 R&D 公报逐省核对，港澳台按 2025 年均汇率 7.1429 折算）；地方财政与三产取《中国统计年鉴—2025》（2024 年）。', 'Provincial GDP from 2025 official communiques (31 mainland verified vs NBS 2025 R&D; HK/MO/TW at 2025 avg FX 7.1429); fiscal & 3-sector from Yearbook 2025 (2024).'),
      };
    }

    if (metric === 'science') {
      const valid = scopedStates.filter((s) => s.rd_yi != null).sort((a, b) => (b.rd_yi ?? 0) - (a.rd_yi ?? 0));
      const maxV = valid[0]?.rd_yi || 1;
      const topInt = [...valid].sort((a, b) => (b.rd_intensity ?? 0) - (a.rd_intensity ?? 0))[0];
      return {
        title: L('科技 · R&D 经费投入与高等教育', 'Science · R&D Expenditure & Higher Education'),
        badge: L('大陆 31 省 · 2025 官方公报', 'Mainland 31 · 2025 Official'),
        advisorId: 'knowledge',
        lensId: 'rd_intensity',
        kpis: [
          { l: L('R&D 经费合计 (2025)', 'Total R&D (2025)'), v: fmtYi(agg.rd_yi, locale), sub: L('2025 科技经费投入公报', '2025 NBS R&D Communique') },
          {
            l: L('大学及以上 (2025 1%抽样)', 'College+ (2025 1%)'),
            v: meta.nation.census_2025_sample ? formatPopZh(meta.nation.census_2025_sample.college_wan * 1e4, locale) : agg.college_pop ? formatPopZh(agg.college_pop, locale) : '–',
            sub: meta.nation.census_2025_sample ? `${L('占全国人口', 'Share')} ${(meta.nation.census_2025_sample.college_pct * 100).toFixed(2)}%` : undefined,
          },
          { l: L('研发强度最高省市', 'Top R&D Intensity'), v: topInt ? (isEn ? topInt.name_en : topInt.short_name) : '–', sub: topInt?.rd_intensity != null ? `${(topInt.rd_intensity * 100).toFixed(2)}% GDP` : undefined },
        ],
        segments: valid.slice(0, 6).map((s, i) => ({
          label: isEn ? s.name_en : s.short_name,
          value: s.rd_yi ?? 0,
          color: ['#4A86D6', '#3A6FB8', '#2FA19E', '#8D54B5', '#D9A73E', '#6E9A3C'][i],
        })),
        rows: valid.slice(0, 8).map((s) => ({
          id: s.fips,
          kind: 'state' as const,
          label: isEn ? s.name_en : s.short_name,
          sub: s.rd_intensity != null ? `${L('强度', 'Int.')} ${(s.rd_intensity * 100).toFixed(2)}%` : '',
          val: s.rd_yi ?? 0,
          max: maxV,
          valText: fmtYi(s.rd_yi, locale),
          color: '#4A86D6',
        })),
        note: L('R&D 经费与投入强度取《2025 年全国科技经费投入统计公报》附表 2；全国大学及以上人口基准取 2025 年 1% 抽样公报，分省学历分级取七普年鉴表 1-6。', 'R&D spend & intensity from 2025 National R&D Communique; national college+ benchmark from 2025 1% Sample Survey, provincial tiers from 2020 Census Table 1-6.'),
      };
    }

    // power
    const sorted = [...scopedStates].sort((a, b) => (b.power_total_mw ?? 0) - (a.power_total_mw ?? 0));
    const maxV = sorted[0]?.power_total_mw || 1;
    const fuels = agg.power_by_fuel ?? [];
    return {
      title: L('电力与高铁基建总盘', 'Power Grid & HSR Infrastructure'),
      badge: scopeLabel,
      advisorId: 'energy',
      lensId: 'hsr_access',
      kpis: [
        { l: L('WRI 入图装机 (v1.3)', 'WRI Mapped Power'), v: fmtMw(agg.power_wri_mw), sub: `${(agg.power_wri_plants ?? 0).toLocaleString()} ${L('座电站', 'plants')}` },
        { l: L('高铁客运站 (OSM)', 'HSR Stations (OSM)'), v: `${(agg.hsr_stations ?? 0).toLocaleString()} ${L('座', '')}`, sub: L('2026-01 快照 · 不含台湾', '2026-01 snapshot · excl. TW') },
        { l: L('MRDS 矿产记录', 'MRDS Mineral Sites'), v: `${(agg.mines_count ?? 0).toLocaleString()} ${L('处', '')}`, sub: L('12 大资源组', '12 mineral groups') },
      ],
      segments: fuels.slice(0, 6).map((f) => ({
        label: isEn ? f.en : f.zh,
        value: f.mw,
        color: f.color,
      })),
      rows: sorted.slice(0, 8).map((s) => ({
        id: s.fips,
        kind: 'state' as const,
        label: isEn ? s.name_en : s.short_name,
        sub: `${s.power_plants_count ?? 0} ${L('站', 'plts')} · ${s.hsr_stations != null ? `${s.hsr_stations}${L('高铁站', ' HSR')}` : '—'}`,
        val: s.power_total_mw ?? 0,
        max: maxV,
        valText: fmtMw(s.power_total_mw),
        color: '#E8B048',
      })),
      note: L('电站装机源自 WRI Global Power Plant Database v1.3.0（2021 停更，风光仅覆盖官方约 24%–27%），仅供点位与结构参考。', 'Power capacity from WRI GPPD v1.3.0 (stopped 2021; wind/solar ~24–27% of official NEA totals).'),
    };
  }, [metric, statScope, scopedStates, scopedCities, agg, locale, isEn, L]);

  const segTot = content.segments.reduce((s, x) => s + Math.max(0, x.value), 0) || 1;

  return (
    <div
      className="atlas-panel-brass fixed top-12 left-3 z-50 w-[min(456px,calc(100vw-24px))] max-h-[calc(100vh-70px)] rounded-2xl flex flex-col overflow-hidden"
      style={{ boxShadow: '0 14px 40px rgba(0,0,0,0.48)' }}
    >
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-start justify-between gap-2 bg-[var(--surface-paper-subtle)]/75">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)]" style={{ color: 'var(--brass-bright)' }}>
              {content.badge}
            </span>
          </div>
          <h3 className="font-display text-base font-bold m-0 mt-1" style={{ color: 'var(--brass-bright)' }}>
            {content.title}
          </h3>
        </div>
        <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 overflow-y-auto space-y-3.5 text-xs">
        {/* 3 KPI Tiles */}
        <div className="grid grid-cols-3 gap-2">
          {content.kpis.map((k) => (
            <div key={k.l} className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/70">
              <div className="text-[9.5px] opacity-65 leading-tight">{k.l}</div>
              <div className="font-mono-num text-[13.5px] font-bold mt-0.5 leading-tight">{k.v}</div>
              {k.sub && <div className="text-[9.5px] opacity-60 mt-0.5 leading-tight truncate">{k.sub}</div>}
            </div>
          ))}
        </div>

        {/* Multi-segment share bar */}
        <div className="space-y-1.5">
          <div className="flex h-3 rounded-full overflow-hidden gap-[1px] bg-black/25">
            {content.segments.map((seg) => {
              const pct = (Math.max(0, seg.value) / segTot) * 100;
              if (pct < 0.8) return null;
              return (
                <div
                  key={seg.label}
                  style={{ width: `${pct}%`, background: seg.color }}
                  title={`${seg.label}: ${pct.toFixed(1)}%`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
            {content.segments.filter((s) => s.value > 0).map((seg) => (
              <span key={seg.label} className="inline-flex items-center gap-1 opacity-85">
                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: seg.color }} />
                <span>{seg.label}</span>
                <span className="font-mono-num opacity-65">{((seg.value / segTot) * 100).toFixed(1)}%</span>
              </span>
            ))}
          </div>
        </div>

        {/* Top 8 Provincial Ranking */}
        <div className="space-y-1">
          <div className="text-[10.5px] font-bold opacity-75">{L('省级梯队排行（点击下钻）', 'Provincial Leaders (Click to Inspect)')}</div>
          {content.rows.map((r, i) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onClose();
                if (r.kind === 'state') openState(r.id);
                else openCity(r.id);
              }}
              className="w-full text-left px-2 py-1 rounded-lg hover:bg-[var(--surface-paper-hover)] transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate font-medium">
                  <span className="font-mono-num opacity-45 mr-1.5 text-[10px]">{i + 1}</span>
                  {r.label}
                  {r.sub && <span className="opacity-55 text-[10px] ml-1.5 font-mono-num">{r.sub}</span>}
                </span>
                <span className="font-mono-num font-bold shrink-0">{r.valText}</span>
              </div>
              <div className="h-[3px] rounded-full bg-white/10 mt-1 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (r.val / r.max) * 100)}%`, background: r.color }} />
              </div>
            </button>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              openAdvisor(content.advisorId);
            }}
            className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer border border-[var(--brass)] bg-[var(--brass-soft)]"
            style={{ color: 'var(--brass-bright)' }}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            {L('打开对应内阁顾问', 'Open Advisor')}
          </button>
          <button
            type="button"
            onClick={() => {
              setLens(content.lensId);
              onClose();
            }}
            className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border border-[var(--border-hairline)] hover:border-[var(--brass)]"
          >
            {L('切换地图视角', 'Map Lens')} <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-2 rounded-lg border border-[var(--border-hairline)] text-[10px] opacity-75 leading-relaxed">
          {content.note}
        </div>
      </div>
    </div>
  );
};
