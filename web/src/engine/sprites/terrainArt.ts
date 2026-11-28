/**
 * Painterly Chinese Terrain & Pseudo-Isometric 3D City Tile Art Engine
 * Customized for 《坤舆九州志 · TERRA SINICA》:
 *  - Dual-theme mountain palettes: tabletop rich relief (ink_gold) & Song-dynasty azurite-malachite mineral peaks (celadon_scroll)
 *  - China-specific landforms: Qinghai-Tibet 4500m+ alpine snow peaks, Guangxi/Guizhou/Yunnan karst limestone cones,
 *    Loess Plateau terraced mesas & Hexi Danxia red-rock mesas, Taklamakan/Badain Jaran sweeping dunes,
 *    Southern water-glinting paddy fields vs Northern wheat/black-soil patchwork, wetlands & forests
 *  - 5-tier 3D Chinese city skylines + Beijing Capital Landmark (Tiananmen vermilion gate + Temple of Heaven triple azure roof)
 *    + Historical Capital miniature wall details (Xi'an, Nanjing, Luoyang, Hangzhou, Kaifeng, Anyang, Zhengzhou)
 */
import type { ThemeMode, WorldHexData } from '../../types/world';
import type { MapCamera } from '../camera';
import type { WorldTopology } from '../hexTopology';
import {
  COVER,
  COVER_RGB,
  COVER_RGB_CELADON,
  cssRgb,
  hash01,
  mixRgb,
  parseHex255,
  shadeRgb,
  type Rgb255,
} from '../../features/lenses/lensConfig';

const TAU = Math.PI * 2;
const WARM: Rgb255 = [255, 241, 196];
const COOL: Rgb255 = [38, 52, 86];
const HAZE: Rgb255 = [150, 174, 192];

