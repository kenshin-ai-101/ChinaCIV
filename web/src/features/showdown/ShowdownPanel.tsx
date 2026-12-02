/**
 * [INPUT]: 依赖 types/world 的 CityRecord/StateRecord、store/useAppStore、features/lenses/lensConfig 格式化
 * [OUTPUT]: 对外提供 ShowdownPanel（双城 / 双省国力 PK 对决）
 * [POS]: 右侧抽屉模式 showdown，支持 345 城与 34 省任意两两对比、6 维实测雷达图与全指标擂台条；缺测如实标「无观测」
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useEffect, useMemo } from 'react';
import { Crown, Scale, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatGdpCny, formatMetric, formatPopZh } from '../lenses/lensConfig';
import { useL } from '../../i18n';
import type { CityRecord, StateRecord } from '../../types/world';

interface ShowdownPanelProps {
  cities: CityRecord[];
  states: StateRecord[];
}

const CITY_PRESETS: { label: string; labelEn: string; aId: string; bId: string }[] = [
  { label: '上海 vs 北京', labelEn: 'Shanghai vs Beijing', aId: '310000', bId: '110000' },
  { label: '深圳 vs 广州', labelEn: 'Shenzhen vs Guangzhou', aId: '440300', bId: '440100' },
  { label: '成都 vs 杭州', labelEn: 'Chengdu vs Hangzhou', aId: '510100', bId: '330100' },
  { label: '苏州 vs 南京', labelEn: 'Suzhou vs Nanjing', aId: '320500', bId: '320100' },
];

const STATE_PRESETS: { label: string; labelEn: string; aFips: string; bFips: string }[] = [
  { label: '广东 vs 江苏', labelEn: 'Guangdong vs Jiangsu', aFips: '440000', bFips: '320000' },
  { label: '浙江 vs 山东', labelEn: 'Zhejiang vs Shandong', aFips: '330000', bFips: '370000' },
  { label: '四川 vs 湖北', labelEn: 'Sichuan vs Hubei', aFips: '510000', bFips: '420000' },
  { label: '北京 vs 上海', labelEn: 'Beijing vs Shanghai', aFips: '110000', bFips: '310000' },
];

interface RadarAxis {
  key: string;
  label: string;
  a: number;
  b: number;
}

const SixAxisRadar: React.FC<{ axes: RadarAxis[]; nameA: string; nameB: string }> = ({ axes, nameA, nameB }) => {
  const cx = 120, cy = 98, R = 68;
  const maxes = axes.map((ax) => Math.max(1e-6, ax.a, ax.b) * 1.12);

  const poly = (pick: 'a' | 'b') =>
    axes
      .map((ax, i) => {
        const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
        const val = pick === 'a' ? ax.a : ax.b;
        const r = (Math.max(0, val) / maxes[i]) * R;
        return `${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg width="240" height="196" viewBox="0 0 240 196">
        {[0.33, 0.66, 1].map((f) => (
          <polygon
            key={f}
            points={axes
              .map((_, i) => {
                const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
                return `${cx + Math.cos(ang) * R * f},${cy + Math.sin(ang) * R * f}`;
              })
              .join(' ')}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />
        ))}
        {axes.map((ax, i) => {
          const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
          const tx = cx + Math.cos(ang) * (R + 20);
          const ty = cy + Math.sin(ang) * (R + 15);
          return (
            <g key={ax.key}>
              <line x1={cx} y1={cy} x2={cx + Math.cos(ang) * R} y2={cy + Math.sin(ang) * R} stroke="var(--border-hairline)" />
              <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" fontSize="9.5" fill="currentColor" opacity="0.82">
                {ax.label}
              </text>
            </g>
          );
        })}
        <polygon points={poly('a')} fill="rgba(58, 111, 184, 0.28)" stroke="#3A6FB8" strokeWidth="2" />
        <polygon points={poly('b')} fill="rgba(200, 75, 62, 0.26)" stroke="#C84B3E" strokeWidth="2" />
      </svg>
      <div className="flex items-center gap-4 text-[11px] font-semibold -mt-1">
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[#3A6FB8] inline-block" />{nameA}</span>
        <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[#C84B3E] inline-block" />{nameB}</span>
      </div>
    </div>
  );
};

export const ShowdownPanel: React.FC<ShowdownPanelProps> = ({ cities, states }) => {
  const { locale, isEn, L } = useL();
  const { theme, showdownKind, showdownA, showdownB, setShowdownPair, closeSidePanel } = useAppStore();
  const isCeladon = theme === 'celadon_scroll';

  const defaultCityA = useMemo(() => cities.find((c) => c.id === '310000') ?? cities[0], [cities]);
  const defaultCityB = useMemo(() => cities.find((c) => c.id === '110000') ?? cities[1], [cities]);

  useEffect(() => {
    if (showdownKind === 'city' && (!showdownA || !showdownB) && defaultCityA && defaultCityB) {
      setShowdownPair('city', showdownA ?? defaultCityA.id, showdownB ?? defaultCityB.id);
    } else if (showdownKind === 'state' && (!showdownA || !showdownB)) {
      setShowdownPair('state', showdownA ?? '440000', showdownB ?? '320000');
    }
  }, [showdownKind, showdownA, showdownB, defaultCityA, defaultCityB, setShowdownPair]);

  const cityA = showdownKind === 'city' ? cities.find((c) => c.id === showdownA) ?? defaultCityA : null;
  const cityB = showdownKind === 'city' ? cities.find((c) => c.id === showdownB) ?? defaultCityB : null;
  const stateA = showdownKind === 'state' ? states.find((s) => s.fips === showdownA) ?? states[0] : null;
  const stateB = showdownKind === 'state' ? states.find((s) => s.fips === showdownB) ?? states[1] : null;

  const CompareRow: React.FC<{
    label: string;
    va: number | null | undefined;
    vb: number | null | undefined;
    fmtVal: (v: number | null | undefined) => string;
    lowerWins?: boolean;
  }> = ({ label, va, vb, fmtVal, lowerWins }) => {
    const aNum = va ?? 0;
    const bNum = vb ?? 0;
    const maxV = Math.max(Math.abs(aNum), Math.abs(bNum), 1e-6);
    const aWins = va != null && vb != null && (lowerWins ? aNum < bNum : aNum > bNum);
    const bWins = va != null && vb != null && (lowerWins ? bNum < aNum : bNum > aNum);
    return (
      <div className="space-y-1">
        <div className="flex justify-between items-center text-[11px] gap-2">
          <span className={`font-mono-num flex items-center gap-1 shrink-0 ${aWins ? (isCeladon ? 'font-bold text-[#1E4F8A]' : 'font-bold text-[#6BA8F0]') : 'opacity-75'}`}>
            {aWins && <Crown className="w-3 h-3" />} {fmtVal(va)}
          </span>
          <span className="text-[10.5px] opacity-70 font-medium truncate text-center">{label}</span>
          <span className={`font-mono-num flex items-center gap-1 shrink-0 ${bWins ? (isCeladon ? 'font-bold text-[#A53328]' : 'font-bold text-[#EB8277]') : 'opacity-75'}`}>
            {fmtVal(vb)} {bWins && <Crown className="w-3 h-3" />}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1 h-1.5">
          <div className="flex justify-end bg-[var(--surface-paper-subtle)] rounded-l-full overflow-hidden">
            <div className="h-full bg-[#3A6FB8]" style={{ width: va != null ? `${Math.min(100, (Math.max(0, aNum) / maxV) * 100)}%` : '0%' }} />
          </div>
          <div className="flex justify-start bg-[var(--surface-paper-subtle)] rounded-r-full overflow-hidden">
            <div className="h-full bg-[#C84B3E]" style={{ width: vb != null ? `${Math.min(100, (Math.max(0, bNum) / maxV) * 100)}%` : '0%' }} />
          </div>
        </div>
      </div>
    );
  };

  const cityAxes = useMemo<RadarAxis[]>(() => {
    if (!cityA || !cityB) return [];
    const cropKm2 = (c: CityRecord) => (c.land_km2 ?? 0) * (c.crop_pct ?? 0);
    const builtKm2 = (c: CityRecord) => (c.land_km2 ?? 0) * (c.builtup_pct ?? 0);
    const hsrScore = (c: CityRecord) => (c.hsr_km != null ? 100 / (1 + c.hsr_km / 25) : 0);
    return [
      { key: 'gold', label: L('金币 GDP', 'GDP'), a: cityA.gdp_yi_cny ?? 0, b: cityB.gdp_yi_cny ?? 0 },
      { key: 'gdppc', label: L('人均 GDP', 'GDP/cap'), a: cityA.gdp_per_cap_cny ?? 0, b: cityB.gdp_per_cap_cny ?? 0 },
      { key: 'pop', label: L('常住人口', 'Pop'), a: cityA.pop, b: cityB.pop },
      { key: 'hsr', label: L('高铁通达', 'HSR'), a: hsrScore(cityA), b: hsrScore(cityB) },
      { key: 'built', label: L('建成规模', 'Built-Up'), a: builtKm2(cityA), b: builtKm2(cityB) },
      { key: 'crop', label: L('耕地底座', 'Cropland'), a: cropKm2(cityA), b: cropKm2(cityB) },
    ];
  }, [cityA, cityB, L]);

  const stateAxes = useMemo<RadarAxis[]>(() => {
    if (!stateA || !stateB) return [];
    return [
      { key: 'gold', label: L('金 · GDP', 'Gold GDP'), a: stateA.gdp_yi_cny, b: stateB.gdp_yi_cny },
      { key: 'sci', label: L('科 · R&D', 'Sci R&D'), a: stateA.rd_yi ?? 0, b: stateB.rd_yi ?? 0 },
      { key: 'prod', label: L('产 · 二产', 'Prod 2nd'), a: stateA.secondary_yi ?? 0, b: stateB.secondary_yi ?? 0 },
      { key: 'food', label: L('粮 · 一产', 'Food 1st'), a: stateA.primary_yi ?? 0, b: stateB.primary_yi ?? 0 },
      { key: 'cul', label: L('服 · 三产', 'Serv 3rd'), a: stateA.tertiary_yi ?? 0, b: stateB.tertiary_yi ?? 0 },
      { key: 'edu', label: L('才 · 高教', 'College+'), a: stateA.college_pop ?? 0, b: stateB.college_pop ?? 0 },
    ];
  }, [stateA, stateB, L]);

  const fmtCnyOpt = (v: number | null | undefined) => formatMetric(v, 'cny', locale);
  const fmtYiOpt = (v: number | null | undefined) => (v == null ? L('无观测', 'No data') : formatGdpCny(v, locale));
  const fmtPopOpt = (v: number | null | undefined) => (v == null ? L('无观测', 'No data') : formatPopZh(v, locale));

  return (
    <aside className="atlas-panel-brass fixed top-14 right-3 bottom-3 z-30 w-[min(468px,calc(100vw-24px))] rounded-2xl flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/75">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4" style={{ color: 'var(--brass)' }} />
            <h2 className="font-display text-base font-bold m-0" style={{ color: 'var(--brass-bright)' }}>
              {L('双城 / 双省国力 PK 对决', 'City / Province Showdown')}
            </h2>
          </div>
          <button type="button" onClick={closeSidePanel} className="p-1 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 mt-2.5">
          <button
            type="button"
            onClick={() => setShowdownPair('city', defaultCityA?.id ?? null, defaultCityB?.id ?? null)}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              showdownKind === 'city' ? (isCeladon ? 'text-[#FDF9EF]' : 'text-[#141A22]') : 'bg-[var(--surface-paper)] opacity-75'
            }`}
            style={showdownKind === 'city' ? { background: 'var(--brass)' } : undefined}
          >
            {L(`双城对决 (${cities.length} 城)`, `Cities (${cities.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setShowdownPair('state', '440000', '320000')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              showdownKind === 'state' ? (isCeladon ? 'text-[#FDF9EF]' : 'text-[#141A22]') : 'bg-[var(--surface-paper)] opacity-75'
            }`}
            style={showdownKind === 'state' ? { background: 'var(--brass)' } : undefined}
          >
            {L(`双省对决 (${states.length} 省)`, `Provinces (${states.length})`)}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* Curated Quick Matchups */}
        <div className="flex flex-wrap gap-1.5">
          {showdownKind === 'city'
            ? CITY_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => setShowdownPair('city', pr.aId, pr.bId)}
                  className="px-2 py-1 rounded-lg text-[10.5px] font-semibold bg-[var(--surface-paper-subtle)] hover:bg-[var(--brass-soft)] cursor-pointer border border-[var(--border-hairline)]"
                >
                  {isEn ? pr.labelEn : pr.label}
                </button>
              ))
            : STATE_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => setShowdownPair('state', pr.aFips, pr.bFips)}
                  className="px-2 py-1 rounded-lg text-[10.5px] font-semibold bg-[var(--surface-paper-subtle)] hover:bg-[var(--brass-soft)] cursor-pointer border border-[var(--border-hairline)]"
                >
                  {isEn ? pr.labelEn : pr.label}
                </button>
              ))}
        </div>

        {/* City Duel */}
        {showdownKind === 'city' && cityA && cityB && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={cityA.id}
                onChange={(e) => setShowdownPair('city', e.target.value, cityB.id)}
                className="p-2 rounded-xl border-2 border-[#3A6FB8] bg-[var(--surface-paper)] text-xs font-bold"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>{isEn ? `${c.name_en} (${c.state_abbr})` : `${c.short_name} · ${c.state_abbr}`}</option>
                ))}
              </select>
              <select
                value={cityB.id}
                onChange={(e) => setShowdownPair('city', cityA.id, e.target.value)}
                className="p-2 rounded-xl border-2 border-[#C84B3E] bg-[var(--surface-paper)] text-xs font-bold"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>{isEn ? `${c.name_en} (${c.state_abbr})` : `${c.short_name} · ${c.state_abbr}`}</option>
                ))}
              </select>
            </div>

            <SixAxisRadar axes={cityAxes} nameA={isEn ? cityA.name_en : cityA.short_name} nameB={isEn ? cityB.name_en : cityB.short_name} />

            <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
              <CompareRow label={L(`地区 GDP (${cityA.gdp_year ?? '–'} / ${cityB.gdp_year ?? '–'})`, `GDP (${cityA.gdp_year ?? '–'} / ${cityB.gdp_year ?? '–'})`)} va={cityA.gdp_yi_cny} vb={cityB.gdp_yi_cny} fmtVal={fmtYiOpt} />
              <CompareRow label={L('人均 GDP', 'GDP per Capita')} va={cityA.gdp_per_cap_cny} vb={cityB.gdp_per_cap_cny} fmtVal={fmtCnyOpt} />
              <CompareRow label={L('常住人口', 'Population')} va={cityA.pop} vb={cityB.pop} fmtVal={fmtPopOpt} />
              <CompareRow label={L('十年人口增速 (六普→七普)', '10-Yr Pop Growth')} va={cityA.pop_growth_pct} vb={cityB.pop_growth_pct} fmtVal={(v) => formatMetric(v, 'pct_signed', locale)} />
              <CompareRow label={L('高铁客运站 (OSM)', 'HSR Stations (OSM)')} va={cityA.hsr_stations} vb={cityB.hsr_stations} fmtVal={(v) => (v == null ? L('无观测', 'No data') : `${v}${L(' 座', '')}`)} />
              <CompareRow label={L('最近高铁站距离 (越近越优)', 'Dist to HSR (lower wins)')} va={cityA.hsr_km} vb={cityB.hsr_km} fmtVal={(v) => formatMetric(v, 'km', locale)} lowerWins />
              <CompareRow label={L('WRI 入图电厂装机', 'WRI Mapped Power')} va={cityA.power_mw} vb={cityB.power_mw} fmtVal={(v) => (v == null ? '–' : `${(v / 1000).toFixed(2)} GW`)} />
              <CompareRow label={L('年均 PM2.5 (越低越优)', 'Annual PM2.5 (lower wins)')} va={cityA.pm25} vb={cityB.pm25} fmtVal={(v) => (v == null ? L('无观测', 'No data') : `${v.toFixed(1)} µg/m³`)} lowerWins />
              <CompareRow label={L('年均降水量 / 气温', 'Annual Precipitation')} va={cityA.precip_mm} vb={cityB.precip_mm} fmtVal={(v) => formatMetric(v, 'mm', locale)} />
              <CompareRow label={L('城镇建设用地占比', 'Built-Up Cover')} va={cityA.builtup_pct} vb={cityB.builtup_pct} fmtVal={(v) => formatMetric(v, 'pct', locale)} />
            </div>
          </>
        )}

        {/* Province Duel */}
        {showdownKind === 'state' && stateA && stateB && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={stateA.fips}
                onChange={(e) => setShowdownPair('state', e.target.value, stateB.fips)}
                className="p-2 rounded-xl border-2 border-[#3A6FB8] bg-[var(--surface-paper)] text-xs font-bold"
              >
                {states.map((s) => (
                  <option key={s.fips} value={s.fips}>{isEn ? `${s.name_en} (${s.abbr})` : `${s.name} (${s.abbr})`}</option>
                ))}
              </select>
              <select
                value={stateB.fips}
                onChange={(e) => setShowdownPair('state', stateA.fips, e.target.value)}
                className="p-2 rounded-xl border-2 border-[#C84B3E] bg-[var(--surface-paper)] text-xs font-bold"
              >
                {states.map((s) => (
                  <option key={s.fips} value={s.fips}>{isEn ? `${s.name_en} (${s.abbr})` : `${s.name} (${s.abbr})`}</option>
                ))}
              </select>
            </div>

            <SixAxisRadar axes={stateAxes} nameA={isEn ? stateA.name_en : stateA.short_name} nameB={isEn ? stateB.name_en : stateB.short_name} />

            <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
              <CompareRow label={L('2025 地区生产总值', '2025 Nominal GDP')} va={stateA.gdp_yi_cny} vb={stateB.gdp_yi_cny} fmtVal={fmtYiOpt} />
              <CompareRow label={L('2025 人均 GDP', '2025 GDP per Capita')} va={stateA.gdp_per_cap_cny} vb={stateB.gdp_per_cap_cny} fmtVal={fmtCnyOpt} />
              <CompareRow label={L('2025 常住总人口', '2025 Population')} va={stateA.pop} vb={stateB.pop} fmtVal={fmtPopOpt} />
              <CompareRow label={L('十年人口增速 (2010–20)', '10-Yr Pop Growth')} va={stateA.pop_growth_pct} vb={stateB.pop_growth_pct} fmtVal={(v) => formatMetric(v, 'pct_signed', locale)} />
              <CompareRow label={L('人均可支配收入 (2024)', 'Disposable Income (2024)')} va={stateA.income_cny} vb={stateB.income_cny} fmtVal={fmtCnyOpt} />
              <CompareRow label={L('人均一般公共预算 (2024)', 'Fiscal Rev / Cap (2024)')} va={stateA.fiscal_per_cap} vb={stateB.fiscal_per_cap} fmtVal={fmtCnyOpt} />
              <CompareRow label={L('R&D 研发强度 (2025)', 'R&D Intensity (2025)')} va={stateA.rd_intensity} vb={stateB.rd_intensity} fmtVal={(v) => (v == null ? L('无观测', 'No data') : `${(v * 100).toFixed(2)}%`)} />
              <CompareRow label={L('大专及以上学历 (七普)', 'College+ Share (2020)')} va={stateA.college_pct} vb={stateB.college_pct} fmtVal={(v) => formatMetric(v, 'pct', locale)} />
              <CompareRow label={L('城镇化率 (七普)', 'Urbanization (2020)')} va={stateA.urbanization} vb={stateB.urbanization} fmtVal={(v) => formatMetric(v, 'pct', locale)} />
              <CompareRow label={L('65+ 老龄化率 (七普)', 'Age 65+ Share (2020)')} va={stateA.aging_65} vb={stateB.aging_65} fmtVal={(v) => formatMetric(v, 'pct', locale)} />
              <CompareRow label={L('高铁客运站数 (OSM)', 'HSR Stations (OSM)')} va={stateA.hsr_stations} vb={stateB.hsr_stations} fmtVal={(v) => (v == null ? L('无观测', 'No data') : `${v}${L(' 座', '')}`)} />
              <CompareRow label={L('WRI 入图电厂装机', 'WRI Mapped Power')} va={stateA.power_total_mw} vb={stateB.power_total_mw} fmtVal={(v) => (v == null ? '–' : `${(v / 1000).toFixed(1)} GW`)} />
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
