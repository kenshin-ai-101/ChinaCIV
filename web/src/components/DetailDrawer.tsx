/**
 * [INPUT]: 依赖 types/world 的 CityRecord/StateRecord/WorldHexData、store/useAppStore、features/lenses/lensConfig
 * [OUTPUT]: 对外提供 DetailDrawer（地级及以上文明城市详情抽屉）
 * [POS]: 选中城市时在右侧呈现城市宏观、P2 地市 GDP、十年人口增速、P1 高铁/电厂/气候/PM2.5 与一键双城 PK 入口；省级视图已升级为 StatePanel
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React from 'react';
import { Compass, MapPin, Mountain, Scale, TrainFront, X, Zap } from 'lucide-react';
import { formatGdpCny, formatMetric, formatPopZh } from '../features/lenses/lensConfig';
import { useAppStore } from '../store/useAppStore';
import { useL } from '../i18n';
import type { CityRecord, StateRecord, WorldHexData } from '../types/world';

interface DetailDrawerProps {
  selectedCity: CityRecord | null;
  world: WorldHexData;
  stateByFips: Map<string, StateRecord>;
  onSelectState: (fips: string) => void;
  onFlyClose: (x: number, y: number) => void;
  onClose: () => void;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  selectedCity,
  world,
  stateByFips,
  onSelectState,
  onFlyClose,
  onClose,
}) => {
  const { locale, isEn, L } = useL();
  const { openShowdown } = useAppStore();
  if (!selectedCity) return null;

  const st = stateByFips.get(selectedCity.prov_adcode);
  const hids = selectedCity.hex_ids;
  const avgElev = selectedCity.elev_mean_m != null
    ? Math.round(selectedCity.elev_mean_m)
    : hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.elev[h] || 0), 0) / hids.length) : 0;
  const avgForest = selectedCity.forest_pct != null ? Math.round(selectedCity.forest_pct * 100) : 0;
  const avgCrop = selectedCity.crop_pct != null ? Math.round(selectedCity.crop_pct * 100) : 0;
  const avgUrban = selectedCity.builtup_pct != null ? Math.round(selectedCity.builtup_pct * 100) : 0;
  const hasRiver = hids.some((h) => world.river[h] === 1);

  return (
    <aside className="atlas-panel-brass fixed top-14 right-3 bottom-3 w-[min(390px,calc(100vw-24px))] z-30 rounded-2xl flex flex-col overflow-hidden">
      <div className="p-3.5 border-b border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/75 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedCity.is_capital && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                ★ {L('国家首都', 'National Capital')}
              </span>
            )}
            {selectedCity.is_historical_capital && !selectedCity.is_capital && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)]" style={{ color: 'var(--brass-bright)' }}>
                {L('历史古都', 'Historical Capital')}
              </span>
            )}
            {st && (
              <button
                type="button"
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
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => openShowdown('city', selectedCity.id, selectedCity.id === '310000' ? '110000' : '310000')}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--brass-soft)] border border-[var(--brass)]/50 cursor-pointer"
            style={{ color: 'var(--brass-bright)' }}
          >
            <Scale className="w-3.5 h-3.5" /> {L('PK', 'VS')}
          </button>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3.5 overflow-y-auto space-y-3.5 flex-1 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65">{L('常住人口', 'Population')}</div>
            <div className="font-mono-num text-sm font-bold mt-0.5">{formatPopZh(selectedCity.pop, locale)}</div>
            <div className="text-[10px] opacity-60 font-mono-num">
              {selectedCity.pop_growth_pct != null
                ? `${L('十年增速', '10yr')} ${formatMetric(selectedCity.pop_growth_pct, 'pct_signed', locale)}`
                : `${selectedCity.density ?? '–'} ${L('人/km²', '/km²')}`}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65">
              {L('地区 GDP', 'City GDP')}{selectedCity.gdp_year ? ` (${selectedCity.gdp_year})` : ''}
            </div>
            <div className="font-mono-num text-sm font-bold mt-0.5" style={{ color: 'var(--y-gold)' }}>
              {selectedCity.gdp_yi_cny != null ? formatGdpCny(selectedCity.gdp_yi_cny, locale) : L('无观测', 'No data')}
            </div>
            <div className="text-[10px] opacity-60 font-mono-num">
              {selectedCity.gdp_per_cap_cny != null
                ? `${L('人均', '/cap')} ¥${selectedCity.gdp_per_cap_cny.toLocaleString()}`
                : L('待补录口径', 'Unreported')}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <TrainFront className="w-3 h-3" /> {L('高铁客运站 (OSM)', 'HSR Stations')}
            </div>
            <div className="font-mono-num text-sm font-bold mt-0.5">
              {selectedCity.hsr_stations != null ? `${selectedCity.hsr_stations} ${L('座', 'stns')}` : L('无观测', 'No data')}
            </div>
            <div className="text-[10px] opacity-60 font-mono-num">
              {selectedCity.hsr_km != null ? `${L('主城距站', 'Nearest')} ${selectedCity.hsr_km.toFixed(1)} km` : '–'}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <Zap className="w-3 h-3" /> {L('WRI 电厂装机', 'WRI Power')}
            </div>
            <div className="font-mono-num text-sm font-bold mt-0.5">
              {selectedCity.power_mw ? `${(selectedCity.power_mw / 1000).toFixed(2)} GW` : '0 GW'}
            </div>
            <div className="text-[10px] opacity-60 font-mono-num">
              {selectedCity.power_plants ?? 0} {L('座入图电厂', 'mapped plants')}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <Mountain className="w-3 h-3" /> {L('海拔 / 降水量', 'Elev / Precip')}
            </div>
            <div className="font-mono-num text-sm font-bold mt-0.5">{avgElev.toLocaleString()} m</div>
            <div className="text-[10px] opacity-60 font-mono-num">
              {selectedCity.precip_mm != null ? `${Math.round(selectedCity.precip_mm)} mm` : '–'} · {selectedCity.temp_c != null ? `${selectedCity.temp_c.toFixed(1)}°C` : '–'}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
            <div className="text-[10px] opacity-65 flex items-center gap-1">
              <Compass className="w-3 h-3" /> {L('PM2.5 / 水系', 'PM2.5 / Water')}
            </div>
            <div className="font-mono-num text-sm font-bold mt-0.5">
              {selectedCity.pm25 != null ? `${selectedCity.pm25.toFixed(1)} µg/m³` : L('无观测', 'No data')}
            </div>
            <div className="text-[10px] opacity-60 truncate">
              {hasRiver ? L('主要江河/运河穿境', 'Major River / Canal') : L('内陆/沿海地貌', 'Inland / Coastal')}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/65 border border-[var(--border-hairline)] space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold opacity-85">
            <span>{L('市域地表覆被摘要', 'City Land Cover')}</span>
            <span className="font-mono-num opacity-70">{hids.length} {L('格', 'hex')} · ≈{Math.round(selectedCity.land_km2 ?? hids.length * 541).toLocaleString()} km²</span>
          </div>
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
          type="button"
          onClick={() => onFlyClose(selectedCity.x, selectedCity.y)}
          className="w-full py-2 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer border transition"
          style={{ background: 'var(--brass-soft)', borderColor: 'var(--brass)', color: 'var(--brass-bright)' }}
        >
          <MapPin className="w-3.5 h-3.5" />
          {L('抵近俯瞰 3D 城市城郭天际线', 'Zoom In to 3D City Skyline')}
        </button>

        <div className="p-2.5 rounded-lg border border-[var(--border-hairline)] text-[10px] opacity-70 leading-relaxed">
          {L(
            '地市 GDP 来自 P2 英文维基汇编（各省 2021–2023 年份不一，已与年鉴省 GDP 核对；直辖市/港澳为 2024 官方公报）；10 类特色城区与完整《城市指挥视图》将在 P5 接入产业名录后上线。',
            'Prefecture GDP from P2 enwiki series (2021–2023 verified vs NBS provincial totals; 2024 official for municipalities/SARs). 10 city districts & full Command View arrive in P5.',
          )}
        </div>
      </div>
    </aside>
  );
};
