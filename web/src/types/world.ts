/**
 * [INPUT]: 无运行时依赖
 * [OUTPUT]: 对外提供 ThemeMode、Locale、LensMeta、WorldMeta、WorldHexData、StateRecord、CityRecord、CountyRow、CountiesDataset、PowerPlantLayer 等前端数据类型
 * [POS]: web 的数据契约层，字段与 pipeline/build_all.py + p3_export.py 导出的六份 JSON 一一对应
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export type ThemeMode = 'ink_gold' | 'celadon_scroll';

export type Locale = 'zh' | 'en';

export type StatScope = 'mainland_31' | 'all_34';

export type MapMode = 'explore' | 'city' | 'state' | 'advisor' | 'explorer' | 'showdown';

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

export interface PowerFuelSummary {
  fuel: string;
  zh: string;
  en: string;
  color: string;
  mw: number;
}

export interface TopPowerPlant {
  id: string;
  name: string;
  fuel: string;
  fuel_zh: string;
  mw: number;
  prov: string;
  prov_abbr: string;
  year: number | null;
  x: number;
  y: number;
}

export interface ScopeAggregate {
  provinces: number;
  population: number;
  gdp_yi_cny: number;
  gdp_per_cap_cny: number;
  land_km2: number;
  cities: number;
  counties?: number;
  comparable_counties?: number;
  primary_yi?: number;
  secondary_yi?: number;
  tertiary_yi?: number;
  rd_yi?: number;
  fiscal_yi?: number;
  pop_2020?: number;
  pop_2010?: number;
  pop_growth_10yr?: number | null;
  aging_65_pct?: number | null;
  urbanization_pct?: number | null;
  college_pct?: number | null;
  college_pop?: number;
  income_weighted_cny?: number | null;
  power_wri_mw?: number;
  power_wri_plants?: number;
  power_by_fuel?: PowerFuelSummary[];
  hsr_stations?: number;
  mines_count?: number;
}

export interface Census2025Sample {
  vintage: string;
  source: string;
  pop_wan: number;
  sex_ratio: number;
  age_0_14_pct: number;
  age_65p_pct: number;
  urbanization_pct: number;
  college_wan: number;
  college_pct: number;
}

export interface NationP4Summary {
  airports_2025: { count: number; pax_total: number; cargo_total_t: number; over_10m: number };
  ports_2025: { count: number; national_cargo_wt: number; national_teu_w: number; coastal_cargo_wt: number; inland_cargo_wt: number };
  corridors_count: number;
  hsr_polylines: number;
}

export interface DistrictCatalogItem {
  id: string;
  zh: string;
  en: string;
  color: string;
  rule_zh: string;
  rule_en: string;
  cities_count: number;
}

export interface NationP5Summary {
  wonders_count: number;
  wonders_by_category: Record<string, number>;
  district_catalog: DistrictCatalogItem[];
  cities_with_districts: number;
  total_district_tags: number;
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
  top_power_plants?: TopPowerPlant[];
  hsr_stations_total?: number;
  mines_total?: number;
  census_2025_sample?: Census2025Sample;
  p4?: NationP4Summary;
  p5?: NationP5Summary;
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

export interface YieldSet {
  food: number | null;
  prod: number | null;
  gold: number | null;
  sci: number | null;
  cul: number | null;
  edu: number | null;
}

export interface OfficialPower2022 {
  status: 'full' | 'partial';
  total_mw: number | null;
  clean_share: number | null;
  basis: string;
}

export interface CityDistrict {
  id: string;
  reason_zh: string;
  reason_en: string;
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
  gdp_per_cap_cny?: number | null;
  gdp_year?: string | null;
  land_km2?: number;
  density?: number;
  elev_mean_m?: number | null;
  forest_pct?: number | null;
  crop_pct?: number | null;
  builtup_pct?: number | null;
  pop_growth_pct?: number | null;
  precip_mm?: number | null;
  temp_c?: number | null;
  pm25?: number | null;
  seismic_m45?: number | null;
  typhoon_yr?: number | null;
  hsr_km?: number | null;
  hsr_stations?: number | null;
  power_mw?: number;
  power_plants?: number;
  airports_count?: number | null;
  airports_pax_2025?: number | null;
  airports_cargo_2025_t?: number | null;
  ports_count?: number | null;
  ports_cargo_2025_wt?: number | null;
  ports_teu_2025_w?: number | null;
  wonders?: string[];
  districts?: CityDistrict[];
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
  // P3 enriched M2/P1/P2 verified fields (null when unavailable for HK/MO/TW)
  pop_2024?: number | null;
  pop_2020?: number | null;
  pop_2010?: number | null;
  pop_growth_pct?: number | null;
  aging_65?: number | null;
  age_0_14_pct?: number | null;
  age_15_64_pct?: number | null;
  urbanization?: number | null;
  sex_ratio?: number | null;
  college_pct?: number | null;
  college_pop?: number | null;
  edu_breakdown?: { college: number; bachelor: number; master: number; doctor: number } | null;
  income_cny?: number | null;
  fiscal_yi?: number | null;
  fiscal_per_cap?: number | null;
  rd_yi?: number | null;
  rd_intensity?: number | null;
  gdp_2024_yi?: number | null;
  primary_yi?: number | null;
  secondary_yi?: number | null;
  tertiary_yi?: number | null;
  power_mw_by_fuel?: Record<string, number>;
  power_total_mw?: number;
  power_plants_count?: number;
  official_power_2022?: OfficialPower2022 | null;
  mines_by_group?: Record<string, number>;
  mines_count?: number;
  hsr_stations?: number | null;
  airports_count?: number | null;
  airports_pax_2025?: number | null;
  airports_cargo_2025_t?: number | null;
  ports_count?: number | null;
  ports_cargo_2025_wt?: number | null;
  ports_teu_2025_w?: number | null;
  precip_mm?: number | null;
  temp_c?: number | null;
  pm25?: number | null;
  seismic_max?: number | null;
  seismic_mean?: number | null;
  typhoon_max?: number | null;
  typhoon_mean?: number | null;
  hsr_km_median?: number | null;
  yields?: YieldSet;
}

export interface CountyRow {
  code: string;
  name: string;
  prov: string;
  prov_abbr: string;
  region: string;
  pop20: number;
  pop10: number | null;
  growth: number | null;
  basis: string | null;
  area: number;
  density: number | null;
  x: number;
  y: number;
  hex_ids: number[];
  elev: number | null;
  forest: number | null;
  crop: number | null;
  builtup: number | null;
  precip: number | null;
  temp: number | null;
  pm25: number | null;
  seismic: number | null;
  typhoon: number | null;
  hsr_km: number | null;
}

export interface CountiesDataset {
  count: number;
  comparable_count: number;
  total_pop20: number;
  vintage: string;
  rows: CountyRow[];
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
  hsr_lines?: [number, number][][];
  airports?: AirportsLayer;
  ports?: PortsLayer;
  mines?: MinesLayer;
  corridors?: CorridorsLayer;
  prov_resources?: ProvResourceBadge[];
  wonders?: WondersLayer;
}

// WRI 电厂点位：pts 每项为 [地图 x km, 地图 y km, 装机 MW, fuels 下标]
export interface PowerPlantLayer {
  fuels: { code: string; zh: string; en: string; color: string }[];
  pts: [number, number, number, number][];
  note_zh: string;
  note_en: string;
}

// CAAC 2025 机场点位：[x, y, pax, cargo_t, mov, rank, name_zh, iata, prov_adcode, intl_pax, pax_yoy]
export type AirportPointTuple = [number, number, number, number, number, number, string, string, string, number | null, number | null];
export interface AirportsLayer {
  vintage: string;
  total_pax: number;
  total_cargo_t: number;
  over_10m: number;
  note_zh: string;
  note_en: string;
  pts: AirportPointTuple[];
}

// MOT 2025 港口点位：[x, y, cargo_wt, foreign_wt, teu_w, kind_idx(0=coastal,1=inland), name_zh, name_en, prov_adcode, cargo_yoy, teu_yoy]
export type PortPointTuple = [number, number, number, number | null, number | null, number, string, string, string, number | null, number | null];
export interface PortsLayer {
  vintage: string;
  national_cargo_wt: number;
  national_teu_w: number;
  coastal_cargo_wt: number;
  inland_cargo_wt: number;
  note_zh: string;
  note_en: string;
  pts: PortPointTuple[];
}

// USGS MRDS 矿产点位：[x, y, group_idx, site_name, primary_commodity, prov_adcode]
export type MinePointTuple = [number, number, number, string, string, string];
export interface MinesLayer {
  count: number;
  groups: { code: string; zh: string; en: string; sym: string; color: string }[];
  note_zh: string;
  note_en: string;
  pts: MinePointTuple[];
}

export type CorridorMode = 'hsr' | 'air' | 'maritime' | 'energy';
export interface CorridorItem {
  id: string;
  mode: CorridorMode;
  name_zh: string;
  name_en: string;
  from_zh: string;
  from_en: string;
  to_zh: string;
  to_en: string;
  length_km: number;
  metric_zh: string;
  metric_en: string;
  spec_zh: string;
  spec_en: string;
  weight: number;
  p0: [number, number];
  cp: [number, number];
  p1: [number, number];
}
export interface CorridorsLayer {
  count: number;
  modes: { id: CorridorMode; zh: string; en: string; color: string }[];
  items: CorridorItem[];
}

export interface ProvResourceBadge {
  fips: string;
  abbr: string;
  x: number;
  y: number;
  total: number;
  items: { code: string; zh: string; en: string; sym: string; color: string; count: number }[];
}

export type WonderCategory = 'natural' | 'cultural' | 'university' | 'megaproject';

export interface WonderItem {
  id: string;
  category: WonderCategory;
  motif: string;
  name_zh: string;
  name_en: string;
  prov_adcode: string;
  city_id: string | null;
  place_zh: string;
  place_en: string;
  x: number;
  y: number;
  designation_zh: string;
  designation_en: string;
  spec_zh: string;
  spec_en: string;
  summary_zh: string;
  summary_en: string;
}

export interface WondersLayer {
  count: number;
  categories: { id: WonderCategory; zh: string; en: string; color: string }[];
  note_zh: string;
  note_en: string;
  items: WonderItem[];
}

export interface LayerToggles {
  borders: boolean;
  banners: boolean;
  rivers: boolean;
  huLine: boolean;
  scsInset: boolean;
  terrainArt: boolean;
  powerPlants: boolean;
  hsrLines: boolean;
  airports: boolean;
  ports: boolean;
  mines: boolean;
  corridors: boolean;
  resourceBadges: boolean;
  wonders: boolean;
}
