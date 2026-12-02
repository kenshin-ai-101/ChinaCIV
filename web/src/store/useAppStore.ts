/**
 * [INPUT]: 依赖 zustand 与 types/world 的全局模式、视角、口径与图层类型
 * [OUTPUT]: 对外提供 useAppStore、TopMetricId、MapBubbleSpec
 * [POS]: 前端唯一全局状态源，串联地图视角、选区、顶栏指标弹窗、9 位内阁顾问、县域探索器、双城/双省 PK 与双向地图刷选
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { create } from 'zustand';
import type { LayerToggles, Locale, MapMode, StatScope, ThemeMode } from '../types/world';

const LOCALE_STORAGE_KEY = 'terra_sinica_locale';
const THEME_STORAGE_KEY = 'terra_sinica_theme';

export type TopMetricId = 'population' | 'food' | 'production' | 'gold' | 'science' | 'power';

export interface MapBubbleSpec {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  radiusPx: number;
  color: string;
  stroke?: string;
  highlighted?: boolean;
  onClickType?: 'city' | 'state' | 'fly';
  targetId?: string;
}

function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const fromHash = hash.get('lang');
    if (fromHash === 'en' || fromHash === 'zh') return fromHash;
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // ignore
  }
  return 'zh';
}

function detectInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'ink_gold';
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const fromHash = hash.get('theme');
    if (fromHash === 'celadon_scroll' || fromHash === 'ink_gold') return fromHash;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'celadon_scroll' || saved === 'ink_gold') return saved;
  } catch {
    // ignore
  }
  return 'ink_gold';
}

function applyDocumentLocale(locale: Locale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale === 'en' ? 'en' : 'zh-CN';
  document.title =
    locale === 'en'
      ? 'TERRA SINICA (坤舆九州志) — 25 km Equal-Area Hex Strategy Atlas of China'
      : '坤舆九州志 · TERRA SINICA — 25 km 等面积六边形中华国情策略沙盘';
}

function applyDocumentTheme(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
}

const initialLocale = detectInitialLocale();
const initialTheme = detectInitialTheme();
applyDocumentLocale(initialLocale);
applyDocumentTheme(initialTheme);

export interface AppState {
  theme: ThemeMode;
  locale: Locale;
  statScope: StatScope;
  mode: MapMode;
  activeLensId: string | null;
  bandSlice: [number, number] | null;
  selectedCityId: string | null;
  selectedStateFips: string | null;
  activeAdvisorId: string;
  hoveredHexId: number;

  // Dual-City / Dual-Province Showdown PK
  showdownKind: 'city' | 'state';
  showdownA: string | null;
  showdownB: string | null;

  // Two-way linked map state from Advisors & Explorer
  brushedHexIds: Set<number> | null;
  advisorBubbles: MapBubbleSpec[] | null;
  advisorDimTerrain: boolean;
  hoveredBubbleId: string | null;
  hoveredCorridorId: string | null;
  hoveredWonderId: string | null;

  // Modals & Popovers
  almanacOpen: boolean;
  helpOpen: boolean;
  activeTopMetric: TopMetricId | null;
  minimapOpen: boolean;
  layers: LayerToggles;

  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  setStatScope: (s: StatScope) => void;
  setLens: (id: string | null) => void;
  setBandSlice: (slice: [number, number] | null) => void;
  openCity: (cityId: string) => void;
  openState: (fips: string) => void;
  openAdvisor: (advisorId?: string) => void;
  openExplorer: () => void;
  openShowdown: (kind: 'city' | 'state', a?: string | null, b?: string | null) => void;
  setShowdownPair: (kind: 'city' | 'state', a: string | null, b: string | null) => void;
  closeSidePanel: () => void;
  setHoveredHex: (id: number) => void;
  setBrushed: (hexIds: Set<number> | null) => void;
  setAdvisorVisuals: (bubbles: MapBubbleSpec[] | null, dimTerrain?: boolean) => void;
  setHoveredBubbleId: (id: string | null) => void;
  setHoveredCorridor: (id: string | null) => void;
  setHoveredWonder: (id: string | null) => void;
  toggleLayer: (key: keyof LayerToggles) => void;
  setLayer: (key: keyof LayerToggles, val: boolean) => void;
  setAlmanacOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setActiveTopMetric: (metric: TopMetricId | null) => void;
  toggleMinimap: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  theme: initialTheme,
  locale: initialLocale,
  statScope: 'mainland_31',
  mode: 'explore',
  activeLensId: null,
  bandSlice: null,
  selectedCityId: null,
  selectedStateFips: null,
  activeAdvisorId: 'council',
  hoveredHexId: -1,

  showdownKind: 'city',
  showdownA: null,
  showdownB: null,

  brushedHexIds: null,
  advisorBubbles: null,
  advisorDimTerrain: false,
  hoveredBubbleId: null,
  hoveredCorridorId: null,
  hoveredWonderId: null,

  almanacOpen: false,
  helpOpen: false,
  activeTopMetric: null,
  minimapOpen: true,

  layers: {
    borders: true,
    banners: true,
    rivers: true,
    huLine: false,
    scsInset: true,
    terrainArt: true,
    powerPlants: false,
    hsrLines: false,
    airports: false,
    ports: false,
    mines: false,
    corridors: false,
    resourceBadges: false,
    wonders: true,
  },

  setTheme: (theme) => {
    applyDocumentTheme(theme);
    try { window.localStorage.setItem(THEME_STORAGE_KEY, theme); } catch { /* ignore */ }
    set({ theme });
  },
  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === 'ink_gold' ? 'celadon_scroll' : 'ink_gold';
      applyDocumentTheme(next);
      try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* ignore */ }
      return { theme: next };
    }),
  setLocale: (locale) => {
    applyDocumentLocale(locale);
    try { window.localStorage.setItem(LOCALE_STORAGE_KEY, locale); } catch { /* ignore */ }
    set({ locale });
  },
  toggleLocale: () =>
    set((s) => {
      const next: Locale = s.locale === 'zh' ? 'en' : 'zh';
      applyDocumentLocale(next);
      try { window.localStorage.setItem(LOCALE_STORAGE_KEY, next); } catch { /* ignore */ }
      return { locale: next };
    }),
  setStatScope: (statScope) => set({ statScope }),
  setLens: (id) =>
    set((s) => ({
      activeLensId: id,
      bandSlice: null,
      layers: {
        ...s.layers,
        huLine: id === 'density' ? true : s.layers.huLine,
      },
    })),
  setBandSlice: (bandSlice) => set({ bandSlice }),

  openCity: (cityId) =>
    set({
      mode: 'city',
      selectedCityId: cityId,
      selectedStateFips: null,
      brushedHexIds: null,
      advisorBubbles: null,
      advisorDimTerrain: false,
      activeTopMetric: null,
    }),

  openState: (fips) =>
    set({
      mode: 'state',
      selectedStateFips: fips,
      selectedCityId: null,
      brushedHexIds: null,
      advisorBubbles: null,
      advisorDimTerrain: false,
      activeTopMetric: null,
    }),

  openAdvisor: (advisorId) =>
    set((s) => {
      const nextId = advisorId ?? s.activeAdvisorId;
      return {
        mode: nextId === 'explorer' ? 'explorer' : 'advisor',
        activeAdvisorId: nextId,
        selectedCityId: null,
        selectedStateFips: null,
        brushedHexIds: null,
        advisorBubbles: null,
        advisorDimTerrain: false,
        activeTopMetric: null,
      };
    }),

  openExplorer: () =>
    set({
      mode: 'explorer',
      activeAdvisorId: 'explorer',
      selectedCityId: null,
      selectedStateFips: null,
      advisorBubbles: null,
      advisorDimTerrain: false,
      activeTopMetric: null,
    }),

  openShowdown: (kind, a, b) =>
    set((s) => ({
      mode: 'showdown',
      showdownKind: kind,
      showdownA: a !== undefined ? a : s.showdownA,
      showdownB: b !== undefined ? b : s.showdownB,
      selectedCityId: null,
      selectedStateFips: null,
      brushedHexIds: null,
      advisorBubbles: null,
      advisorDimTerrain: false,
      activeTopMetric: null,
    })),

  setShowdownPair: (kind, a, b) => set({ showdownKind: kind, showdownA: a, showdownB: b }),

  closeSidePanel: () =>
    set({
      mode: 'explore',
      selectedCityId: null,
      selectedStateFips: null,
      brushedHexIds: null,
      advisorBubbles: null,
      advisorDimTerrain: false,
      hoveredBubbleId: null,
    }),

  setHoveredHex: (hoveredHexId) => set({ hoveredHexId }),
  setBrushed: (brushedHexIds) => set({ brushedHexIds }),
  setAdvisorVisuals: (advisorBubbles, advisorDimTerrain = false) => set({ advisorBubbles, advisorDimTerrain }),
  setHoveredBubbleId: (hoveredBubbleId) => set({ hoveredBubbleId }),
  setHoveredCorridor: (hoveredCorridorId) => set({ hoveredCorridorId }),
  setHoveredWonder: (hoveredWonderId) => set({ hoveredWonderId }),
  toggleLayer: (key) => set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setLayer: (key, val) => set((s) => ({ layers: { ...s.layers, [key]: val } })),
  setAlmanacOpen: (almanacOpen) => set((s) => ({ almanacOpen, activeTopMetric: almanacOpen ? null : s.activeTopMetric })),
  setHelpOpen: (helpOpen) => set((s) => ({ helpOpen, activeTopMetric: helpOpen ? null : s.activeTopMetric })),
  setActiveTopMetric: (activeTopMetric) => set({ activeTopMetric }),
  toggleMinimap: () => set((s) => ({ minimapOpen: !s.minimapOpen })),
}));
