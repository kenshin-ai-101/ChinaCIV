/**
 * [INPUT]: 依赖 store/useAppStore、i18n、features/lenses/lensConfig、components/TopMetricPopover、types/world
 * [OUTPUT]: 对外提供 TopBar（顶栏：品牌印章、统计口径、6 项可下钻全国总量胶囊、搜索框、内阁顾问/探索器/PK/双主题/双语/百科入口）
 * [POS]: 全局顶部导航栏，统筹宏观产出弹窗与 P3 各大功能模式切换
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  HelpCircle,
  Landmark,
  Moon,
  Mountain,
  Scale,
  Search,
  Table2,
  X,
} from 'lucide-react';
import { useAppStore, type TopMetricId } from '../store/useAppStore';
import { useL } from '../i18n';
import { formatGdpCny, formatPopZh } from '../features/lenses/lensConfig';
import { TopMetricPopover } from './TopMetricPopover';
import type { CityRecord, StateRecord, WorldMeta } from '../types/world';

interface TopBarProps {
  meta: WorldMeta;
  cities: CityRecord[];
  states: StateRecord[];
  onResetView: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ meta, cities, states, onResetView }) => {
  const { locale, L } = useL();
  const {
    theme,
    toggleTheme,
    setLocale,
    statScope,
    setStatScope,
    mode,
    activeTopMetric,
    setActiveTopMetric,
    openCity,
    openState,
    openAdvisor,
    openExplorer,
    openShowdown,
    closeSidePanel,
    setAlmanacOpen,
    setHelpOpen,
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useAppStore.getState();
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const isCmdK = (e.metaKey || e.ctrlKey) && !e.altKey && k === 'k';
      const isSlash = !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '/';
      if (!isCmdK && !isSlash) return;
      if (st.helpOpen || st.almanacOpen) return;
      if (isSlash) {
        const el = document.activeElement as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      }
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: { kind: 'city' | 'state'; id: string; title: string; sub: string }[] = [];

    for (const s of states) {
      if (
        s.name.toLowerCase().includes(q) ||
        s.short_name.toLowerCase().includes(q) ||
        s.abbr.toLowerCase() === q ||
        s.name_en.toLowerCase().includes(q)
      ) {
        out.push({
          kind: 'state',
          id: s.fips,
          title: locale === 'en' ? `${s.name_en} (${s.short_name})` : `${s.name}（${s.abbr}）`,
          sub: `${formatPopZh(s.pop, locale)} · GDP ${formatGdpCny(s.gdp_yi_cny, locale)}`,
        });
      }
    }
    for (const c of cities) {
      if (
        c.name.toLowerCase().includes(q) ||
        c.short_name.toLowerCase().includes(q) ||
        c.name_en.toLowerCase().includes(q)
      ) {
        out.push({
          kind: 'city',
          id: c.id,
          title: locale === 'en' ? `${c.name_en} (${c.short_name})` : c.name,
          sub: `${c.state_abbr} · ${formatPopZh(c.pop, locale)}${c.gdp_yi_cny != null ? ` · ${formatGdpCny(c.gdp_yi_cny, locale)}` : ''}`,
        });
      }
      if (out.length >= 14) break;
    }
    return out.slice(0, 12);
  }, [query, cities, states, locale]);

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const isCeladon = theme === 'celadon_scroll';

  const pills: { id: TopMetricId; icon: string; label: string; value: string; color: string; cls?: string }[] = [
    { id: 'population', icon: '人', label: L('人口', 'Pop'), value: formatPopZh(agg.population, locale), color: 'var(--ink-primary)' },
    { id: 'gold', icon: '金', label: 'GDP', value: formatGdpCny(agg.gdp_yi_cny, locale), color: 'var(--y-gold)' },
    { id: 'food', icon: '粮', label: L('一产', '1st'), value: agg.primary_yi ? formatGdpCny(agg.primary_yi, locale) : '–', color: 'var(--y-food)', cls: 'hidden xl:inline-flex' },
    { id: 'production', icon: '产', label: L('二产', '2nd'), value: agg.secondary_yi ? formatGdpCny(agg.secondary_yi, locale) : '–', color: 'var(--y-prod)', cls: 'hidden xl:inline-flex' },
    { id: 'science', icon: '科', label: 'R&D', value: agg.rd_yi ? formatGdpCny(agg.rd_yi, locale) : '–', color: 'var(--y-science)', cls: 'hidden 2xl:inline-flex' },
    { id: 'power', icon: '电', label: L('装机', 'Power'), value: agg.power_wri_mw ? `${(agg.power_wri_mw / 1000).toFixed(0)}GW` : '–', color: 'var(--y-heritage)', cls: 'hidden 2xl:inline-flex' },
  ];

  const toggleMetric = (id: TopMetricId) => {
    setActiveTopMetric(activeTopMetric === id ? null : id);
  };

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 h-11 z-40 flex items-center gap-1.5 px-2.5 border-b"
        style={{
          background: 'var(--surface-paper)',
          borderColor: 'var(--border-strong)',
          boxShadow: isCeladon ? '0 2px 12px rgba(42,36,24,0.12)' : '0 2px 14px rgba(0,0,0,0.38)',
        }}
      >
        {/* Brand Seal & Title */}
        <button
          type="button"
          onClick={onResetView}
          className="flex items-center gap-1.5 shrink-0 cursor-pointer group whitespace-nowrap"
          title={L('回到全国全景视图', 'Reset to full China map view')}
        >
          <span
            className="w-6 h-6 rounded-[5px] flex items-center justify-center font-display text-xs font-bold border shadow-sm"
            style={{ background: '#B83D32', borderColor: '#E8C574', color: '#FDF5E2' }}
          >
            坤
          </span>
          <span className="font-display text-sm font-bold tracking-wider" style={{ color: 'var(--brass-bright)' }}>
            {L('坤舆九州志', 'TERRA SINICA')}
          </span>
        </button>

        {/* Statistical Scope Switcher */}
        <div
          role="group"
          aria-label={L('统计口径切换', 'Statistical Scope')}
          className="hidden md:inline-flex items-center rounded-md border p-0.5 text-[10px] font-semibold shrink-0"
          style={{ borderColor: 'var(--border-hairline)', background: 'var(--surface-paper-subtle)' }}
          title={L(
            '底图始终完整绘制 34 省级行政区与南海诸岛；此处切换顶栏与顾问统计汇总口径',
            'Base map always renders all 34 provincial divisions & the South China Sea; toggle macro summary scope here',
          )}
        >
          <button
            type="button"
            onClick={() => setStatScope('mainland_31')}
            className={`px-1.5 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
              statScope === 'mainland_31' ? 'bg-[var(--brass)] text-[#141A22] font-bold' : 'opacity-70 hover:opacity-100'
            }`}
          >
            {L('大陆 31', '31 Prov')}
          </button>
          <button
            type="button"
            onClick={() => setStatScope('all_34')}
            className={`px-1.5 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
              statScope === 'all_34' ? 'bg-[var(--brass)] text-[#141A22] font-bold' : 'opacity-70 hover:opacity-100'
            }`}
          >
            {L('全 34', 'All 34')}
          </button>
        </div>

        {/* Interactive National Macro Yield Ledger Pills */}
        <div className="hidden lg:flex items-center gap-1 pl-1.5 border-l border-[var(--border-hairline)]">
          {pills.map((p) => {
            const active = activeTopMetric === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleMetric(p.id)}
                className={`${p.cls ?? 'inline-flex'} items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-mono-num border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[var(--brass)] bg-[var(--brass-soft)]'
                    : 'border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--surface-paper-hover)]'
                }`}
                title={L(`点击展开「${p.label}」全国分项与省域排行`, `Click to inspect ${p.label} national breakdown & rankings`)}
              >
                <span className="font-display text-[10px] font-bold opacity-80" style={{ color: p.color }}>{p.icon}</span>
                <b style={{ color: p.color }}>{p.value}</b>
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-w-1" />

        {/* P3 Core Mode Switchers: Advisors · Explorer · Showdown */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => (mode === 'advisor' ? closeSidePanel() : openAdvisor('council'))}
            className={`dock-btn !py-1 !px-2 ${mode === 'advisor' ? 'font-bold' : ''}`}
            style={{
              borderColor: mode === 'advisor' ? 'var(--brass)' : 'var(--border-hairline)',
              background: mode === 'advisor' ? 'var(--brass-soft)' : undefined,
              color: mode === 'advisor' ? 'var(--brass-bright)' : undefined,
            }}
            title={L('打开 9 位内阁顾问议事厅 (A)', 'Open 9-Advisor Cabinet (A)')}
          >
            <Landmark className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{L('内阁顾问', 'Advisors')}</span>
          </button>

          <button
            type="button"
            onClick={() => (mode === 'explorer' ? closeSidePanel() : openExplorer())}
            className={`dock-btn !py-1 !px-2 ${mode === 'explorer' ? 'font-bold' : ''}`}
            style={{
              borderColor: mode === 'explorer' ? 'var(--brass)' : 'var(--border-hairline)',
              background: mode === 'explorer' ? 'var(--brass-soft)' : undefined,
              color: mode === 'explorer' ? 'var(--brass-bright)' : undefined,
            }}
            title={L('打开 34 省 / 345 城 / 2,847 县全维探索器 (E)', 'Open Full Data Explorer (E)')}
          >
            <Table2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{L('探索器', 'Explorer')}</span>
          </button>

          <button
            type="button"
            onClick={() => (mode === 'showdown' ? closeSidePanel() : openShowdown('city'))}
            className={`dock-btn !py-1 !px-2 ${mode === 'showdown' ? 'font-bold' : ''}`}
            style={{
              borderColor: mode === 'showdown' ? 'var(--brass)' : 'var(--border-hairline)',
              background: mode === 'showdown' ? 'var(--brass-soft)' : undefined,
              color: mode === 'showdown' ? 'var(--brass-bright)' : undefined,
            }}
            title={L('双城 / 双省国力 PK 对决 (V)', 'City / Province Showdown PK (V)')}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{L('PK', 'VS')}</span>
          </button>
        </div>

        {/* Fuzzy Search (34 Provinces & 345 Cities) */}
        <div className="relative w-32 sm:w-44 2xl:w-56 shrink-0">
          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs"
            style={{ background: 'var(--surface-paper-subtle)', borderColor: 'var(--border-hairline)' }}
          >
            <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIdx(0);
              }}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && searchResults.length > 0) {
                  e.preventDefault();
                  setSelectedIdx((idx) => (idx + 1) % searchResults.length);
                } else if (e.key === 'ArrowUp' && searchResults.length > 0) {
                  e.preventDefault();
                  setSelectedIdx((idx) => (idx - 1 + searchResults.length) % searchResults.length);
                } else if (e.key === 'Enter' && searchResults.length > 0) {
                  e.preventDefault();
                  const item = searchResults[Math.min(selectedIdx, searchResults.length - 1)];
                  if (item) {
                    setQuery('');
                    setSearchFocused(false);
                    inputRef.current?.blur();
                    if (item.kind === 'city') openCity(item.id);
                    else openState(item.id);
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (query) setQuery('');
                  else {
                    setSearchFocused(false);
                    inputRef.current?.blur();
                  }
                }
              }}
              placeholder={L('搜索省 / 城...', 'Search...')}
              className="w-full bg-transparent outline-none text-xs placeholder:opacity-55"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} className="opacity-60 hover:opacity-100 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="text-[10px] font-mono-num px-1 rounded border border-[var(--border-hairline)] opacity-60">/</kbd>
            )}
          </div>

          {searchFocused && searchResults.length > 0 && (
            <div role="listbox" className="atlas-panel-brass absolute top-full mt-1.5 right-0 w-72 rounded-lg overflow-hidden py-1 z-50 max-h-80 overflow-y-auto">
              {searchResults.map((item, i) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={i === selectedIdx}
                  onMouseEnter={() => setSelectedIdx(i)}
                  onMouseDown={() => {
                    setQuery('');
                    setSearchFocused(false);
                    if (item.kind === 'city') openCity(item.id);
                    else openState(item.id);
                  }}
                  className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 cursor-pointer ${
                    i === selectedIdx ? 'bg-[var(--surface-paper-hover)]' : 'hover:bg-[var(--surface-paper-hover)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    <div className="text-[10px] opacity-65 truncate font-mono-num">{item.sub}</div>
                  </div>
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--brass-soft)] font-semibold shrink-0" style={{ color: 'var(--brass-bright)' }}>
                    {item.kind === 'city' ? L('城市', 'City') : L('省级', 'Prov')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
          <button
            type="button"
            onClick={toggleTheme}
            className="dock-btn !py-1 !px-2"
            style={{
              borderColor: 'var(--brass)',
              background: isCeladon ? 'rgba(62, 130, 108, 0.14)' : 'var(--brass-soft)',
              color: isCeladon ? '#235E4E' : 'var(--brass-bright)',
            }}
            title={
              theme === 'ink_gold'
                ? L('切换至「千里江山·青绿宣纸舆图」日光主题 (T)', 'Switch to Celadon Scroll Daylight theme (T)')
                : L('切换至「墨青鎏金暗夜海图」暗夜主题 (T)', 'Switch to Ink & Gold Midnight Chart theme (T)')
            }
          >
            {theme === 'ink_gold' ? (
              <>
                <Mountain className="w-3.5 h-3.5 text-emerald-300" />
                <span className="hidden xl:inline">{L('青绿', 'Celadon')}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{L('墨青', 'Ink')}</span>
              </>
            )}
          </button>

          <div
            role="group"
            aria-label={L('切换语言', 'Switch language')}
            className="inline-flex items-center rounded-md border p-0.5 text-[10px] font-bold"
            style={{ borderColor: 'var(--border-hairline)', background: 'var(--surface-paper-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setLocale('zh')}
              className={`px-1.5 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
                locale === 'zh' ? 'bg-[var(--brass)] text-[#141B24]' : 'opacity-65 hover:opacity-100'
              }`}
            >
              中
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-1.5 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
                locale === 'en' ? 'bg-[var(--brass)] text-[#141B24]' : 'opacity-65 hover:opacity-100'
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHelpOpen(!useAppStore.getState().helpOpen)}
            className="dock-btn !p-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
            title={L('快捷键与操作指南 (?)', 'Keyboard Shortcuts (?)')}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setAlmanacOpen(true)}
            className="dock-btn !py-1 !px-2"
            style={{ borderColor: 'var(--brass)', background: 'var(--brass-soft)', color: 'var(--brass-bright)' }}
            title={L('打开《坤舆百科》：底图出处与公开数据源', 'Open Almanac: boundary provenance & public data sources')}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:inline">{L('坤舆百科', 'Almanac')}</span>
          </button>
        </div>
      </header>

      {activeTopMetric && (
        <TopMetricPopover
          metric={activeTopMetric}
          meta={meta}
          states={states}
          cities={cities}
          onClose={() => setActiveTopMetric(null)}
        />
      )}
    </>
  );
};
