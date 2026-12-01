import { create } from 'zustand';
import type { LayerToggles, Locale, MapMode, StatScope, ThemeMode } from '../types/world';

const LOCALE_STORAGE_KEY = 'terra_sinica_locale';
const THEME_STORAGE_KEY = 'terra_sinica_theme';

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
  hoveredHexId: number;
  almanacOpen: boolean;
  helpOpen: boolean;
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
  closeSidePanel: () => void;
  setHoveredHex: (id: number) => void;
  toggleLayer: (key: keyof LayerToggles) => void;
  setAlmanacOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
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
  hoveredHexId: -1,
  almanacOpen: false,
  helpOpen: false,
  minimapOpen: true,

  layers: {
    borders: true,
    banners: true,
    rivers: true,
    huLine: false,
    scsInset: true,
    terrainArt: true,
    powerPlants: false,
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
        // Automatically illuminate the iconic Hu Huanyong Line when switching to Population Density lens
        huLine: id === 'density' ? true : s.layers.huLine,
      },
    })),
  setBandSlice: (bandSlice) => set({ bandSlice }),
  openCity: (cityId) => set({ mode: 'city', selectedCityId: cityId, selectedStateFips: null }),
  openState: (fips) => set({ mode: 'state', selectedStateFips: fips, selectedCityId: null }),
  closeSidePanel: () => set({ mode: 'explore', selectedCityId: null, selectedStateFips: null }),
  setHoveredHex: (hoveredHexId) => set({ hoveredHexId }),
  toggleLayer: (key) => set((s) => ({ layers: { ...s.layers, [key]: !s.layers[key] } })),
  setAlmanacOpen: (almanacOpen) => set({ almanacOpen }),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  toggleMinimap: () => set((s) => ({ minimapOpen: !s.minimapOpen })),
}));
