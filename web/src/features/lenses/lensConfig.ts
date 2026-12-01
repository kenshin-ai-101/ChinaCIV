/**
 * [INPUT]: 依赖 types/world 的 LensMeta、Locale、ThemeMode
 * [OUTPUT]: 对外提供 LENS_GROUPS 视角分组、COLOR_RAMPS 色带、GRANULARITY_LABEL 口径徽章、覆被调色板、
 *           lensDomain/lensNorm/lensValueAt 色阶换算、formatMetric 等格式化与颜色工具
 * [POS]: features/lenses 的唯一配置源，被 LensDock、MapTooltip、Minimap 与 HexRenderer 消费；
 *        视角本身由 meta.lenses 驱动，这里只登记分组、色带与格式
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { LensMeta, Locale, ThemeMode } from '../../types/world';

export type Rgb255 = [number, number, number];

export const LENS_GROUPS: { id: LensMeta['group']; label: string; labelEn: string }[] = [
  { id: 'people', label: '人口结构', labelEn: 'Population' },
  { id: 'land', label: '地形与覆被', labelEn: 'Terrain & Cover' },
  { id: 'economy', label: '经济与财力', labelEn: 'Economy' },
  { id: 'living', label: '民生与住房', labelEn: 'Living' },
  { id: 'knowledge', label: '科教与基建', labelEn: 'Knowledge' },
  { id: 'culture', label: '文化与方言', labelEn: 'Culture' },
  { id: 'climate', label: '气候与环境', labelEn: 'Climate' },
  { id: 'hazards', label: '灾害与重器', labelEn: 'Hazards' },
];

export const COLOR_RAMPS: Record<string, string[]> = {
  density:   ['#140d2e', '#441f73', '#973889', '#e0635b', '#f8b249', '#fff4ad'],
  pop_growth: ['#9c383a', '#b95950', '#cc8575', '#e0b5a1', '#e6decb', '#c4d4cc', '#95bbc5', '#689faf', '#497e99', '#305d80'],
  elevation: ['#224e3d', '#4c8252', '#a8b76a', '#cca262', '#a66b46', '#7d5a50', '#dce6ee'],
  forest:    ['#0b1f12', '#144222', '#1f6d34', '#3c984d', '#82c480', '#d8f1d0'],
  cropland:  ['#161e06', '#334a12', '#5b761b', '#8aa62d', '#bdd459', '#f0f8bc'],
  builtup:   ['#13141c', '#2e3044', '#4e5070', '#797aa3', '#adaed1', '#eaeaf7'],
  // 降水：戈壁赭黄 → 草原青灰 → 江南石青 → 岭南深靛，800 mm 处落在青绿过渡带
  precip:    ['#6b4a26', '#a78549', '#c9c27f', '#6fa79a', '#2f7896', '#1d4479', '#16234f'],
  // 气温：雪峰冰蓝 → 宣纸米白（≈9 °C）→ 赭石 → 南海朱砂
  temp:      ['#1b2f6b', '#3f6eb0', '#8fb7d6', '#ece4c8', '#e2a65d', '#c2593a', '#7a1f24'],
  // PM2.5：青瓷净空 → 秋香 → 赭石 → 绛紫重污染，中点 35 µg/m³（国标二级）落在秋香—赭石之间
  pm25:      ['#2c6f73', '#6fa58a', '#c9c779', '#e0a052', '#c2593a', '#7d2a43', '#3f1a3a'],
  // 地震：岩灰 → 赭红 → 熔岩亮橙，对数色阶
  seismic:   ['#1c1d22', '#3d3237', '#6e3a35', '#a8483a', '#db6d3a', '#f6a84c', '#ffe3a0'],
  // 台风：深海靛 → 风暴青 → 浪白
  typhoon:   ['#161d33', '#22406b', '#2f6f9a', '#45a2b8', '#8fd0cb', '#e2f4ee'],
  // 高铁距离：越近越亮（鎏金），越远越沉（松烟）
  hsr:       ['#f6d77a', '#d9a73e', '#a8783a', '#6e5a3c', '#3e3a34', '#1f1e1c'],
  // —— P2 省级与地市级视角 ——
  // 老龄化：石青少年 → 宣纸 → 赭石 → 绛紫老龄
  aging:     ['#1f4e5a', '#3f7f7a', '#8fb59a', '#e6d9b0', '#d9a066', '#b8623f', '#7a2e3a'],
  // 城镇化：乡野墨蓝 → 城市灯白
  urban:     ['#1d2333', '#2f3f63', '#4a6a96', '#7a9cc0', '#b5cde0', '#eef4f7'],
  // 性别比：女多为青、男多为赭，宣纸色约在 106 附近
  sex_ratio: ['#2f5d80', '#689faf', '#c4d4cc', '#e6decb', '#cc8575', '#9c383a'],
  // 学历：紫檀渐亮
  college:   ['#1a1830', '#33305e', '#55508f', '#8a7fbf', '#c4b6e0', '#f3eefc'],
  // 收入：鎏金
  income:    ['#1f1a10', '#4a3a1a', '#80622a', '#b8913c', '#e3c15c', '#fff0b0'],
  // 财政：石绿
  fiscal:    ['#14201c', '#24463a', '#3c7258', '#6aa37a', '#a9d1a0', '#eef6d8'],
  // R&D：天青
  rd:        ['#0f1c2a', '#1f3c5c', '#2f6a8f', '#4f9fbf', '#8fd0dc', '#e4f6f4'],
  // 人均 GDP：赭红到金
  gdp_pc:    ['#1c1410', '#43261c', '#7a3a26', '#b85a32', '#e8944a', '#fcd58a'],
  // 清洁能源：煤灰 → 水青 → 风光碧
  clean:     ['#3a3430', '#5b5148', '#6f7a55', '#5fa07a', '#4fb8b0', '#bfeee6'],
};

/** 视角口径徽章：格网、县级、地市级、省级 */
export const GRANULARITY_LABEL: Record<string, [string, string]> = {
  hex: ['格网', 'Hex'],
  county: ['县级', 'County'],
  city: ['地市级', 'Prefecture'],
  state: ['省级', 'Province'],
};

