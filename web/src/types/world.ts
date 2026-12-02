/**
 * [INPUT]: 无运行时依赖
 * [OUTPUT]: 对外提供 ThemeMode、Locale、LensMeta、WorldMeta、WorldHexData、StateRecord、CityRecord、PowerPlantLayer 等前端数据类型
 * [POS]: web 的数据契约层，字段与 pipeline/build_all.py 导出的五份 JSON 一一对应
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export type ThemeMode = 'ink_gold' | 'celadon_scroll';

export type Locale = 'zh' | 'en';

export type StatScope = 'mainland_31' | 'all_34';

export type MapMode = 'explore' | 'city' | 'state';

export interface ScsAnchor {
  id: string;
  name_zh: string;
  name_en: string;
  lon: number;
  lat: number;
  x: number;
  y: number;
  kind: 'city' | 'archipelago' | 'island' | 'anchor';
}

export interface InsetBox {
  region_id: number;
  code: 'SCS';
  title_zh: string;
  title_en: string;
  scale: number;
  native_min_x: number;
  native_min_y: number;
  native_max_x: number;
  native_max_y: number;
  origin_x: number;
  origin_y: number;
  box: [number, number, number, number];
  anchors?: ScsAnchor[];
}

export interface SourceRecord {
  id: string;
  category: string;
  title: string;
  title_en: string;
  publisher: string;
  homepage: string;
  vintage: string;
  used_for: string;
  files_count: number;
}

export interface LensCategory {
  id: number;
  key: string;
  label: string;
  color: string;
}

export interface LensMeta {
  id: string;
  name: string;
  name_en: string;
  group: 'people' | 'economy' | 'living' | 'knowledge' | 'culture' | 'climate' | 'land' | 'hazards';
  unit: string;
  format: 'int' | 'pct' | 'pct_signed' | 'ratio' | 'cny' | 'dec1' | 'dec2' | 'm' | 'mm' | 'degc' | 'km' | 'cat';
  ramp: string;
  scale?: 'linear' | 'log';
  domain?: [number, number];
  granularity?: 'hex' | 'county' | 'city' | 'state';
  higher_is: 'good' | 'bad' | 'neutral';
  source_id: string;
  description: string;
  p02: number;
  p98: number;
  min: number;
  max: number;
  median: number;
  categorical?: boolean;
  categories?: LensCategory[];
  /** 口径注记（省级、地市级视角由 pipeline 的 LENS_EXTRA 写入），图例与悬停框显示 */
  note_zh?: string;
  note_en?: string;
  /** 逐省数据年份（地市 GDP 各省年份不一），键为省 adcode */
  vintage_by_prov?: Record<string, string>;
}

export interface ScopeAggregate {
  provinces: number;
  population: number;
  gdp_yi_cny: number;
  gdp_per_cap_cny: number;
  land_km2: number;
  cities: number;
}

export interface NationSummary {
  mainland_31: ScopeAggregate;
  all_34: ScopeAggregate;
  total_hexes: number;
  total_provinces: number;
  total_cities: number;
  hex_spacing_km: number;
  compliance_note_zh: string;
  compliance_note_en: string;
}

export interface WorldMeta {
  milestone: string;
  bounds_km: [number, number, number, number];
  island_anchors?: { name_zh: string; name_en: string; hex_id: number; x: number; y: number }[];
  insets: Record<string, InsetBox>;
  hex_count: number;
  hex_radius_km: number;
  projection: string;
  nation: NationSummary;
  sources: SourceRecord[];
  lenses: LensMeta[];
}

export interface WorldHexData {
  n: number;
  x: number[];
  y: number[];
  r: number[];
  reg: number[];
  lon?: number[];
  lat?: number[];
  elev: number[];
  emax?: number[];
  rcls: number[];
  biome: number[];
  cover?: number[];
  pct?: {
    f: number[];
    c: number[];
    p: number[];
    g: number[];
    s: number[];
    w: number[];
    d: number[];
  };
  river: number[];
  pop: number[];
  fips: string[];
  pref_name?: string[];
  st: string[];
  cbsa: (string | null)[];
  lenses: Record<string, (number | null)[]>;
}

export interface CityRecord {
  id: string;
  name: string;
  short_name: string;
  name_en: string;
  prov_adcode: string;
  state_abbr: string;
  is_mainland: boolean;
  is_capital: boolean;
  is_historical_capital: boolean;
  is_prov_capital: boolean;
  x: number;
  y: number;
  anchor_hex_id: number;
  pop: number;
  gdp_yi_cny: number | null;
  hex_ids: number[];
}

export interface StateRecord {
  fips: string;
  abbr: string;
  short_name: string;
  name: string;
  name_en: string;
  region_name: string;
  region_en: string;
  capital: string;
  capital_en: string;
  is_mainland: boolean;
  stat_note_zh: string;
  stat_note_en: string;
  x: number;
  y: number;
  hex_count: number;
  land_km2: number;
  elev_mean_m: number;
  pop: number;
  density: number;
  gdp_yi_cny: number;
  gdp_per_cap_cny: number;
  land_cover: Record<string, number>;
  top_cities: string[];
}

export interface MapLayersData {
  neighbor_land?: [number, number][][];
  state_borders: { fips: string; abbr: string; pts: [number, number][] }[];
  rivers: [number, number][][];
  grand_canal?: [number, number][];
  lakes: { name: string; pts: [number, number][] }[];
  hu_line?: [number, number][];
  scs_coast?: [number, number][][];
  scs_nine_dash?: [number, number][][];
  scs_islands?: [number, number][];
  power_plants?: PowerPlantLayer;
}

// WRI 电厂点位：pts 每项为 [地图 x km, 地图 y km, 装机 MW, fuels 下标]
export interface PowerPlantLayer {
  fuels: { code: string; zh: string; en: string; color: string }[];
  pts: [number, number, number, number][];
  note_zh: string;
  note_en: string;
}

export interface LayerToggles {
  borders: boolean;
  banners: boolean;
  rivers: boolean;
  huLine: boolean;
  scsInset: boolean;
  terrainArt: boolean;
  powerPlants: boolean;
}
