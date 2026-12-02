/**
 * [INPUT]: 依赖 types/world 的 CityRecord/StateRecord/WorldHexData/WorldMeta/MapLayersData、
 *          store/useAppStore、features/lenses/lensConfig、i18n
 * [OUTPUT]: 对外提供 CityCommandPanel（P5 345 城《城市指挥视图》四标签面板）与 DISTRICT_UI_META
 * [POS]: 右侧城市级总览与战略指挥视图，替代 M1/P3 简版 DetailDrawer；展示 10 类点亮特色城区及可审计依据、
 *        境内存有中华奇观、2025 港航/高铁/电厂指标、自动同级对标与一键双城 PK
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo, useState } from 'react';
import {
  Activity,
  Anchor,
  Building2,
  CloudRain,
  Cpu,
  Crown,
  Factory,
  Landmark,
  MapPin,
  Mountain,
  Plane,
  Rocket,
  Scale,
  Sparkles,
  Thermometer,
  Tornado,
  TrainFront,
  Trees,
  Users,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { formatGdpCny, formatMetric, formatPopZh } from '../lenses/lensConfig';
import { useAppStore } from '../../store/useAppStore';
import { useL } from '../../i18n';
import { WONDER_CATEGORY_COLORS } from '../../engine/overlay/p5Wonders';
import type {
  CityRecord,
  MapLayersData,
  StateRecord,
  WonderItem,
  WorldHexData,
  WorldMeta,
} from '../../types/world';

export const DISTRICT_UI_META: Record<string, { zh: string; en: string; color: string; icon: LucideIcon }> = {
  capital: { zh: '古都政务', en: 'Capital & Civic', color: '#D9A441', icon: Crown },
  tech: { zh: '科创硅谷', en: 'Science & Tech', color: '#4E89D8', icon: Cpu },
  mfg: { zh: '精密智造', en: 'Advanced Mfg', color: '#D17B47', icon: Factory },
  finance: { zh: '金融中心', en: 'Financial Hub', color: '#C9A84C', icon: Landmark },
  aviation: { zh: '航空枢纽', en: 'Aviation Hub', color: '#58B4E8', icon: Plane },
  seaport: { zh: '深水海港', en: 'Deep Seaport', color: '#3A7FD5', icon: Anchor },
  logistics: { zh: '商贸物流', en: 'Rail & River', color: '#2BB8A0', icon: TrainFront },
  energy: { zh: '能源矿都', en: 'Energy & Ore', color: '#E07A5F', icon: Zap },
  tourism: { zh: '文旅名城', en: 'Culture & Tour', color: '#4EA874', icon: Mountain },
  aerospace: { zh: '航天重器', en: 'Aerospace/Sci', color: '#9B7CE2', icon: Rocket },
};

type CommandTab = 'overview' | 'infra' | 'peers' | 'env';

interface CityCommandPanelProps {
  selectedCity: CityRecord;
  cities: CityRecord[];
  world: WorldHexData;
  meta: WorldMeta;
  layersData: MapLayersData | null;
  stateByFips: Map<string, StateRecord>;
  onSelectCity: (cityId: string) => void;
  onSelectState: (fips: string) => void;
  onFlyClose: (x: number, y: number, scale?: number) => void;
  onClose: () => void;
}

export const CityCommandPanel: React.FC<CityCommandPanelProps> = ({
  selectedCity,
  cities,
  world,
  meta,
  layersData,
  stateByFips,
  onSelectCity,
  onSelectState,
  onFlyClose,
  onClose,
}) => {
  const { locale, isEn, L } = useL();
  const { openShowdown, setLayer, layers: toggles } = useAppStore();
  const [tab, setTab] = useState<CommandTab>('overview');
  const [activeDistrictId, setActiveDistrictId] = useState<string | null>(null);

  const st = stateByFips.get(selectedCity.prov_adcode);
  const hids = selectedCity.hex_ids;
  const avgElev = selectedCity.elev_mean_m != null
    ? Math.round(selectedCity.elev_mean_m)
    : hids.length > 0 ? Math.round(hids.reduce((a, h) => a + (world.elev[h] || 0), 0) / hids.length) : 0;
  const avgForest = selectedCity.forest_pct != null ? Math.round(selectedCity.forest_pct * 100) : 0;
  const avgCrop = selectedCity.crop_pct != null ? Math.round(selectedCity.crop_pct * 100) : 0;
  const avgUrban = selectedCity.builtup_pct != null ? Math.round(selectedCity.builtup_pct * 100) : 0;
  const hasRiver = hids.some((h) => world.river[h] === 1);

  const cityWonders = useMemo<WonderItem[]>(() => {
    const ids = new Set(selectedCity.wonders ?? []);
    if (ids.size === 0 || !layersData?.wonders?.items) return [];
    return layersData.wonders.items.filter((w) => ids.has(w.id));
  }, [selectedCity.wonders, layersData]);

  // Automatic Peer City Benchmarking (4 closest cities by GDP if available, otherwise population)
  const peerCities = useMemo(() => {
    const hasGdp = selectedCity.gdp_yi_cny != null && selectedCity.gdp_yi_cny > 0;
    const target = hasGdp ? selectedCity.gdp_yi_cny! : selectedCity.pop;
    return cities
      .filter((c) => c.id !== selectedCity.id && (hasGdp ? c.gdp_yi_cny != null && c.gdp_yi_cny > 0 : c.pop > 0))
      .map((c) => {
        const val = hasGdp ? c.gdp_yi_cny! : c.pop;
        const relDiff = Math.abs(Math.log(Math.max(1, val) / Math.max(1, target)));
        return { city: c, score: relDiff };
      })
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map((x) => x.city);
  }, [cities, selectedCity]);

  const defaultPkOpponent = peerCities[0]?.id ?? (selectedCity.id === '310000' ? '110000' : '310000');
  const litDistricts = selectedCity.districts ?? [];
  const selectedDistObj = activeDistrictId
    ? litDistricts.find((d) => d.id === activeDistrictId) ?? litDistricts[0] ?? null
    : litDistricts[0] ?? null;

  const tabs: { id: CommandTab; zh: string; en: string }[] = [
    { id: 'overview', zh: '总览与城区', en: 'Districts' },
    { id: 'infra', zh: '交通与能源', en: 'Infra' },
    { id: 'peers', zh: '同级对标', en: 'Peers' },
    { id: 'env', zh: '山河与防灾', en: 'Climate' },
  ];

  const nationalRankPop = useMemo(() => {
    const idx = cities.findIndex((c) => c.id === selectedCity.id);
    return idx >= 0 ? idx + 1 : null;
  }, [cities, selectedCity.id]);

  return (
    <aside className="atlas-panel-brass fixed top-14 right-3 bottom-3 w-[min(410px,calc(100vw-24px))] z-30 rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3.5 pb-2.5 border-b border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/80">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedCity.is_capital && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  ★ {L('国家首都', 'Capital')}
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
              {nationalRankPop != null && (
                <span className="text-[10px] font-mono-num opacity-65">
                  {L(`人口全国 #${nationalRankPop}`, `Pop #${nationalRankPop}`)}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg font-bold m-0 mt-1 truncate" style={{ color: 'var(--brass-bright)' }}>
              {isEn ? `${selectedCity.name_en} (${selectedCity.short_name})` : selectedCity.name}
            </h2>
            <div className="text-[10px] opacity-65 mt-0.5">
              {L('城市指挥视图 · ', 'City Command View · ')}
              {litDistricts.length > 0
                ? L(`已点亮 ${litDistricts.length} / 10 类特色城区`, `${litDistricts.length} / 10 Districts Lit`)
                : L('常规地级行政区', 'Standard Prefecture')}
              {cityWonders.length > 0 && ` · ${L(`${cityWonders.length} 座奇观`, `${cityWonders.length} Wonders`)}`}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openShowdown('city', selectedCity.id, defaultPkOpponent)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[var(--brass-soft)] border border-[var(--brass)]/50 cursor-pointer"
              style={{ color: 'var(--brass-bright)' }}
              title={L('与同级城市展开双城 PK', 'Compare head-to-head with peer city')}
            >
              <Scale className="w-3.5 h-3.5" /> {L('PK', 'VS')}
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4-Tab Bar */}
        <div className="grid grid-cols-4 gap-1 mt-2.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-1 px-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer border ${
                tab === t.id
                  ? 'bg-[var(--brass-soft)] border-[var(--brass)] text-[var(--brass-bright)]'
                  : 'border-transparent opacity-70 hover:opacity-100 hover:bg-[var(--surface-paper-hover)]'
              }`}
            >
              {L(t.zh, t.en)}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto space-y-3.5 flex-1 text-xs">
        {tab === 'overview' && (
          <>
            {/* 10-Class City Districts Section */}
            <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-[11.5px] font-bold flex items-center gap-1.5" style={{ color: 'var(--brass-bright)' }}>
                  <Building2 className="w-3.5 h-3.5" />
                  {L('10 类特色城区（Districts）', '10-Class City Districts')}
                </span>
                <span className="text-[10px] font-mono-num opacity-65">{litDistricts.length}/10</span>
              </div>

              {litDistricts.length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {litDistricts.map((d) => {
                      const info = DISTRICT_UI_META[d.id];
                      const Icon = info?.icon ?? Sparkles;
                      const isSel = selectedDistObj?.id === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setActiveDistrictId(d.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer ${
                            isSel ? 'ring-1 ring-[var(--brass)] scale-[1.02]' : 'opacity-90 hover:opacity-100'
                          }`}
                          style={{
                            borderColor: `${info?.color ?? '#D9A441'}88`,
                            background: `${info?.color ?? '#D9A441'}22`,
                            color: info?.color ?? 'var(--brass-bright)',
                          }}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span>{info ? L(info.zh, info.en) : d.id}</span>
                        </button>
                      );
                    })}
                  </div>
                  {selectedDistObj && (
                    <div className="p-2 rounded-lg bg-[var(--surface-paper)]/65 border border-[var(--border-hairline)] text-[10.5px] leading-snug">
                      <span className="font-bold mr-1" style={{ color: DISTRICT_UI_META[selectedDistObj.id]?.color ?? 'var(--brass-bright)' }}>
                        [{DISTRICT_UI_META[selectedDistObj.id] ? L(DISTRICT_UI_META[selectedDistObj.id].zh, DISTRICT_UI_META[selectedDistObj.id].en) : selectedDistObj.id}]
                      </span>
                      <span className="opacity-85">{isEn ? selectedDistObj.reason_en : selectedDistObj.reason_zh}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-[10.5px] opacity-65 leading-relaxed">
                  {L(
                    '本市未触发 10 类国家级特色城区公开阈值（千万级航空/沿海主港/≥6GW 能源/国家先进制造业集群/中华奇观等），保持零伪造客观呈现。',
                    'No national-tier specialized district threshold triggered (10M+ airport, coastal port, ≥6GW power, MIIT cluster, or Wonder). Kept strictly factual.',
                  )}
                </div>
              )}
            </div>

            {/* Wonders in City */}
            {cityWonders.length > 0 && (
              <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)] space-y-2">
                <div className="font-display text-[11.5px] font-bold flex items-center gap-1.5" style={{ color: 'var(--brass-bright)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {L(`境内存有中华奇观（${cityWonders.length} 座）`, `Chinese Wonders (${cityWonders.length})`)}
                </div>
                <div className="space-y-1.5">
                  {cityWonders.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        if (!toggles.wonders) setLayer('wonders', true);
                        onFlyClose(w.x, w.y, 1.5);
                      }}
                      className="w-full text-left p-2 rounded-lg border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper)]/55 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[11.5px] truncate">{isEn ? w.name_en : w.name_zh}</span>
                        <span
                          className="text-[9.5px] px-1.5 py-0.5 rounded text-white shrink-0"
                          style={{ background: WONDER_CATEGORY_COLORS[w.category] }}
                        >
                          {isEn ? w.category : w.category === 'natural' ? '自然' : w.category === 'cultural' ? '人文' : w.category === 'university' ? '高校' : '重器'}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-75 mt-0.5 truncate">{isEn ? w.spec_en : w.spec_zh}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 6 Core KPI Cards */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Users className="w-3 h-3" /> {L('常住人口', 'Population')}</div>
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
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Plane className="w-3 h-3" /> {L('2025 航空吞吐', '2025 Air Pax')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.airports_pax_2025 == null
                    ? L('无观测', 'N/A')
                    : selectedCity.airports_pax_2025 > 0
                      ? `${Math.round(selectedCity.airports_pax_2025 / 1e4).toLocaleString()} ${L('万人次', '0K')}`
                      : L('无民航场', 'None')}
                </div>
                <div className="text-[10px] opacity-60 font-mono-num">
                  {selectedCity.airports_count != null
                    ? `${selectedCity.airports_count} ${L('座在航机场', 'airports')}`
                    : L('非内地 CAAC 口径', 'Outside CAAC')}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Anchor className="w-3 h-3" /> {L('2025 港口吞吐', '2025 Port')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.ports_cargo_2025_wt == null
                    ? L('无观测', 'N/A')
                    : selectedCity.ports_cargo_2025_wt > 0
                      ? `${(selectedCity.ports_cargo_2025_wt / 10000).toFixed(2)} ${L('亿吨', '00Mt')}`
                      : L('无主要港', 'None')}
                </div>
                <div className="text-[10px] opacity-60 font-mono-num">
                  {selectedCity.ports_teu_2025_w != null && selectedCity.ports_teu_2025_w > 0
                    ? `${selectedCity.ports_teu_2025_w.toLocaleString()} ${L('万 TEU', '0K TEU')}`
                    : selectedCity.ports_count != null
                      ? `${selectedCity.ports_count} ${L('座 MOT 主港', 'MOT ports')}`
                      : L('非内地 MOT 口径', 'Outside MOT')}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><TrainFront className="w-3 h-3" /> {L('高铁客运站', 'HSR Stations')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.hsr_stations != null ? `${selectedCity.hsr_stations} ${L('座', 'stns')}` : L('无观测', 'No data')}
                </div>
                <div className="text-[10px] opacity-60 font-mono-num">
                  {selectedCity.hsr_km != null ? `${L('主城距站', 'Nearest')} ${selectedCity.hsr_km.toFixed(1)} km` : '–'}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Zap className="w-3 h-3" /> {L('WRI 电厂装机', 'WRI Power')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.power_mw ? `${(selectedCity.power_mw / 1000).toFixed(2)} GW` : '0 GW'}
                </div>
                <div className="text-[10px] opacity-60 font-mono-num">
                  {selectedCity.power_plants ?? 0} {L('座入图电厂', 'mapped plants')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onFlyClose(selectedCity.x, selectedCity.y, 2.2)}
              className="w-full py-2 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer border transition"
              style={{ background: 'var(--brass-soft)', borderColor: 'var(--brass)', color: 'var(--brass-bright)' }}
            >
              <MapPin className="w-3.5 h-3.5" />
              {L('抵近俯瞰 3D 城市城郭天际线', 'Zoom In to 3D City Skyline')}
            </button>
          </>
        )}

        {tab === 'infra' && (
          <>
            <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)] space-y-2.5">
              <div className="font-display text-xs font-bold" style={{ color: 'var(--brass-bright)' }}>
                {L('交通枢纽与能源基础设施实测', 'Transport & Energy Infrastructure')}
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                  <span className="opacity-70">{L('民航旅客吞吐 (CAAC 2025)', 'Air Pax (CAAC 2025)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.airports_pax_2025 != null
                      ? `${selectedCity.airports_pax_2025.toLocaleString()} ${L('人次', 'pax')}`
                      : L('无观测', 'N/A')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                  <span className="opacity-70">{L('民航货邮吞吐 (CAAC 2025)', 'Air Cargo (CAAC 2025)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.airports_cargo_2025_t != null
                      ? `${Math.round(selectedCity.airports_cargo_2025_t).toLocaleString()} t`
                      : L('无观测', 'N/A')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                  <span className="opacity-70">{L('港口货物吞吐 (MOT 2025)', 'Port Cargo (MOT 2025)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.ports_cargo_2025_wt != null
                      ? `${selectedCity.ports_cargo_2025_wt.toLocaleString()} ${L('万吨', '0Kt')}`
                      : L('无观测', 'N/A')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                  <span className="opacity-70">{L('港口集装箱 (MOT 2025)', 'Port TEU (MOT 2025)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.ports_teu_2025_w != null
                      ? `${selectedCity.ports_teu_2025_w.toLocaleString()} ${L('万 TEU', '0K TEU')}`
                      : L('无观测', 'N/A')}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-hairline)]">
                  <span className="opacity-70">{L('高铁站数 / 距站中位 (OSM)', 'HSR Stns / Dist (OSM)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.hsr_stations ?? '–'} {L('座', 'stns')} · {selectedCity.hsr_km != null ? `${selectedCity.hsr_km.toFixed(1)} km` : '–'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="opacity-70">{L('入图发电装机 (WRI v1.3)', 'Mapped Power (WRI)')}</span>
                  <span className="font-mono-num font-bold">
                    {selectedCity.power_mw ? `${(selectedCity.power_mw / 1000).toFixed(2)} GW (${selectedCity.power_plants} ${L('座', 'pl')})` : '0 GW'}
                  </span>
                </div>
              </div>
            </div>

            {/* Map Overlay Quick Toggles */}
            <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)] space-y-2">
              <div className="text-[11px] font-bold opacity-85">{L('在舆图上快速叠加基建图层', 'Quick Map Overlays')}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  ['airports', '2025 机场点位', '2025 Airports'],
                  ['ports', '2025 港口点位', '2025 Ports'],
                  ['hsrLines', 'OSM 高铁线网', 'HSR Network'],
                  ['corridors', '48 条国家大动脉', '48 Corridors'],
                ] as const).map(([key, zh, en]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLayer(key, !toggles[key])}
                    className={`py-1.5 px-2 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer ${
                      toggles[key]
                        ? 'bg-[var(--brass-soft)] border-[var(--brass)] text-[var(--brass-bright)]'
                        : 'border-[var(--border-hairline)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    {toggles[key] ? '✓ ' : '+ '}{L(zh, en)}
                  </button>
                ))}
              </div>
            </div>

            {/* Land Cover Breakdown */}
            <div className="p-3 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold opacity-85">
                <span className="flex items-center gap-1"><Trees className="w-3.5 h-3.5" /> {L('市域地表覆被', 'Land Cover')}</span>
                <span className="font-mono-num opacity-70">{hids.length} {L('格', 'hex')} · ≈{Math.round(selectedCity.land_km2 ?? hids.length * 541).toLocaleString()} km²</span>
              </div>
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-black/25">
                <div style={{ width: `${avgForest}%`, background: '#3E9E6B' }} title={L('森林', 'Forest')} />
                <div style={{ width: `${avgCrop}%`, background: '#E2B44B' }} title={L('耕地', 'Cropland')} />
                <div style={{ width: `${avgUrban}%`, background: '#58B4E8' }} title={L('城镇', 'Built-Up')} />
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
          </>
        )}

        {tab === 'peers' && (
          <div className="space-y-2.5">
            <div className="text-[11px] opacity-75 leading-snug">
              {L(
                '按经济体量（无 GDP 口径时按人口）自动匹配全国 4 座最相近体量的同级对标城市，支持一键进入双城 PK：',
                'Automatically matched 4 closest peer cities by GDP (or population when GDP is unavailable). Click PK for head-to-head:',
              )}
            </div>
            {peerCities.map((peer) => {
              const pst = stateByFips.get(peer.prov_adcode);
              return (
                <div
                  key={peer.id}
                  className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/75 border border-[var(--border-hairline)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCity(peer.id)}
                      className="font-display text-[13px] font-bold hover:underline cursor-pointer truncate text-left"
                      style={{ color: 'var(--brass-bright)' }}
                    >
                      {isEn ? peer.name_en : peer.name}
                      <span className="text-[10px] font-sans font-normal opacity-65 ml-1.5">
                        {pst ? (isEn ? pst.name_en : pst.abbr) : peer.state_abbr}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openShowdown('city', selectedCity.id, peer.id)}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--brass-soft)] border border-[var(--brass)]/50 cursor-pointer shrink-0"
                      style={{ color: 'var(--brass-bright)' }}
                    >
                      PK →
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10.5px] font-mono-num">
                    <div>
                      <span className="opacity-60 font-sans block text-[9.5px]">{L('人口', 'Pop')}</span>
                      <b>{formatPopZh(peer.pop, locale)}</b>
                    </div>
                    <div>
                      <span className="opacity-60 font-sans block text-[9.5px]">GDP</span>
                      <b style={{ color: 'var(--y-gold)' }}>
                        {peer.gdp_yi_cny != null ? formatGdpCny(peer.gdp_yi_cny, locale) : '–'}
                      </b>
                    </div>
                    <div>
                      <span className="opacity-60 font-sans block text-[9.5px]">{L('城区 / 高铁', 'Dist / HSR')}</span>
                      <b>{peer.districts?.length ?? 0} {L('区', 'd')} · {peer.hsr_stations ?? 0} {L('站', 's')}</b>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="text-[10px] opacity-65 pt-1">
              {L(
                `全口径共收录 ${meta.nation.total_cities} 座地级及以上城市，地市 GDP 源自 P2 核对版（直辖市/港澳为 2025 官方公报）。`,
                `${meta.nation.total_cities} prefecture+ cities indexed; GDP from P2 verified series (2025 official for municipalities/SARs).`,
              )}
            </div>
          </div>
        )}

        {tab === 'env' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Mountain className="w-3 h-3" /> {L('平均海拔', 'Mean Elev')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">{avgElev.toLocaleString()} m</div>
                <div className="text-[10px] opacity-60">
                  {avgElev >= 3000 ? L('第一阶梯·青藏高原', '1st Step Plateau') : avgElev >= 800 ? L('第二阶梯·山地高原', '2nd Step Uplands') : L('第三阶梯·平原丘陵', '3rd Step Lowlands')}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><CloudRain className="w-3 h-3" /> {L('年均降水量', 'Rainfall')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.precip_mm != null ? `${Math.round(selectedCity.precip_mm)} mm` : L('无观测', 'N/A')}
                </div>
                <div className="text-[10px] opacity-60">
                  {selectedCity.precip_mm != null
                    ? selectedCity.precip_mm >= 800 ? L('湿润区 (≥800mm)', 'Humid (≥800mm)') : selectedCity.precip_mm >= 400 ? L('半湿润区 (400–800)', 'Sub-humid') : L('干旱/半干旱 (<400)', 'Arid / Semi-arid')
                    : '–'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Thermometer className="w-3 h-3" /> {L('年均气温', 'Mean Temp')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.temp_c != null ? `${selectedCity.temp_c.toFixed(1)} °C` : L('无观测', 'N/A')}
                </div>
                <div className="text-[10px] opacity-60">{hasRiver ? L('主要江河/运河穿境', 'Major River / Canal') : L('内陆/沿海地貌', 'Inland / Coastal')}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Wind className="w-3 h-3" /> {L('地表 PM2.5 (2023)', 'PM2.5 (2023)')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.pm25 != null ? `${selectedCity.pm25.toFixed(1)} µg/m³` : L('无观测', 'N/A')}
                </div>
                <div className="text-[10px] opacity-60">
                  {selectedCity.pm25 != null
                    ? selectedCity.pm25 <= 35 ? L('优于国标二级 (35)', 'Within GB 35 Std') : L('高于国标二级 (35)', 'Above GB 35 Std')
                    : '–'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Activity className="w-3 h-3" /> {L('历史地震 M≥4.5', 'Quakes M≥4.5')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.seismic_m45 != null ? `${selectedCity.seismic_m45.toFixed(1)} ${L('次/格', '/hex')}` : '0'}
                </div>
                <div className="text-[10px] opacity-60">{L('USGS 1920–2025 核密度', 'USGS 1920–2025')}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)]/70 border border-[var(--border-hairline)]">
                <div className="text-[10px] opacity-65 flex items-center gap-1"><Tornado className="w-3 h-3" /> {L('年均台风路径', 'Typhoons / yr')}</div>
                <div className="font-mono-num text-sm font-bold mt-0.5">
                  {selectedCity.typhoon_yr != null ? `${selectedCity.typhoon_yr.toFixed(2)}` : '0'}
                </div>
                <div className="text-[10px] opacity-60">{L('IBTrACS CMA 1950–2025', 'IBTrACS 1950–2025')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