export const COVER = {
  NONE: 0,
  DECIDUOUS: 1,
  EVERGREEN: 2,
  MIXED: 3,
  SCRUB: 4,
  GRASS: 5,
  PASTURE: 6,
  CROP: 7,
  WETLAND: 8,
  URBAN: 9,
  BARREN: 10,
  ICE: 11,
} as const;

// 12-Class Terrain Pigments — Ink-Gold Midnight Theme (墨青鎏金：沉稳矿物石绿、赭石、松烟与雪白)
export const COVER_HEX_INK_GOLD: (string | null)[] = [
  null,
  '#4c7a3d', // 1 deciduous forest (落叶阔叶林)
  '#295a3f', // 2 evergreen / needleleaf forest (石绿常绿林)
  '#3e6c3d', // 3 mixed forest (混交林)
  '#b49a64', // 4 scrub / semi-arid (荒漠灌丛)
  '#8ea85a', // 5 grassland / steppe (草原牧野)
  '#9eb262', // 6 pasture (牧草)
  '#bcae58', // 7 cropland (耕地麦田/稻田)
  '#457e6d', // 8 wetland (水乡湿地)
  '#8b857c', // 9 urban built-up (城镇建成区)
  '#bfa47d', // 10 barren / gobi / desert (戈壁黄沙)
  '#e4edf2', // 11 ice & alpine snow (青藏雪峰冰川)
];

// 12-Class Terrain Pigments — Celadon Scroll Theme (千里江山·青绿宣纸：石青、头绿、二绿、赭石、熟宣暖黄、蛤粉雪峰)
export const COVER_HEX_CELADON: (string | null)[] = [
  null,
  '#5d946c', // 1 deciduous forest (二绿)
  '#397864', // 2 evergreen forest (石绿青黛)
  '#4e8869', // 3 mixed forest (青绿山林)
  '#cfb98c', // 4 scrub (淡赭宣黄)
  '#9bbd86', // 5 grassland (春草青绿)
  '#acc38a', // 6 pasture
  '#d5c784', // 7 cropland (熟宣稻黄)
  '#5a9a92', // 8 wetland (碧玉水乡)
  '#a59c8e', // 9 urban (青砖灰褐)
  '#d6ba92', // 10 barren / desert (赭石流沙)
  '#eff3f0', // 11 ice & alpine snow (蛤粉雪峰)
];

export const COVER_RGB: (Rgb255 | null)[] = COVER_HEX_INK_GOLD.map((h) => (h ? parseHex255(h) : null));
export const COVER_RGB_CELADON: (Rgb255 | null)[] = COVER_HEX_CELADON.map((h) => (h ? parseHex255(h) : null));