function rng(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SpriteBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface CachedSprite {
  cv: HTMLCanvasElement;
  x0: number;
  y0: number;
  w: number;
  h: number;
}

const spriteCache = new Map<string, CachedSprite>();
const MAX_SPRITES = 960;

function bucketPx(px: number, min = 8, max = 144): number {
  const c = Math.max(min, Math.min(max, px));
  return Math.round(2 ** (Math.round(Math.log2(c) * 2) / 2));
}

function getSprite(
  key: string,
  upx: number,
  box: SpriteBox,
  paint: (g: CanvasRenderingContext2D, upx: number) => void,
): CachedSprite {
  const fullKey = `${key}@${upx}`;
  const hit = spriteCache.get(fullKey);
  if (hit) return hit;

  if (spriteCache.size > MAX_SPRITES) {
    const cut = Math.floor(MAX_SPRITES / 3);
    let idx = 0;
    for (const k of spriteCache.keys()) {
      spriteCache.delete(k);
      if (++idx >= cut) break;
    }
  }

  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  const cw = Math.max(2, Math.ceil(w * upx));
  const ch = Math.max(2, Math.ceil(h * upx));
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext('2d')!;
  g.scale(cw / w, ch / h);
  g.translate(-box.x0, -box.y0);
  paint(g, upx);

  const spr: CachedSprite = { cv, x0: box.x0, y0: box.y0, w, h };
  spriteCache.set(fullKey, spr);
  return spr;
}

function blitSprite(ctx: CanvasRenderingContext2D, spr: CachedSprite, sx: number, sy: number, unitPx: number) {
  ctx.drawImage(spr.cv, sx + spr.x0 * unitPx, sy + spr.y0 * unitPx, spr.w * unitPx, spr.h * unitPx);
}

function softShadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a: number) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / Math.max(1e-4, rx));
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(12,16,8,${a})`);
  gr.addColorStop(0.55, `rgba(12,16,8,${a * 0.55})`);
  gr.addColorStop(1, 'rgba(12,16,8,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

function hexClip(g: CanvasRenderingContext2D, f: number) {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * Math.PI) / 180;
    const x = Math.cos(a) * f;
    const y = Math.sin(a) * f;
    k ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
  g.clip();
}

function polyPath(g: CanvasRenderingContext2D, pts: [number, number][]) {
  g.beginPath();
  for (let k = 0; k < pts.length; k++) {
    k ? g.lineTo(pts[k][0], pts[k][1]) : g.moveTo(pts[k][0], pts[k][1]);
  }
  g.closePath();
}

// --- 1. Forests (Deciduous / Conifer / Bamboo-Jade) ---------------------------------------------------------------

interface TreePal {
  deep: string;
  dark: string;
  mid: string;
  light: string;
  hi: string;
}

const DECID: TreePal[] = [
  { deep: '#1e391b', dark: '#2d5225', mid: '#4b7b35', light: '#7ca84f', hi: '#b8d482' },
  { deep: '#243e1b', dark: '#385c29', mid: '#5f8a3c', light: '#90b65c', hi: '#cadf96' },
  { deep: '#18341b', dark: '#264b26', mid: '#3a6c36', light: '#65994d', hi: '#a0c57c' },
  { deep: '#353214', dark: '#595022', mid: '#877a35', light: '#baa04e', hi: '#e5cd86' },
];

const CONIF: TreePal[] = [
  { deep: '#0c231a', dark: '#153628', mid: '#235542', light: '#3b795a', hi: '#6ca178' },
  { deep: '#0f271e', dark: '#1a3b2c', mid: '#2d6142', light: '#4b865c', hi: '#7fb280' },
  { deep: '#0c2524', dark: '#133230', mid: '#1f504a', light: '#357367', hi: '#629d8d' },
];

function decidTree(g: CanvasRenderingContext2D, x: number, y: number, h: number, pal: TreePal, px: number, shadow = true) {
  if (shadow) softShadow(g, x + h * 0.24, y - h * 0.01, h * 0.42, h * 0.13, 0.32);
  g.fillStyle = '#4a3622';
  g.fillRect(x - h * 0.035, y - h * 0.42, h * 0.07, h * 0.42);
  const r = h * 0.3;
  const cx = x;
  const cy = y - h * 0.64;
  const lobes: [number, number, number][] = [
    [-0.5, 0.18, 0.72],
    [0.52, 0.22, 0.7],
    [0.02, -0.42, 0.78],
    [-0.22, 0.4, 0.66],
    [0.28, 0.42, 0.64],
    [0, 0.02, 0.9],
  ];
  const body = (grow: number) => {
    g.beginPath();
    for (const [dx, dy, f] of lobes) {
      g.moveTo(cx + dx * r + f * r + grow, cy + dy * r);
      g.arc(cx + dx * r, cy + dy * r, f * r + grow, 0, TAU);
    }
  };
  body(px * 1.1);
  g.fillStyle = 'rgba(18,28,12,.75)';
  g.fill();
  body(0);
  g.fillStyle = pal.dark;
  g.fill();
  for (const [dx, dy, f] of [...lobes].sort((p, q) => p[1] - q[1])) {
    const lx = cx + dx * r;
    const ly = cy + dy * r;
    const lr = f * r;
    const gr = g.createRadialGradient(lx - lr * 0.4, ly - lr * 0.45, lr * 0.05, lx, ly, lr * 1.05);
    const lit = dx + dy < -0.2;
    gr.addColorStop(0, lit ? pal.hi : pal.light);
    gr.addColorStop(0.45, lit ? pal.light : pal.mid);
    gr.addColorStop(1, pal.dark);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(lx, ly, lr, 0, TAU);
    g.fill();
  }
}

function conifTree(g: CanvasRenderingContext2D, x: number, y: number, h: number, pal: TreePal, px: number, shadow = true, snow = false) {
  if (shadow) softShadow(g, x + h * 0.26, y, h * 0.34, h * 0.1, 0.32);
  g.fillStyle = '#3a2a1a';
  g.fillRect(x - h * 0.025, y - h * 0.16, h * 0.05, h * 0.16);
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const yb = y - h * (0.1 + t * 0.24);
    const ya = t === tiers - 1 ? y - h : yb - h * (0.42 - t * 0.04);
    const wd = h * (0.25 - t * 0.055);
    g.beginPath();
    g.moveTo(x, ya);
    g.quadraticCurveTo(x - wd * 0.3, yb - (yb - ya) * 0.35, x - wd, yb);
    g.lineTo(x - wd * 0.45, yb - h * 0.025);
    g.lineTo(x, yb + h * 0.02);
    g.lineTo(x + wd * 0.45, yb - h * 0.025);
    g.lineTo(x + wd, yb);
    g.quadraticCurveTo(x + wd * 0.3, yb - (yb - ya) * 0.35, x, ya);
    g.closePath();
    g.strokeStyle = pal.deep;
    g.lineWidth = px * 1.4;
    g.stroke();
    const gr = g.createLinearGradient(x - wd, 0, x + wd, 0);
    gr.addColorStop(0, pal.light);
    gr.addColorStop(0.46, pal.mid);
    gr.addColorStop(0.54, pal.dark);
    gr.addColorStop(1, pal.deep);
    g.fillStyle = gr;
    g.fill();
    if (snow) {
      g.fillStyle = 'rgba(244,249,252,.92)';
      g.beginPath();
      g.moveTo(x, ya);
      g.quadraticCurveTo(x - wd * 0.2, ya + (yb - ya) * 0.3, x - wd * 0.55, ya + (yb - ya) * 0.62);
      g.lineTo(x - wd * 0.1, ya + (yb - ya) * 0.45);
      g.lineTo(x + wd * 0.2, ya + (yb - ya) * 0.35);
      g.closePath();
      g.fill();
    }
  }
}

function paintClump(g: CanvasRenderingContext2D, upx: number, v: number, kind: string) {
  const r = rng(v * 7919 + kind.length * 131 + 7);
  const px = 1 / upx;
  const n = 5 + Math.floor(r() * 3);
  const trees: { x: number; y: number; conif: boolean; h: number; pal: TreePal }[] = [];
  for (let k = 0; k < n; k++) {
    const ang = (k / n) * TAU + r() * 0.6;
    const rad = k === 0 ? 0 : 0.6 + r() * 0.4;
    const conif = kind.startsWith('conif') || (kind === 'mixed' && r() < 0.5);
    trees.push({
      x: Math.cos(ang) * 0.3 * rad,
      y: Math.sin(ang) * 0.1 * rad,
      conif,
      h: conif ? 0.44 + r() * 0.14 : 0.36 + r() * 0.1,
      pal: conif ? CONIF[Math.floor(r() * CONIF.length)] : DECID[Math.floor(r() * DECID.length)],
    });
  }
  trees.sort((p, q) => p.y - q.y);
  softShadow(g, 0.14, 0.03, 0.46, 0.14, 0.28);
  for (const t of trees) {
    if (t.conif) conifTree(g, t.x, t.y, t.h, t.pal, px, false, kind === 'conifsnow');
    else decidTree(g, t.x, t.y, t.h, t.pal, px, false);
  }
}

function paintTree(g: CanvasRenderingContext2D, upx: number, v: number, kind: string) {
  const px = 1 / upx;
  if (kind === 'conif') conifTree(g, 0, 0, 0.5, CONIF[v % CONIF.length], px);
  else decidTree(g, 0, 0, 0.44, DECID[v % DECID.length], px);
}

// --- 2. Mountains, Alpine Snow Peaks, Song Qinglv Shanshui, Karst Cones, Danxia/Loess Mesas ----------------------

interface MtnStyleSpec {
  lit: string;
  lit2: string;
  sh: string;
  sh2: string;
  line: string;
  snow: number;
  h: number;
  strata?: boolean;
  trees?: boolean;
}

const MTN_STYLES: Record<string, MtnStyleSpec> = {
  rock:         { lit: '#b7a892', lit2: '#8a7b66', sh: '#5c5045', sh2: '#40362d', line: '#292018', snow: 0, h: 0.94 },
  rocksnow:     { lit: '#aea9a2', lit2: '#827c73', sh: '#585550', sh2: '#3a3836', line: '#23201d', snow: 0.45, h: 1.04 },
  peak:         { lit: '#b5b2ac', lit2: '#86837c', sh: '#57585b', sh2: '#393c42', line: '#1f2024', snow: 0.64, h: 1.28 },
  arid:         { lit: '#c5b192', lit2: '#9a8466', sh: '#6a5d4f', sh2: '#483f36', line: '#2a231b', snow: 0, h: 0.84 },
  danxia:       { lit: '#d08d5e', lit2: '#a66542', sh: '#78442f', sh2: '#552f21', line: '#351c12', snow: 0, h: 0.84, strata: true },
  green:        { lit: '#9e9b7c', lit2: '#637a4e', sh: '#465442', sh2: '#2a3a29', line: '#1c2419', snow: 0, h: 0.9, trees: true },
  greensnow:    { lit: '#a8a69a', lit2: '#687b56', sh: '#4f574d', sh2: '#2c392d', line: '#1e221b', snow: 0.38, h: 1.04, trees: true },
  // Song-Dynasty 《千里江山图》mineral azurite-malachite mountain styles for celadon_scroll theme!
  qinglv:       { lit: '#7eb68d', lit2: '#3c7f6f', sh: '#2d5c6c', sh2: '#1f4152', line: '#1f3234', snow: 0, h: 0.98, trees: true },
  qinglv_ochre: { lit: '#d0b07a', lit2: '#699974', sh: '#3e6f6e', sh2: '#274d54', line: '#283630', snow: 0, h: 0.92 },
  qinglv_snow:  { lit: '#96b9b4', lit2: '#4f8589', sh: '#345c6d', sh2: '#223e4f', line: '#1c2e38', snow: 0.62, h: 1.24 },
};

function drawPeak(
  g: CanvasRenderingContext2D,
  p: { x: number; h: number; wl: number; wr: number; haze: number; y: number; foot?: boolean },
  S: MtnStyleSpec,
  r: () => number,
  px: number,
) {
  const by = p.y;
  const sx = p.x;
  const sy = by - p.h;
  const col = (hex: string) => cssRgb(p.haze ? mixRgb(parseHex255(hex), HAZE, p.haze) : parseHex255(hex));
  const L: [number, number][] = [[sx - p.wl, by]];
  const Rr: [number, number][] = [];
  for (const t of [0.28, 0.52, 0.76]) {
    L.push([sx - p.wl * (1 - t) + (r() - 0.5) * 0.05, by - p.h * t + (r() - 0.5) * p.h * 0.1]);
    Rr.push([sx + p.wr * (1 - t) + (r() - 0.5) * 0.05, by - p.h * t + (r() - 0.5) * p.h * 0.1]);
  }
  Rr.reverse();
  const top: [number, number] = [sx, sy];
  const rEnd = sx + p.wr * (0.15 + r() * 0.15);
  const ridge: [number, number][] = [top];
  for (const t of [0.22, 0.45, 0.7]) ridge.push([sx + (rEnd - sx) * t + (r() - 0.5) * 0.09, sy + p.h * t]);
  ridge.push([rEnd, by]);
  const lit = [...L, top, ...ridge.slice(1)];
  const shd = [top, ...Rr, [sx + p.wr, by] as [number, number], ...ridge.slice(1).reverse()];
  const sil = [...L, top, ...Rr, [sx + p.wr, by] as [number, number]];

  g.beginPath();
  sil.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = S.line;
  g.globalAlpha = p.haze ? 0.42 : 0.78;
  g.lineWidth = px * 2.0;
  g.stroke();
  g.globalAlpha = 1;

  let gr = g.createLinearGradient(sx - p.wl * 0.4, sy, sx - p.wl * 0.2, by);
  gr.addColorStop(0, col(S.lit));
  gr.addColorStop(1, col(S.lit2));
  polyPath(g, lit);
  g.fillStyle = gr;
  g.fill();

  gr = g.createLinearGradient(sx, sy, sx + p.wr * 0.4, by);
  gr.addColorStop(0, col(S.sh));
  gr.addColorStop(1, col(S.sh2));
  polyPath(g, shd);
  g.fillStyle = gr;
  g.fill();

  if (S.strata) {
    g.save();
    polyPath(g, sil);
    g.clip();
    for (let yy = sy + p.h * 0.3, k = 0; yy < by - 0.04; yy += 0.09 + r() * 0.05, k++) {
      g.beginPath();
      g.moveTo(sx - p.wl - 0.1, yy);
      g.quadraticCurveTo(sx, yy + (r() - 0.5) * 0.05, sx + p.wr + 0.1, yy + 0.02);
      g.strokeStyle = k % 2 ? 'rgba(255,214,160,.16)' : 'rgba(90,36,14,.16)';
      g.lineWidth = 0.014;
      g.stroke();
    }
    g.restore();
  }

  const snowF = S.snow * (p.foot ? 0 : p.haze ? 0.85 : 1);
  if (snowF > 0) {
    const y0 = sy + p.h * snowF;
    const cap = new Path2D();
    cap.moveTo(sx - p.wl - 0.2, sy - 0.2);
    cap.lineTo(sx + p.wr + 0.2, sy - 0.2);
    cap.lineTo(sx + p.wr + 0.2, y0 - p.h * 0.08);
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const xx = sx + p.wr + 0.1 - ((p.wl + p.wr + 0.2) * k) / n;
      const drip = k % 2 ? p.h * (0.05 + r() * 0.09) : -p.h * (0.02 + r() * 0.04);
      cap.lineTo(xx, y0 + drip - (xx - sx) * 0.12);
    }
    cap.lineTo(sx - p.wl - 0.2, y0);
    cap.closePath();
    for (const [face, hex] of [[lit, '#f6fafc'], [shd, '#aec2d6']] as [[number, number][], string][]) {
      g.save();
      polyPath(g, face);
      g.clip();
      g.fillStyle = p.haze ? cssRgb(mixRgb(parseHex255(hex), HAZE, p.haze * 0.6)) : hex;
      g.fill(cap);
      g.restore();
    }
  }

  g.beginPath();
  g.moveTo(L[2][0], L[2][1]);
  g.lineTo(L[3][0], L[3][1]);
  g.lineTo(top[0], top[1]);
  g.strokeStyle = snowF > 0 ? 'rgba(255,255,255,.85)' : 'rgba(255,244,218,.45)';
  g.lineWidth = Math.max(px * 1.2, 0.012);
  g.stroke();
}

function paintMountain(g: CanvasRenderingContext2D, upx: number, v: number, style: string) {
  const S = MTN_STYLES[style] ?? MTN_STYLES.rock;
  const r = rng(v * 104729 + style.length * 977 + 3);
  const px = 1 / upx;
  const H = S.h * (0.9 + r() * 0.16);
  const lean = r() < 0.5 ? -1 : 1;
  const peaks: { x: number; h: number; wl: number; wr: number; haze: number; y: number; foot?: boolean }[] = [];
  if (r() < 0.68) {
    peaks.push({ x: lean * (0.36 + r() * 0.1), h: H * (0.52 + r() * 0.2), wl: 0.34 + r() * 0.06, wr: 0.36 + r() * 0.06, haze: 0.22, y: -0.04 });
  }
  peaks.push({ x: (r() - 0.5) * 0.1, h: H, wl: 0.48 + r() * 0.14, wr: 0.46 + r() * 0.14, haze: 0, y: 0 });
  if (r() < 0.45) {
    peaks.push({ x: -lean * (0.36 + r() * 0.1), h: H * (0.32 + r() * 0.12), wl: 0.26, wr: 0.3, haze: 0, y: 0.07, foot: true });
  }
  softShadow(g, 0.28, 0.04, 0.82, 0.17, 0.35);
  for (const p of peaks) drawPeak(g, p, S, r, px);

  if (S.trees) {
    const n = 4 + Math.floor(r() * 3);
    const ts: [number, number, number][] = [];
    for (let k = 0; k < n; k++) {
      ts.push([(k / Math.max(1, n - 1) - 0.5) * 1.0 + (r() - 0.5) * 0.1, 0.03 + r() * 0.1, 0.16 + r() * 0.09]);
    }
    ts.sort((p, q) => p[1] - q[1]);
    for (const [tx, ty, th] of ts) {
      conifTree(g, tx, ty, th, CONIF[Math.floor(r() * CONIF.length)], px, true, S.snow > 0 && r() < 0.4);
    }
  }
}

/** Iconic Guilin / Guizhou / Yunnan Karst Limestone Cones (喀斯特青绿锥峰) */
function paintKarst(g: CanvasRenderingContext2D, upx: number, v: number, style: string) {
  const r = rng(v * 8191 + (style === 'celadon' ? 37 : 13));
  const px = 1 / upx;
  const isCel = style === 'celadon';
  const cones = [
    { x: -0.34 + (r() - 0.5) * 0.08, y: 0.02, w: 0.22 + r() * 0.06, h: 0.52 + r() * 0.16, bg: true },
    { x: 0.32 + (r() - 0.5) * 0.08, y: -0.02, w: 0.20 + r() * 0.06, h: 0.48 + r() * 0.16, bg: true },
    { x: (r() - 0.5) * 0.12, y: 0.08, w: 0.26 + r() * 0.06, h: 0.78 + r() * 0.16, bg: false },
    { x: -0.18 + (r() - 0.5) * 0.1, y: 0.16, w: 0.16 + r() * 0.05, h: 0.42 + r() * 0.12, bg: false },
  ];
  softShadow(g, 0.18, 0.14, 0.65, 0.15, 0.28);

  for (const c of cones) {
    const path = new Path2D();
    path.moveTo(c.x - c.w, c.y);
    path.bezierCurveTo(
      c.x - c.w * 0.72, c.y - c.h * 0.55,
      c.x - c.w * 0.34, c.y - c.h * 1.02,
      c.x, c.y - c.h,
    );
    path.bezierCurveTo(
      c.x + c.w * 0.34, c.y - c.h * 1.02,
      c.x + c.w * 0.72, c.y - c.h * 0.55,
      c.x + c.w, c.y,
    );
    path.quadraticCurveTo(c.x, c.y + 0.06, c.x - c.w, c.y);
    path.closePath();

    const gr = g.createLinearGradient(c.x - c.w, c.y - c.h, c.x + c.w, c.y);
    if (isCel) {
      gr.addColorStop(0, c.bg ? '#8dc2a4' : '#73b388');
      gr.addColorStop(0.48, c.bg ? '#549386' : '#3a7d6d');
      gr.addColorStop(1, c.bg ? '#356871' : '#244f5c');
    } else {
      gr.addColorStop(0, c.bg ? '#7ea37a' : '#73a668');
      gr.addColorStop(0.45, c.bg ? '#476d53' : '#3a6e4c');
      gr.addColorStop(1, c.bg ? '#29443a' : '#213d32');
    }
    g.fillStyle = gr;
    g.fill(path);
    g.strokeStyle = isCel ? 'rgba(26,52,54,0.65)' : 'rgba(18,32,24,0.72)';
    g.lineWidth = px * 1.5;
    g.stroke(path);

    // Subtle limestone cliff vertical striations & morning valley mist at foot
    g.save();
    g.clip(path);
    const mist = g.createLinearGradient(0, c.y - c.h * 0.32, 0, c.y + 0.06);
    mist.addColorStop(0, 'rgba(232,242,238,0)');
    mist.addColorStop(1, isCel ? 'rgba(238,236,222,0.52)' : 'rgba(190,220,214,0.22)');
    g.fillStyle = mist;
    g.fillRect(c.x - c.w, c.y - c.h * 0.35, c.w * 2, c.h * 0.45);
    g.restore();
  }
}

/** Loess Plateau Terraced Tablelands & Hexi Danxia Red-Rock Mesas (黄土台塬 / 西北丹霞) */
function paintLoessOrDanxia(g: CanvasRenderingContext2D, upx: number, v: number, kind: string) {
  const r = rng(v * 571 + (kind === 'danxia' ? 99 : 23));
  const px = 1 / upx;
  const isDanxia = kind === 'danxia';
  const strata: [string, string][] = isDanxia
    ? [['#e8b882', '#9c6e46'], ['#c86239', '#7d331c'], ['#db9256', '#8d4f2c'], ['#b65336', '#6b2c1a']]
    : [['#e3ce9b', '#a89262'], ['#cfb278', '#8d7446'], ['#bfa168', '#7d663c'], ['#ad8e57', '#6c5632']];

  const tw = 0.32 + r() * 0.08;
  const h = (isDanxia ? 0.48 : 0.34) + r() * 0.08;
  const by = 0.06;
  const top = by - h;
  const cliffB = by - h * 0.42;
  const xl = -tw;
  const xr = tw;
  const split = tw * 0.36;

  softShadow(g, 0.2, 0.08, 0.62, 0.14, 0.34);

  // Talus apron
  g.beginPath();
  g.moveTo(xl - 0.14, by);
  g.lineTo(xl, cliffB);
  g.lineTo(xr, cliffB);
  g.lineTo(xr + 0.18, by);
  g.closePath();
  g.fillStyle = isDanxia ? '#b3714a' : '#ba9e68';
  g.fill();

  // Horizontal stratified cliff wall (lit left + shaded right)
  const bands = [0, 0.25, 0.52, 0.78, 1];
  for (let b = 0; b < 4; b++) {
    const y0 = top + (cliffB - top) * bands[b];
    const y1 = top + (cliffB - top) * bands[b + 1] + 0.004;
    g.fillStyle = strata[b][0];
    g.fillRect(xl, y0, split - xl, y1 - y0);
    g.fillStyle = strata[b][1];
    g.fillRect(split, y0, xr - split, y1 - y0);
  }

  // Flat plateau top
  polyPath(g, [[xl, top], [xl + 0.09, top - 0.09], [xr - 0.06, top - 0.09], [xr, top]]);
  g.fillStyle = isDanxia ? '#efcfa0' : '#ead9aa';
  g.fill();
  g.strokeStyle = isDanxia ? 'rgba(56,24,10,.65)' : 'rgba(66,52,28,.55)';
  g.lineWidth = px * 1.2;
  g.stroke();
}

function paintHill(g: CanvasRenderingContext2D, upx: number, v: number, toneKey: string) {
  const [cvStr, ...rgbStr] = toneKey.split('.');
  const cv = +cvStr;
  const c: Rgb255 = rgbStr.length === 3 ? [+rgbStr[0], +rgbStr[1], +rgbStr[2]] : [132, 146, 98];
  const dry = cv === COVER.SCRUB || cv === COVER.BARREN;
  const base = shadeRgb(mixRgb(c, dry ? [174, 134, 80] : [92, 122, 68], 0.34), -0.08);
  const T = {
    hi: mixRgb(shadeRgb(base, 0.24), WARM, 0.2),
    light: mixRgb(shadeRgb(base, 0.12), WARM, 0.1),
    base,
    dark: mixRgb(shadeRgb(base, -0.3), COOL, 0.15),
    deep: mixRgb(shadeRgb(base, -0.48), COOL, 0.22),
  };
  const r = rng(v * 613 + cv * 37 + 11);
  const px = 1 / upx;
  const mounds = [{ x: (r() - 0.5) * 0.08, w: 0.46 + r() * 0.1, h: 0.26 + r() * 0.08, y: 0 }];
  if (v % 3 === 0) mounds.unshift({ x: 0.3 + r() * 0.1, w: 0.3 + r() * 0.06, h: 0.16 + r() * 0.05, y: -0.04 });
  if (v % 4 === 1) mounds.push({ x: -0.36 - r() * 0.05, w: 0.24, h: 0.11 + r() * 0.04, y: 0.05 });

  for (const m of mounds) softShadow(g, m.x + m.w * 0.35, m.y + 0.02, m.w * 0.95, 0.11, 0.3);
  for (const { x, y, w, h } of mounds) {
    const top = x - w * 0.12 + (r() - 0.5) * 0.08;
    const path = new Path2D();
    path.moveTo(x - w, y);
    path.bezierCurveTo(x - w * 0.62, y - h * 0.78, top - w * 0.28, y - h * 1.02, top, y - h);
    path.bezierCurveTo(top + w * 0.36, y - h * 0.98, x + w * 0.72, y - h * 0.45, x + w, y);
    path.quadraticCurveTo(x, y + h * 0.12, x - w, y);
    path.closePath();
    g.strokeStyle = cssRgb(T.deep, 0.58);
    g.lineWidth = px * 1.8;
    g.stroke(path);

    const gr = g.createLinearGradient(x - w, y - h, x + w * 0.6, y);
    gr.addColorStop(0, cssRgb(T.light));
    gr.addColorStop(0.45, cssRgb(T.base));
    gr.addColorStop(1, cssRgb(T.dark));
    g.fillStyle = gr;
    g.fill(path);

    g.beginPath();
    g.moveTo(x - w * 0.8, y - h * 0.32);
    g.bezierCurveTo(x - w * 0.58, y - h * 0.78, top - w * 0.28, y - h * 1.0, top + w * 0.08, y - h * 0.99);
    g.strokeStyle = cssRgb(T.hi, 0.75);
    g.lineWidth = Math.max(px * 1.3, 0.014);
    g.stroke();
  }
}

// --- 3. Ground Patterns: Northern Cropland, Southern Rice Paddies, Taklamakan Dunes, Marshes, Suburbs ------------

function paintCropland(g: CanvasRenderingContext2D, _upx: number, v: number, isPaddy: boolean) {
  const r = rng(v * 911 + (isPaddy ? 71 : 19));
  g.save();
  hexClip(g, 0.94);
  const ang = (r() - 0.5) * 0.6;
  g.rotate(ang);
  const cols = isPaddy
    ? ['rgba(86,144,94,0.44)', 'rgba(116,166,118,0.42)', 'rgba(104,158,156,0.38)', 'rgba(154,180,104,0.36)']
    : ['rgba(182,166,76,0.42)', 'rgba(146,158,68,0.40)', 'rgba(204,182,92,0.38)', 'rgba(128,112,68,0.34)'];
  const step = isPaddy ? 0.26 : 0.34;
  for (let y = -1.1; y < 1.1; y += step) {
    for (let x = -1.1; x < 1.1; x += step * 1.25) {
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(x + 0.02, y + 0.02, step * 1.25 - 0.04, step - 0.04);
      if (isPaddy && r() < 0.38) {
        // Water specular gleam on Jiangnan / Sichuan rice paddies
        g.fillStyle = 'rgba(216,244,248,0.22)';
        g.fillRect(x + 0.04, y + 0.04, step * 0.8, step * 0.25);
      }
    }
  }
  g.restore();
}

function paintDune(g: CanvasRenderingContext2D, upx: number, v: number) {
  const r = rng(v * 419 + 5);
  const px = 1 / upx;
  const drawCrescent = (cx: number, cy: number, w: number, h: number) => {
    const p = new Path2D();
    p.moveTo(cx - w, cy);
    p.quadraticCurveTo(cx - w * 0.1, cy - h, cx + w, cy - h * 0.15);
    p.quadraticCurveTo(cx + w * 0.15, cy - h * 0.4, cx - w, cy);
    p.closePath();
    const gr = g.createLinearGradient(cx - w, cy - h, cx + w, cy);
    gr.addColorStop(0, '#e5c68f');
    gr.addColorStop(0.55, '#c99f62');
    gr.addColorStop(1, '#986f3d');
    g.fillStyle = gr;
    g.fill(p);
    g.beginPath();
    g.moveTo(cx - w * 0.85, cy - h * 0.06);
    g.quadraticCurveTo(cx - w * 0.1, cy - h * 0.98, cx + w * 0.9, cy - h * 0.18);
    g.strokeStyle = 'rgba(255,244,210,0.58)';
    g.lineWidth = Math.max(px, 0.012);
    g.stroke();
  };
  drawCrescent((r() - 0.5) * 0.2, 0.05, 0.45, 0.22);
  drawCrescent((r() - 0.5) * 0.3 + 0.12, -0.18, 0.34, 0.16);
}

function paintMarsh(g: CanvasRenderingContext2D, _upx: number, v: number) {
  const r = rng(v * 733 + 17);
  g.save();
  hexClip(g, 0.92);
  for (let k = 0; k < 5; k++) {
    const x = (r() - 0.5) * 1.1;
    const y = (r() - 0.5) * 0.85;
    g.fillStyle = 'rgba(66,138,156,0.42)';
    g.beginPath();
    g.ellipse(x, y, 0.18 + r() * 0.16, 0.07 + r() * 0.06, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(42,92,62,0.55)';
    g.lineWidth = 0.015;
    for (let j = 0; j < 4; j++) {
      const rx = x + (r() - 0.5) * 0.2;
      g.beginPath();
      g.moveTo(rx, y + 0.02);
      g.lineTo(rx + (r() - 0.5) * 0.04, y - 0.08);
      g.stroke();
    }
  }
  g.restore();
}

function paintSuburb(g: CanvasRenderingContext2D, _upx: number, v: number) {
  const r = rng(v * 521 + 31);
  g.save();
  hexClip(g, 0.92);
  g.strokeStyle = 'rgba(220,210,188,0.28)';
  g.lineWidth = 0.025;
  for (let u = -0.6; u <= 0.6; u += 0.3) {
    g.beginPath();
    g.moveTo(-0.9, u); g.lineTo(0.9, u);
    g.moveTo(u, -0.9); g.lineTo(u, 0.9);
    g.stroke();
  }
  for (let k = 0; k < 14; k++) {
    const x = (r() - 0.5) * 1.2;
    const y = (r() - 0.5) * 1.1;
    g.fillStyle = k % 3 === 0 ? 'rgba(182,126,96,0.5)' : 'rgba(188,184,174,0.48)';
    g.fillRect(x, y, 0.07, 0.05);
  }
  g.restore();
}

const TERRAIN_BOXES: Record<string, SpriteBox> = {
  clump: { x0: -0.78, y0: -0.82, x1: 0.78, y1: 0.32 },
  tree:  { x0: -0.35, y0: -0.66, x1: 0.38, y1: 0.14 },
  mtn:   { x0: -1.16, y0: -1.48, x1: 1.16, y1: 0.34 },
  karst: { x0: -0.88, y0: -1.12, x1: 0.88, y1: 0.34 },
  mesa:  { x0: -0.78, y0: -0.82, x1: 0.78, y1: 0.28 },
  hill:  { x0: -0.88, y0: -0.58, x1: 0.88, y1: 0.26 },
  crop:  { x0: -1.0,  y0: -1.0,  x1: 1.0,  y1: 1.0 },
  paddy: { x0: -1.0,  y0: -1.0,  x1: 1.0,  y1: 1.0 },
  dune:  { x0: -0.78, y0: -0.55, x1: 0.78, y1: 0.25 },
  marsh: { x0: -1.0,  y0: -1.0,  x1: 1.0,  y1: 1.0 },
  suburb:{ x0: -1.0,  y0: -1.0,  x1: 1.0,  y1: 1.0 },
};

function getTerrainSprite(name: string, arg: string, v: number, upx: number): CachedSprite {
  const box = TERRAIN_BOXES[name] ?? { x0: -1, y0: -1, x1: 1, y1: 1 };
  return getSprite(`${name}:${arg}:${v}`, upx, box, (g, u) => {
    if (name === 'clump') paintClump(g, u, v, arg);
    else if (name === 'tree') paintTree(g, u, v, arg);
    else if (name === 'mtn') paintMountain(g, u, v, arg);
    else if (name === 'karst') paintKarst(g, u, v, arg);
    else if (name === 'mesa') paintLoessOrDanxia(g, u, v, arg);
    else if (name === 'hill') paintHill(g, u, v, arg);
    else if (name === 'crop') paintCropland(g, u, v, false);
    else if (name === 'paddy') paintCropland(g, u, v, true);
    else if (name === 'dune') paintDune(g, u, v);
    else if (name === 'marsh') paintMarsh(g, u, v);
    else if (name === 'suburb') paintSuburb(g, u, v);
  });
}

const CLUMPS_LAYOUT: [number, number][][] = [
  [],
  [[0, 0.14]],
  [[-0.36, 0.02], [0.36, 0.24]],
  [[-0.38, -0.02], [0.36, 0.04], [0.0, 0.34]],
  [[-0.4, -0.06], [0.36, -0.02], [-0.28, 0.34], [0.34, 0.36]],
];

const BRIDGE_DIRS: [number, number, number][] = [
  [0, Math.sqrt(3) / 2, 0],
  [5, Math.sqrt(3) / 4, 0.75],
  [4, -Math.sqrt(3) / 4, 0.75],
];

interface StampDraw {
  spr: CachedSprite;
  sx: number;
  sy: number;
  unitPx: number;
  z: number;
}

export function cityIsDot(pop: number, rPx: number): boolean {
  return rPx < 8.5 || (rPx < 16 && pop < 1_200_000) || (rPx < 24 && pop < 400_000);
}

export function cityTileVisible(pop: number, rPx: number): boolean {
  return !(rPx < 8.5 && pop < (rPx < 5.5 ? 4_000_000 : 1_200_000));
}

export function drawPainterlyTerrain(
  ctx: CanvasRenderingContext2D,
  camera: MapCamera,
  world: WorldHexData,
  topo: WorldTopology,
  dpr: number,
  theme: ThemeMode,
) {
  const { width: w, height: h, scale } = camera;
  const baseRpx = 25 * scale;
  if (baseRpx < 5.0) return;

  const isCeladon = theme === 'celadon_scroll';
  const coverPal = isCeladon ? COVER_RGB_CELADON : COVER_RGB;

  const lod: 'far' | 'mid' | 'near' | 'close' =
    baseRpx < 9.5 ? 'far' : baseRpx < 17 ? 'mid' : baseRpx < 34 ? 'near' : 'close';
  const mid = lod !== 'far';
  const near = lod === 'near' || lod === 'close';

  const ground: StampDraw[] = [];
  const upright: StampDraw[] = [];

  const coverArr = world.cover;
  const emaxArr = world.emax;
  const lonArr = world.lon;
  const latArr = world.lat;
  const forestPctArr = world.pct?.f;

  for (let i = 0; i < world.n; i++) {
    const rPx = world.r[i] * scale;
    if (rPx < 4.0) continue;
    const [sx, sy] = camera.worldToScreen(world.x[i], world.y[i]);
    if (sx < -rPx * 2.2 || sx > w + rPx * 2.2 || sy < -rPx * 2.2 || sy > h + rPx * 2.2) continue;

    const city = topo.cityByHex.get(i);
    const spill = topo.spillByHex.get(i);
    const tiled =
      (city && !cityIsDot(city.pop, rPx)) ||
      (spill && !cityIsDot(spill.pop, rPx) && !cityIsDot(spill.parent.pop, rPx));
    if (tiled) continue;

    const upx = bucketPx(rPx * dpr, 8, 128);
    const rel = world.rcls[i];
    const elev = world.elev[i];
    const emax = emaxArr ? emaxArr[i] : elev;
    const cv = coverArr ? coverArr[i] : world.biome[i] === 2 ? COVER.EVERGREEN : world.biome[i] === 1 ? COVER.CROP : COVER.GRASS;
    const lon = lonArr ? lonArr[i] : 108;
    const lat = latArr ? latArr[i] : 34;

    const isForest = cv === COVER.DECIDUOUS || cv === COVER.EVERGREEN || cv === COVER.MIXED;
    const forestPct = forestPctArr ? forestPctArr[i] : isForest ? 65 : 0;
    const desert = cv === COVER.SCRUB || cv === COVER.BARREN;
    const snowy = cv === COVER.ICE || rel === 3 || elev > 4250 || emax > 4800;
    const alpine = rel === 3 || (rel === 2 && emax > 4500);

    // China characteristic geomorphic zones
    const inKarstZone = lat >= 21.6 && lat <= 27.6 && lon >= 102.6 && lon <= 111.6 && !snowy;
    const inLoessPlateau = lat >= 34.4 && lat <= 40.4 && lon >= 103.5 && lon <= 113.2 && elev >= 750 && elev <= 2200;
    const inDanxiaZone = lat >= 36.8 && lat <= 42.2 && lon >= 93.0 && lon <= 104.0 && desert && !snowy;
    const inDesertDunes = lon < 107.0 && lat > 36.0 && (cv === COVER.BARREN || (cv === COVER.SCRUB && elev < 1700));
    const isSouthPaddy = lat < 33.2 && lon > 102.0;

    const hh = (salt: number) => hash01(i, salt);
    const vary = (salt: number, n: number) => Math.floor(hh(salt) * n) % n;

    const putG = (name: string, arg: string, v: number, px = 0, py = 0, f = 1) => {
      ground.push({
        spr: getTerrainSprite(name, arg, v, upx),
        sx: sx + px * rPx,
        sy: sy + py * rPx,
        unitPx: rPx * f,
        z: sy + py * rPx,
      });
    };
    const putU = (name: string, arg: string, v: number, px: number, py: number, f = 1, zOff = py) => {
      upright.push({
        spr: getTerrainSprite(name, arg, v, upx),
        sx: sx + px * rPx,
        sy: sy + py * rPx,
        unitPx: rPx * f,
        z: sy + zOff * rPx,
      });
    };

    // --- 1. Mountains, Qinghai-Tibet Alpine Peaks, Karst Towers, Danxia ---
    if (rel >= 2) {
      const hf = Math.min(1.16, Math.max(0.84, 0.8 + (elev - 1000) / 6200));
      if (inKarstZone && hh(3) < 0.62) {
        putU('karst', isCeladon ? 'celadon' : 'ink', vary(4, 5), (hh(1) - 0.5) * 0.3, 0.24, (0.9 + hh(5) * 0.24) * hf);
      } else if (inDanxiaZone && hh(3) < 0.45) {
        putU('mesa', 'danxia', vary(4, 4), (hh(1) - 0.5) * 0.35, 0.28, 0.92 + hh(5) * 0.2);
      } else {
        const style = isCeladon
          ? alpine || snowy
            ? 'qinglv_snow'
            : desert
              ? 'qinglv_ochre'
              : 'qinglv'
          : alpine
            ? snowy ? 'peak' : 'arid'
            : desert
              ? snowy ? 'rocksnow' : inDanxiaZone ? 'danxia' : 'arid'
              : isForest || cv === COVER.GRASS || cv === COVER.CROP || cv === COVER.WETLAND
                ? snowy ? 'greensnow' : 'green'
                : snowy ? 'rocksnow' : 'rock';
        const jx = (hh(1) - 0.5) * 0.42;
        const jy = (hh(2) - 0.5) * 0.18;
        putU('mtn', style, vary(4, 6), jx, 0.24 + jy, (0.84 + hh(5) * 0.26) * hf);
        if (mid) {
          const extra = hh(8) < 0.38 ? 0 : hh(8) < 0.82 ? 1 : 2;
          const side = hh(9) < 0.5 ? -1 : 1;
          for (let k = 0; k < extra; k++) {
            const sd = k ? -side : side;
            putU('mtn', style, vary(16 + k, 6), jx * 0.4 + sd * (0.44 + hh(10 + k) * 0.16), k ? 0.46 : 0.04, (0.52 + hh(14 + k) * 0.2) * hf);
          }
          for (const [dir, bx, by] of BRIDGE_DIRS) {
            const nb = topo.neighbors[i * 6 + dir];
            if (nb >= 0 && world.rcls[nb] >= 2 && hh(20 + dir) < 0.68) {
              putU('mtn', style, vary(24 + dir, 6), bx + (hh(27 + dir) - 0.5) * 0.16, by + 0.16, 0.54 * hf);
            }
          }
        }
      }
      continue;
    }

    // --- 2. Rolling Hills, Karst Cone Fields, Loess Plateau Tablelands ---
    if (rel === 1) {
      if (inKarstZone && hh(3) < 0.65) {
        putU('karst', isCeladon ? 'celadon' : 'ink', vary(4, 5), (hh(1) - 0.5) * 0.35, 0.22, 0.78 + hh(5) * 0.2);
        continue;
      }
      if (inLoessPlateau && hh(3) < 0.48) {
        putU('mesa', 'loess', vary(4, 4), (hh(1) - 0.5) * 0.35, 0.24, 0.82 + hh(5) * 0.2);
        continue;
      }
      const baseC = (coverPal[cv] ?? [138, 148, 96]) as Rgb255;
      const wooded = isForest ? forestPct >= 22 : forestPct >= 40;
      const tone = `${cv}.${mixRgb(baseC, isCeladon ? [94, 142, 114] : [132, 124, 80], wooded ? 0.45 : 0.15).map((q) => q | 0).join('.')}`;
      putU('hill', tone, vary(4, 5), (hh(1) - 0.5) * 0.38, 0.22 + (hh(2) - 0.5) * 0.16, 0.88 + hh(5) * 0.22);
      if (wooded && mid) {
        const tk = cv === COVER.EVERGREEN || elev > 1600 ? 'conif' : 'decid';
        const nT = near ? 6 : 3;
        for (let k = 0; k < nT; k++) {
          putU('tree', tk, vary(180 + k, 4), (hh(100 + k) - 0.5) * 0.8, 0.1 + (hh(120 + k) - 0.5) * 0.35, 0.45 + hh(160 + k) * 0.14);
        }
      }
      continue;
    }

    if (city) continue;

    // --- 3. Flat Forests ---
    if (isForest && forestPct >= 22) {
      const d = forestPct / 100;
      const nCl = lod === 'far' ? (d >= 0.5 ? 1 : 0) : lod === 'mid' ? (d >= 0.6 ? 3 : 2) : near ? (d >= 0.6 ? 4 : 3) : 4;
      const fkind = cv === COVER.DECIDUOUS ? 'decid' : cv === COVER.EVERGREEN ? (elev > 2600 ? 'conifsnow' : 'conif') : 'mixed';
      const layout = CLUMPS_LAYOUT[nCl] ?? [];
      const scl = lod === 'far' ? 1.2 : 1.0;
      layout.forEach(([px, py], k) => {
        putU('clump', fkind, vary(20 + k, 5), px + (hh(30 + k) - 0.5) * 0.1, py + (hh(40 + k) - 0.5) * 0.06, scl * (0.88 + hh(50 + k) * 0.2));
      });
      continue;
    }

    if (!mid) continue;

    // --- 4. Cropland (Southern Paddy vs Northern Wheat), Taklamakan Dunes, Marshes, Suburbs ---
    if (cv === COVER.CROP) {
      putG(isSouthPaddy ? 'paddy' : 'crop', '', vary(100, 4));
    } else if (cv === COVER.WETLAND) {
      putG('marsh', '', vary(120, 4));
    } else if (cv === COVER.URBAN) {
      putG('suburb', '', vary(130, 4));
    } else if (inDesertDunes && hh(190) < 0.52) {
      putU('dune', '', vary(191, 4), (hh(192) - 0.5) * 0.3, 0.24 + (hh(193) - 0.5) * 0.22, 0.96);
    }
  }

  upright.sort((a, b) => a.z - b.z);
  ctx.save();
  for (let i = 0; i < ground.length; i++) blitSprite(ctx, ground[i].spr, ground[i].sx, ground[i].sy, ground[i].unitPx);
  for (let i = 0; i < upright.length; i++) blitSprite(ctx, upright[i].spr, upright[i].sx, upright[i].sy, upright[i].unitPx);
  ctx.restore();
}

// --- 5. Pseudo-Isometric 3D Chinese City Skylines + Beijing Capital Landmark (Tiananmen + Temple of Heaven) -------

const CITY_PAL = {
  asphalt: [68, 70, 74] as Rgb255,
  walk: [192, 186, 170] as Rgb255,
  concrete: [164, 160, 148] as Rgb255,
  lawn: [108, 144, 86] as Rgb255,
  park: [84, 138, 74] as Rgb255,
  plaza: [212, 202, 178] as Rgb255,
  walls: [[232, 224, 204], [240, 236, 226], [214, 198, 168], [220, 212, 192]] as Rgb255[],
  tileRoofs: [[76, 86, 98], [156, 62, 48], [108, 76, 56], [88, 96, 108]] as Rgb255[],
  stone: [[204, 194, 174], [184, 176, 162], [164, 96, 76], [192, 186, 178]] as Rgb255[],
  glass: [[112, 158, 192], [92, 128, 162], [142, 176, 198], [198, 172, 114], [122, 168, 176]] as Rgb255[],
  cinnabar: [184, 48, 38] as Rgb255,
  imperialGold: [228, 184, 72] as Rgb255,
  templeBlue: [36, 88, 164] as Rgb255,
  marble: [242, 238, 226] as Rgb255,
};

const ISO_AX = 0.866;
const ISO_AY = 0.5;
const isoPt = (u: number, v: number): [number, number] => [(u - v) * ISO_AX, (u + v) * ISO_AY];
const hexRhoUnit = (x: number, y: number) => Math.max(Math.abs(x), 0.5 * Math.abs(x) + 0.866 * Math.abs(y)) / 0.866;

function isoFoot(x: number, y: number, a: number, b: number): [number, number][] {
  const [ax, ay] = isoPt(a, 0);
  const [bx, by] = isoPt(0, b);
  return [
    [x - ax - bx, y - ay - by],
    [x + ax - bx, y + ay - by],
    [x + ax + bx, y + ay + by],
    [x - ax + bx, y - ay + by],
  ];
}

function drawIsoBox(
  g: CanvasRenderingContext2D,
  F: [number, number][],
  z0: number,
  h: number,
  base: Rgb255,
  px: number,
  accentCrown?: Rgb255,
  spire = false,
) {
  const up = (p: [number, number], dz: number): [number, number] => [p[0], p[1] - dz];
  const [N, E, S, W] = F.map((p) => up(p, z0));
  const [Nt, Et, St, Wt] = [N, E, S, W].map((p) => up(p, h));

  g.fillStyle = 'rgba(20,16,12,.25)';
  polyPath(g, [S, E, [E[0] + h * 0.52, E[1] + h * 0.22], [S[0] + h * 0.52, S[1] + h * 0.22]]);
  g.fill();

  polyPath(g, [W, S, St, Wt]);
  g.fillStyle = cssRgb(base);
  g.fill();

  polyPath(g, [S, E, Et, St]);
  g.fillStyle = cssRgb(shadeRgb(base, -0.35));
  g.fill();

  polyPath(g, [Nt, Et, St, Wt]);
  g.fillStyle = cssRgb(shadeRgb(base, 0.2));
  g.fill();

  if (accentCrown) {
    const bh = Math.max(px * 1.2, h * 0.07);
    polyPath(g, [Wt, St, up(St, -bh), up(Wt, -bh)]);
    g.fillStyle = cssRgb(accentCrown);
    g.fill();
    polyPath(g, [St, Et, up(Et, -bh), up(St, -bh)]);
    g.fillStyle = cssRgb(shadeRgb(accentCrown, -0.3));
    g.fill();
  }

  g.strokeStyle = 'rgba(28,22,16,.40)';
  g.lineWidth = px * 0.65;
  polyPath(g, [W, Wt, Nt, Et, E, S]);
  g.stroke();

  if (spire) {
    const cx = (Nt[0] + St[0]) * 0.5;
    const cy = (Nt[1] + St[1]) * 0.5;
    const sh = h * 0.24;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx, cy - sh);
    g.strokeStyle = 'rgba(244,242,236,.95)';
    g.lineWidth = Math.max(px, 0.015);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy - sh, Math.max(px, 0.018), 0, TAU);
    g.fillStyle = '#ffe08a';
    g.fill();
  }
}

/** Beijing Capital Landmark: Vermilion Tiananmen Gatehouse + Triple-Eave Azure Temple of Heaven */
function paintBeijingCapital(g: CanvasRenderingContext2D, px: number) {
  const q = 0.145;
  // Grand marble central axis plaza
  polyPath(g, isoFoot(0, 0.04, q * 3.1, q * 2.9));
  g.fillStyle = cssRgb(CITY_PAL.plaza);
  g.fill();

  // 1. Temple of Heaven (天坛祈年殿意向) — offset slightly SE on white circular marble altar
  const [tx, ty] = [0.22, 0.06];
  for (let tier = 0; tier < 3; tier++) {
    const rx = q * (1.02 - tier * 0.18);
    const ry = rx * 0.52;
    const yy = ty - tier * q * 0.18;
    g.fillStyle = tier === 0 ? '#dad4c4' : '#ece7da';
    g.strokeStyle = 'rgba(80,70,58,0.45)';
    g.lineWidth = px * 0.7;
    g.beginPath();
    g.ellipse(tx, yy, rx, ry, 0, 0, TAU);
    g.fill();
    g.stroke();
  }
  // Vermilion hall cylinder + triple cobalt-blue conical eaves + golden finial
  const hBase = ty - q * 0.54;
  for (let eave = 0; eave < 3; eave++) {
    const erx = q * (0.72 - eave * 0.17);
    const ey = hBase - eave * q * 0.42;
    const peakY = ey - q * (0.48 - eave * 0.05);
    // Vermilion pillar drum under eave
    g.fillStyle = cssRgb(CITY_PAL.cinnabar);
    g.fillRect(tx - erx * 0.55, ey - q * 0.18, erx * 1.1, q * 0.22);
    // Azure blue conical roof with curved upturned Chinese eaves
    const roofG = g.createLinearGradient(tx - erx, peakY, tx + erx, ey);
    roofG.addColorStop(0, '#4f8fe6');
    roofG.addColorStop(0.5, '#275eb3');
    roofG.addColorStop(1, '#163870');
    g.beginPath();
    g.moveTo(tx, peakY);
    g.quadraticCurveTo(tx - erx * 0.45, ey - q * 0.06, tx - erx, ey);
    g.ellipse(tx, ey, erx, erx * 0.36, 0, Math.PI, 0, true);
    g.quadraticCurveTo(tx + erx * 0.45, ey - q * 0.06, tx, peakY);
    g.closePath();
    g.fillStyle = roofG;
    g.fill();
    g.strokeStyle = 'rgba(232,197,116,0.75)';
    g.lineWidth = px * 0.8;
    g.stroke();
  }
  // Golden spherical finial (鎏金宝顶)
  g.beginPath();
  g.arc(tx, hBase - q * 1.32, Math.max(px * 1.3, q * 0.14), 0, TAU);
  g.fillStyle = '#f6d46b';
  g.fill();

  // 2. Tiananmen Gatehouse (天安门城楼意向) — NW of plaza, vermilion base + double golden glazed roof
  const [gx, gy] = [-0.20, -0.02];
  drawIsoBox(g, isoFoot(gx, gy, q * 1.35, q * 0.62), 0, q * 0.58, CITY_PAL.cinnabar, px);
  // Three arched portals along front face
  g.fillStyle = '#2a120d';
  for (const off of [-0.07, 0, 0.07]) {
    g.beginPath();
    g.arc(gx - 0.03 + off, gy + 0.05 + off * 0.55, q * 0.12, Math.PI, 0);
    g.fill();
  }
  // Upper vermilion pavilion + golden glazed double-eave roof
  drawIsoBox(g, isoFoot(gx, gy, q * 1.12, q * 0.48), q * 0.58, q * 0.34, CITY_PAL.cinnabar, px, CITY_PAL.imperialGold);
  const roofY = gy - q * 0.94;
  polyPath(g, [
    [gx - q * 1.35, roofY + q * 0.08],
    [gx - q * 0.85, roofY - q * 0.34],
    [gx + q * 0.85, roofY - q * 0.34],
    [gx + q * 1.35, roofY + q * 0.08],
  ]);
  const goldG = g.createLinearGradient(gx - q, roofY - q * 0.35, gx + q, roofY + q * 0.1);
  goldG.addColorStop(0, '#fae086');
  goldG.addColorStop(0.55, '#d8a63c');
  goldG.addColorStop(1, '#8c6118');
  g.fillStyle = goldG;
  g.fill();
  g.strokeStyle = 'rgba(48,28,8,0.75)';
  g.lineWidth = px * 0.9;
  g.stroke();
}

function paintCitySprite(
  g: CanvasRenderingContext2D,
  upx: number,
  tierIdx: number,
  seed: number,
  accent: Rgb255,
  isCapital: boolean,
  isHistorical: boolean,
) {
  const px = 1 / upx;
  const r = rng(seed * 7919 + tierIdx * 131 + 17);

  const extent = [0.58, 0.68, 0.80, 0.90, 0.96][tierIdx];
  const lot = [0.24, 0.21, 0.19, 0.17, 0.155][tierIdx];
  const coreCut = [0.88, 0.78, 0.60, 0.45, 0.34][tierIdx];
  const midCut = [0.52, 0.44, 0.28, 0.16, 0.08][tierIdx];
  const maxH = isCapital ? 0.34 : [0.14, 0.24, 0.44, 0.60, 0.74][tierIdx];

  g.save();
  hexClip(g, 0.97);
  const lawn = mixRgb(CITY_PAL.lawn, CITY_PAL.concrete, tierIdx * 0.08);
  const lg = g.createRadialGradient(-0.08, -0.1, 0, 0, 0, 0.97);
  lg.addColorStop(0, cssRgb(shadeRgb(lawn, 0.04)));
  lg.addColorStop(0.58, cssRgb(lawn, 0.94));
  lg.addColorStop(0.9, cssRgb(shadeRgb(lawn, -0.08), 0));
  g.fillStyle = lg;
  g.fillRect(-1, -1, 2, 2);
  g.restore();

  // Historical capitals get a subtle miniature rectangular grey-brick ancient city wall ring!
  if (isHistorical && !isCapital) {
    polyPath(g, isoFoot(0, 0, extent * 0.66, extent * 0.66));
    g.strokeStyle = 'rgba(136, 128, 114, 0.85)';
    g.lineWidth = Math.max(px * 2.2, 0.045);
    g.stroke();
    g.strokeStyle = 'rgba(54, 46, 38, 0.65)';
    g.lineWidth = Math.max(px * 0.9, 0.015);
    g.stroke();
  }

  const half = lot * 0.5;
  const bh = half * 0.8;
  const n = Math.ceil(1.05 / lot);
  const lots: { x: number; y: number; c: number; kind: string }[] = [];

  for (let u = -n; u <= n; u++) {
    for (let v = -n; v <= n; v++) {
      const [x, y] = isoPt(u * lot, v * lot);
      const rc = hexRhoUnit(x, y);
      if (rc > extent * 0.95) continue;
      if (rc > extent * 0.72 && r() < 0.28) continue;
      const c = Math.max(0, Math.min(1, 1 - rc / extent + (r() - 0.5) * 0.16));
      const reservedCap = isCapital && Math.abs(u * lot) < 0.44 && Math.abs(v * lot) < 0.36;
      const kind = reservedCap
        ? 'cap'
        : c > coreCut && r() < 0.9
          ? 'core'
          : c > midCut
            ? 'mid'
            : r() < 0.14
              ? 'park'
              : 'res';
      lots.push({ x, y, c, kind });
    }
  }

  const pad = new Path2D();
  const walks = new Path2D();
  for (const l of lots) {
    const F = isoFoot(l.x, l.y, half, half);
    F.forEach(([px2, py2], k) => (k ? pad.lineTo(px2, py2) : pad.moveTo(px2, py2)));
    pad.closePath();
    if (l.kind === 'cap') continue;
    const Fb = isoFoot(l.x, l.y, bh, bh);
    Fb.forEach(([px2, py2], k) => (k ? walks.lineTo(px2, py2) : walks.moveTo(px2, py2)));
    walks.closePath();
  }
  g.fillStyle = cssRgb(CITY_PAL.asphalt);
  g.fill(pad);
  g.fillStyle = cssRgb(CITY_PAL.walk);
  g.fill(walks);

  lots.sort((a, b) => a.y - b.y);
  let tallestIdx = -1;
  let tallestH = -1;
  const heights = lots.map((l, idx) => {
    if (l.kind === 'core') {
      const h = Math.max(0.11, maxH * (0.34 + 0.66 * Math.pow(l.c, 1.3) * (0.58 + 0.42 * r())));
      if (h > tallestH) { tallestH = h; tallestIdx = idx; }
      return h;
    }
    if (l.kind === 'mid') return 0.06 + r() * 0.08 + tierIdx * 0.014;
    return 0.036 + r() * 0.02;
  });

  let capDrawn = false;
  for (let idx = 0; idx < lots.length; idx++) {
    const l = lots[idx];
    if (isCapital && !capDrawn && l.y >= 0.05) {
      paintBeijingCapital(g, px);
      capDrawn = true;
    }
    if (l.kind === 'cap') continue;
    const h = heights[idx];
    if (l.kind === 'core') {
      const glass = r() < 0.68;
      const base = glass
        ? CITY_PAL.glass[Math.floor(r() * CITY_PAL.glass.length)]
        : CITY_PAL.stone[Math.floor(r() * CITY_PAL.stone.length)];
      const isTall = idx === tallestIdx && !isCapital;
      const a = bh * (0.65 + r() * 0.16);
      const b = bh * (0.65 + r() * 0.16);
      if (h > 0.3 && r() < 0.52) {
        const h1 = h * 0.62;
        drawIsoBox(g, isoFoot(l.x, l.y, a, b), 0, h1, base, px);
        drawIsoBox(g, isoFoot(l.x, l.y, a * 0.66, b * 0.66), h1, h - h1, shadeRgb(base, 0.06), px, isTall || r() < 0.42 ? accent : undefined, isTall);
      } else {
        drawIsoBox(g, isoFoot(l.x, l.y, a, b), 0, h, base, px, isTall || r() < 0.38 ? accent : undefined, isTall);
      }
    } else if (l.kind === 'mid') {
      const base = CITY_PAL.stone[Math.floor(r() * CITY_PAL.stone.length)];
      drawIsoBox(g, isoFoot(l.x, l.y, bh * 0.84, bh * 0.84), 0, h, base, px);
    } else if (l.kind === 'park') {
      decidTree(g, l.x, l.y, 0.10, DECID[0], px, false);
    } else {
      const wall = CITY_PAL.walls[Math.floor(r() * CITY_PAL.walls.length)];
      drawIsoBox(g, isoFoot(l.x, l.y, bh * 0.54, bh * 0.46), 0, h, wall, px);
    }
  }
  if (isCapital && !capDrawn) paintBeijingCapital(g, px);
}

const CITY_BOX: SpriteBox = { x0: -1.12, y0: -1.32, x1: 1.12, y1: 1.08 };

export function drawCityTilesOverlay(
  ctx: CanvasRenderingContext2D,
  camera: MapCamera,
  world: WorldHexData,
  topo: WorldTopology,
  dpr: number,
) {
  const { width: w, height: h, scale } = camera;

  const drawOne = (hexId: number, pop: number, stateAbbr: string, isCap: boolean, isHist: boolean, seed: number) => {
    const rPx = world.r[hexId] * scale;
    if (!cityTileVisible(pop, rPx) && !isCap) return;
    const [sx, sy] = camera.worldToScreen(world.x[hexId], world.y[hexId]);
    if (sx < -rPx * 2.5 || sx > w + rPx * 2.5 || sy < -rPx * 2.5 || sy > h + rPx * 2.5) return;

    const stRgb = topo.stateColorByAbbr.get(stateAbbr) ?? [200, 185, 130];

    if (cityIsDot(pop, rPx)) {
      const rad = isCap ? 5.6 : pop >= 10_000_000 ? 4.8 : pop >= 5_000_000 ? 3.8 : pop >= 2_000_000 ? 3.0 : 2.3;
      ctx.save();
      ctx.fillStyle = 'rgba(10,8,4,.65)';
      ctx.beginPath();
      ctx.arc(sx, sy + 0.8, rad + 1.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = isCap ? '#f5d46e' : cssRgb(stRgb);
      ctx.strokeStyle = isCap ? '#fff8d4' : '#f2e6c8';
      ctx.lineWidth = isCap ? 1.6 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const tierIdx = isCap || pop >= 12_000_000 ? 4 : pop >= 6_000_000 ? 3 : pop >= 2_500_000 ? 2 : pop >= 800_000 ? 1 : 0;
    const upx = bucketPx(rPx * dpr, 16, 144);
    const colKey = `${stRgb[0] | 0}.${stRgb[1] | 0}.${stRgb[2] | 0}`;
    const vSeed = isCap ? 110000 : seed % 24;
    const spr = getSprite(`cn_city:${tierIdx}:${vSeed}:${colKey}:${isCap ? 1 : 0}:${isHist ? 1 : 0}`, upx, CITY_BOX, (g, u) => {
      paintCitySprite(g, u, tierIdx, vSeed, stRgb as Rgb255, isCap, isHist);
    });
    blitSprite(ctx, spr, sx, sy, rPx);
  };

  for (const [hexId, city] of topo.cityByHex) {
    drawOne(hexId, city.pop, city.state_abbr, city.is_capital, city.is_historical_capital, hexId);
  }
  for (const [hexId, spill] of topo.spillByHex) {
    if (cityIsDot(spill.pop, world.r[hexId] * scale)) continue;
    drawOne(hexId, spill.pop, spill.parent.state_abbr, false, false, hexId);
  }
}
