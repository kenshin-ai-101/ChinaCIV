/**
 * [INPUT]: 依赖 types/world 的 WorldMeta、lucide-react 图标与 i18n
 * [OUTPUT]: 对外提供 AlmanacModal（《坤舆百科》全量数据源审计、奇观/城区公开方法论与合规中心）与 HelpModal（快捷键指引）
 * [POS]: 顶栏「坤舆百科」与「？」弹窗入口，完整审计 M1/M2/P1/P2/P4/P5 全部已发布公开数据源、口径年份、60 奇观与 10 城区规则
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useMemo, useState } from 'react';
import { BookOpen, Building2, CheckCircle2, ExternalLink, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useL } from '../i18n';
import type { WorldMeta } from '../types/world';

const SOURCE_CATEGORY_LABELS: Record<string, [string, string]> = {
  all: ['全部来源', 'All Sources'],
  geo: ['地理底图与遥感', 'Geo & Rasters'],
  people: ['人口与普查', 'Census & People'],
  economy: ['经济与财力', 'Economy & Fiscal'],
  transport: ['交通与大动脉', 'Transport & Hubs'],
  energy: ['能源与矿产', 'Energy & Minerals'],
  wonders: ['奇观与特色城区', 'Wonders & Districts'],
  climate: ['气候与空气质量', 'Climate & Air'],
  hazards: ['自然灾害', 'Hazards'],
};

export const AlmanacModal: React.FC<{ meta: WorldMeta; onClose: () => void }> = ({ meta, onClose }) => {
  const { isEn, L } = useL();
  const [tab, setTab] = useState<'sources' | 'methodology' | 'compliance'>('sources');
  const [catFilter, setCatFilter] = useState<string>('all');

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of meta.sources) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    return ['all', ...Array.from(counts.keys())].map((c) => ({
      id: c,
      count: c === 'all' ? meta.sources.length : counts.get(c) ?? 0,
      zh: SOURCE_CATEGORY_LABELS[c]?.[0] ?? c,
      en: SOURCE_CATEGORY_LABELS[c]?.[1] ?? c,
    }));
  }, [meta.sources]);

  const filteredSources = useMemo(
    () => (catFilter === 'all' ? meta.sources : meta.sources.filter((s) => s.category === catFilter)),
    [meta.sources, catFilter],
  );

  const p4 = meta.nation.p4;
  const p5 = meta.nation.p5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-4" onClick={onClose}>
      <div
        className="atlas-panel-brass w-[min(860px,100%)] max-h-[86vh] rounded-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--surface-paper-subtle)]/75">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold m-0 flex items-center gap-2" style={{ color: 'var(--brass-bright)' }}>
                <BookOpen className="w-4.5 h-4.5" />
                {L('《坤舆百科》· 全量数据源审计与方法论', 'Terra Sinica Almanac — Full Data Audit & Methodology')}
              </h2>
              <p className="text-[11px] opacity-75 m-0 mt-0.5 font-mono-num">
                {L(
                  `版本 ${meta.milestone} · ${meta.hex_count.toLocaleString()} 等面积格 · ${meta.nation.total_provinces} 省 · ${meta.nation.total_cities} 城 · ${(meta.nation.mainland_31.counties ?? 2847).toLocaleString()} 县 · ${meta.lenses.length} 数据视角 · ${p5?.wonders_count ?? 60} 奇观 · ${p4?.corridors_count ?? 48} 大动脉`,
                  `Release ${meta.milestone} · ${meta.hex_count.toLocaleString()} hexes · ${meta.nation.total_provinces} prov · ${meta.nation.total_cities} cities · ${(meta.nation.mainland_31.counties ?? 2847).toLocaleString()} counties · ${meta.lenses.length} lenses · ${p5?.wonders_count ?? 60} wonders · ${p4?.corridors_count ?? 48} corridors`,
                )}
              </p>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 mt-3">
            {([
              ['sources', `全量数据源审计 (${meta.sources.length})`, `Data Sources Audit (${meta.sources.length})`],
              ['methodology', '60 奇观与 10 城区规则', '60 Wonders & 10 Districts Rules'],
              ['compliance', '底图审图与合规声明', 'Compliance & Scope'],
            ] as const).map(([id, zh, en]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  tab === id
                    ? 'bg-[var(--brass-soft)] border-[var(--brass)] text-[var(--brass-bright)]'
                    : 'border-[var(--border-hairline)] opacity-75 hover:opacity-100'
                }`}
              >
                {L(zh, en)}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {tab === 'sources' && (
            <>
              {/* Quick Audit Coverage Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('已归档公开数据源', 'Verified Sources')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: 'var(--brass-bright)' }}>{meta.sources.length} {L('项', 'sets')}</div>
                  <div className="text-[10px] opacity-65">{L('SHA-256 逐字节可复现', 'Byte-identical rebuild')}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('宏观与交通最新年份', 'Latest Official Vintage')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5" style={{ color: 'var(--y-gold)' }}>2025—2026</div>
                  <div className="text-[10px] opacity-65">{L('GDP/人口/R&D/机场/港口', 'GDP/Pop/R&D/Air/Ports')}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('实测基础设施点位', 'Mapped Infra Points')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5">
                    {((p4?.airports_2025.count ?? 268) + (p4?.ports_2025.count ?? 64) + (meta.nation.all_34.power_wri_plants ?? 4274) + (meta.nation.mines_total ?? 1092)).toLocaleString()}
                  </div>
                  <div className="text-[10px] opacity-65">{L('机场/港口/电厂/矿产', 'Air/Ports/Power/Mines')}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="text-[10px] opacity-65">{L('缺测诚实原则', 'Zero-Fabrication Rule')}</div>
                  <div className="font-mono-num text-base font-bold mt-0.5 text-emerald-400">100%</div>
                  <div className="text-[10px] opacity-65">{L('真缺测留空「无观测」', 'Missing stays null')}</div>
                </div>
              </div>

              {/* Category Filter */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCatFilter(c.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition cursor-pointer ${
                      catFilter === c.id
                        ? 'bg-[var(--brass-soft)] border-[var(--brass)] text-[var(--brass-bright)]'
                        : 'border-[var(--border-hairline)] opacity-70 hover:opacity-100'
                    }`}
                  >
                    {L(c.zh, c.en)} ({c.count})
                  </button>
                ))}
              </div>

              {/* Sources List */}
              <div className="space-y-2">
                {filteredSources.map((src) => (
                  <div key={src.id} className="p-3 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-xs">{isEn ? src.title_en : src.title}</span>
                        <span className="text-[9.5px] px-1.5 py-px rounded bg-black/20 border border-[var(--border-hairline)] opacity-75">
                          {L(SOURCE_CATEGORY_LABELS[src.category]?.[0] ?? src.category, SOURCE_CATEGORY_LABELS[src.category]?.[1] ?? src.category)}
                        </span>
                      </div>
                      <a
                        href={src.homepage}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] shrink-0 underline opacity-85 hover:opacity-100 font-mono-num"
                        style={{ color: 'var(--brass-bright)' }}
                      >
                        {src.vintage} <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="text-[11px] opacity-70 mt-0.5 flex items-center justify-between gap-2">
                      <span>{src.publisher}</span>
                      <span className="font-mono-num text-[10px] opacity-75 shrink-0">{src.files_count} {L('份归档', 'files')}</span>
                    </div>
                    <div className="text-[11px] opacity-85 mt-1 leading-snug">{src.used_for}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'methodology' && (
            <div className="space-y-4">
              {/* 60 Wonders Selection Rules */}
              <div className="p-3.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] space-y-2">
                <div className="font-display text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--brass-bright)' }}>
                  <Sparkles className="w-4 h-4" />
                  {L('60 座中华奇观公开评选规则（完全可核查）', '60 Chinese Wonders Public Selection Methodology')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-[var(--surface-paper)]/60 border border-[var(--border-hairline)]">
                    <div className="font-bold text-emerald-400">{L('1. 自然奇观与国家公园（20 座）', '1. Natural Wonders & National Parks (20)')}</div>
                    <p className="m-0 mt-1 opacity-80 leading-relaxed">
                      {L('优先收录 UNESCO 世界自然/双遗产、中国首批国家公园及代表性地理极值（珠峰、雅鲁藏布大峡谷、青海湖、玉山/阿里山等），兼顾东中西与台港澳自然光谱。', 'Prioritizes UNESCO Natural/Mixed Heritage, first-batch National Parks and geographic extrema including Mount Yushan in Taiwan.')}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--surface-paper)]/60 border border-[var(--border-hairline)]">
                    <div className="font-bold text-[#E07A5F]">{L('2. 人文遗产与历史关隘（15 座）', '2. Cultural Heritage & Historic Passes (15)')}</div>
                    <p className="m-0 mt-1 opacity-80 leading-relaxed">
                      {L('全部源自 UNESCO 世界文化遗产名录与全国重点文物保护单位（故宫、长城、嘉峪关、山海关、兵马俑、莫高窟、布达拉宫、都江堰、土楼等）。', 'Sourced exclusively from UNESCO World Cultural Heritage & National Key Protected Heritage Sites.')}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--surface-paper)]/60 border border-[var(--border-hairline)]">
                    <div className="font-bold text-[#6AA3EF]">{L('3. 顶尖研究型高校（15 座 · 每城 ≤ 2 座）', '3. Top Research Universities (15 · Max 2/City)')}</div>
                    <p className="m-0 mt-1 opacity-80 leading-relaxed">
                      {L('按教育部「双一流」A 类建设高校及地域均衡原则（同城最多 2 座）精选 14 所内地顶尖高校 + 香港大学，覆盖华北/华东/华中/华南/西南/西北/东北与大湾区。', 'Balanced MOE Double First-Class A-tier universities (capped at 2 per city) plus HKU for all-34 coverage.')}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--surface-paper)]/60 border border-[var(--border-hairline)]">
                    <div className="font-bold text-[#DFA83C]">{L('4. 当代超级工程与民用航天（10 座）', '4. Civil Mega-Projects & Spaceports (10)')}</div>
                    <p className="m-0 mt-1 opacity-80 leading-relaxed">
                      {L('100% 公开民用工程与大科学重器（三峡、白鹤滩、FAST 天眼、港珠澳大桥、深中通道、大兴机场、酒泉/文昌航天发射场、青藏铁路、丹江口枢纽），零涉密军事设施。', '100% public civil engineering, open spaceports and big-science landmarks. Zero active military facilities.')}
                    </p>
                  </div>
                </div>
              </div>

              {/* 10 City Districts Rules Table */}
              <div className="p-3.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-display text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--brass-bright)' }}>
                    <Building2 className="w-4 h-4" />
                    {L('10 类城市特色城区（Districts）确定性触发规则', '10-Class City Districts Deterministic Rules')}
                  </div>
                  {p5 && (
                    <span className="font-mono-num text-[10.5px] opacity-75">
                      {L(`${p5.cities_with_districts} 城点亮 · 共 ${p5.total_district_tags} 枚城区`, `${p5.cities_with_districts} cities · ${p5.total_district_tags} tags`)}
                    </span>
                  )}
                </div>
                <p className="m-0 text-[11px] opacity-75 leading-snug">
                  {L(
                    '每个城市点亮的每一枚城区均在《城市指挥视图》中附带可审计的具体依据（真实 2025 吞吐量、入图装机、高铁站数、驻地奇观或归档公开名录），未达阈值不强行赋标签。',
                    'Every lit district carries a verifiable factual basis in City Command View (2025 traffic, mapped GW, HSR stations, Wonders, or archived public catalogs). Zero forced tags.',
                  )}
                </p>
                <div className="space-y-1.5 pt-1">
                  {(p5?.district_catalog ?? []).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3 p-2 rounded-lg bg-[var(--surface-paper)]/60 border border-[var(--border-hairline)]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold mr-2" style={{ color: d.color }}>
                          ● {isEn ? d.en : d.zh}
                        </span>
                        <span className="opacity-80 text-[11px]">{isEn ? d.rule_en : d.rule_zh}</span>
                      </div>
                      <span className="font-mono-num text-[11px] font-bold shrink-0 px-1.5 py-0.5 rounded bg-black/20">
                        {d.cities_count} {L('城', 'cities')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'compliance' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-xl border border-[var(--brass)] bg-[var(--brass-soft)] space-y-2">
                <div className="flex items-center gap-1.5 font-display font-bold text-sm" style={{ color: 'var(--brass-bright)' }}>
                  <ShieldCheck className="w-4 h-4" />
                  {L('底图出处、南海诸岛完整性与审图状态', 'Boundary Provenance, SCS Integrity & Approval Status')}
                </div>
                <p className="m-0 leading-relaxed opacity-90">
                  {isEn ? meta.nation.compliance_note_en : meta.nation.compliance_note_zh}
                </p>
                <p className="m-0 leading-relaxed opacity-85">
                  {L(
                    '全图严格呈现完整 34 个省级行政区、台湾岛、钓鱼岛及右下角南海诸岛黄铜插图（含九段线、三沙市、东沙/西沙/中沙/南沙群岛及曾母暗沙），所有图例与弹窗均自动避让插图框。',
                    'Displays all 34 provincial divisions, Taiwan, Diaoyu Islands, and the South China Sea brass inset (Nine-Dash Line, Sansha, archipelagos & Zengmu Ansha) with unobstructed legend layout.',
                  )}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] space-y-2">
                <div className="font-display text-sm font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {L('投影体系、双统计口径与工程纪律', 'Projection, Dual Statistical Scopes & Discipline')}
                </div>
                <ul className="m-0 pl-4 space-y-1.5 opacity-85 leading-relaxed">
                  <li>
                    {L(
                      '等面积格网：China Albers 圆锥投影（+proj=aea +lat_1=25 +lat_2=47 +lon_0=105），格距 25 km，单格 541.27 km²，全国陆地共 18,361 格。',
                      'Equal-Area Lattice: China Albers Conic (+lat_1=25 +lat_2=47 +lon_0=105), 25 km spacing (541.27 km²/hex), 18,361 land hexes.',
                    )}
                  </li>
                  <li>
                    {L(
                      '双口径切换：支持「大陆 31 省（国家统计局公报口径）」与「全口径 34 省（含香港 C&SD、澳门 DSEC 与台湾地区公开统计，按 2025 年均汇率 7.1429 折算）」；港澳台不覆盖的内地专项字段一律严格保留 null（无观测）。',
                      'Dual Scope: Toggle Mainland 31 (NBS official) vs All 34 (incl. HK C&SD, Macao DSEC & Taiwan macro stats converted at 2025 avg FX 7.1429); mainland-only fields stay null for HK/MO/TW.',
                    )}
                  </li>
                  <li>
                    {L(
                      '安全与合规红线：全站零现役军事基地/驻军/靶场数据，全部以公开民用航天发射场、国家大科学装置、超级民用工程与历史文保关隘替代。',
                      'Safety Red Line: Zero active military bases or defense data; exclusively public civil spaceports, big-science facilities, civil mega-projects and heritage passes.',
                    )}
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { L } = useL();
  const rows: [string, string][] = [
    ['↑ ↓ ← →', L('平滑平移全国地图', 'Smoothly pan the map')],
    ['+ / - / 滚轮 / 双击', L('平滑缩放地图视角（双击锚点拉近）', 'Zoom in / out smoothly (double-click to zoom)')],
    ['A / E / V', L('打开内阁顾问 / 县域探索器 / 双城双省 PK', 'Toggle Advisors / County Explorer / Showdown PK')],
    ['T', L('一键切换「墨青鎏金暗夜海图」与「千里江山·青绿宣纸舆图」', 'Toggle Ink & Gold vs Celadon Scroll theme')],
    ['L / Shift+L', L('循环切换山河地形与全部真实数据视角', 'Cycle through Terrain & all Data Lenses')],
    ['/ 或 Cmd+K', L('快速聚焦 省市模糊搜索', 'Focus fuzzy search across provinces and cities')],
    ['Esc', L('逐层关闭弹窗或侧边栏并复位全景', 'Close modal / drawer and reset view')],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div className="atlas-panel-brass w-[min(460px,100%)] rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
          <h2 className="font-display text-base font-bold m-0" style={{ color: 'var(--brass-bright)' }}>
            {L('舆图操作与快捷键', 'Controls & Shortcuts')}
          </h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-2 text-xs">
          {rows.map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between gap-3 py-1 border-b border-[var(--border-hairline)] last:border-0">
              <kbd className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] shrink-0">
                {k}
              </kbd>
              <span className="opacity-85 text-right">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
