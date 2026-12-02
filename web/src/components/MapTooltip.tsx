/**
 * [INPUT]: 依赖 engine/picking 的 PickedItem，依赖 features/lenses/lensConfig 的格式化与 GRANULARITY_LABEL，依赖 i18n
 * [OUTPUT]: 对外提供 MapTooltip 组件（城市与六边形悬停框）
 * [POS]: components 的悬停信息卡，被 App 渲染；当前视角值旁显示口径徽章，地市 GDP 等逐省年份不一的视角显示该省年份
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React from 'react';
import type { PickedItem } from '../engine/picking';
import { GRANULARITY_LABEL, formatGdpCny, formatMetric, formatPopZh } from '../features/lenses/lensConfig';
import { BIOME_NAMES, RELIEF_NAMES, useL } from '../i18n';
import type { LensMeta, StateRecord, WorldHexData } from '../types/world';

interface MapTooltipProps {
  x: number;
  y: number;
  picked: PickedItem | null;
  world: WorldHexData;
  activeLens: LensMeta | null;
  stateByFips: Map<string, StateRecord>;
}

function fmtDms(val: number, pos: string, neg: string): string {
  const hem = val >= 0 ? pos : neg;
  const abs = Math.abs(val);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}'${hem}`;
}

export const MapTooltip: React.FC<MapTooltipProps> = ({ x, y, picked, world, activeLens, stateByFips }) => {
  const { locale, isEn, L } = useL();
  if (!picked) return null;

  const boxW = 264;
  const estH = 175;
  let left = x + 16;
  if (left + boxW > window.innerWidth - 12) left = Math.max(10, x - boxW - 16);
  const top = Math.max(54, Math.min(window.innerHeight - estH - 12, y + 16));

  return (
    <div
      className="atlas-panel-brass fixed z-40 pointer-events-none rounded-xl px-3 py-2.5 text-xs shadow-2xl"
      style={{ left, top, width: boxW }}
    >
      {picked.kind === 'city' && (() => {
        const c = picked.city;
        const st = stateByFips.get(c.prov_adcode);
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold" style={{ color: c.is_capital ? 'var(--brass-bright)' : undefined }}>
                {c.is_capital ? '★ ' : ''}{isEn ? c.name_en : c.name}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--brass-soft)] shrink-0" style={{ color: 'var(--brass-bright)' }}>
                {st ? (isEn ? st.name_en : st.abbr) : c.state_abbr}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--border-hairline)] text-[11px]">
              <div>
                {L('估算人口', 'Pop')} <b className="font-mono-num">{formatPopZh(c.pop, locale)}</b>
              </div>
              <div>
                {L('辖区六角格', 'Hexes')} <b className="font-mono-num">{c.hex_ids.length}</b>
              </div>
              {c.gdp_yi_cny != null && (
                <div className="col-span-2">
                  {c.gdp_year ? `${c.gdp_year} GDP ` : 'GDP '}
                  <b className="font-mono-num" style={{ color: 'var(--y-gold)' }}>{formatGdpCny(c.gdp_yi_cny, locale)}</b>
                </div>
              )}
            </div>
            <div className="text-[10px] pt-0.5 opacity-75" style={{ color: 'var(--brass-bright)' }}>
              {L('点击查看城市详情并聚焦 →', 'Click to inspect & zoom →')}
            </div>
          </div>
        );
      })()}

      {picked.kind === 'hex' && (() => {
        const i = picked.hexId;
        const st = stateByFips.get(world.st[i]);
        const prefName = world.pref_name?.[i] || st?.name || world.fips[i];
        const lensVal = activeLens ? world.lenses[activeLens.id]?.[i] : null;
        const lon = world.lon?.[i];
        const lat = world.lat?.[i];
        const fPct = world.pct?.f[i] ?? 0;
        const cPct = world.pct?.c[i] ?? 0;
        const dPct = world.pct?.d[i] ?? 0;

        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[13px] truncate">{prefName}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--brass-soft)] font-semibold shrink-0" style={{ color: 'var(--brass-bright)' }}>
                {st ? (isEn ? st.name_en : st.short_name) : ''}
              </span>
            </div>

            <div className="text-[11px] opacity-80">
              {(world.cover?.[i] ?? 0) > 0 && BIOME_NAMES[locale][world.biome[i]] + ' · '}{world.lenses.elevation?.[i] != null && RELIEF_NAMES[locale][world.rcls[i]] + ' · '} {L('海拔', 'Elev.')}{' '}
              <b className="font-mono-num">{formatMetric(world.lenses.elevation?.[i], 'm', locale)}</b>
              {world.river[i] === 1 && (
                <span className="text-sky-400 font-semibold">{L(' · 淡水河道', ' · River')}</span>
              )}
            </div>

            {lat != null && lon != null && (
              <div className="text-[10px] font-mono-num opacity-65 flex items-center justify-between">
                <span>{fmtDms(lat, 'N', 'S')}, {fmtDms(lon, 'E', 'W')}</span>
                <span>{L('格网人口', 'Hex Pop')} {formatPopZh(world.pop[i] || 0, locale)}</span>
              </div>
            )}

            {activeLens && (
              <div className="px-2 py-1 rounded-lg bg-[var(--brass-soft)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium truncate">{isEn ? activeLens.name_en : activeLens.name}</span>
                  <span className="font-mono-num font-bold text-xs shrink-0" style={{ color: 'var(--brass-bright)' }}>
                    {formatMetric(lensVal, activeLens.format, locale)}
                  </span>
                </div>
                {activeLens.granularity && activeLens.granularity !== 'hex' && activeLens.granularity !== 'county' && (
                  <div className="text-[9.5px] opacity-75 mt-0.5">
                    {L(...(GRANULARITY_LABEL[activeLens.granularity] ?? GRANULARITY_LABEL.hex))}
                    {activeLens.vintage_by_prov?.[world.st[i]] ? ` · ${activeLens.vintage_by_prov[world.st[i]]}` : ''}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[var(--border-hairline)] text-[10px] font-mono-num opacity-80">
              <div>{L('森林', 'Forest')} <b>{world.lenses.forest?.[i] != null ? fPct + '%' : '—'}</b></div>
              <div>{L('耕地', 'Crop')} <b>{world.lenses.cropland?.[i] != null ? cPct + '%' : '—'}</b></div>
              <div>{L('城镇', 'Urban')} <b>{world.lenses.builtup?.[i] != null ? dPct + '%' : '—'}</b></div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
