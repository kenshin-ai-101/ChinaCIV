import React from 'react';
import { Compass, MapPin, Mountain, X } from 'lucide-react';
import { formatGdpCny, formatPopZh } from '../features/lenses/lensConfig';
import { useL } from '../i18n';
import type { CityRecord, StateRecord, WorldHexData } from '../types/world';

interface DetailDrawerProps {
  selectedCity: CityRecord | null;
  selectedState: StateRecord | null;
  world: WorldHexData;
  cities: CityRecord[];
  stateByFips: Map<string, StateRecord>;
  onSelectCity: (id: string) => void;
  onSelectState: (fips: string) => void;
  onFlyClose: (x: number, y: number) => void;
  onClose: () => void;
}

const LC_BARS: { key: string; zh: string; en: string; color: string }[] = [
  { key: 'forest', zh: '林地', en: 'Forest', color: '#3E8F5B' },
  { key: 'crop', zh: '耕地', en: 'Cropland', color: '#C2B14E' },
  { key: 'grass', zh: '草原', en: 'Grassland', color: '#8EA85A' },
  { key: 'shrub', zh: '灌丛', en: 'Shrub', color: '#B49A64' },
  { key: 'wetland', zh: '湿地', en: 'Wetland', color: '#458B84' },
  { key: 'developed', zh: '城镇', en: 'Built-Up', color: '#8C8882' },
];

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  selectedCity,
  selectedState,
  world,
  cities,
  stateByFips,
  onSelectCity,
  onSelectState,
  onFlyClose,
  onClose,
}) => {
  const { locale, isEn, L } = useL();
  if (!selectedCity && !selectedState) return null;

  const cityById = new Map(cities.map((c) => [c.id, c]));

  return (
    <aside className="atlas-panel-brass fixed top-14 right-3 bottom-3 w-[min(372px,calc(100vw-24px))] z-30 rounded-xl flex flex-col overflow-hidden">
      {selectedState && (
        <>
          <div className="p-3.5 border-b border-[var(--border-hairline)] flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)]" style={{ color: 'var(--brass-bright)' }}>
                  {selectedState.abbr} · {isEn ? selectedState.region_en : selectedState.region_name}
                </span>
                {!selectedState.is_mainland && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--brass)] opacity-85">
                    {L('独立统计口径', 'Independent Official Series')}
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg font-bold m-0 mt-1" style={{ color: 'var(--brass-bright)' }}>
                {isEn ? `${selectedState.name_en} (${selectedState.name})` : selectedState.name}
              </h2>
              <div className="text-[11px] opacity-70 mt-0.5">
                {L(`省会 / 驻地：${selectedState.capital}`, `Capital: ${selectedState.capital_en}`)} · GB {selectedState.fips}
              </div>
            </div>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 overflow-y-auto space-y-4 flex-1 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65">{L('2024 常住人口', '2024 Population')}</div>
                <div className="font-mono-num text-base font-bold mt-0.5">{formatPopZh(selectedState.pop, locale)}</div>
                <div className="text-[10px] opacity-65 font-mono-num">{selectedState.density} {L('人/km²', '/km²')}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65">{L('2024 地区生产总值', '2024 GDP (CNY)')}</div>
                <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: 'var(--y-gold)' }}>
                  {formatGdpCny(selectedState.gdp_yi_cny, locale)}
                </div>
                <div className="text-[10px] opacity-65 font-mono-num">
                  {L('人均', 'Per cap')} ¥{(selectedState.gdp_per_cap_cny / 10000).toFixed(2)}{L('万', '×10K')}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65">{L('25 km 六角格规模', '25 km Hex Span')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">{selectedState.hex_count} {L('格', 'hexes')}</div>
                <div className="text-[10px] opacity-65 font-mono-num">{Math.round(selectedState.land_km2).toLocaleString()} km²</div>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65">{L('省域平均海拔', 'Mean Elevation')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">{Math.round(selectedState.elev_mean_m).toLocaleString()} m</div>
                <div className="text-[10px] opacity-65">NOAA ETOPO 2022</div>
              </div>
            </div>

            {/* Land cover composition */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold opacity-80">{L('地表覆被构成（EarthEnv 1km 实测）', 'Land Cover Mix (EarthEnv 1km)')}</div>
              <div className="h-3 rounded-full overflow-hidden flex bg-black/25">
                {LC_BARS.map((b) => {
                  const v = (selectedState.land_cover[b.key] ?? 0) * 100;
                  if (v < 0.8) return null;
                  return <div key={b.key} style={{ width: `${v}%`, background: b.color }} title={`${isEn ? b.en : b.zh}: ${v.toFixed(1)}%`} />;
                })}
              </div>
              <div className="grid grid-cols-3 gap-1 text-[10.5px]">
                {LC_BARS.map((b) => (
                  <div key={b.key} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: b.color }} />
                    <span className="opacity-75">{isEn ? b.en : b.zh}</span>
                    <b className="font-mono-num ml-auto">{((selectedState.land_cover[b.key] ?? 0) * 100).toFixed(0)}%</b>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Cities */}
            {selectedState.top_cities.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold opacity-80">{L('主要城市', 'Major Cities')}</div>
                <div className="space-y-1">
                  {selectedState.top_cities.map((cid) => {
                    const c = cityById.get(cid);
                    if (!c) return null;
                    return (
                      <button
                        key={cid}
                        onClick={() => onSelectCity(cid)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--surface-paper-subtle)] hover:bg-[var(--surface-paper-hover)] border border-[var(--border-hairline)] flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-semibold">
                          {c.is_capital ? '★ ' : ''}{isEn ? c.name_en : c.name}
                        </span>
                        <span className="font-mono-num text-[11px] opacity-80">{formatPopZh(c.pop, locale)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-lg border border-[var(--border-hairline)] text-[10.5px] opacity-75 leading-relaxed">
              <b>{L('官方统计口径：', 'Official Source: ')}</b>
              {isEn ? selectedState.stat_note_en : selectedState.stat_note_zh}
            </div>
          </div>
        </>
      )}

      {selectedCity && (() => {
        const st = stateByFips.get(selectedCity.prov_adcode);
        const hids = selectedCity.hex_ids;
        const avgElev = hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.elev[h] || 0), 0) / hids.length) : 0;
        const avgForest = hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.pct?.f[h] || 0), 0) / hids.length) : 0;
        const avgCrop = hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.pct?.c[h] || 0), 0) / hids.length) : 0;
        const avgUrban = hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.pct?.d[h] || 0), 0) / hids.length) : 0;
        const hasRiver = hids.some((h) => world.river[h] === 1);

        return (
          <>
            <div className="p-3.5 border-b border-[var(--border-hairline)] flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedCity.is_capital && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                      ★ {L('国家首都 · 天安门 / 天坛地标', 'National Capital')}
                    </span>
                  )}
                  {selectedCity.is_historical_capital && !selectedCity.is_capital && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)]" style={{ color: 'var(--brass-bright)' }}>
                      {L('历史古都', 'Historical Capital')}
                    </span>
                  )}
                  {st && (
                    <button
                      onClick={() => onSelectState(st.fips)}
                      className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-[var(--border-hairline)] hover:border-[var(--brass)] cursor-pointer"
                    >
                      {isEn ? st.name_en : st.name} →
                    </button>
                  )}
                </div>
                <h2 className="font-display text-lg font-bold m-0 mt-1.5" style={{ color: 'var(--brass-bright)' }}>
                  {isEn ? `${selectedCity.name_en} (${selectedCity.short_name})` : selectedCity.name}
                </h2>
              </div>
              <button onClick={onClose} className="p-1 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('人口规模（WorldPop 校准）', 'Population (Calibrated)')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5">{formatPopZh(selectedCity.pop, locale)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('市域覆盖六角格', 'City Territory')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5">{hids.length} {L('格', 'hexes')}</div>
                  <div className="text-[10px] opacity-65 font-mono-num">≈ {(hids.length * 541).toLocaleString()} km²</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65 flex items-center gap-1"><Mountain className="w-3 h-3" /> {L('市域均海拔', 'Mean Elev.')}</div>
                  <div className="font-mono-num text-sm font-bold mt-0.5">{avgElev} m</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65 flex items-center gap-1"><Compass className="w-3 h-3" /> {L('水系特征', 'Hydrography')}</div>
                  <div className="text-xs font-bold mt-0.5">
                    {hasRiver ? L('主要江河/运河穿境', 'Major River / Canal') : L('内陆/沿海地貌', 'Inland / Coastal')}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] space-y-2">
                <div className="text-[11px] font-bold opacity-80">{L('市域地表覆被摘要', 'City Land Cover Summary')}</div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono-num">
                  <div>
                    <div className="text-[10px] font-sans opacity-65">{L('森林', 'Forest')}</div>
                    <div className="text-sm font-bold text-emerald-400">{avgForest}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans opacity-65">{L('耕地', 'Cropland')}</div>
                    <div className="text-sm font-bold text-amber-300">{avgCrop}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-sans opacity-65">{L('城镇建成', 'Built-Up')}</div>
                    <div className="text-sm font-bold text-sky-300">{avgUrban}%</div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => onFlyClose(selectedCity.x, selectedCity.y)}
                className="w-full py-2 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer border transition"
                style={{ background: 'var(--brass-soft)', borderColor: 'var(--brass)', color: 'var(--brass-bright)' }}
              >
                <MapPin className="w-3.5 h-3.5" />
                {L('抵近俯瞰 3D 城市城郭天际线', 'Zoom In to 3D City Skyline')}
              </button>

              <div className="p-2.5 rounded-lg border border-[var(--border-hairline)] text-[10.5px] opacity-70 leading-relaxed">
                {L(
                  'Milestone 1 MVP 阶段已打通 34 省行政区划底图、25 km 六角网格与真实地形/覆被/人口底座；Milestone 2/3 将继续灌入 24 种全量数据视角、10 类城市特色城区、40+ 条国家大动脉与 60 座中华奇观。',
                  'Milestone 1 MVP delivers 34-province boundaries, 25 km equal-area hex grid, real DEM/land cover/WorldPop layers & dual themes. Milestones 2–3 will add all 24 lenses, 10 city districts, 40+ national corridors, and 60 wonders.',
                )}
              </div>
            </div>
          </>
        );
      })()}
    </aside>
  );
};
