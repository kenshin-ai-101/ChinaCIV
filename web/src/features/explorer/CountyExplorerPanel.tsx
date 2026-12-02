/**
 * [INPUT]: 依赖 types/world 的 StateRecord/CityRecord/CountiesDataset/WorldHexData、store/useAppStore、AdvisorCharts 的 BrushScatter/Segmented/SourcesFooter
 * [OUTPUT]: 对外提供 CountyExplorerPanel（34 省 / 345 地级市 / 2,847 县全维探索器）
 * [POS]: 左侧探索器面板，支持三层级切换、自定义列、组合筛选器、CSV 导出、虚拟滚动与高 DPI 散点图框选实时联动主地图
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Columns, Download, Plus, Search, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { AdvisorMedallionBar } from '../advisors/AdvisorsPanel';
import {
  BrushScatter,
  fmtCount3,
  fmtSignedPct,
  fmtYiCny,
  Segmented,
  SourcesFooter,
  SwatchLegend,
  type ScatterPoint,
} from '../advisors/AdvisorCharts';
import { useL } from '../../i18n';
import type { CityRecord, CountiesDataset, Locale, StateRecord, WorldHexData, WorldMeta } from '../../types/world';

interface CountyExplorerPanelProps {
  meta: WorldMeta;
  dataset: CountiesDataset | null;
  cities: CityRecord[];
  states: StateRecord[];
  world: WorldHexData;
  onFlyTo: (x: number, y: number, scale: number) => void;
}

type LevelKey = 'states' | 'cities' | 'counties';
type FieldFmt = 'int' | 'yi' | 'cny' | 'pct' | 'signed' | 'dec1' | 'dec2' | 'km' | 'm' | 'mm' | 'degc' | 'text';

interface FieldSpec {
  key: string;
  label: string;
  labelEn: string;
  short: string;
  shortEn: string;
  group: string;
  format: FieldFmt;
  levels: LevelKey[];
}

interface ActiveFilter {
  id: string;
  key: string;
  op: '>' | '≥' | '<' | '≤' | 'contains';
  value: number | string;
}

interface UnifiedRow {
  id: string;
  name: string;
  sub: string;
  region: string;
  x: number;
  y: number;
  hexIds: number[];
  [k: string]: string | number | number[] | null | undefined;
}

const ALL_FIELDS: FieldSpec[] = [
  { key: 'sub', label: '省简称', labelEn: 'Prov', short: '省', shortEn: 'Pr', group: '基础', format: 'text', levels: ['states', 'cities', 'counties'] },
  { key: 'region', label: '地理大区', labelEn: 'Region', short: '大区', shortEn: 'Reg', group: '基础', format: 'text', levels: ['states', 'cities', 'counties'] },
  { key: 'area', label: '陆地面积 km²', labelEn: 'Land Area km²', short: '面积', shortEn: 'Area', group: '基础', format: 'int', levels: ['states', 'cities', 'counties'] },
  { key: 'pop', label: '常住人口', labelEn: 'Population', short: '人口', shortEn: 'Pop', group: '人口', format: 'int', levels: ['states', 'cities', 'counties'] },
  { key: 'density', label: '人口密度', labelEn: 'Pop Density', short: '密度', shortEn: 'Dens', group: '人口', format: 'dec1', levels: ['states', 'cities', 'counties'] },
  { key: 'growth', label: '十年人口增速', labelEn: '10-Yr Pop Growth', short: '增速', shortEn: 'Grw%', group: '人口', format: 'signed', levels: ['states', 'cities', 'counties'] },
  { key: 'aging_65', label: '65+ 老龄化率', labelEn: 'Age 65+ %', short: '老龄', shortEn: '65+%', group: '人口', format: 'pct', levels: ['states'] },
  { key: 'urbanization', label: '城镇化率', labelEn: 'Urbanization %', short: '城镇', shortEn: 'Urb%', group: '人口', format: 'pct', levels: ['states'] },
  { key: 'sex_ratio', label: '性别比', labelEn: 'Sex Ratio', short: '性别比', shortEn: 'Sex', group: '人口', format: 'dec1', levels: ['states'] },
  { key: 'college_pct', label: '大专及以上学历', labelEn: 'College+ %', short: '学历', shortEn: 'Col%', group: '科教', format: 'pct', levels: ['states'] },
  { key: 'gdp_yi', label: '地区 GDP (亿元)', labelEn: 'GDP (¥100M)', short: 'GDP', shortEn: 'GDP', group: '经济', format: 'yi', levels: ['states', 'cities'] },
  { key: 'gdp_pc', label: '人均 GDP', labelEn: 'GDP per Capita', short: '人均GDP', shortEn: 'GDP/c', group: '经济', format: 'cny', levels: ['states', 'cities'] },
  { key: 'income', label: '人均可支配收入', labelEn: 'Disposable Income', short: '收入', shortEn: 'Inc', group: '经济', format: 'cny', levels: ['states'] },
  { key: 'fiscal_pc', label: '人均财政收入', labelEn: 'Fiscal Rev / Cap', short: '人均财政', shortEn: 'Fis/c', group: '经济', format: 'cny', levels: ['states'] },
  { key: 'rd_intensity', label: 'R&D 研发强度', labelEn: 'R&D % GDP', short: 'R&D%', shortEn: 'R&D%', group: '科教', format: 'pct', levels: ['states'] },
  { key: 'hsr_km', label: '最近高铁站距离', labelEn: 'Dist to HSR', short: '高铁km', shortEn: 'HSR', group: '基建', format: 'km', levels: ['states', 'cities', 'counties'] },
  { key: 'hsr_stns', label: '高铁客运站数', labelEn: 'HSR Stations', short: '高铁站', shortEn: 'Stns', group: '基建', format: 'int', levels: ['states', 'cities'] },
  { key: 'power_mw', label: 'WRI 电厂装机 MW', labelEn: 'WRI Power MW', short: '装机MW', shortEn: 'MW', group: '基建', format: 'int', levels: ['states', 'cities'] },
  { key: 'elev', label: '平均海拔 m', labelEn: 'Mean Elev m', short: '海拔', shortEn: 'Elev', group: '环境', format: 'm', levels: ['states', 'cities', 'counties'] },
  { key: 'forest', label: '森林覆盖率', labelEn: 'Forest %', short: '森林', shortEn: 'For%', group: '环境', format: 'pct', levels: ['states', 'cities', 'counties'] },
  { key: 'crop', label: '耕地覆盖率', labelEn: 'Cropland %', short: '耕地', shortEn: 'Crp%', group: '环境', format: 'pct', levels: ['states', 'cities', 'counties'] },
  { key: 'builtup', label: '城镇建成占比', labelEn: 'Built-Up %', short: '建成', shortEn: 'Urb%', group: '环境', format: 'pct', levels: ['states', 'cities', 'counties'] },
  { key: 'precip', label: '年均降水量', labelEn: 'Annual Precip', short: '降水', shortEn: 'Prcp', group: '气候', format: 'mm', levels: ['states', 'cities', 'counties'] },
  { key: 'temp', label: '年均气温', labelEn: 'Mean Temp', short: '气温', shortEn: 'Temp', group: '气候', format: 'degc', levels: ['states', 'cities', 'counties'] },
  { key: 'pm25', label: '年均 PM2.5', labelEn: 'Annual PM2.5', short: 'PM2.5', shortEn: 'PM2.5', group: '气候', format: 'dec1', levels: ['states', 'cities', 'counties'] },
  { key: 'seismic', label: 'M≥4.5 地震次', labelEn: 'Earthquakes', short: '地震', shortEn: 'Quake', group: '灾害', format: 'dec1', levels: ['states', 'cities', 'counties'] },
  { key: 'typhoon', label: '台风频次/年', labelEn: 'Typhoons/yr', short: '台风', shortEn: 'Typh', group: '灾害', format: 'dec2', levels: ['states', 'cities', 'counties'] },
];

const FIELD_MAP = new Map(ALL_FIELDS.map((f) => [f.key, f]));

const DEFAULT_COLS: Record<LevelKey, string[]> = {
  states: ['pop', 'gdp_yi', 'gdp_pc', 'growth', 'rd_intensity'],
  cities: ['pop', 'gdp_yi', 'gdp_pc', 'hsr_stns'],
  counties: ['pop', 'growth', 'density', 'hsr_km'],
};

const DEFAULT_XY: Record<LevelKey, { x: string; y: string; s: string }> = {
  states: { x: 'gdp_pc', y: 'income', s: 'pop' },
  cities: { x: 'pop', y: 'gdp_pc', s: 'gdp_yi' },
  counties: { x: 'density', y: 'growth', s: 'pop' },
};

const REGION_COLOR: Record<string, string> = {
  华东: '#3A6FB8',
  华南: '#3E9965',
  华北: '#C84B3E',
  华中: '#D9A73E',
  西南: '#D47436',
  西北: '#8D54B5',
  东北: '#2FA19E',
};

function parseFilterVal(raw: string, fmt: FieldFmt): number | null {
  const s = raw.trim().replace(/[¥$,\s]/g, '').toUpperCase();
  if (!s) return null;
  if (s.endsWith('%')) {
    const n = parseFloat(s.slice(0, -1));
    return Number.isFinite(n) ? n / 100 : null;
  }
  const mults: Record<string, number> = { K: 1e3, M: 1e6, W: 1e4, 万: 1e4, 亿: 1e8 };
  const last = s[s.length - 1];
  const mult = mults[last] ?? 1;
  const n = parseFloat(mult > 1 ? s.slice(0, -1) : s);
  if (!Number.isFinite(n)) return null;
  if ((fmt === 'pct' || fmt === 'signed') && Math.abs(n) > 1.5 && mult === 1) return n / 100;
  return n * mult;
}

function fmtCellVal(v: unknown, fmt: FieldFmt, locale: Locale): string {
  if (v == null) return '–';
  if (fmt === 'text') return String(v);
  const n = Number(v);
  if (!Number.isFinite(n)) return '–';
  switch (fmt) {
    case 'int': return fmtCount3(n, locale);
    case 'yi': return fmtYiCny(n, locale);
    case 'cny': return `¥${Math.round(n).toLocaleString()}`;
    case 'pct': return `${(n * 100).toFixed(1)}%`;
    case 'signed': return fmtSignedPct(n);
    case 'km': return `${n.toFixed(1)} km`;
    case 'm': return `${Math.round(n)} m`;
    case 'mm': return `${Math.round(n)} mm`;
    case 'degc': return `${n.toFixed(1)}°C`;
    case 'dec2': return n.toFixed(2);
    default: return n >= 1000 ? Math.round(n).toLocaleString() : n.toFixed(1);
  }
}

const ROW_H = 29;
const VIEW_H = 280;
const OVERSCAN = 10;

export const CountyExplorerPanel: React.FC<CountyExplorerPanelProps> = ({
  meta,
  dataset,
  cities,
  states,
  world,
  onFlyTo,
}) => {
  const { locale, isEn, L } = useL();
  const { setBrushed, openCity, openState, statScope, setStatScope } = useAppStore();

  const [level, setLevel] = useState<LevelKey>('counties');
  const [colsByLevel, setColsByLevel] = useState<Record<LevelKey, string[]>>(DEFAULT_COLS);
  const [xyByLevel, setXyByLevel] = useState<Record<LevelKey, { x: string; y: string; s: string }>>(DEFAULT_XY);
  const [colsOpen, setColsOpen] = useState(false);

  const [filters, setFilters] = useState<ActiveFilter[]>([]);
  const [fKey, setFKey] = useState('pop');
  const [fOp, setFOp] = useState<ActiveFilter['op']>('>');
  const [fVal, setFVal] = useState('');

  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState('pop');
  const [sortAsc, setSortAsc] = useState(false);
  const [brushedIds, setBrushedIds] = useState<Set<string> | null>(null);
  const [onlySel, setOnlySel] = useState(false);
  const [logX, setLogX] = useState(true);
  const [logY, setLogY] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const stateHexMap = useMemo(() => {
    const m = new Map<string, number[]>();
    for (let i = 0; i < world.n; i++) {
      const sf = world.st[i];
      let arr = m.get(sf);
      if (!arr) { arr = []; m.set(sf, arr); }
      arr.push(i);
    }
    return m;
  }, [world]);

  const stateByFips = useMemo(() => new Map(states.map((s) => [s.fips, s])), [states]);

  const scopedStates = useMemo(
    () => (statScope === 'mainland_31' ? states.filter((s) => s.is_mainland) : states),
    [states, statScope],
  );
  const scopedCities = useMemo(
    () => (statScope === 'mainland_31' ? cities.filter((c) => c.is_mainland) : cities),
    [cities, statScope],
  );

  const availFields = useMemo(() => ALL_FIELDS.filter((f) => f.levels.includes(level)), [level]);
  const numericFields = useMemo(() => availFields.filter((f) => f.format !== 'text'), [availFields]);

  const allRows = useMemo<UnifiedRow[]>(() => {
    if (level === 'states') {
      return scopedStates.map((s) => ({
        id: s.fips,
        name: isEn ? s.name_en : s.short_name,
        sub: s.abbr,
        region: s.region_name,
        area: s.land_km2,
        pop: s.pop,
        density: s.density,
        growth: s.pop_growth_pct ?? null,
        aging_65: s.aging_65 ?? null,
        urbanization: s.urbanization ?? null,
        sex_ratio: s.sex_ratio ?? null,
        college_pct: s.college_pct ?? null,
        gdp_yi: s.gdp_yi_cny,
        gdp_pc: s.gdp_per_cap_cny,
        income: s.income_cny ?? null,
        fiscal_pc: s.fiscal_per_cap ?? null,
        rd_intensity: s.rd_intensity ?? null,
        hsr_km: s.hsr_km_median ?? null,
        hsr_stns: s.hsr_stations ?? null,
        power_mw: s.power_total_mw ?? 0,
        elev: s.elev_mean_m,
        forest: s.land_cover.forest ?? null,
        crop: s.land_cover.crop ?? null,
        builtup: s.land_cover.developed ?? null,
        precip: s.precip_mm ?? null,
        temp: s.temp_c ?? null,
        pm25: s.pm25 ?? null,
        seismic: s.seismic_max ?? null,
        typhoon: s.typhoon_max ?? null,
        x: s.x,
        y: s.y,
        hexIds: stateHexMap.get(s.fips) ?? [],
      }));
    }
    if (level === 'cities') {
      return scopedCities.map((c) => {
        const st = stateByFips.get(c.prov_adcode);
        return {
          id: c.id,
          name: isEn ? c.name_en : c.short_name,
          sub: c.state_abbr,
          region: st?.region_name ?? '',
          area: c.land_km2 ?? null,
          pop: c.pop,
          density: c.density ?? null,
          growth: c.pop_growth_pct ?? null,
          gdp_yi: c.gdp_yi_cny ?? null,
          gdp_pc: c.gdp_per_cap_cny ?? null,
          hsr_km: c.hsr_km ?? null,
          hsr_stns: c.hsr_stations ?? null,
          power_mw: c.power_mw ?? 0,
          elev: c.elev_mean_m ?? null,
          forest: c.forest_pct ?? null,
          crop: c.crop_pct ?? null,
          builtup: c.builtup_pct ?? null,
          precip: c.precip_mm ?? null,
          temp: c.temp_c ?? null,
          pm25: c.pm25 ?? null,
          seismic: c.seismic_m45 ?? null,
          typhoon: c.typhoon_yr ?? null,
          x: c.x,
          y: c.y,
          hexIds: c.hex_ids,
        };
      });
    }
    return (dataset?.rows ?? []).map((r) => ({
      id: r.code,
      name: r.name,
      sub: r.prov_abbr,
      region: r.region,
      area: r.area,
      pop: r.pop20,
      density: r.density,
      growth: r.growth,
      hsr_km: r.hsr_km,
      elev: r.elev,
      forest: r.forest,
      crop: r.crop,
      builtup: r.builtup,
      precip: r.precip,
      temp: r.temp,
      pm25: r.pm25,
      seismic: r.seismic,
      typhoon: r.typhoon,
      x: r.x,
      y: r.y,
      hexIds: r.hex_ids,
    }));
  }, [level, scopedStates, scopedCities, dataset, isEn, stateHexMap, stateByFips]);

  // Reset brush & invalid filters when level changes
  useEffect(() => {
    setBrushedIds(null);
    setBrushed(null);
    setFilters([]);
    setOnlySel(false);
    setSortCol('pop');
    setSortAsc(false);
    if (level === 'counties') { setLogX(true); setLogY(false); }
    else if (level === 'cities') { setLogX(true); setLogY(true); }
    else { setLogX(false); setLogY(false); }
  }, [level, setBrushed]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((row) => {
      if (q && !row.name.toLowerCase().includes(q) && !row.sub.toLowerCase().includes(q) && !row.region.toLowerCase().includes(q)) {
        return false;
      }
      for (const f of filters) {
        const val = row[f.key];
        if (f.op === 'contains') {
          if (val == null || !String(val).toLowerCase().includes(String(f.value).toLowerCase())) return false;
        } else {
          if (typeof val !== 'number' || !Number.isFinite(val)) return false;
          const target = Number(f.value);
          if (f.op === '>' && !(val > target)) return false;
          if (f.op === '≥' && !(val >= target)) return false;
          if (f.op === '<' && !(val < target)) return false;
          if (f.op === '≤' && !(val <= target)) return false;
        }
      }
      return true;
    });
  }, [allRows, search, filters]);

  const displayedRows = useMemo(() => {
    const base = onlySel && brushedIds ? filteredRows.filter((r) => brushedIds.has(r.id)) : filteredRows;
    return [...base].sort((a, b) => {
      const va = a[sortCol];
      const vb = b[sortCol];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return sortAsc ? va - vb : vb - va;
      return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }, [filteredRows, onlySel, brushedIds, sortCol, sortAsc]);

  const activeCols = colsByLevel[level];
  const xy = xyByLevel[level];
  const xSpec = FIELD_MAP.get(xy.x) ?? numericFields[0];
  const ySpec = FIELD_MAP.get(xy.y) ?? numericFields[1];

  const scatterPts = useMemo<ScatterPoint[]>(() => {
    const out: ScatterPoint[] = [];
    for (const r of filteredRows) {
      const xv = r[xy.x];
      const yv = r[xy.y];
      const sv = r[xy.s];
      if (typeof xv !== 'number' || typeof yv !== 'number') continue;
      out.push({
        id: r.id,
        label: r.name,
        sub: r.sub,
        x: xv,
        y: yv,
        r: typeof sv === 'number' && sv > 0 ? sv : 1,
        color: REGION_COLOR[r.region] ?? '#C9A43A',
        hexIds: r.hexIds,
        fly: [r.x, r.y],
      });
    }
    return out;
  }, [filteredRows, xy]);

  // Sync brushed scatter selection to WebGL2 map!
  const handleBrush = (ids: Set<string> | null) => {
    setBrushedIds(ids);
    if (!ids || ids.size === 0) {
      setBrushed(null);
      return;
    }
    const hexSet = new Set<number>();
    for (const r of filteredRows) {
      if (ids.has(r.id)) {
        for (const h of r.hexIds) hexSet.add(h);
      }
    }
    setBrushed(hexSet);
  };

  const addFilter = () => {
    const spec = FIELD_MAP.get(fKey);
    if (!spec || !fVal.trim()) return;
    if (spec.format === 'text' || fOp === 'contains') {
      setFilters((fs) => [...fs, { id: `${Date.now()}`, key: fKey, op: 'contains', value: fVal.trim() }]);
    } else {
      const n = parseFilterVal(fVal, spec.format);
      if (n == null) return;
      setFilters((fs) => [...fs, { id: `${Date.now()}`, key: fKey, op: fOp, value: n }]);
    }
    setFVal('');
  };

  const exportCsv = () => {
    const cols = ['id', 'name', 'sub', 'region', ...activeCols];
    const header = cols.join(',');
    const lines = displayedRows.map((r) =>
      cols.map((c) => {
        const v = r[c];
        if (v == null) return '';
        const s = String(v);
        return s.includes(',') ? `"${s.replace(/"/g, '""')}"` : s;
      }).join(','),
    );
    const blob = new Blob(['\uFEFF' + [header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terra_sinica_${level}_${displayedRows.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Virtual scroll geometry
  const totalCount = displayedRows.length;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const visCount = Math.ceil(VIEW_H / ROW_H) + OVERSCAN * 2;
  const endIdx = Math.min(totalCount, startIdx + visCount);
  const topPad = startIdx * ROW_H;
  const botPad = Math.max(0, (totalCount - endIdx) * ROW_H);
  const slice = displayedRows.slice(startIdx, endIdx);

  const toggleCol = (key: string) => {
    setColsByLevel((prev) => {
      const cur = prev[level];
      const next = cur.includes(key) ? (cur.length > 1 ? cur.filter((k) => k !== key) : cur) : [...cur, key].slice(0, 6);
      return { ...prev, [level]: next };
    });
  };

  return (
    <aside
      className="fixed top-11 left-0 bottom-0 z-30 w-[min(476px,100vw)] flex flex-col border-r overflow-hidden"
      style={{
        background: 'var(--surface-paper)',
        borderColor: 'var(--border-strong)',
        boxShadow: '8px 0 32px rgba(0,0,0,0.42)',
      }}
    >
      <AdvisorMedallionBar activeId="explorer" />

      {/* Level & Scope Switcher */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-black/10 flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <Segmented
          value={level}
          onChange={(v) => setLevel(v as LevelKey)}
          options={[
            { value: 'states', label: L(`省级 (${scopedStates.length})`, `Prov (${scopedStates.length})`) },
            { value: 'cities', label: L(`地市 (${scopedCities.length})`, `Cities (${scopedCities.length})`) },
            { value: 'counties', label: L(`县域 (${(dataset?.count ?? 0).toLocaleString()})`, `Counties (${(dataset?.count ?? 0).toLocaleString()})`) },
          ]}
        />
        {level !== 'counties' && (
          <Segmented
            value={statScope}
            onChange={(v) => setStatScope(v as 'mainland_31' | 'all_34')}
            options={[
              { value: 'mainland_31', label: L('31 省', '31') },
              { value: 'all_34', label: L('34 省', '34') },
            ]}
          />
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
        {/* Dual-Axis Scatter Controls + High-DPI BrushScatter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-1.5 flex-wrap text-[10.5px]">
            <div className="flex items-center gap-1">
              <span className="opacity-65">X</span>
              <select
                value={xy.x}
                onChange={(e) => setXyByLevel((p) => ({ ...p, [level]: { ...p[level], x: e.target.value } }))}
                className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)] text-[10.5px]"
              >
                {numericFields.map((f) => <option key={f.key} value={f.key}>{isEn ? f.labelEn : f.label}</option>)}
              </select>
              <button
                type="button"
                onClick={() => setLogX((v) => !v)}
                className={`px-1.5 py-0.5 rounded border text-[9.5px] cursor-pointer ${logX ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-65'}`}
              >
                log
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="opacity-65">Y</span>
              <select
                value={xy.y}
                onChange={(e) => setXyByLevel((p) => ({ ...p, [level]: { ...p[level], y: e.target.value } }))}
                className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)] text-[10.5px]"
              >
                {numericFields.map((f) => <option key={f.key} value={f.key}>{isEn ? f.labelEn : f.label}</option>)}
              </select>
              <button
                type="button"
                onClick={() => setLogY((v) => !v)}
                className={`px-1.5 py-0.5 rounded border text-[9.5px] cursor-pointer ${logY ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)] opacity-65'}`}
              >
                log
              </button>
            </div>
          </div>

          <BrushScatter
            points={scatterPts}
            xLabel={isEn ? xSpec.labelEn : xSpec.label}
            yLabel={isEn ? ySpec.labelEn : ySpec.label}
            xFmt={xSpec.format === 'yi' ? 'int' : xSpec.format === 'signed' ? 'pct_signed' : xSpec.format}
            yFmt={ySpec.format === 'yi' ? 'int' : ySpec.format === 'signed' ? 'pct_signed' : ySpec.format}
            logX={logX}
            logY={logY}
            height={212}
            selectedIds={brushedIds}
            onBrush={handleBrush}
            onHoverPoint={(p) => {
              if (!brushedIds) setBrushed(p?.hexIds ? new Set(p.hexIds) : null);
            }}
            onClickPoint={(p) => {
              if (level === 'states') openState(p.id);
              else if (level === 'cities') openCity(p.id);
              if (p.fly) onFlyTo(p.fly[0], p.fly[1], level === 'counties' ? 1.5 : 1.1);
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <SwatchLegend items={Object.entries(REGION_COLOR).map(([label, color]) => ({ label, color }))} />
            {brushedIds && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setOnlySel((v) => !v)}
                  className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${onlySel ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)]'}`}
                >
                  {L(`只看框选 (${brushedIds.size})`, `Brushed (${brushedIds.size})`)}
                </button>
                <button
                  type="button"
                  onClick={() => { setBrushedIds(null); setBrushed(null); setOnlySel(false); }}
                  className="px-1.5 py-0.5 rounded text-[10px] border border-[var(--border-hairline)] hover:bg-[var(--surface-paper-hover)] cursor-pointer"
                >
                  {L('清除', 'Clear')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Compound Filter Builder */}
        <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
          <div className="flex items-center gap-1">
            <select
              value={fKey}
              onChange={(e) => setFKey(e.target.value)}
              className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)] text-[10.5px] max-w-[130px]"
            >
              {availFields.map((f) => <option key={f.key} value={f.key}>{isEn ? f.labelEn : f.label}</option>)}
            </select>
            <select
              value={fOp}
              onChange={(e) => setFOp(e.target.value as ActiveFilter['op'])}
              className="px-1.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)] text-[10.5px]"
            >
              <option value=">">&gt;</option>
              <option value="≥">≥</option>
              <option value="<">&lt;</option>
              <option value="≤">≤</option>
              <option value="contains">{L('含', 'has')}</option>
            </select>
            <input
              value={fVal}
              onChange={(e) => setFVal(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addFilter(); }}
              placeholder={L('如 100万 / 20%', 'e.g. 1M / 20%')}
              className="flex-1 min-w-0 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)] text-[10.5px] outline-none"
            />
            <button
              type="button"
              onClick={addFilter}
              className="px-2 py-1 rounded border border-[var(--brass)] bg-[var(--brass-soft)] text-[10.5px] font-semibold flex items-center gap-0.5 cursor-pointer shrink-0"
              style={{ color: 'var(--brass-bright)' }}
            >
              <Plus className="w-3 h-3" /> {L('筛选', 'Add')}
            </button>
          </div>
          {filters.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {filters.map((f) => {
                const sp = FIELD_MAP.get(f.key);
                return (
                  <span key={f.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brass-soft)] border border-[var(--brass)]/50 text-[10px]">
                    {isEn ? sp?.shortEn : sp?.short} {f.op} {typeof f.value === 'number' && sp ? fmtCellVal(f.value, sp.format, locale) : f.value}
                    <button type="button" onClick={() => setFilters((fs) => fs.filter((x) => x.id !== f.id))} className="cursor-pointer opacity-70 hover:opacity-100">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Search + Column Picker + CSV Export */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-1.5 px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]">
            <Search className="w-3 h-3 opacity-55 shrink-0" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setScrollTop(0); if (tableRef.current) tableRef.current.scrollTop = 0; }}
              placeholder={L(`搜索 ${allRows.length.toLocaleString()} 条记录...`, `Filter ${allRows.length.toLocaleString()} rows...`)}
              className="w-full bg-transparent outline-none text-[11px]"
            />
            <span className="text-[10px] font-mono-num opacity-65 shrink-0">{totalCount.toLocaleString()}</span>
          </div>
          <button
            type="button"
            onClick={() => setColsOpen((v) => !v)}
            className={`px-2 py-1 rounded-md border text-[10.5px] flex items-center gap-1 cursor-pointer ${colsOpen ? 'border-[var(--brass)] bg-[var(--brass-soft)]' : 'border-[var(--border-hairline)]'}`}
          >
            <Columns className="w-3 h-3" /> {L('列', 'Cols')}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-2 py-1 rounded-md border border-[var(--border-hairline)] hover:border-[var(--brass)] text-[10.5px] flex items-center gap-1 cursor-pointer"
            title={L('导出当前筛选结果为 CSV', 'Export current filtered table to CSV')}
          >
            <Download className="w-3 h-3" /> CSV
          </button>
        </div>

        {colsOpen && (
          <div className="p-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/80 flex flex-wrap gap-1">
            {availFields.map((f) => {
              const on = activeCols.includes(f.key);
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => toggleCol(f.key)}
                  className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer transition ${
                    on ? 'border-[var(--brass)] bg-[var(--brass-soft)] font-semibold' : 'border-[var(--border-hairline)] opacity-65 hover:opacity-100'
                  }`}
                >
                  {isEn ? f.shortEn : f.short}
                </button>
              );
            })}
          </div>
        )}

        {/* True Virtual-Scrolled Full Table */}
        <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden bg-black/15">
          <div
            ref={tableRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            className="overflow-y-auto"
            style={{ maxHeight: VIEW_H }}
          >
            <table className="w-full text-[11px] border-collapse">
              <thead className="sticky top-0 z-10 border-b border-[var(--border-hairline)]" style={{ background: 'var(--surface-paper)' }}>
                <tr>
                  <th className="py-1.5 pl-2 pr-1 text-left opacity-45 font-mono-num w-7">#</th>
                  <th
                    onClick={() => { if (sortCol === 'name') setSortAsc((a) => !a); else { setSortCol('name'); setSortAsc(true); } }}
                    className="py-1.5 px-1.5 text-left font-semibold opacity-80 cursor-pointer select-none"
                  >
                    {L('名称', 'Name')}
                  </th>
                  {activeCols.map((ck) => {
                    const sp = FIELD_MAP.get(ck);
                    return (
                      <th
                        key={ck}
                        onClick={() => { if (sortCol === ck) setSortAsc((a) => !a); else { setSortCol(ck); setSortAsc(false); } }}
                        className="py-1.5 px-1.5 text-right font-semibold opacity-80 cursor-pointer select-none whitespace-nowrap"
                      >
                        <span className="inline-flex items-center gap-0.5">
                          {isEn ? sp?.shortEn : sp?.short}
                          {sortCol === ck && (sortAsc ? <ArrowUp className="w-2.5 h-2.5" /> : <ArrowDown className="w-2.5 h-2.5" />)}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {topPad > 0 && <tr aria-hidden="true"><td colSpan={activeCols.length + 2} style={{ height: topPad, padding: 0, border: 0 }} /></tr>}
                {slice.map((r, i) => {
                  const idx = startIdx + i;
                  const isSel = brushedIds?.has(r.id);
                  return (
                    <tr
                      key={r.id}
                      style={{ height: ROW_H }}
                      onMouseEnter={() => { if (!brushedIds) setBrushed(new Set(r.hexIds)); }}
                      onMouseLeave={() => { if (!brushedIds) setBrushed(null); }}
                      onClick={() => {
                        if (level === 'states') openState(r.id);
                        else if (level === 'cities') openCity(r.id);
                        onFlyTo(r.x, r.y, level === 'counties' ? 1.5 : 1.0);
                      }}
                      className={`border-b border-white/[0.04] cursor-pointer transition ${
                        isSel ? 'bg-[var(--brass-soft)]' : 'hover:bg-[var(--surface-paper-hover)]'
                      }`}
                    >
                      <td className="py-1 pl-2 pr-1 font-mono-num opacity-45 text-[10px]">{idx + 1}</td>
                      <td className="py-1 px-1.5 font-medium truncate max-w-[115px]">
                        {r.name}
                        {level !== 'states' && <span className="opacity-50 text-[9.5px] ml-1">{r.sub}</span>}
                      </td>
                      {activeCols.map((ck) => {
                        const sp = FIELD_MAP.get(ck);
                        return (
                          <td key={ck} className="py-1 px-1.5 text-right font-mono-num whitespace-nowrap">
                            {sp ? fmtCellVal(r[ck], sp.format, locale) : '–'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                {botPad > 0 && <tr aria-hidden="true"><td colSpan={activeCols.length + 2} style={{ height: botPad, padding: 0, border: 0 }} /></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <SourcesFooter
          sources={meta.sources}
          sourceIds={['census7_county', 'nbs_census7_structure', 'wiki_prefecture_gdp', 'osm_rail', 'acag_pm25']}
          notes={[
            L('县级表含大陆 31 省全部 2,847 个七普县级单元（2,396 县具可比十年增速），环境与高铁指标按县格交集面积加权合成。', 'County table covers all 2,847 Mainland 31 2020 Census county units (2,396 with comparable 10-yr growth); terrain/climate/HSR metrics are area-weighted across intersecting hexes.'),
          ]}
        />
      </div>
    </aside>
  );
};
