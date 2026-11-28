/**
 * Fast O(N) 6-neighbor hex topology, NW hill-shading, greedy 12-color Chinese mineral province borders,
 * inner colored province border ribbons, and angled serif province labels.
 */
import type { CityRecord, StateRecord, WorldHexData } from '../types/world';
import { PROVINCE_PALETTE_RGB, type Rgb255 } from '../features/lenses/lensConfig';

export const HEX_CORNERS_WORLD: [number, number][] = [0, 1, 2, 3, 4, 5].map((k) => {
  const a = ((60 * k - 30) * Math.PI) / 180;
  return [Math.cos(a), Math.sin(a)];
});

const SQRT3 = Math.sqrt(3);

export interface ProvinceLabelGeom {
  fips: string;
  abbr: string;
  textZh: string;
  textEn: string;
  x: number;
  y: number;
  angle: number; // screen radians (y-down)
  sizeKm: number;
  cellCount: number;
}

export interface WorldTopology {
  n: number;
  neighbors: Int32Array;
  shadeK: Float32Array;
  stateColorByFips: Map<string, Rgb255>;
  stateColorByAbbr: Map<string, Rgb255>;
  stateBands: Map<string, Float32Array>;
  stateEdgeLines: Float32Array;
  outerEdgeLines: Float32Array;
  stateLabels: ProvinceLabelGeom[];
  cityByHex: Map<number, CityRecord>;
  spillByHex: Map<number, { parent: CityRecord; pop: number; hexId: number }>;
}

const topoCache = new WeakMap<WorldHexData, WorldTopology>();