const ELEV_STOPS_INK: [number, Rgb255][] = [
  [-50, '#4f8041'],
  [250, '#72944b'],
  [800, '#a3985a'],
  [1800, '#b28f64'],
  [3200, '#967c68'],
  [4400, '#8d8b8c'],
  [5200, '#e0e9ef'],
].map(([e, h]) => [e as number, parseHex255(h as string)]);

const ELEV_STOPS_CELADON: [number, Rgb255][] = [
  [-50, '#689d76'],
  [250, '#84b07e'],
  [800, '#b5bd8a'],
  [1800, '#cba97e'],
  [3200, '#a69682'],
  [4400, '#a4b2b5'],
  [5200, '#edf3f2'],
].map(([e, h]) => [e as number, parseHex255(h as string)]);

export function elevColor255(elev: number, theme: ThemeMode = 'ink_gold'): Rgb255 {
  const stops = theme === 'celadon_scroll' ? ELEV_STOPS_CELADON : ELEV_STOPS_INK;
  if (elev <= stops[0][0]) return stops[0][1];
  for (let k = 1; k < stops.length; k++) {
    const [e1, c1] = stops[k];
    if (elev <= e1) {
      const [e0, c0] = stops[k - 1];
      const t = (elev - e0) / (e1 - e0);
      return [
        c0[0] + (c1[0] - c0[0]) * t,
        c0[1] + (c1[1] - c0[1]) * t,
        c0[2] + (c1[2] - c0[2]) * t,
      ];
    }
  }
  return stops[stops.length - 1][1];
}

// 12 Traditional Chinese Mineral Colors for 34-Province Inner Border Ribbons (Zero Adjacent Collisions!)
// 朱砂、靛青、赤金、石绿、紫檀、赭石、青玉、胭脂、秋香、群青、绛棕、天青
export const PROVINCE_PALETTE_HEX: string[] = [
  '#C84B3E', // 朱砂 Cinnabar
  '#3A6FB8', // 靛青 Indigo
  '#D9A73E', // 赤金 Imperial Gold
  '#3E9965', // 石绿 Malachite
  '#8D54B5', // 紫檀 Sandalwood Purple
  '#D47436', // 赭石 Burnt Ochre
  '#2FA19E', // 青玉 Celadon Jade
  '#C85086', // 胭脂 Carmine
  '#86A83A', // 秋香 Autumn Olive
  '#5468C4', // 群青 Ultramarine
  '#AA5E3A', // 绛棕 Umber Bronze
  '#52B2D4', // 天青 Ru Kiln Sky Blue
];
export const PROVINCE_PALETTE_RGB: Rgb255[] = PROVINCE_PALETTE_HEX.map(parseHex255);

export function parseHex255(hex: string): Rgb255 {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mixRgb(a: Rgb255, b: Rgb255, t: number): Rgb255 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function shadeRgb(c: Rgb255, k: number): Rgb255 {
  return k >= 0
    ? [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k]
    : [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)];
}

export function desaturateRgb(c: Rgb255, k: number): Rgb255 {
  const g = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  return [c[0] + (g - c[0]) * k, c[1] + (g - c[1]) * k, c[2] + (g - c[2]) * k];
}

