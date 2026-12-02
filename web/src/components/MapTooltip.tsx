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

      {picked.kind === 'wonder' && (() => {
        const w = picked.wonder;
        const st = stateByFips.get(w.prov_adcode);
        const catMeta: Record<string, [string, string, string]> = {
          natural: ['自然奇观', 'Natural Wonder', '#3E9E6B'],
          cultural: ['人文遗产', 'Cultural Heritage', '#C96144'],
          university: ['顶尖高校', 'Top University', '#4E89D8'],
          megaproject: ['超级工程', 'Mega-Project', '#DFA83C'],
        };
        const [czh, cen, ccol] = catMeta[w.category] ?? ['中华奇观', 'Wonder', '#DFA83C'];
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold" style={{ color: 'var(--brass-bright)' }}>
                ✦ {isEn ? w.name_en : w.name_zh}
              </span>
              <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded shrink-0 text-white" style={{ background: ccol }}>
                {L(czh, cen)}
              </span>
            </div>
            <div className="text-[10.5px] opacity-80 flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]">
              <span className="truncate">{isEn ? w.place_en : w.place_zh}</span>
              {st && <span className="shrink-0 opacity-75">{isEn ? st.name_en : st.abbr}</span>}
            </div>
            <div className="text-[10.5px] font-semibold" style={{ color: 'var(--y-gold)' }}>
              {isEn ? w.designation_en : w.designation_zh}
            </div>
            <div className="text-[10.5px] font-mono-num opacity-90">{isEn ? w.spec_en : w.spec_zh}</div>
            <div className="text-[10.5px] opacity-80 leading-snug">{isEn ? w.summary_en : w.summary_zh}</div>
            <div className="text-[10px] pt-0.5 opacity-75" style={{ color: 'var(--brass-bright)' }}>
              {L('点击聚焦并打开所在城市指挥视图 →', 'Click to fly & inspect city →')}
            </div>
          </div>
        );
      })()}

      {picked.kind === 'airport' && (() => {
        const [, , pax, cargoT, mov, rank, nameZh, iata, pad, intlPax, paxYoy] = picked.pt;
        const st = stateByFips.get(pad);
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold" style={{ color: 'var(--brass-bright)' }}>
                ✈ {nameZh}
              </span>
              <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-[var(--brass-soft)] shrink-0" style={{ color: 'var(--brass-bright)' }}>
                {iata} · #{rank}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--border-hairline)] text-[11px]">
              <div>
                {L('2025 旅客', '2025 Pax')}{' '}
                <b className="font-mono-num">{(pax / 1e4).toFixed(1)}{L('万', '0K')}</b>
                {paxYoy != null && <span className="text-[10px] opacity-70 ml-1">({paxYoy >= 0 ? '+' : ''}{paxYoy}%)</span>}
              </div>
              <div>
                {L('货邮', 'Cargo')}{' '}
                <b className="font-mono-num">{cargoT >= 10000 ? `${(cargoT / 1e4).toFixed(1)}${L('万t', '0Kt')}` : `${Math.round(cargoT).toLocaleString()} t`}</b>
              </div>
              <div>
                {L('起降架次', 'Movements')} <b className="font-mono-num">{(mov / 1e4).toFixed(1)}{L('万', '0K')}</b>
              </div>
              <div>
                {L('归属省', 'Prov.')} <b>{st ? (isEn ? st.name_en : st.short_name) : '–'}</b>
              </div>
              {intlPax != null && intlPax > 0 && (
                <div className="col-span-2 text-[10.5px] opacity-85">
                  {L('国际航线旅客', 'Intl Pax')} <b className="font-mono-num">{(intlPax / 1e4).toFixed(1)}{L('万人次', '0K')}</b>
                </div>
              )}
            </div>
            <div className="text-[9.5px] opacity-65">{L('来源：中国民航局 2025 生产统计公报', 'Source: CAAC 2025 Airport Communique')}</div>
          </div>
        );
      })()}

      {picked.kind === 'port' && (() => {
        const [, , cargoWt, foreignWt, teuW, kindIdx, nameZh, nameEn, pad, cargoYoy, teuYoy] = picked.pt;
        const st = stateByFips.get(pad);
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold" style={{ color: 'var(--brass-bright)' }}>
                ⚓ {isEn ? nameEn : `${nameZh}${nameZh.endsWith('港') ? '' : '港'}`}
              </span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--brass-soft)] shrink-0" style={{ color: 'var(--brass-bright)' }}>
                {kindIdx === 0 ? L('沿海大港', 'Coastal') : L('内河港', 'Inland')} · {st ? st.abbr : ''}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--border-hairline)] text-[11px]">
              <div>
                {L('2025 货物', '2025 Cargo')}{' '}
                <b className="font-mono-num" style={{ color: 'var(--y-gold)' }}>
                  {cargoWt >= 10000 ? `${(cargoWt / 10000).toFixed(2)}${L('亿吨', '00Mt')}` : `${cargoWt.toLocaleString()}${L('万吨', '0Kt')}`}
                </b>
                {cargoYoy != null && <span className="text-[10px] opacity-70 ml-1">({cargoYoy >= 0 ? '+' : ''}{cargoYoy}%)</span>}
              </div>
              <div>
                {L('集装箱', 'TEU')}{' '}
                <b className="font-mono-num">
                  {teuW != null ? `${teuW.toLocaleString()}${L('万', '0K')}` : L('无观测', 'N/A')}
                </b>
                {teuYoy != null && <span className="text-[10px] opacity-70 ml-1">({teuYoy >= 0 ? '+' : ''}{teuYoy}%)</span>}
              </div>
              {foreignWt != null && (
                <div className="col-span-2 text-[10.5px] opacity-85">
                  {L('外贸货物吞吐量', 'Foreign Cargo')}{' '}
                  <b className="font-mono-num">
                    {foreignWt >= 10000 ? `${(foreignWt / 10000).toFixed(2)}${L('亿吨', '00Mt')}` : `${foreignWt.toLocaleString()}${L('万吨', '0Kt')}`}
                  </b>
                </div>
              )}
            </div>
            <div className="text-[9.5px] opacity-65">{L('来源：交通运输部 2025 港口吞吐量公报', 'Source: MOT 2025 Port Statistics')}</div>
          </div>
        );
      })()}

      {picked.kind === 'corridor' && (() => {
        const c = picked.corridor;
        const modeLbl =
          c.mode === 'hsr' ? L('高铁主干大动脉', 'HSR Trunk') :
          c.mode === 'air' ? L('民航干线走廊', 'Air Corridor') :
          c.mode === 'maritime' ? L('沿海 / 内河黄金水道', 'Golden Waterway') :
          L('西电东送 / 西气东输', 'Strategic Energy');
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold" style={{ color: 'var(--brass-bright)' }}>
                {isEn ? c.name_en : c.name_zh}
              </span>
              <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[var(--brass-soft)] shrink-0" style={{ color: 'var(--brass-bright)' }}>
                {modeLbl}
              </span>
            </div>
            <div className="text-[11px] font-semibold opacity-90 pt-1 border-t border-[var(--border-hairline)]">
              {isEn ? `${c.from_en} ↔ ${c.to_en}` : `${c.from_zh} ↔ ${c.to_zh}`}
            </div>
            <div className="text-[11px] font-mono-num" style={{ color: 'var(--y-gold)' }}>
              {isEn ? c.metric_en : c.metric_zh}
            </div>
            <div className="text-[10.5px] opacity-80 leading-snug">{isEn ? c.spec_en : c.spec_zh}</div>
          </div>
        );
      })()}

      {picked.kind === 'mine' && (() => {
        const [, , , siteName, commodity, pad] = picked.pt;
        const st = stateByFips.get(pad);
        return (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold truncate">{siteName || L('MRDS 矿点', 'MRDS Site')}</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 text-white" style={{ background: picked.color }}>
                {isEn ? picked.groupEn : picked.groupZh}
              </span>
            </div>
            <div className="text-[11px] pt-1 border-t border-[var(--border-hairline)] opacity-85">
              {L('主矿种', 'Primary')}: <b>{commodity || L('未注明', 'Unspecified')}</b>
              {st && <> · {isEn ? st.name_en : st.short_name}</>}
            </div>
            <div className="text-[9.5px] opacity-65">{L('来源：USGS MRDS（2011 停更历史收录，不代表当前储量）', 'Source: USGS MRDS (historical catalog, stopped 2011)')}</div>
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
