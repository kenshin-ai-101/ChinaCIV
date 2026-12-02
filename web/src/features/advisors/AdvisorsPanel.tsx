/**
 * [INPUT]: 依赖 store/useAppStore、i18n、types/world 与 views/WealthViews、views/PeopleLandViews
 * [OUTPUT]: 对外提供 AdvisorsPanel、AdvisorMedallionBar、ADVISOR_LIST
 * [POS]: 左侧内阁顾问议事厅外壳，统筹 9 位中国口径内阁顾问与全维探索器切换，并按大陆 31 省 / 全口径 34 省过滤数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo } from 'react';
import {
  Compass,
  GraduationCap,
  Landmark,
  Shield,
  Sparkles,
  Table2,
  TrainFront,
  Trees,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useL } from '../../i18n';
import { CommerceView, EconomyView, EnergyView, ProsperityView } from './views/WealthViews';
import { CultureView, KnowledgeView, LandView, MegaView, PeopleView } from './views/PeopleLandViews';
import type {
  CityRecord,
  CountiesDataset,
  MapLayersData,
  StateRecord,
  WorldHexData,
  WorldMeta,
} from '../../types/world';

interface AdvisorsPanelProps {
  meta: WorldMeta;
  world: WorldHexData;
  cities: CityRecord[];
  states: StateRecord[];
  layers: MapLayersData | null;
  counties: CountiesDataset | null;
  onFlyTo: (x: number, y: number, scale: number) => void;
}

export interface AdvisorMeta {
  id: string;
  name: string;
  nameEn: string;
  title: string;
  group: 'wealth' | 'people' | 'mega' | 'explore';
  color: string;
  blurb: string;
  blurbEn: string;
  icon: React.ReactNode;
}

export const ADVISOR_LIST: AdvisorMeta[] = [
  { id: 'energy', name: '能源与矿产', nameEn: 'Energy & Resources', title: '司电与矿务', group: 'wealth', color: '#D98A2B', blurb: 'WRI 4,274 座电站 8 类燃料、8 省 2022 官方装机核对与 USGS MRDS 12 组矿产。', blurbEn: 'WRI 4,274 power plants across 8 fuels, 2022 official provincial checks & 12 MRDS mineral groups.', icon: <Zap className="w-4 h-4" /> },
  { id: 'economy', name: '经济与产业', nameEn: 'Economy & Industry', title: '户部度支', group: 'wealth', color: '#C9A43A', blurb: '34 省 2025 GDP、2024 三次产业结构、336 地市人均 GDP 散点与 2024 省级一般公共预算。', blurbEn: '34-province 2025 GDP, 2024 3-sector structure, 336-city GDP/cap scatter & 2024 fiscal revenues.', icon: <Wallet className="w-4 h-4" /> },
  { id: 'people', name: '人口与迁徙', nameEn: 'People & Migration', title: '户籍司', group: 'people', color: '#C46A4F', blurb: '2025 常住人口与 1% 抽样基准、2,396 县十年增速发散榜、七普老龄化与城镇化版图。', blurbEn: '2025 population & 1% sample benchmark, 2,396-county 10-yr growth leaders, aging & urbanization.', icon: <Users className="w-4 h-4" /> },
  { id: 'prosperity', name: '民生与收入', nameEn: 'Prosperity & Living', title: '民生司', group: 'wealth', color: '#3F9C82', blurb: '2024 省级人均可支配收入、收入与 2025 人均 GDP/城镇化散点及 2024 人均财政对比。', blurbEn: '2024 provincial disposable income, income vs 2025 GDP/urbanization scatters & 2024 fiscal per cap.', icon: <Compass className="w-4 h-4" /> },
  { id: 'knowledge', name: '科教与创新', nameEn: 'Knowledge & Science', title: '翰林学士', group: 'people', color: '#4A86D6', blurb: '2025 R&D 经费投入与强度、2025 1% 抽样大学学历基准、七普四级学位与 Top 15 顶尖高校奇观。', blurbEn: '2025 R&D spend & intensity, 2025 1% sample college+ benchmark, degree tiers & Top 15 University Wonders.', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'land', name: '国土与山河', nameEn: 'Land & Terrain', title: '舆地勘察', group: 'people', color: '#6E9A3C', blurb: '三级阶梯海拔直方图、EarthEnv 1km 土地覆被 34 省小倍图甜甜圈与秦岭淮河降水。', blurbEn: '3-step elevation histogram, 34-province land-cover donut grid & Qinling-Huaihe rainfall.', icon: <Trees className="w-4 h-4" /> },
  { id: 'mega', name: '重器与古都', nameEn: 'Mega-Projects & Capitals', title: '工部营造', group: 'mega', color: '#8796AB', blurb: '100% 公开民用替代：10 座当代超级工程与航天港、Top 30 超级电站与八大历代古都轴线。', blurbEn: '100% public civil infrastructure: 10 mega-projects & spaceports, top 30 power stations & 8 historical capitals.', icon: <Shield className="w-4 h-4" /> },
  { id: 'commerce', name: '交通与商贸', nameEn: 'Commerce & Corridors', title: '驿传通商', group: 'wealth', color: '#2FA4B8', blurb: '48 条多模国家大动脉、CAAC 2025 268 座民航机场、MOT 2025 64 座沿海/内河大港与 OSM 1,570 座高铁站。', blurbEn: '48 multimodal corridors, 268 CAAC 2025 airports, 64 MOT 2025 ports & 1,570 OSM HSR stations.', icon: <TrainFront className="w-4 h-4" /> },
  { id: 'culture', name: '奇观与防灾', nameEn: 'Wonders & Hazards', title: '文脉观象', group: 'people', color: '#C25B9A', blurb: '60 座定制纹样中华奇观全览（自然/人文/高校/重器）、USGS 百年地震带、CMA 台风与 ACAG PM2.5。', blurbEn: '60 Chinese Wonders matrix (Natural/Cultural/University/Mega), USGS seismicity, CMA typhoons & PM2.5.', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'explorer', name: '全维数据探索器', nameEn: 'Data Explorer', title: '坤舆方志', group: 'explore', color: '#9A7BC9', blurb: '34 省 / 345 城 / 2,847 县自由选列、组合筛选、CSV 导出与高 DPI 框选散点联动地图。', blurbEn: '34 provinces / 345 cities / 2,847 counties custom columns, filters, CSV & brushable scatter.', icon: <Table2 className="w-4 h-4" /> },
];

/** Top circular 10-advisor medallion switcher bar shared across Council, Advisors & Explorer */
export const AdvisorMedallionBar: React.FC<{ activeId: string }> = ({ activeId }) => {
  const { isEn, L } = useL();
  const { openAdvisor, openExplorer, closeSidePanel } = useAppStore();
  return (
    <div className="flex items-center justify-between gap-1 px-2.5 py-2 border-b border-[var(--border-hairline)] bg-black/15 shrink-0">
      <div className="flex items-center gap-1 py-0.5 px-0.5">
        <button
          type="button"
          onClick={() => openAdvisor('council')}
          title={L('内阁议事厅总览 (Council)', 'Cabinet Council Overview')}
          className={`w-7 h-7 rounded-full flex items-center justify-center border transition shrink-0 cursor-pointer ${
            activeId === 'council' ? 'border-[var(--brass-bright)] bg-[var(--brass-soft)] scale-110' : 'border-white/15 bg-white/5 opacity-70 hover:opacity-100'
          }`}
          style={{ color: 'var(--brass-bright)' }}
        >
          <Landmark className="w-3.5 h-3.5" />
        </button>
        {ADVISOR_LIST.map((a) => {
          const active = activeId === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => (a.id === 'explorer' ? openExplorer() : openAdvisor(a.id))}
              title={`${isEn ? a.nameEn : a.name} · ${a.title}`}
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition shrink-0 cursor-pointer ${
                active ? 'scale-110 ring-2 ring-amber-200/70' : 'opacity-65 hover:opacity-100 hover:scale-105'
              }`}
              style={{
                background: active ? a.color : `${a.color}33`,
                borderColor: active ? '#FFF4D4' : `${a.color}99`,
                color: '#FFFDF7',
              }}
            >
              <span className="scale-[0.82]">{a.icon}</span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={closeSidePanel} className="p-1 rounded-full border border-[var(--border-hairline)] hover:bg-[var(--surface-paper-hover)] shrink-0 cursor-pointer" title={L('关闭面板 (Esc)', 'Close panel (Esc)')}>
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const AdvisorsPanel: React.FC<AdvisorsPanelProps> = ({
  meta,
  world,
  cities,
  states,
  layers,
  counties,
  onFlyTo,
}) => {
  const { isEn, L } = useL();
  const { activeAdvisorId, openAdvisor, openExplorer, statScope, setStatScope } = useAppStore();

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

  const scopedStates = useMemo(
    () => (statScope === 'mainland_31' ? states.filter((s) => s.is_mainland) : states),
    [states, statScope],
  );
  const scopedCities = useMemo(
    () => (statScope === 'mainland_31' ? cities.filter((c) => c.is_mainland) : cities),
    [cities, statScope],
  );

  const activeAdv = ADVISOR_LIST.find((a) => a.id === activeAdvisorId);
  const viewProps = {
    meta,
    world,
    cities: scopedCities,
    states: scopedStates,
    allStates: states,
    layers,
    counties,
    stateHexMap,
    statScope,
    onFlyTo,
  };

  return (
    <aside
      className="fixed top-11 left-0 bottom-0 z-30 w-[min(458px,100vw)] flex flex-col border-r overflow-hidden"
      style={{
        background: 'var(--surface-paper)',
        borderColor: 'var(--border-strong)',
        boxShadow: '8px 0 32px rgba(0,0,0,0.42)',
      }}
    >
      <AdvisorMedallionBar activeId={activeAdvisorId} />
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border-hairline)] bg-black/10 text-[10px] shrink-0">
        <span className="opacity-65">{L('统计口径', 'Scope')}</span>
        <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-black/20 p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => setStatScope('mainland_31')}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition ${
              statScope === 'mainland_31' ? 'bg-[var(--brass)] text-[#141B24]' : 'opacity-70 hover:opacity-100'
            }`}
          >
            {L(`大陆 31 省 (${meta.nation.mainland_31.cities}城·${(counties?.count ?? 2847).toLocaleString()}县)`, `Mainland 31 (${meta.nation.mainland_31.cities}c · ${(counties?.count ?? 2847).toLocaleString()} cnty)`)}
          </button>
          <button
            type="button"
            onClick={() => setStatScope('all_34')}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition ${
              statScope === 'all_34' ? 'bg-[var(--brass)] text-[#141B24]' : 'opacity-70 hover:opacity-100'
            }`}
          >
            {L(`全口径 34 省 (${states.length}省·${cities.length}城)`, `All 34 (${states.length} · ${cities.length})`)}
          </button>
        </div>
      </div>

      {activeAdvisorId === 'council' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">{L('IMPERIAL CABINET · 九州内阁', 'CABINET COUNCIL')}</div>
            <h2 className="font-display text-2xl font-bold mt-0.5 mb-1" style={{ color: 'var(--brass-bright)' }}>{L('内阁顾问议事厅', 'ADVISORS')}</h2>
            <p className="text-xs opacity-75 m-0 leading-relaxed">
              {L(
                '九位顾问分掌能源、经济、人口、民生、科教、山河、重器、交通与防灾实测数据。悬停图表任意条目实时联动主地图高亮，点击飞镜下钻；缺测一律如实留空。',
                'Nine advisors cover real verified China data across energy, economy, demographics, living, science, terrain, mega-projects, HSR, and hazards. Hover any bar or point to highlight the map live.',
              )}
            </p>
          </div>

          {[
            { label: L('财富与基建 · WEALTH & INFRASTRUCTURE', 'WEALTH & INFRASTRUCTURE'), ids: ['economy', 'prosperity', 'commerce', 'energy'] },
            { label: L('人口与山河 · PEOPLE & LAND', 'PEOPLE & LAND'), ids: ['people', 'knowledge', 'land', 'culture'] },
            { label: L('重器与古都 · MEGA-PROJECTS & HERITAGE', 'MEGA-PROJECTS & HERITAGE'), ids: ['mega'] },
            { label: L('自由切片探索 · FULL EXPLORER', 'FULL EXPLORER'), ids: ['explorer'] },
          ].map((grp) => (
            <div key={grp.label} className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-widest opacity-55">{grp.label}</div>
              {grp.ids.map((id) => {
                const a = ADVISOR_LIST.find((x) => x.id === id)!;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => (id === 'explorer' ? openExplorer() : openAdvisor(id))}
                    className="w-full text-left p-3 rounded-xl border border-[var(--border-hairline)] hover:border-[var(--brass)] bg-[var(--surface-paper-subtle)]/55 hover:bg-[var(--surface-paper-hover)] transition flex items-center gap-3.5 cursor-pointer group"
                  >
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border-2 shadow-md transition-transform group-hover:scale-105"
                      style={{ background: `radial-gradient(circle at 30% 30%, ${a.color}, #1A222E)`, borderColor: a.color, color: '#FFFDF7' }}
                    >
                      {a.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-bold uppercase tracking-widest opacity-60">{a.title}</div>
                      <div className="font-display text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>{isEn ? a.nameEn : a.name}</div>
                      <div className="text-[11px] opacity-70 mt-0.5 leading-snug">{isEn ? a.blurbEn : a.blurb}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : activeAdv ? (
        <div key={activeAdv.id} className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="flex items-center gap-3.5 pb-3 border-b border-[var(--border-hairline)]">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 border-2 shadow-lg"
              style={{ background: `radial-gradient(circle at 30% 30%, ${activeAdv.color}, #151E2B)`, borderColor: activeAdv.color, color: '#FFFDF7' }}
            >
              {activeAdv.icon}
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest opacity-65">{activeAdv.title}</div>
              <h2 className="font-display text-xl font-bold m-0 leading-tight" style={{ color: 'var(--brass-bright)' }}>
                {isEn ? activeAdv.nameEn : activeAdv.name}
              </h2>
              <p className="text-[11px] opacity-75 m-0 mt-0.5">{isEn ? activeAdv.blurbEn : activeAdv.blurb}</p>
            </div>
          </div>

          {activeAdv.id === 'energy' && <EnergyView {...viewProps} />}
          {activeAdv.id === 'economy' && <EconomyView {...viewProps} />}
          {activeAdv.id === 'people' && <PeopleView {...viewProps} />}
          {activeAdv.id === 'prosperity' && <ProsperityView {...viewProps} />}
          {activeAdv.id === 'knowledge' && <KnowledgeView {...viewProps} />}
          {activeAdv.id === 'land' && <LandView {...viewProps} />}
          {activeAdv.id === 'mega' && <MegaView {...viewProps} />}
          {activeAdv.id === 'commerce' && <CommerceView {...viewProps} />}
          {activeAdv.id === 'culture' && <CultureView {...viewProps} />}
        </div>
      ) : null}
    </aside>
  );
};
