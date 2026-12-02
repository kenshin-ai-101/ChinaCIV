/**
 * [INPUT]: 依赖 store/useAppStore 的视角、切片与图层状态，依赖 features/lenses/lensConfig 的 LENS_GROUPS、色带与格式化
 * [OUTPUT]: 对外提供 LensDock 组件（右下角视角坞、分组视角菜单、40 柱直方图图例（含省级/地市级口径徽章与注记）、图层开关、电厂点位图例）
 * [POS]: components 中视角交互的唯一入口，被 App 渲染；视角按钮完全由 meta.lenses 与 LENS_GROUPS 驱动，
 *        每组一个按钮，视角增多不会加长坞站
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Coins,
  Factory,
  FlaskConical,
  Hourglass,
  Landmark,
  Scale,
  Wallet,
  Zap,
  ChevronUp,
  CloudRain,
  Layers,
  Map as MapIcon,
  Mountain,
  Thermometer,
  Tornado,
  TrainFront,
  Trees,
  TrendingUp,
  Users,
  Wheat,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import {
  GRANULARITY_LABEL,
  LENS_GROUPS,
  formatMetric,
  lensDomain,
  lensNorm,
  lensValueAt,
  sampleRamp,
} from '../features/lenses/lensConfig';
import { useL } from '../i18n';
import type { LayerToggles, LensMeta, MapLayersData, WorldHexData } from '../types/world';

interface LensDockProps {
  lenses: LensMeta[];
  world: WorldHexData;
  layersData: MapLayersData | null;
}

const LAYER_ITEMS: { key: keyof LayerToggles; label: string; labelEn: string; desc: string; descEn: string }[] = [
  { key: 'borders', label: '34 省传统色省界与省名', labelEn: '34 Province Borders & Labels', desc: '12 色中国传统矿物色省界内带与宋体省名', descEn: '12 mineral-color province ribbons & serif labels' },
  { key: 'banners', label: '城市横幅', labelEn: 'City Banners', desc: '北京帝都金框、直辖市与地级市人口横幅', descEn: 'Beijing capital & prefecture city banners' },
  { key: 'wonders', label: '60 座中华奇观图章', labelEn: '60 Chinese Wonders', desc: '20 自然 · 15 人文 · 15 顶尖高校 · 10 超级工程定制纹样', descEn: '20 Natural · 15 Cultural · 15 Universities · 10 Mega-Projects' },
  { key: 'rivers', label: '江河湖泊与大运河', labelEn: 'Rivers, Lakes & Grand Canal', desc: '长江、黄河、珠江、黑龙江、雅鲁藏布江及京杭大运河', descEn: 'Major China rivers, lakes & Grand Canal' },
  { key: 'scsInset', label: '南海插图框与地名', labelEn: 'South China Sea Inset', desc: '右下角标准南海诸岛插图、九段线与三沙市', descEn: 'Bottom-right brass inset with Nine-Dash Line' },
  { key: 'huLine', label: '胡焕庸线（黑河—腾冲）', labelEn: 'Hu Huanyong Line', desc: '经典中国人口地理分界参考线', descEn: 'Heihe–Tengchong demographic divide' },
  { key: 'corridors', label: '48 条多模国家大动脉', labelEn: '48 Multimodal Corridors', desc: '高铁干线、民航快线、沿海/长江黄金水道、特高压与西气东输（可悬停）', descEn: 'HSR, Air, Golden Waterway & UHVDC/Gas arcs (hoverable)' },
  { key: 'hsrLines', label: '中国高铁线网（OSM 2026）', labelEn: 'HSR Network (OSM 2026)', desc: 'Geofabrik 2026-01 高速铁路主干线骨架', descEn: 'OSM 2026-01 high-speed rail mainline skeleton' },
  { key: 'airports', label: '民航运输机场（CAAC 2025）', labelEn: 'Civil Airports (CAAC 2025)', desc: '268 座在航机场，41 座千万级金框枢纽（可悬停）', descEn: '268 CAAC airports, 41 hubs ≥10M pax (hoverable)' },
  { key: 'ports', label: '沿海与内河大港（MOT 2025）', labelEn: 'Principal Ports (MOT 2025)', desc: '64 座主要港口（24 沿海 + 40 内河，39 亿吨港金框）', descEn: '64 MOT ports (24 coastal + 40 inland, 39 ≥100Mt)' },
  { key: 'mines', label: '矿产点位（USGS MRDS）', labelEn: 'Mineral Sites (USGS MRDS)', desc: '1,092 处历史收录矿点，按 12 大资源组着色', descEn: '1,092 historical MRDS deposits across 12 groups' },
  { key: 'resourceBadges', label: '省级矿产资源徽章', labelEn: 'Provincial Resource Badges', desc: '各省中心下方展示 Top 3 优势矿产资源圆徽', descEn: 'Top 3 MRDS resource medallions per province' },
  { key: 'powerPlants', label: '电厂点位（WRI 2021）', labelEn: 'Power Plants (WRI 2021)', desc: 'WRI v1.3.0 登记电厂，圆面积 ∝ 装机；风电、光伏大量漏登', descEn: 'WRI v1.3.0 plants, area ∝ capacity; wind & solar under-recorded' },
  { key: 'terrainArt', label: '手绘山河地貌与 3D 城阙', labelEn: 'Painterly Landforms & 3D Cities', desc: '雪峰、喀斯特峰林、黄土台塬、稻田与天安门/天坛', descEn: 'Snow peaks, karst, loess mesas, paddies & 3D skylines' },
];

// ----------------------------------------------------------------------------
// 坞站按钮由 meta.lenses 驱动：每个视角分组一个按钮，组内视角在弹出菜单中选择；
// 这里只登记图标与短名，未登记的视角回落到通用图标与完整名称，不会被静默隐藏
// ----------------------------------------------------------------------------
const DOCK_CHIPS: Record<string, { icon: LucideIcon; label: string; labelEn: string }> = {
  density: { icon: Users, label: '人口密度', labelEn: 'Density' },
  pop_growth: { icon: TrendingUp, label: '十年人口增速', labelEn: '10-Year Growth' },
  elevation: { icon: Layers, label: '三级海拔', labelEn: 'Elevation' },
  forest: { icon: Trees, label: '森林', labelEn: 'Forest' },
  cropland: { icon: Wheat, label: '耕地', labelEn: 'Cropland' },
  builtup: { icon: Building2, label: '城镇', labelEn: 'Built-Up' },
  precip: { icon: CloudRain, label: '降水', labelEn: 'Rainfall' },
  temp_mean: { icon: Thermometer, label: '气温', labelEn: 'Temp.' },
  pm25: { icon: Wind, label: 'PM2.5', labelEn: 'PM2.5' },
  seismic_risk: { icon: Activity, label: '地震', labelEn: 'Quakes' },
  typhoon_freq: { icon: Tornado, label: '台风', labelEn: 'Typhoons' },
  hsr_access: { icon: TrainFront, label: '高铁站距离', labelEn: 'HSR Dist.' },
  aging_65: { icon: Hourglass, label: '老龄化', labelEn: 'Age 65+' },
  sex_ratio: { icon: Scale, label: '性别比', labelEn: 'Sex Ratio' },
  urbanization: { icon: Landmark, label: '城镇化', labelEn: 'Urban' },
  college_pct: { icon: BookOpen, label: '大专+', labelEn: 'College+' },
  rd_intensity: { icon: FlaskConical, label: 'R&D', labelEn: 'R&D' },
  income: { icon: Wallet, label: '收入', labelEn: 'Income' },
  fiscal_per_cap: { icon: Coins, label: '人均财政', labelEn: 'Fiscal/Cap' },
  gdp_per_cap: { icon: Factory, label: '人均 GDP', labelEn: 'GDP/Cap' },
  clean_energy_share: { icon: Zap, label: '清洁装机', labelEn: 'Clean Power' },
};

export const LensDock: React.FC<LensDockProps> = ({ lenses, world, layersData }) => {
  const powerPlants = layersData?.power_plants ?? null;
  const corridors = layersData?.corridors ?? null;
  const mines = layersData?.mines ?? null;
  const { locale, isEn, L } = useL();
  const { activeLensId, setLens, bandSlice, setBandSlice, layers, toggleLayer, setAlmanacOpen, mode } = useAppStore();
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<LensMeta['group'] | null>(null);
  const dragStartBinRef = useRef<number | null>(null);
  const pinnedSliceRef = useRef(false);
  const [hoverBin, setHoverBin] = useState<number | null>(null);

  useEffect(() => {
    pinnedSliceRef.current = false;
    setHoverBin(null);
  }, [activeLensId]);

  const lensById = useMemo(() => new Map(lenses.map((l) => [l.id, l])), [lenses]);

  // 坞站按 LENS_GROUPS 顺序每组一个按钮；空组不显示
  const lensGroups = useMemo(
    () =>
      LENS_GROUPS.map((group) => ({ group, items: lenses.filter((l) => l.group === group.id) })).filter(
        (g) => g.items.length > 0,
      ),
    [lenses],
  );
  const openGroupItems = openGroup ? lensGroups.find((g) => g.group.id === openGroup)?.items ?? null : null;
  const chipLabel = (lens: LensMeta) => {
    const chip = DOCK_CHIPS[lens.id];
    return chip ? L(chip.label, chip.labelEn) : isEn ? lens.name_en : lens.name;
  };
  const activeLens = activeLensId ? lensById.get(activeLensId) ?? null : null;

  const activeLayersCount = useMemo(
    () => (Object.keys(layers) as (keyof LayerToggles)[]).filter((k) => layers[k]).length,
    [layers],
  );

  // 40-bin square-root histogram with live hover/drag slicing
  const histogram = useMemo(() => {
    if (!activeLens || activeLens.categorical) return null;
    const vals = world.lenses[activeLens.id];
    if (!vals) return null;
    const BINS = 40;
    const counts = new Array<number>(BINS).fill(0);
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (v === null || v === undefined || Number.isNaN(v)) continue;
      const t = Math.max(0, Math.min(0.99999, lensNorm(activeLens, v)));
      counts[Math.floor(t * BINS)]++;
    }
    const maxC = Math.max(1, ...counts);
    return counts.map((count, i) => {
      const rgb = sampleRamp(activeLens.ramp, (i + 0.5) / BINS);
      return {
        idx: i,
        count,
        pctH: count === 0 ? 0 : Math.max(0.06, Math.sqrt(count / maxC)),
        lo: i === 0 ? activeLens.min : lensValueAt(activeLens, i / BINS),
        hi: i === BINS - 1 ? activeLens.max : lensValueAt(activeLens, (i + 1) / BINS),
        color: `rgb(${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)})`,
      };
    });
  }, [activeLens, world]);

  const legendTicks = useMemo(() => {
    if (!activeLens || activeLens.categorical) return [];
    const [d0] = lensDomain(activeLens);
    const fracs = [0, 0.25, 0.5, 0.75, 1];
    return fracs.map((f, idx) => {
      const val = lensValueAt(activeLens, f);
      const txt = formatMetric(val, activeLens.format, locale);
      if (idx === 0) return Math.abs(d0) > 1e-9 ? `≤${txt}` : txt;
      if (idx === fracs.length - 1) return `≥${txt}`;
      return txt;
    });
  }, [activeLens, locale]);

  const dockBoundsClass =
    mode === 'showdown'
      ? 'right-[492px] max-w-[calc(100vw-740px)]'
      : mode === 'state'
        ? 'right-[454px] max-w-[calc(100vw-702px)]'
        : mode === 'city'
          ? 'right-[434px] max-w-[calc(100vw-682px)]'
          : mode === 'advisor' || mode === 'explorer'
            ? 'right-3 max-w-[calc(100vw-500px)]'
            : 'right-3 max-w-[calc(100vw-256px)]';

  return (
    <div className={`fixed bottom-3 ${dockBoundsClass} z-20 flex flex-col items-end gap-2 pointer-events-none transition-all duration-200`}>
      {/* Map Layers Popover — aligned self-start (left of SCS inset) in a compact 2-column grid showing all 13 toggles */}
      {mapMenuOpen && (
        <div className="atlas-panel-brass pointer-events-auto self-start w-[min(460px,calc(100vw-24px))] rounded-xl p-3">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-hairline)]">
            <span className="font-display text-xs font-bold" style={{ color: 'var(--brass-bright)' }}>
              {L('舆图图层开关（14 项）', 'Map Layers (14)')}
            </span>
            <button onClick={() => setMapMenuOpen(false)} className="opacity-65 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1 max-h-[60vh] overflow-y-auto pr-0.5">
            {LAYER_ITEMS.filter((it) => {
              if (it.key === 'powerPlants') return Boolean(powerPlants);
              if (it.key === 'corridors') return Boolean(corridors);
              if (it.key === 'mines') return Boolean(mines);
              if (it.key === 'airports') return Boolean(layersData?.airports);
              if (it.key === 'ports') return Boolean(layersData?.ports);
              if (it.key === 'hsrLines') return Boolean(layersData?.hsr_lines?.length);
              if (it.key === 'resourceBadges') return Boolean(layersData?.prov_resources?.length);
              if (it.key === 'wonders') return Boolean(layersData?.wonders?.items?.length);
              return true;
            }).map((it) => (
              <label key={it.key} className="flex items-start gap-2 p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={layers[it.key]}
                  onChange={() => toggleLayer(it.key)}
                  className="mt-0.5 accent-[var(--brass)] shrink-0"
                />
                <div className="leading-tight min-w-0">
                  <div className="text-[11px] font-semibold truncate">{isEn ? it.labelEn : it.label}</div>
                  <div className="text-[9.5px] opacity-65 line-clamp-2">{isEn ? it.descEn : it.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* 48 条多模国家大动脉图例（self-start 避让右下角南海诸岛插图） */}
      {layers.corridors && corridors && (
        <div className="atlas-panel-brass pointer-events-auto self-start rounded-xl px-2.5 py-2 w-[min(360px,calc(100vw-24px))]">
          <div className="font-display text-[11px] font-bold mb-1" style={{ color: 'var(--brass-bright)' }}>
            {L(`国家大动脉（${corridors.count} 条 · 悬停高亮）`, `National Corridors (${corridors.count} · hover)`)}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
            {corridors.modes.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 rounded-full" style={{ background: m.color }} />
                {isEn ? m.en : m.zh}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* USGS MRDS 矿产点位 / 省资源徽章图例（self-start 避让南海插图） */}
      {(layers.mines || layers.resourceBadges) && mines && (
        <div className="atlas-panel-brass pointer-events-auto self-start rounded-xl px-2.5 py-2 w-[min(380px,calc(100vw-24px))]">
          <div className="font-display text-[11px] font-bold mb-1" style={{ color: 'var(--brass-bright)' }}>
            {L('矿产资源分组（USGS MRDS · 全口径 1,092 处）', 'Mineral Groups (USGS MRDS · 1,092)')}
          </div>
          <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px]">
            {mines.groups.filter((g) => g.code !== 'unspecified').slice(0, 10).map((g) => (
              <span key={g.code} className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: g.color }} />
                {g.sym} {isEn ? g.en : g.zh}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 电厂点位图例：燃料色与来源口径（WRI v1.3.0 截至 2021，风光漏登） */}
      {layers.powerPlants && powerPlants && (
        <div className="atlas-panel-brass pointer-events-auto rounded-xl p-2.5 w-[min(336px,calc(100vw-24px))]">
          <div className="font-display text-xs font-bold mb-1" style={{ color: 'var(--brass-bright)' }}>
            {L('电厂点位（圆面积 ∝ 装机）', 'Power Plants (area ∝ capacity)')}
          </div>
          <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10.5px]">
            {powerPlants.fuels.map((f) => (
              <span key={f.code} className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: f.color }} />
                {isEn ? f.en : f.zh}
              </span>
            ))}
          </div>
          <p className="text-[10px] opacity-70 m-0 mt-1 leading-snug">{isEn ? powerPlants.note_en : powerPlants.note_zh}</p>
        </div>
      )}

      {/* Interactive 40-Bin Histogram Legend Card */}
      {activeLens && histogram && (
        <div className="atlas-panel-brass pointer-events-auto rounded-xl p-2.5 w-[min(336px,calc(100vw-24px))]">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div>
              <div className="font-display text-sm font-bold flex items-center flex-wrap gap-1.5" style={{ color: 'var(--brass-bright)' }}>
                <span>{isEn ? activeLens.name_en : activeLens.name}</span>
                {!isEn && <span className="text-[10px] font-normal opacity-60 font-sans">({activeLens.name_en})</span>}
                {activeLens.granularity && activeLens.granularity !== 'hex' && (
                  <span className="text-[9.5px] font-sans font-semibold px-1.5 py-px rounded bg-[var(--brass-soft)]">
                    {L(...(GRANULARITY_LABEL[activeLens.granularity] ?? GRANULARITY_LABEL.hex))}
                  </span>
                )}
              </div>
              <p className="text-[10.5px] opacity-75 m-0 mt-0.5 line-clamp-2 leading-snug">{activeLens.description}</p>
              {(activeLens.note_zh || activeLens.note_en) && (
                <p className="text-[10px] opacity-70 m-0 mt-0.5 leading-snug" style={{ color: 'var(--brass-bright)' }}>
                  {isEn ? activeLens.note_en : activeLens.note_zh}
                </p>
              )}
            </div>
            <button
              onClick={() => setLens(null)}
              className="p-1 rounded hover:bg-[var(--surface-paper-hover)] opacity-70 hover:opacity-100 cursor-pointer"
              title={L('切回自然地形', 'Return to terrain')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5">
            <div
              className="flex items-end gap-[1px] h-14 select-none cursor-ew-resize"
              onMouseLeave={() => {
                setHoverBin(null);
                if (dragStartBinRef.current !== null) dragStartBinRef.current = null;
                if (!pinnedSliceRef.current) setBandSlice(null);
              }}
              onMouseUp={() => {
                dragStartBinRef.current = null;
              }}
            >
              {histogram.map((b) => {
                const inSlice = !bandSlice || (b.hi >= bandSlice[0] && b.lo <= bandSlice[1]);
                return (
                  <div
                    key={b.idx}
                    onMouseDown={() => {
                      pinnedSliceRef.current = true;
                      dragStartBinRef.current = b.idx;
                      setBandSlice([b.lo, b.hi]);
                    }}
                    onMouseEnter={() => {
                      setHoverBin(b.idx);
                      if (dragStartBinRef.current !== null) {
                        const i0 = Math.min(dragStartBinRef.current, b.idx);
                        const i1 = Math.max(dragStartBinRef.current, b.idx);
                        setBandSlice([histogram[i0].lo, histogram[i1].hi]);
                      } else if (!pinnedSliceRef.current) {
                        setBandSlice([b.lo, b.hi]);
                      }
                    }}
                    className="flex-1 rounded-t-[1.5px] transition-opacity"
                    style={{
                      height: `${Math.round(b.pctH * 100)}%`,
                      background: b.color,
                      opacity: inSlice ? 1 : 0.22,
                    }}
                  />
                );
              })}
            </div>

            <div className="flex justify-between text-[9.5px] font-mono-num opacity-85 mt-1 border-t border-[var(--border-hairline)] pt-1">
              {legendTicks.map((tk, i) => (
                <span key={i}>{tk}</span>
              ))}
            </div>

            <div className="flex items-center justify-between mt-1.5 text-[10px]">
              <span className="opacity-70">
                {hoverBin !== null && histogram[hoverBin]
                  ? L(
                      `区间：${formatMetric(histogram[hoverBin].lo, activeLens.format, locale)} – ${formatMetric(histogram[hoverBin].hi, activeLens.format, locale)} (${histogram[hoverBin].count} 格)`,
                      `Bin: ${formatMetric(histogram[hoverBin].lo, activeLens.format, locale)} – ${formatMetric(histogram[hoverBin].hi, activeLens.format, locale)} (${histogram[hoverBin].count} hexes)`,
                    )
                  : L('悬停或拖拽直方图柱子即可切片高亮', 'Hover or drag histogram bars to slice map')}
              </span>
              {bandSlice && pinnedSliceRef.current ? (
                <button
                  onClick={() => {
                    pinnedSliceRef.current = false;
                    setBandSlice(null);
                  }}
                  className="underline font-bold cursor-pointer"
                  style={{ color: 'var(--brass-bright)' }}
                >
                  {L('重置', 'Reset')}
                </button>
              ) : (
                <button onClick={() => setAlmanacOpen(true)} className="underline opacity-65 hover:opacity-100 cursor-pointer">
                  {L('数据源', 'Sources')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 视角分组菜单：坞站每组一个按钮，组内视角在此展开，视角再多坞站也不会变长 */}
      {openGroupItems && (
        <div className="atlas-panel-brass pointer-events-auto rounded-xl p-1.5 flex flex-col gap-0.5 min-w-[180px]" role="menu">
          {openGroupItems.map((lens) => {
            const Icon = DOCK_CHIPS[lens.id]?.icon ?? Layers;
            return (
              <button
                key={lens.id}
                role="menuitem"
                onClick={() => {
                  setLens(lens.id);
                  setOpenGroup(null);
                }}
                className={`dock-btn justify-start ${activeLensId === lens.id ? 'active' : ''}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isEn ? lens.name_en : lens.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom-Right Strategy Lens Dock */}
      <div className="atlas-panel-brass pointer-events-auto flex items-center gap-1 p-1 rounded-xl overflow-x-auto max-w-full">
        <button
          onClick={() => setMapMenuOpen(!mapMenuOpen)}
          className={`dock-btn shrink-0 ${mapMenuOpen ? 'active' : ''}`}
          title={L('开关省界、城市横幅、江河、胡焕庸线与南海诸岛插图', 'Toggle borders, rivers, Hu Line & South China Sea inset')}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>{L('图层', 'Layers')}</span>
          <span
            className="text-[10px] font-mono-num px-1.5 rounded-full font-bold"
            style={{ background: 'var(--brass)', color: '#141B24' }}
          >
            {activeLayersCount}
          </span>
        </button>

        <div className="h-5 w-px bg-[var(--border-hairline)] mx-0.5 shrink-0" />

        <button onClick={() => { setLens(null); setOpenGroup(null); }} className={`dock-btn shrink-0 ${activeLensId === null ? 'active' : ''}`}>
          <Mountain className="w-3.5 h-3.5" />
          <span>{L('山河地形', 'Terrain')}</span>
        </button>

        {lensGroups.map(({ group, items }) => {
          const active = items.find((l) => l.id === activeLensId);
          const shown = active ?? items[0];
          const Icon = DOCK_CHIPS[shown.id]?.icon ?? Layers;
          const single = items.length === 1;
          const label = single || active ? chipLabel(shown) : isEn ? group.labelEn : group.label;
          return (
            <button
              key={group.id}
              onClick={() => (single ? setLens(shown.id) : setOpenGroup(openGroup === group.id ? null : group.id))}
              className={`dock-btn shrink-0 ${active ? 'active' : ''} ${openGroup === group.id ? 'ring-1 ring-[var(--brass)]' : ''}`}
              title={isEn ? group.labelEn : group.label}
              aria-haspopup={single ? undefined : 'menu'}
              aria-expanded={single ? undefined : openGroup === group.id}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {!single && <ChevronUp className="w-3 h-3 opacity-60" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
