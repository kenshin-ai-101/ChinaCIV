import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  HelpCircle,
  Moon,
  Mountain,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useL } from '../i18n';
import { formatGdpCny, formatPopZh } from '../features/lenses/lensConfig';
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
    openCity,
    openState,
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
          sub: `${c.state_abbr} · ${formatPopZh(c.pop, locale)}`,
        });
      }
      if (out.length >= 14) break;
    }
    return out.slice(0, 12);
  }, [query, cities, states, locale]);

  const agg = statScope === 'mainland_31' ? meta.nation.mainland_31 : meta.nation.all_34;
  const isCeladon = theme === 'celadon_scroll';

  return (
    <header
      className="fixed top-0 left-0 right-0 h-11 z-40 flex items-center gap-2 px-3 border-b"
      style={{
        background: 'var(--surface-paper)',
        borderColor: 'var(--border-strong)',
        boxShadow: isCeladon ? '0 2px 12px rgba(42,36,24,0.12)' : '0 2px 14px rgba(0,0,0,0.38)',
      }}
    >
      {/* Brand Seal & Title */}
      <button
        onClick={onResetView}
        className="flex items-center gap-2 shrink-0 cursor-pointer group whitespace-nowrap"
        title={L('回到全国全景视图', 'Reset to full China map view')}
      >
        <span
          className="w-6 h-6 rounded-[5px] flex items-center justify-center font-display text-xs font-bold border shadow-sm"
          style={{
            background: '#B83D32',
            borderColor: '#E8C574',
            color: '#FDF5E2',
          }}
        >
          坤
        </span>
        <span className="font-display text-sm font-bold tracking-wider" style={{ color: 'var(--brass-bright)' }}>
          {L('坤舆九州志', 'TERRA SINICA')}
        </span>
        <span className="text-[10px] tracking-widest opacity-60 hidden xl:inline uppercase font-display">
          {L('TERRA SINICA', '坤舆九州志')}
        </span>
      </button>

      {/* Statistical Scope Switcher (Mainland 31 default vs All 34 incl. HK/MO/TW) */}
      <div
        role="group"
        aria-label={L('统计口径切换', 'Statistical Scope')}
        className="hidden md:inline-flex items-center rounded-md border p-0.5 text-[10.5px] font-semibold shrink-0"
        style={{ borderColor: 'var(--border-hairline)', background: 'var(--surface-paper-subtle)' }}
        title={L(
          '底图始终完整绘制 34 省级行政区与南海诸岛；此处切换顶栏宏观统计汇总口径',
          'Base map always renders all 34 provincial divisions & the South China Sea; toggle macro summary scope here',
        )}
      >
        <button
          type="button"
          onClick={() => setStatScope('mainland_31')}
          className={`px-2 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
            statScope === 'mainland_31'
              ? 'bg-[var(--brass)] text-[#141A22] font-bold'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          {L('大陆 31 省市', 'Mainland 31')}
        </button>
        <button
          type="button"
          onClick={() => setStatScope('all_34')}
          className={`px-2 py-0.5 rounded-[4px] leading-none transition cursor-pointer ${
            statScope === 'all_34'
              ? 'bg-[var(--brass)] text-[#141A22] font-bold'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          {L('全口径 34 省', 'All 34 Prov.')}
        </button>
      </div>

      {/* National Macro Ledger */}
      <div className="hidden lg:flex items-center gap-3 text-xs font-mono-num px-2 border-l border-[var(--border-hairline)]">
        <div className="flex items-center gap-1" title={L('2024 年官方常住人口汇总', '2024 Official Resident Population')}>
          <span className="opacity-65 font-sans text-[11px]">{L('人口', 'Pop')}</span>
          <b style={{ color: 'var(--ink-primary)' }}>{formatPopZh(agg.population, locale)}</b>
        </div>
        <div className="flex items-center gap-1" title={L('2024 年地区生产总值现价汇总（人民币口径）', '2024 Nominal GDP Total (CNY)')}>
          <span className="opacity-65 font-sans text-[11px]">GDP</span>
          <b style={{ color: 'var(--y-gold)' }}>{formatGdpCny(agg.gdp_yi_cny, locale)}</b>
        </div>
        <div className="hidden 2xl:flex items-center gap-1 opacity-75">
          <span className="font-sans text-[11px]">{L('等面积六角格', '25km Hexes')}</span>
          <b>{meta.hex_count.toLocaleString()}</b>
        </div>
      </div>

      <div className="flex-1" />

      {/* Fuzzy Search (34 Provinces & ~340 Cities) */}
      <div className="relative w-40 sm:w-52 2xl:w-64 shrink-0">
        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs"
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
            placeholder={L(`搜索 34 省、${cities.length} 座城市...`, `Search 34 provinces, ${cities.length} cities...`)}
            className="w-full bg-transparent outline-none text-xs placeholder:opacity-55"
          />
          {query ? (
            <button onClick={() => setQuery('')} className="opacity-60 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="text-[10px] font-mono-num px-1 rounded border border-[var(--border-hairline)] opacity-60">/</kbd>
          )}
        </div>

        {searchFocused && searchResults.length > 0 && (
          <div role="listbox" className="atlas-panel-brass absolute top-full mt-1.5 left-0 right-0 rounded-lg overflow-hidden py-1 z-50 max-h-80 overflow-y-auto">
            {searchResults.map((item, i) => (
              <button
                key={`${item.kind}-${item.id}`}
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

      {/* Right Action Controls */}
      <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
        {/* Dual Theme Switcher: 墨青鎏金 vs 千里江山青绿宣纸 */}
        <button
          onClick={toggleTheme}
          className="dock-btn !py-1 !px-2.5"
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
              <span className="hidden sm:inline">{L('青绿宣纸', 'Celadon')}</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{L('墨青鎏金', 'Ink & Gold')}</span>
            </>
          )}
        </button>

        {/* Bilingual Locale Toggle */}
        <div
          role="group"
          aria-label={L('切换语言', 'Switch language')}
          className="inline-flex items-center rounded-md border p-0.5 text-[10.5px] font-bold"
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
          onClick={() => setHelpOpen(!useAppStore.getState().helpOpen)}
          className="dock-btn !p-1.5"
          style={{ borderColor: 'var(--border-hairline)' }}
          title={L('快捷键与操作指南 (?)', 'Keyboard Shortcuts (?)')}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setAlmanacOpen(true)}
          className="dock-btn !py-1 !px-2"
          style={{ borderColor: 'var(--brass)', background: 'var(--brass-soft)', color: 'var(--brass-bright)' }}
          title={L('打开《坤舆百科》：底图出处与公开数据源', 'Open Almanac: boundary provenance & public data sources')}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{L('坤舆百科', 'Almanac')}</span>
        </button>
      </div>
    </header>
  );
};
