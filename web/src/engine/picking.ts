/**
 * [INPUT]: 依赖 types/world 的 CityRecord/WorldHexData/CorridorItem/AirportPointTuple/PortPointTuple/MinePointTuple
 * [OUTPUT]: 对外提供 PickedItem、HitBox 类型、HexSpatialIndex、hitTestScreen、computeHexBounds
 * [POS]: 地图交互拾取层，按优先级检测城市横幅 -> 机场/港口 -> 多模国家大动脉弧线 -> 矿产点位 -> 六边形格网
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type {
  AirportPointTuple,
  CityRecord,
  CorridorItem,
  MinePointTuple,
  PortPointTuple,
  WonderItem,
  WorldHexData,
} from '../types/world';

export type PickedItem =
  | { kind: 'city'; city: CityRecord }
  | { kind: 'wonder'; wonder: WonderItem }
  | { kind: 'airport'; pt: AirportPointTuple }
  | { kind: 'port'; pt: PortPointTuple }
  | { kind: 'corridor'; corridor: CorridorItem }
  | { kind: 'mine'; pt: MinePointTuple; groupZh: string; groupEn: string; color: string }
  | { kind: 'hex'; hexId: number };

export interface BannerHitBox {
  city: CityRecord;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PointHitCircle<T> {
  item: T;
  sx: number;
  sy: number;
  r: number;
}

export interface CorridorHitCurve {
  corridor: CorridorItem;
  pts: [number, number][]; // sampled screen-space polyline
}

export interface MineHitCircle {
  pt: MinePointTuple;
  groupZh: string;
  groupEn: string;
  color: string;
  sx: number;
  sy: number;
  r: number;
}

export interface OverlayHits {
  banners: BannerHitBox[];
  wonders: PointHitCircle<WonderItem>[];
  airports: PointHitCircle<AirportPointTuple>[];
  ports: PointHitCircle<PortPointTuple>[];
  corridors: CorridorHitCurve[];
  mines: MineHitCircle[];
}

/** Spatial hash grid over China Albers display km for O(1) hex lookup. */
export class HexSpatialIndex {
  private cellSize = 32; // km
  private buckets = new Map<string, number[]>();
  private world: WorldHexData;

  constructor(world: WorldHexData) {
    this.world = world;
    for (let i = 0; i < world.n; i++) {
      const gx = Math.floor(world.x[i] / this.cellSize);
      const gy = Math.floor(world.y[i] / this.cellSize);
      const key = `${gx},${gy}`;
      let arr = this.buckets.get(key);
      if (!arr) {
        arr = [];
        this.buckets.set(key, arr);
      }
      arr.push(i);
    }
  }

  findHexAtWorld(wx: number, wy: number): number {
    const gx = Math.floor(wx / this.cellSize);
    const gy = Math.floor(wy / this.cellSize);
    let best = -1;
    let bestD2 = Infinity;

    const SQRT3_2 = 0.8660254037844386;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = this.buckets.get(`${gx + dx},${gy + dy}`);
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const ddx = wx - this.world.x[i];
          const ddy = wy - this.world.y[i];
          const r = this.world.r[i] * 1.005;
          const ax = Math.abs(ddx);
          const ay = Math.abs(ddy);
          const apothem = r * SQRT3_2;
          if (ax <= apothem && ax * 0.5 + ay * SQRT3_2 <= apothem) {
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < bestD2) {
              bestD2 = d2;
              best = i;
            }
          }
        }
      }
    }
    return best;
  }
}

function distSqToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return (px - cx) ** 2 + (py - cy) ** 2;
}

export function hitTestScreen(
  sx: number,
  sy: number,
  wx: number,
  wy: number,
  hits: OverlayHits,
  hexIndex: HexSpatialIndex | null,
): PickedItem | null {
  // 1. City banners (highest priority)
  for (let i = hits.banners.length - 1; i >= 0; i--) {
    const b = hits.banners[i];
    if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) {
      return { kind: 'city', city: b.city };
    }
  }
  // 1.5 Chinese Wonders medallions
  for (let i = hits.wonders.length - 1; i >= 0; i--) {
    const wn = hits.wonders[i];
    const rad = Math.max(9, wn.r + 2);
    if ((sx - wn.sx) ** 2 + (sy - wn.sy) ** 2 <= rad * rad) {
      return { kind: 'wonder', wonder: wn.item };
    }
  }
  // 2. Airports (largest hubs drawn last -> hit first)
  for (let i = hits.airports.length - 1; i >= 0; i--) {
    const a = hits.airports[i];
    const rad = Math.max(8, a.r + 3);
    if ((sx - a.sx) ** 2 + (sy - a.sy) ** 2 <= rad * rad) {
      return { kind: 'airport', pt: a.item };
    }
  }
  // 3. Ports
  for (let i = hits.ports.length - 1; i >= 0; i--) {
    const p = hits.ports[i];
    const rad = Math.max(8, p.r + 3);
    if ((sx - p.sx) ** 2 + (sy - p.sy) ** 2 <= rad * rad) {
      return { kind: 'port', pt: p.item };
    }
  }
  // 4. Hoverable Multimodal Corridors (Bezier screen-space polyline distance <= 8px)
  let bestCorr: CorridorItem | null = null;
  let bestCorrD2 = 64; // 8^2 px
  for (let i = hits.corridors.length - 1; i >= 0; i--) {
    const c = hits.corridors[i];
    const pts = c.pts;
    for (let k = 0; k < pts.length - 1; k++) {
      const d2 = distSqToSeg(sx, sy, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
      if (d2 < bestCorrD2) {
        bestCorrD2 = d2;
        bestCorr = c.corridor;
      }
    }
  }
  if (bestCorr) return { kind: 'corridor', corridor: bestCorr };

  // 5. MRDS Mines
  for (let i = hits.mines.length - 1; i >= 0; i--) {
    const m = hits.mines[i];
    const rad = Math.max(6, m.r + 2);
    if ((sx - m.sx) ** 2 + (sy - m.sy) ** 2 <= rad * rad) {
      return { kind: 'mine', pt: m.pt, groupZh: m.groupZh, groupEn: m.groupEn, color: m.color };
    }
  }

  // 6. Base Hex
  if (hexIndex) {
    const hid = hexIndex.findHexAtWorld(wx, wy);
    if (hid >= 0) return { kind: 'hex', hexId: hid };
  }
  return null;
}

export function computeHexBounds(hexIds: number[], world: WorldHexData): [number, number, number, number] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const id of hexIds) {
    const x = world.x[id];
    const y = world.y[id];
    const r = world.r[id] * 1.5;
    if (x - r < minX) minX = x - r;
    if (x + r > maxX) maxX = x + r;
    if (y - r < minY) minY = y - r;
    if (y + r > maxY) maxY = y + r;
  }
  if (!Number.isFinite(minX)) return [-400, 3200, 600, 4200];
  return [minX, minY, maxX, maxY];
}