export function getWorldTopology(
  world: WorldHexData,
  states?: StateRecord[],
  cities?: CityRecord[],
): WorldTopology {
  let topo = topoCache.get(world);
  if (topo) {
    if (cities && cities.length > 0 && topo.cityByHex.size === 0) {
      populateCityMapping(topo, world, cities);
    }
    if (states && states.length > 0 && topo.stateLabels.length === 0) {
      topo.stateLabels = computeProvinceLabels(world, topo.neighbors, states);
      for (const s of states) {
        const c = topo.stateColorByFips.get(s.fips);
        if (c) topo.stateColorByAbbr.set(s.abbr, c);
      }
    }
    return topo;
  }

  const n = world.n;
  const neighbors = new Int32Array(n * 6).fill(-1);

  const buckets = new Map<string, number[]>();
  const cellKey = (reg: number, bx: number, by: number) => `${reg}:${bx},${by}`;
  for (let i = 0; i < n; i++) {
    const step = Math.max(4, world.r[i] * 2.2);
    const bx = Math.floor(world.x[i] / step);
    const by = Math.floor(world.y[i] / step);
    const k = cellKey(world.reg[i], bx, by);
    let arr = buckets.get(k);
    if (!arr) {
      arr = [];
      buckets.set(k, arr);
    }
    arr.push(i);
  }

  for (let i = 0; i < n; i++) {
    const xi = world.x[i];
    const yi = world.y[i];
    const ri = world.r[i];
    const regi = world.reg[i];
    const step = Math.max(4, ri * 2.2);
    const bx = Math.floor(xi / step);
    const by = Math.floor(yi / step);
    const expectedDist = SQRT3 * ri;
    const minD2 = (expectedDist * 0.72) ** 2;
    const maxD2 = (expectedDist * 1.28) ** 2;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = buckets.get(cellKey(regi, bx + dx, by + dy));
        if (!list) continue;
        for (let m = 0; m < list.length; m++) {
          const j = list[m];
          if (j === i) continue;
          const ddx = world.x[j] - xi;
          const ddy = world.y[j] - yi;
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 < minD2 || d2 > maxD2) continue;
          let deg = (Math.atan2(ddy, ddx) * 180) / Math.PI;
          if (deg < 0) deg += 360;
          const dir = Math.round(deg / 60) % 6;
          neighbors[i * 6 + dir] = j;
        }
      }
    }
  }

  // NW hill-shading calibrated for China's dramatic Qinghai-Tibet & Hengduan relief
  const shadeK = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = world.elev[i];
    const r = Math.max(1, world.r[i]);
    const W = SQRT3 * r;
    const eAt = (dir: number) => {
      const j = neighbors[i * 6 + dir];
      return j < 0 ? z : world.elev[j];
    };
    const dzx = eAt(0) - eAt(3);
    const north = (eAt(1) + eAt(2)) * 0.5;
    const south = (eAt(4) + eAt(5)) * 0.5;
    const illum = dzx / (2 * W) + (south - north) / (3 * r);
    shadeK[i] = Math.max(-0.34, Math.min(0.34, illum * 0.026));
  }

  // Greedy graph coloring of all 34 provinces using 12 Traditional Chinese Mineral Colors
  const stateAdj = new Map<string, Set<string>>();
  for (let i = 0; i < n; i++) {
    const sf = world.st[i];
    if (!sf) continue;
    if (!stateAdj.has(sf)) stateAdj.set(sf, new Set());
    for (let d = 0; d < 3; d++) {
      const j = neighbors[i * 6 + d];
      if (j >= 0 && world.st[j] && world.st[j] !== sf) {
        stateAdj.get(sf)!.add(world.st[j]);
        if (!stateAdj.has(world.st[j])) stateAdj.set(world.st[j], new Set());
        stateAdj.get(world.st[j])!.add(sf);
      }
    }
  }

  const stateColorByFips = new Map<string, Rgb255>();
  const stateColorByAbbr = new Map<string, Rgb255>();
  // Pin Beijing to Imperial Gold (#D9A73E, index 2) and Tibet to Ru Sky Blue (#52B2D4, index 11) for iconic feel
  const pinned: Record<string, number> = {
    '110000': 2,
    '540000': 11,
    '650000': 5,
    '440000': 0,
    '310000': 6,
    '710000': 3,
  };
  for (const [sf, idx] of Object.entries(pinned)) {
    if (stateAdj.has(sf)) stateColorByFips.set(sf, PROVINCE_PALETTE_RGB[idx]);
  }

  const orderedStates = [...stateAdj.keys()].sort((a, b) => (stateAdj.get(b)?.size ?? 0) - (stateAdj.get(a)?.size ?? 0));
  orderedStates.forEach((sf, idx) => {
    if (stateColorByFips.has(sf)) return;
    const used = new Set<Rgb255>();
    for (const nb of stateAdj.get(sf) ?? []) {
      const c = stateColorByFips.get(nb);
      if (c) used.add(c);
    }
    let k = (idx * 5) % PROVINCE_PALETTE_RGB.length;
    for (let m = 0; m < PROVINCE_PALETTE_RGB.length && used.has(PROVINCE_PALETTE_RGB[k]); m++) {
      k = (k + 1) % PROVINCE_PALETTE_RGB.length;
    }
    stateColorByFips.set(sf, PROVINCE_PALETTE_RGB[k]);
  });

  // Precompute Civ-style inner border color ribbons + province/national boundary edges
  const bandLists = new Map<string, number[]>();
  const stateLinesArr: number[] = [];
  const outerLinesArr: number[] = [];
  const INSET = 0.17;
  for (let i = 0; i < n; i++) {
    const sf = world.st[i];
    if (!sf) continue;
    const cx = world.x[i];
    const cy = world.y[i];
    const r = world.r[i] * 1.003;
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d];
      const sfj = j >= 0 ? world.st[j] : '';
      if (sfj === sf) continue;
      const c0 = HEX_CORNERS_WORLD[d];
      const c1 = HEX_CORNERS_WORLD[(d + 1) % 6];
      const ax = cx + c0[0] * r;
      const ay = cy + c0[1] * r;
      const bx = cx + c1[0] * r;
      const by = cy + c1[1] * r;
      const iax = cx + c0[0] * r * (1 - INSET);
      const iay = cy + c0[1] * r * (1 - INSET);
      const ibx = cx + c1[0] * r * (1 - INSET);
      const iby = cy + c1[1] * r * (1 - INSET);
      let bl = bandLists.get(sf);
      if (!bl) {
        bl = [];
        bandLists.set(sf, bl);
      }
      bl.push(ax, ay, bx, by, ibx, iby, iax, iay);
      if (j >= 0 && sfj) {
        if (j > i) stateLinesArr.push(ax, ay, bx, by);
      } else {
        outerLinesArr.push(ax, ay, bx, by);
      }
    }
  }
  const stateBands = new Map<string, Float32Array>();
  for (const [sf, arr] of bandLists) stateBands.set(sf, new Float32Array(arr));

  topo = {
    n,
    neighbors,
    shadeK,
    stateColorByFips,
    stateColorByAbbr,
    stateBands,
    stateEdgeLines: new Float32Array(stateLinesArr),
    outerEdgeLines: new Float32Array(outerLinesArr),
    stateLabels: states && states.length > 0 ? computeProvinceLabels(world, neighbors, states) : [],
    cityByHex: new Map(),
    spillByHex: new Map(),
  };

  if (states) {
    for (const s of states) {
      const c = topo.stateColorByFips.get(s.fips);
      if (c) topo.stateColorByAbbr.set(s.abbr, c);
    }
  }
  if (cities && cities.length > 0) {
    populateCityMapping(topo, world, cities);
  }

  topoCache.set(world, topo);
  return topo;
}

