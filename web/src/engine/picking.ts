import type { CityRecord, WorldHexData } from '../types/world';

export type PickedItem =
  | { kind: 'city'; city: CityRecord }
  | { kind: 'hex'; hexId: number };

export interface BannerHitBox {
  city: CityRecord;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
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

export function hitTestScreen(
  sx: number,
  sy: number,
  wx: number,
  wy: number,
  bannerBoxes: BannerHitBox[],
  hexIndex: HexSpatialIndex | null,
): PickedItem | null {
  for (let i = bannerBoxes.length - 1; i >= 0; i--) {
    const b = bannerBoxes[i];
    if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) {
      return { kind: 'city', city: b.city };
    }
  }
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