export function cssRgb(c: Rgb255, a = 1): string {
  const r = Math.max(0, Math.min(255, Math.round(c[0])));
  const g = Math.max(0, Math.min(255, Math.round(c[1])));
  const b = Math.max(0, Math.min(255, Math.round(c[2])));
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

export function luminance255(c: Rgb255): number {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function hash01(i: number, salt = 0): number {
  let x = (Math.imul(i | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

const RAMP_RGB_CACHE: Record<string, Rgb255[]> = {};
function getRampRgb(rampKey: string): Rgb255[] {
  if (!RAMP_RGB_CACHE[rampKey]) {
    const stops = COLOR_RAMPS[rampKey] ?? COLOR_RAMPS.density;
    RAMP_RGB_CACHE[rampKey] = stops.map(parseHex255);
  }
  return RAMP_RGB_CACHE[rampKey];
}

export function sampleRamp255(rampKey: string, t: number): Rgb255 {
  const stops = getRampRgb(rampKey);
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const i0 = Math.floor(scaled);
  const i1 = Math.min(stops.length - 1, i0 + 1);
  const f = scaled - i0;
  const c0 = stops[i0];
  const c1 = stops[i1];
  return [
    c0[0] + (c1[0] - c0[0]) * f,
    c0[1] + (c1[1] - c0[1]) * f,
    c0[2] + (c1[2] - c0[2]) * f,
  ];
}

export function sampleRamp(rampKey: string, t: number): [number, number, number] {
  const c = sampleRamp255(rampKey, t);
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}

export function lensDomain(lens: LensMeta): [number, number] {
  if (lens.domain && lens.domain.length === 2) return lens.domain;
  return [lens.p02, lens.p98];
}

export function lensNorm(lens: LensMeta, v: number): number {
  const [d0, d1] = lensDomain(lens);
  if (lens.scale === 'log') {
    const l0 = Math.log(Math.max(d0, 1e-9));
    const l1 = Math.log(Math.max(d1, 1e-9));
    return (Math.log(Math.max(v, 1e-9)) - l0) / Math.max(1e-9, l1 - l0);
  }
  return (v - d0) / Math.max(1e-9, d1 - d0);
}

export function lensValueAt(lens: LensMeta, t: number): number {
  const [d0, d1] = lensDomain(lens);
  if (lens.scale === 'log') {
    const l0 = Math.log(Math.max(d0, 1e-9));
    const l1 = Math.log(Math.max(d1, 1e-9));
    return Math.exp(l0 + (l1 - l0) * t);
  }
  return d0 + (d1 - d0) * t;
}

export const NO_DATA_RGB255: Rgb255 = parseHex255('#55534d');
export const DIM_SLATE_RGB255: Rgb255 = [34, 42, 52];

export function getNullColor(theme: ThemeMode): [number, number, number] {
  return theme === 'celadon_scroll'
    ? [0.76, 0.74, 0.69]
    : [NO_DATA_RGB255[0] / 255, NO_DATA_RGB255[1] / 255, NO_DATA_RGB255[2] / 255];
}

export function formatMetric(val: number | null | undefined, fmt: string, locale: Locale = 'zh'): string {
  if (val === null || val === undefined || Number.isNaN(val)) return locale === 'en' ? 'No data' : '无观测';
  switch (fmt) {
    case 'pct':
      return (val * 100).toFixed(1) + '%';
    case 'pct_signed': {
      const p = val * 100;
      if (Math.abs(p) < 0.05) return '0.0%';
      return (p > 0 ? '+' : '') + p.toFixed(1) + '%';
    }
    case 'm':
      return `${Math.round(val).toLocaleString('en-US')} m`;
    case 'mm':
      return `${Math.round(val).toLocaleString('en-US')} mm`;
    case 'degc':
      return `${val.toFixed(1)} °C`;
    case 'km':
      return `${val >= 100 ? Math.round(val) : val.toFixed(1)} km`;
    case 'dec2':
      return val.toFixed(2);
    case 'cny':
      return `¥${Math.round(val).toLocaleString('en-US')}`;
    case 'ratio':
      return `${val.toFixed(1)}×`;
    case 'dec1':
      return val >= 100 ? Math.round(val).toLocaleString('en-US') : val.toFixed(1);
    case 'int':
    default:
      return Math.round(val).toLocaleString('en-US');
  }
}

export function formatPopZh(pop: number, locale: Locale = 'zh'): string {
  if (locale === 'en') {
    if (pop >= 1e9) return `${(pop / 1e9).toFixed(2)}B`;
    if (pop >= 1e6) return `${(pop / 1e6).toFixed(2)}M`;
    if (pop >= 1e3) return `${Math.round(pop / 1e3)}K`;
    return String(Math.round(pop));
  }
  if (pop >= 1e8) return `${(pop / 1e8).toFixed(2)} 亿`;
  if (pop >= 1e4) return `${(pop / 1e4).toFixed(1)} 万`;
  return `${Math.round(pop).toLocaleString()} 人`;
}

export function formatGdpCny(yi: number, locale: Locale = 'zh'): string {
  if (locale === 'en') {
    const tr = yi / 10_000;
    if (tr >= 1) return `¥${tr.toFixed(2)}T`;
    return `¥${Math.round(yi).toLocaleString()}×100M`;
  }
  if (yi >= 10_000) return `${(yi / 10_000).toFixed(2)} 万亿`;
  return `${Math.round(yi).toLocaleString()} 亿`;
}