function populateCityMapping(topo: WorldTopology, world: WorldHexData, cities: CityRecord[]) {
  topo.cityByHex.clear();
  topo.spillByHex.clear();
  for (const c of cities) {
    const h = c.anchor_hex_id;
    if (h >= 0 && h < world.n && !topo.cityByHex.has(h)) {
      topo.cityByHex.set(h, c);
    }
  }
  // Metro spill: megacities (pop >= 3M) naturally spill secondary skyline blocks onto 1-2 most urbanized neighbor hexes!
  const devArr = world.pct?.d;
  const coverArr = world.cover;
  for (const [cell, city] of topo.cityByHex) {
    if (city.pop < 3_000_000) continue;
    const cands: [number, number][] = [];
    for (let d = 0; d < 6; d++) {
      const j = topo.neighbors[cell * 6 + d];
      if (j < 0 || topo.cityByHex.has(j) || topo.spillByHex.has(j)) continue;
      const isUrban = coverArr ? coverArr[j] === 9 : world.biome[j] === 5;
      const devPct = devArr ? devArr[j] : isUrban ? 35 : 0;
      const popJ = world.pop[j] || 0;
      if (!isUrban && devPct < 12 && popJ < 400_000) continue;
      cands.push([j, devPct * 10000 + popJ]);
    }
    cands.sort((a, b) => b[1] - a[1]);
    const cnt = city.pop >= 12_000_000 ? 2 : 1;
    cands.slice(0, cnt).forEach(([j], k) => {
      topo.spillByHex.set(j, {
        parent: city,
        pop: (city.pop >= 12_000_000 ? 4_500_000 : 2_000_000) / (k + 1),
        hexId: j,
      });
    });
  }
}

function computeProvinceLabels(
  world: WorldHexData,
  neighbors: Int32Array,
  states: StateRecord[],
): ProvinceLabelGeom[] {
  const n = world.n;
  const dist = new Int16Array(n).fill(-1);
  const queue = new Int32Array(n);
  let qh = 0;
  let qt = 0;
  for (let i = 0; i < n; i++) {
    const sf = world.st[i];
    if (!sf) continue;
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d];
      if (j < 0 || world.st[j] !== sf) {
        dist[i] = 0;
        queue[qt++] = i;
        break;
      }
    }
  }
  while (qh < qt) {
    const i = queue[qh++];
    const sf = world.st[i];
    for (let d = 0; d < 6; d++) {
      const j = neighbors[i * 6 + d];
      if (j >= 0 && dist[j] < 0 && world.st[j] === sf) {
        dist[j] = dist[i] + 1;
        queue[qt++] = j;
      }
    }
  }

  const byState = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const sf = world.st[i];
    if (!sf) continue;
    if (world.reg[i] !== 0) continue; // Province label geometry belongs to the main map.
    let arr = byState.get(sf);
    if (!arr) {
      arr = [];
      byState.set(sf, arr);
    }
    arr.push(i);
  }

  const tinyProvs = new Set(['110000', '120000', '310000', '810000', '820000', '460000', '640000']);
  const out: ProvinceLabelGeom[] = [];

  for (const st of states) {
    const cells = byState.get(st.fips);
    if (!cells || cells.length === 0) continue;
    let cxSum = 0;
    let cySum = 0;
    for (const i of cells) {
      cxSum += world.x[i];
      cySum += world.y[i];
    }
    const mcx = cxSum / cells.length;
    const mcy = cySum / cells.length;

    let best = cells[0];
    let bestScore = -Infinity;
    for (const i of cells) {
      const sc = dist[i] * 1e6 - Math.hypot(world.x[i] - mcx, world.y[i] - mcy);
      if (sc > bestScore) {
        bestScore = sc;
        best = i;
      }
    }

    // PCA principal axis tilt (subtle antique cartography angle, clamped to ±28°)
    let sxx = 0, syy = 0, sxy = 0;
    for (const i of cells) {
      const dx = world.x[i] - mcx;
      const dy = -(world.y[i] - mcy);
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    let ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const maxTilt = (26 * Math.PI) / 180;
    if (ang > maxTilt) ang = maxTilt;
    if (ang < -maxTilt) ang = -maxTilt;
    const ratio = Math.min(sxx, syy) / Math.max(1, Math.max(sxx, syy));
    if (ratio > 0.55 || tinyProvs.has(st.fips)) ang *= 0.2;

    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    let minU = Infinity;
    let maxU = -Infinity;
    for (const i of cells) {
      const dx = world.x[i] - world.x[best];
      const dy = -(world.y[i] - world.y[best]);
      const u = dx * ca + dy * sa;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
    }
    const spanKm = Math.max(70, maxU - minU);
    const textZh = st.short_name;
    const charUnits = textZh.length * 1.18 + Math.max(0, textZh.length - 1) * 0.42;
    const sizeKm = Math.max(30, Math.min(118, (spanKm * 0.58) / Math.max(1, charUnits)));

    out.push({
      fips: st.fips,
      abbr: st.abbr,
      textZh,
      textEn: st.name_en.toUpperCase(),
      x: world.x[best],
      y: world.y[best],
      angle: tinyProvs.has(st.fips) ? 0 : ang,
      sizeKm,
      cellCount: cells.length,
    });
  }

  return out;
}
