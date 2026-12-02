/**
 * High-DPI Canvas2D Dual-Theme Overlay Renderer for 《坤舆九州志 · TERRA SINICA》
 *  - Theme 1: ink_gold       (墨青鎏金暗夜海图 — deep ink-cyan sea, turquoise coastal halo, antique gold borders)
 *  - Theme 2: celadon_scroll (千里江山·青绿宣纸舆图 — warm rice-paper celadon sea, soft ink wave lines, Song-dynasty scroll feel)
 *  - South China Sea Brass Inset Box (南海诸岛黄铜插图框 — Nine-Dash Line + Sansha/Dongsha/Xisha/Zhongsha/Nansha)
 *  - Major China Rivers + Beijing-Hangzhou Grand Canal + Lakes + optional Hu Huanyong Line
 *  - 12 Traditional Chinese Mineral Color Province Border Ribbons + PCA-angled Noto Serif SC Province Names
 *  - Bevelled Bronze/Gold Chinese City Banners (Beijing imperial gold frame + ★)
 */
import type {
  CityRecord,
  LayerToggles,
  Locale,
  MapLayersData,
  StateRecord,
  ThemeMode,
  WorldHexData,
  WorldMeta,
} from '../../types/world';
import {
  cssRgb,
  hash01,
  luminance255,
  shadeRgb,
  smoothstep,
  type Rgb255,
} from '../../features/lenses/lensConfig';
import type { MapCamera } from '../camera';
import { getWorldTopology } from '../hexTopology';
import type { BannerHitBox, OverlayHits } from '../picking';
import { HEX_DRAW_SCALE } from '../webgl/HexRenderer';
import { drawCityTilesOverlay, drawPainterlyTerrain } from '../sprites/terrainArt';
import { drawP4BaseLines, drawP4PointsAndCorridors } from './p4Layers';
import { drawP5Wonders } from './p5Wonders';

export interface OverlayRenderContext {
  camera: MapCamera;
  theme: ThemeMode;
  locale: Locale;
  meta: WorldMeta;
  world: WorldHexData;
  cities: CityRecord[];
  states: StateRecord[];
  layers: MapLayersData | null;
  toggles: LayerToggles;
  hasLens: boolean;
  selectedCity: CityRecord | null;
  selectedState: StateRecord | null;
  hoveredHexId: number;
  hoveredCorridorId: string | null;
  hoveredWonderId: string | null;
}

export type OverlayHitResult = OverlayHits;

const TAU = Math.PI * 2;
const SERIF_FONT = '"Noto Serif SC", "Songti SC", "STSong", "Fraunces", Georgia, serif';
const SANS_FONT = '"Inter", "PingFang SC", -apple-system, system-ui, sans-serif';

function drawHexOutline(ctx: CanvasRenderingContext2D, sx: number, sy: number, rPx: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    const px = sx + Math.cos(a) * rPx;
    const py = sy - Math.sin(a) * rPx;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
}

// --- Cached Seamless Ocean Wave & Paper-Fiber Mottle Patterns -----------------------------------------------------

let oceanPatterns: {
  theme: ThemeMode;
  waves: CanvasPattern | null;
  mottle: CanvasPattern | null;
} | null = null;

function getOceanPatterns(ctx: CanvasRenderingContext2D, theme: ThemeMode) {
  if (oceanPatterns && oceanPatterns.theme === theme) return oceanPatterns;
  const isInkGold = theme === 'ink_gold';

  const wSize = 128;
  const wCv = document.createElement('canvas');
  wCv.width = wSize;
  wCv.height = wSize;
  const wg = wCv.getContext('2d')!;
  wg.lineCap = 'round';
  wg.lineJoin = 'round';
  const marks = [];
  for (let k = 0; k < 15; k++) {
    marks.push({
      x: hash01(k, 41) * wSize,
      y: hash01(k, 42) * wSize,
      len: 6 + hash01(k, 43) * 9,
      a: 0.08 + hash01(k, 44) * 0.09,
      kind: hash01(k, 45) < 0.35 ? 2 : hash01(k, 45) < 0.7 ? 1 : 0,
    });
  }
  const crest = (x: number, y: number, len: number) => {
    wg.moveTo(x - len, y + len * 0.12);
    wg.quadraticCurveTo(x, y - len * 0.38, x + len, y + len * 0.12);
  };
  const hump = (x: number, y: number, len: number) => {
    wg.moveTo(x - len, y);
    wg.quadraticCurveTo(x - len / 2, y - len * 0.36, x, y);
    wg.quadraticCurveTo(x + len / 2, y - len * 0.36, x + len, y);
  };
  for (const pass of [0, 1]) {
    for (const m of marks) {
      wg.beginPath();
      for (const ox of [-wSize, 0, wSize]) {
        for (const oy of [-wSize, 0, wSize]) {
          const x = m.x + ox;
          const y = m.y + oy + (pass ? 0 : 1.1);
          if (m.kind === 1) hump(x, y, m.len * 0.75);
          else crest(x, y, m.len * 0.6);
          if (m.kind === 2) crest(x + m.len * 0.35, y + m.len * 0.55, m.len * 0.42);
        }
      }
      wg.strokeStyle = isInkGold
        ? pass
          ? `rgba(188,228,248,${m.a})`
          : `rgba(4,22,40,${m.a * 0.9})`
        : pass
          ? `rgba(255,252,244,${m.a * 1.15})`
          : `rgba(74,104,102,${m.a * 0.85})`;
      wg.lineWidth = pass ? 0.95 : 1.15;
      wg.stroke();
    }
  }

  const mSize = 211;
  const mCv = document.createElement('canvas');
  mCv.width = mSize;
  mCv.height = mSize;
  const mg = mCv.getContext('2d')!;
  for (let k = 0; k < 14; k++) {
    const x = hash01(k, 71) * mSize;
    const y = hash01(k, 72) * mSize;
    const r = 28 + hash01(k, 73) * 48;
    const light = hash01(k, 74) < 0.5;
    const a = isInkGold ? 0.03 + hash01(k, 75) * 0.035 : 0.035 + hash01(k, 75) * 0.035;
    for (const ox of [-mSize, 0, mSize]) {
      for (const oy of [-mSize, 0, mSize]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx + r < 0 || cy + r < 0 || cx - r > mSize || cy - r > mSize) continue;
        const gr = mg.createRadialGradient(cx, cy, 0, cx, cy, r);
        if (isInkGold) {
          gr.addColorStop(0, light ? `rgba(116,188,226,${a})` : `rgba(0,12,28,${a * 1.35})`);
          gr.addColorStop(1, light ? 'rgba(116,188,226,0)' : 'rgba(0,12,28,0)');
        } else {
          // Aged silk / xuan paper subtle organic clouds
          gr.addColorStop(0, light ? `rgba(248,242,226,${a * 1.3})` : `rgba(146,166,158,${a})`);
          gr.addColorStop(1, light ? 'rgba(248,242,226,0)' : 'rgba(146,166,158,0)');
        }
        mg.fillStyle = gr;
        mg.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
    }
  }

  oceanPatterns = {
    theme,
    waves: ctx.createPattern(wCv, 'repeat'),
    mottle: ctx.createPattern(mCv, 'repeat'),
  };
  return oceanPatterns;
}

// --- Backdrop Sea, Neighbor Fog-of-War & Coastal Shelf Renderer ---------------------------------------------------

export function renderBackdropSea(
  ctx: CanvasRenderingContext2D,
  camera: MapCamera,
  meta: WorldMeta,
  layers: MapLayersData | null,
  theme: ThemeMode,
  locale: Locale,
  showInsetFrame: boolean,
) {
  const { width: w, height: h, scale } = camera;
  const isInkGold = theme === 'ink_gold';

  // 1. Ocean Gradient: Ink-Gold Deep Sea (#0c243c -> #1a4366) vs Celadon Xuan Scroll (#E6E2D3 -> #C8D6D2)
  const grad = ctx.createRadialGradient(w * 0.48, h * 0.46, 60, w * 0.5, h * 0.5, Math.max(w, h) * 0.86);
  if (isInkGold) {
    grad.addColorStop(0, '#1a4366');
    grad.addColorStop(0.55, '#12314e');
    grad.addColorStop(1, '#0c243c');
  } else {
    grad.addColorStop(0, '#E9E4D4');
    grad.addColorStop(0.55, '#D7DFD7');
    grad.addColorStop(1, '#C3D3CE');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const pats = getOceanPatterns(ctx, theme);
  const [ox, oy] = camera.worldToScreen(0, 0);
  const patMat = new DOMMatrix([1, 0, 0, 1, ox, oy]);
  if (pats.mottle) {
    pats.mottle.setTransform(patMat);
    ctx.fillStyle = pats.mottle;
    ctx.fillRect(0, 0, w, h);
  }
  if (pats.waves) {
    pats.waves.setTransform(patMat);
    ctx.globalAlpha = scale * 25 < 6 ? 0.58 : scale * 25 < 10 ? 0.78 : 1;
    ctx.fillStyle = pats.waves;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  // 2. Darkened Fog-of-War Neighboring Land (clipped to DataV boundaries)
  if (layers?.neighbor_land) {
    ctx.fillStyle = isInkGold ? 'rgba(46, 62, 62, 0.78)' : 'rgba(186, 188, 174, 0.46)';
    ctx.strokeStyle = isInkGold ? 'rgba(130, 176, 198, 0.25)' : 'rgba(98, 114, 108, 0.30)';
    ctx.lineWidth = 1.0;
    for (const poly of layers.neighbor_land) {
      ctx.beginPath();
      poly.forEach(([px, py], i) => {
        const [sx, sy] = camera.worldToScreen(px, py);
        i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // 3. Coastal Shallow Sea Halo (3-layer turquoise glow in Ink-Gold; celadon jade watercolor edge in Celadon Scroll)
  if (layers?.state_borders) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = new Path2D();
    for (const sb of layers.state_borders) {
      sb.pts.forEach(([px, py], i) => {
        const [sx, sy] = camera.worldToScreen(px, py);
        i === 0 ? path.moveTo(sx, sy) : path.lineTo(sx, sy);
      });
    }
    if (isInkGold) {
      ctx.strokeStyle = 'rgba(38, 132, 182, 0.42)';
      ctx.lineWidth = Math.max(22, scale * 92);
      ctx.stroke(path);
      ctx.strokeStyle = 'rgba(76, 180, 220, 0.36)';
      ctx.lineWidth = Math.max(10, scale * 42);
      ctx.stroke(path);
      ctx.strokeStyle = 'rgba(214, 242, 250, 0.30)';
      ctx.lineWidth = Math.max(2.6, scale * 10);
      ctx.stroke(path);
    } else {
      ctx.strokeStyle = 'rgba(136, 182, 172, 0.36)';
      ctx.lineWidth = Math.max(16, scale * 68);
      ctx.stroke(path);
      ctx.strokeStyle = 'rgba(164, 202, 192, 0.34)';
      ctx.lineWidth = Math.max(6, scale * 26);
      ctx.stroke(path);
    }
    ctx.restore();
  }

  ctx.restore();
  if (showInsetFrame) renderSouthChinaSeaInset(ctx, camera, meta, layers, theme, locale);
}

// --- South China Sea Brass Cartographic Inset Box (南海诸岛黄铜插图框) ---------------------------------------------

function renderSouthChinaSeaInset(
  ctx: CanvasRenderingContext2D,
  camera: MapCamera,
  meta: WorldMeta,
  layers: MapLayersData | null,
  theme: ThemeMode,
  locale: Locale,
) {
  const ins = meta.insets?.SCS;
  if (!ins) return;
  const [bx0, by0, bx1, by1] = ins.box;
  const [sx0, sy1] = camera.worldToScreen(bx0, by0);
  const [sx1, sy0] = camera.worldToScreen(bx1, by1);
  const bw = sx1 - sx0;
  const bh = sy1 - sy0;
  if (bw < 36 || bh < 48) return;

  const isInkGold = theme === 'ink_gold';

  ctx.save();
  // Drop shadow & frame interior
  ctx.shadowColor = isInkGold ? 'rgba(0,0,0,0.48)' : 'rgba(36,30,20,0.18)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = isInkGold ? 'rgba(11, 34, 58, 0.92)' : 'rgba(226, 232, 224, 0.90)';
  ctx.beginPath();
  ctx.roundRect(sx0, sy0, bw, bh, 7);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Clip interior contents inside the brass box
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx0 + 2, sy0 + 2, bw - 4, bh - 4, 5);
  ctx.clip();

  // Subtle sea gradient inside inset
  const ig = ctx.createRadialGradient(sx0 + bw * 0.5, sy0 + bh * 0.45, 10, sx0 + bw * 0.5, sy0 + bh * 0.5, bh * 0.7);
  if (isInkGold) {
    ig.addColorStop(0, '#194266');
    ig.addColorStop(1, '#0b223a');
  } else {
    ig.addColorStop(0, '#E4E2D3');
    ig.addColorStop(1, '#C4D5D0');
  }
  ctx.fillStyle = ig;
  ctx.fillRect(sx0, sy0, bw, bh);

  // Subtle graticule lines inside inset
  ctx.strokeStyle = isInkGold ? 'rgba(201,162,82,0.12)' : 'rgba(120,104,70,0.16)';
  ctx.lineWidth = 0.7;
  for (let k = 1; k < 4; k++) {
    const gx = sx0 + (bw * k) / 4;
    ctx.beginPath(); ctx.moveTo(gx, sy0); ctx.lineTo(gx, sy1); ctx.stroke();
  }
  for (let k = 1; k < 5; k++) {
    const gy = sy0 + (bh * k) / 5;
    ctx.beginPath(); ctx.moveTo(sx0, gy); ctx.lineTo(sx1, gy); ctx.stroke();
  }

  // Reference coastlines (Hainan, Guangdong, Guangxi, Taiwan) inside SCS inset
  if (layers?.scs_coast) {
    ctx.fillStyle = isInkGold ? 'rgba(92, 128, 96, 0.78)' : 'rgba(136, 168, 124, 0.78)';
    ctx.strokeStyle = isInkGold ? 'rgba(232, 202, 126, 0.65)' : 'rgba(84, 72, 46, 0.60)';
    ctx.lineWidth = 0.9;
    for (const poly of layers.scs_coast) {
      ctx.beginPath();
      poly.forEach(([px, py], i) => {
        const [sx, sy] = camera.worldToScreen(px, py);
        i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Small islets inside SCS
  if (layers?.scs_islands) {
    ctx.fillStyle = isInkGold ? '#d6c492' : '#7a8a5e';
    for (const [px, py] of layers.scs_islands) {
      const [sx, sy] = camera.worldToScreen(px, py);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, Math.min(2.4, bw * 0.011)), 0, TAU);
      ctx.fill();
    }
  }

  // Maritime dashes (DataV feature '100000_JD')
  if (layers?.scs_nine_dash && layers.scs_nine_dash.length > 0) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer warm halo
    ctx.strokeStyle = isInkGold ? 'rgba(12, 22, 34, 0.75)' : 'rgba(248, 244, 232, 0.85)';
    ctx.lineWidth = Math.max(3.6, Math.min(5.2, bw * 0.028));
    for (const seg of layers.scs_nine_dash) {
      ctx.beginPath();
      seg.forEach(([px, py], i) => {
        const [sx, sy] = camera.worldToScreen(px, py);
        i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }
    // Crisp traditional crimson-gold dashes
    ctx.strokeStyle = isInkGold ? '#E67A62' : '#B83D32';
    ctx.lineWidth = Math.max(1.9, Math.min(3.0, bw * 0.016));
    for (const seg of layers.scs_nine_dash) {
      ctx.beginPath();
      seg.forEach(([px, py], i) => {
        const [sx, sy] = camera.worldToScreen(px, py);
        i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }
  }

  ctx.restore();

  // Double Brass Outer & Inner Cartographic Frame
  ctx.strokeStyle = isInkGold ? '#C9A252' : '#9A7638';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(sx0, sy0, bw, bh, 7);
  ctx.stroke();

  ctx.strokeStyle = isInkGold ? 'rgba(232,197,116,0.34)' : 'rgba(154,118,56,0.38)';
  ctx.lineWidth = 0.85;
  ctx.strokeRect(sx0 + 3.5, sy0 + 3.5, bw - 7, bh - 7);

  // Brass Title Plaque at top-left of inset box
  const title = locale === 'en' ? 'SOUTH CHINA SEA (0.48×)' : '南海诸岛 (0.48×)';
  const shortTitle = locale === 'en' ? 'SOUTH CHINA SEA' : '南海诸岛';
  const label = bw >= 165 ? title : shortTitle;
  ctx.font = `700 9.5px ${SERIF_FONT}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = isInkGold ? '#101B27' : '#F6F1E5';
  ctx.strokeStyle = isInkGold ? '#C9A252' : '#9A7638';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(sx0 + 8, sy0 - 9, tw + 14, 17, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isInkGold ? '#E8C574' : '#6B4E1F';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, sx0 + 15, sy0 - 0.5);

  ctx.restore();
}

function drawIslandLabels(ctx: CanvasRenderingContext2D, rc: OverlayRenderContext) {
  const { camera, meta, locale, theme } = rc;
  const isInkGold = theme === 'ink_gold';
  const ins = meta.insets?.SCS;
  if (!ins) return;
  const bw = (ins.box[2] - ins.box[0]) * camera.scale;
  ctx.save();
  // Archipelago & Sansha labels inside SCS inset
  if (ins.anchors && bw >= 86) {
    const fs = Math.max(8, Math.min(11, bw * 0.062));
    ctx.textBaseline = 'middle';
    for (const a of ins.anchors) {
      const [ax, ay] = camera.worldToScreen(a.x, a.y);
      const isCity = a.kind === 'city';
      ctx.beginPath();
      ctx.arc(ax, ay, isCity ? 3.0 : 1.8, 0, TAU);
      ctx.fillStyle = isCity ? '#f5d46e' : isInkGold ? '#e8c574' : '#9a5830';
      ctx.fill();
      if (isCity) {
        ctx.strokeStyle = '#1b140c';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (bw >= 108 || isCity || a.id === 'nansha' || a.id === 'xisha') {
        const txt = locale === 'en' ? a.name_en : a.name_zh;
        ctx.font = `${isCity ? '700' : '600'} ${fs.toFixed(1)}px ${SERIF_FONT}`;
        const alignRight = a.id === 'huangyan' || a.id === 'dongsha' || a.id === 'xisha';
        ctx.textAlign = alignRight ? 'right' : 'left';
        const dx = alignRight ? -5 : 5;
        const dy = a.id === 'zhongsha' ? 9 : a.id === 'huangyan' ? -7 : a.id === 'xisha' ? -5 : 0;
        ctx.strokeStyle = isInkGold ? 'rgba(8,18,30,0.85)' : 'rgba(248,244,234,0.88)';
        ctx.lineWidth = 2.4;
        ctx.strokeText(txt, ax + dx, ay + dy);
        ctx.fillStyle = isCity ? (isInkGold ? '#fce390' : '#8a3222') : isInkGold ? '#e6dcc4' : '#2e3a38';
        ctx.fillText(txt, ax + dx, ay + dy);
      }
    }
  }
  ctx.restore();
}

// --- Main Foreground Map Overlay Renderer -------------------------------------------------------------------------

export function renderMapOverlay(ctx: CanvasRenderingContext2D, rc: OverlayRenderContext): OverlayHitResult {
  const {
    camera,
    theme,
    locale,
    meta,
    world,
    cities,
    states,
    layers,
    toggles,
    hasLens,
    selectedCity,
    selectedState,
    hoveredHexId,
    hoveredCorridorId,
    hoveredWonderId,
  } = rc;
  const { width: w, height: h, scale } = camera;
  const isInkGold = theme === 'ink_gold';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const Rpx = 25 * scale;
  const topo = getWorldTopology(world, states, cities);

  ctx.clearRect(0, 0, w, h);
  const banners: BannerHitBox[] = [];
  const hits: OverlayHits = { banners, wonders: [], airports: [], ports: [], corridors: [], mines: [] };

  const drawPolylineList = (lines: [number, number][][], stroke: string, lw: number, dash?: number[]) => {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (ln.length < 2) continue;
      for (let j = 0; j < ln.length; j++) {
        const [sx, sy] = camera.worldToScreen(ln[j][0], ln[j][1]);
        j === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  // Z-40: Hand-Painted Chinese Landforms (Snow Peaks, Karst Cones, Loess/Danxia Mesas, Forests, Paddies, Dunes)
  if (!hasLens && toggles.terrainArt) {
    drawPainterlyTerrain(ctx, camera, world, topo, dpr, theme);
  }

  if (layers) {
    // Z-48: Major Lakes & Rivers (Yangtze, Yellow, Pearl, Heilongjiang, Yarlung Tsangpo, Grand Canal)
    if (toggles.rivers) {
      ctx.save();
      const lakePath = new Path2D();
      for (const lk of layers.lakes) {
        lk.pts.forEach(([x, y], i) => {
          const [sx, sy] = camera.worldToScreen(x, y);
          i === 0 ? lakePath.moveTo(sx, sy) : lakePath.lineTo(sx, sy);
        });
        lakePath.closePath();
      }
      ctx.fillStyle = isInkGold ? '#3c8ec6' : '#7BB2BC';
      ctx.fill(lakePath);
      ctx.strokeStyle = isInkGold ? 'rgba(186, 232, 250, 0.52)' : 'rgba(64, 108, 114, 0.58)';
      ctx.lineWidth = 1.0;
      ctx.stroke(lakePath);
      ctx.restore();

      const rivW = Math.max(1.1, Math.min(3.0, scale * 3.6));
      drawPolylineList(layers.rivers, isInkGold ? 'rgba(12, 34, 54, 0.50)' : 'rgba(42, 78, 86, 0.28)', rivW + 1.2);
      drawPolylineList(layers.rivers, isInkGold ? '#459ad4' : '#4d93a8', rivW);
      if (Rpx >= 12) {
        drawPolylineList(layers.rivers, isInkGold ? 'rgba(196, 236, 255, 0.38)' : 'rgba(244, 252, 252, 0.42)', Math.max(0.55, rivW * 0.30));
      }

      // Beijing–Hangzhou Grand Canal (京杭大运河 — jade-teal dashed highlight)
      if (layers.grand_canal && layers.grand_canal.length >= 2) {
        drawPolylineList([layers.grand_canal], isInkGold ? 'rgba(12,32,48,0.65)' : 'rgba(246,241,229,0.75)', rivW + 1.4);
        drawPolylineList([layers.grand_canal], isInkGold ? '#56c7be' : '#2f8a88', rivW * 0.92, [5, 3]);
      }
    }

    // Z-52: P4 OSM High-Speed Rail Line Skeleton
    drawP4BaseLines({ ctx, camera, theme, locale, layers, toggles, hoveredCorridorId, hits });

    // Z-50: 12 Traditional Chinese Mineral Color Inner Province Border Ribbons + Crisp Boundaries
    if (toggles.borders) {
      ctx.save();
      const bandAlpha = hasLens ? 0.42 : isInkGold ? 0.62 : 0.46;
      for (const [sf, arr] of topo.stateBands) {
        const rgb = topo.stateColorByFips.get(sf);
        if (!rgb) continue;
        ctx.beginPath();
        for (let k = 0; k < arr.length; k += 8) {
          const [x0, y0] = camera.worldToScreen(arr[k], arr[k + 1]);
          const [x1, y1] = camera.worldToScreen(arr[k + 2], arr[k + 3]);
          const [x2, y2] = camera.worldToScreen(arr[k + 4], arr[k + 5]);
          const [x3, y3] = camera.worldToScreen(arr[k + 6], arr[k + 7]);
          if (Math.max(x0, x1, x2, x3) < -20 || Math.min(x0, x1, x2, x3) > w + 20 || Math.max(y0, y1, y2, y3) < -20 || Math.min(y0, y1, y2, y3) > h + 20) continue;
          ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
        }
        ctx.fillStyle = cssRgb(rgb, bandAlpha);
        ctx.fill();
      }

      // Province divider hairlines
      ctx.beginPath();
      const se = topo.stateEdgeLines;
      for (let k = 0; k < se.length; k += 4) {
        const [x0, y0] = camera.worldToScreen(se[k], se[k + 1]);
        const [x1, y1] = camera.worldToScreen(se[k + 2], se[k + 3]);
        if (Math.max(x0, x1) < -10 || Math.min(x0, x1) > w + 10 || Math.max(y0, y1) < -10 || Math.min(y0, y1) > h + 10) continue;
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.strokeStyle = isInkGold ? 'rgba(15,10,5,0.58)' : 'rgba(42,38,28,0.46)';
      ctx.lineWidth = Math.max(0.85, Math.min(2.0, Rpx * 0.085));
      ctx.lineCap = 'round';
      ctx.stroke();

      // National border & coastline luminous antique gold line
      ctx.beginPath();
      const oe = topo.outerEdgeLines;
      for (let k = 0; k < oe.length; k += 4) {
        const [x0, y0] = camera.worldToScreen(oe[k], oe[k + 1]);
        const [x1, y1] = camera.worldToScreen(oe[k + 2], oe[k + 3]);
        if (Math.max(x0, x1) < -10 || Math.min(x0, x1) > w + 10 || Math.max(y0, y1) < -10 || Math.min(y0, y1) > h + 10) continue;
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.strokeStyle = isInkGold ? 'rgba(252,226,154,0.72)' : 'rgba(98,74,36,0.62)';
      ctx.lineWidth = Math.max(1.1, Math.min(2.5, Rpx * 0.095));
      ctx.stroke();
      ctx.restore();
    }

    // Z-58: Optional Hu Huanyong Line (黑河 — 腾冲 人口地理分界线)
    if (toggles.huLine && layers.hu_line && layers.hu_line.length === 2) {
      const [ax, ay] = camera.worldToScreen(layers.hu_line[0][0], layers.hu_line[0][1]);
      const [bx, by] = camera.worldToScreen(layers.hu_line[1][0], layers.hu_line[1][1]);
      ctx.save();
      ctx.strokeStyle = isInkGold ? 'rgba(12,16,24,0.72)' : 'rgba(248,244,232,0.85)';
      ctx.lineWidth = 4.4;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();

      ctx.strokeStyle = isInkGold ? '#F4C95D' : '#C24132';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.setLineDash([]);

      for (const [px, py, lblZh, lblEn] of [[ax, ay, '黑河', 'Heihe'], [bx, by, '腾冲', 'Tengchong']] as [number, number, string, string][]) {
        ctx.fillStyle = isInkGold ? '#F4C95D' : '#C24132';
        ctx.strokeStyle = '#141414';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px, py, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.font = `700 11px ${SERIF_FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = isInkGold ? 'rgba(10,16,24,0.9)' : 'rgba(248,244,234,0.92)';
        ctx.lineWidth = 3;
        ctx.strokeText(locale === 'en' ? lblEn : lblZh, px + 8, py);
        ctx.fillStyle = isInkGold ? '#FCE59B' : '#8A281D';
        ctx.fillText(locale === 'en' ? lblEn : lblZh, px + 8, py);
      }

      // Midpoint label
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const ang = Math.atan2(by - ay, bx - ax);
      ctx.translate(mx, my);
      ctx.rotate(ang > Math.PI / 2 || ang < -Math.PI / 2 ? ang + Math.PI : ang);
      const midLbl = locale === 'en' ? 'HU HUANYONG LINE (94% POP EAST)' : '胡焕庸线（东侧 94% 人口 · 西侧 6%）';
      ctx.font = `700 10.5px ${SERIF_FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = isInkGold ? 'rgba(10,16,24,0.92)' : 'rgba(248,244,234,0.94)';
      ctx.lineWidth = 3.2;
      ctx.strokeText(midLbl, 0, -10);
      ctx.fillStyle = isInkGold ? '#FCE59B' : '#962B1E';
      ctx.fillText(midLbl, 0, -10);
      ctx.restore();
    }

    // Z-60: WRI 电厂点位（面积 ∝ 装机，颜色按主燃料）。大厂后画，避免被小厂遮住
    if (toggles.powerPlants && layers.power_plants) {
      const pp = layers.power_plants;
      const order = pp.pts.map((_, i) => i).sort((a, b) => pp.pts[a][2] - pp.pts[b][2]);
      const k = Math.max(0.35, Math.min(1.6, Rpx / 18));
      ctx.save();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = isInkGold ? 'rgba(10,14,20,0.85)' : 'rgba(250,246,236,0.9)';
      for (const i of order) {
        const [px, py, mw, fi] = pp.pts[i];
        const [sx, sy] = camera.worldToScreen(px, py);
        if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
        const r = Math.max(1.4, Math.sqrt(Math.max(mw, 1)) * 0.11 * k);
        ctx.fillStyle = pp.fuels[fi]?.color ?? '#999';
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Z-60: 3D Chinese City Skylines + Beijing Tiananmen/Temple of Heaven Landmark
    if (toggles.terrainArt) {
      drawCityTilesOverlay(ctx, camera, world, topo, dpr);
    }

    // Z-62..Z-88: P4 MRDS Mines, MOT 2025 Ports, CAAC 2025 Airports, 48 Hoverable Multimodal Corridors & Provincial Resource Badges
    drawP4PointsAndCorridors({ ctx, camera, theme, locale, layers, toggles, hoveredCorridorId, hits });

    // Z-90: Antique Noto Serif SC Province Names (wide letter spacing + subtle PCA tilt)
    if (toggles.borders && Rpx <= 24) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      const spaced = typeof (ctx as unknown as { letterSpacing?: string }).letterSpacing === 'string';
      const orderedLbls = [...topo.stateLabels].sort((a, b) => b.sizeKm - a.sizeKm);
      const placedLbls: [number, number, number, number][] = [];

      for (const lbl of orderedLbls) {
        const text = locale === 'en' ? lbl.textEn : lbl.textZh;
        let px = Math.min(lbl.sizeKm * scale * (locale === 'en' ? 0.55 : 0.92), locale === 'en' ? 44 : 74);
        let a = smoothstep(8.5, 13.5, px) * (1 - smoothstep(14, 24, Rpx));
        if (a < 0.03) continue;
        const [sx, sy] = camera.worldToScreen(lbl.x, lbl.y);
        if (sx < -300 || sx > w + 300 || sy < -120 || sy > h + 120) continue;

        const spacing = locale === 'en' ? 0.16 : 0.36;
        const tw = px * (text.length * (locale === 'en' ? 0.7 : 1.05) + spacing * Math.max(0, text.length - 1));
        const th = px * 0.9;
        const c = Math.abs(Math.cos(lbl.angle));
        const sn = Math.abs(Math.sin(lbl.angle));
        const bw = (tw * c + th * sn) * 0.5;
        const bh = (tw * sn + th * c) * 0.5;
        const box: [number, number, number, number] = [sx - bw, sy - bh, sx + bw, sy + bh];
        if (placedLbls.some((p) => box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3])) continue;
        placedLbls.push(box);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(lbl.angle);
        ctx.font = `700 ${px.toFixed(1)}px ${SERIF_FONT}`;
        ctx.lineWidth = Math.max(2.0, px * 0.11);
        ctx.strokeStyle = isInkGold
          ? `rgba(16,14,10,${0.62 * a})`
          : `rgba(248,244,232,${0.86 * a})`;
        ctx.fillStyle = isInkGold
          ? `rgba(255,246,222,${0.82 * a})`
          : `rgba(34,42,38,${0.76 * a})`;
        const gap = px * spacing;
        if (spaced) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${gap.toFixed(1)}px`;
          ctx.strokeText(text, gap * 0.5, 0);
          ctx.fillText(text, gap * 0.5, 0);
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
        } else {
          ctx.strokeText(text, 0, 0);
          ctx.fillText(text, 0, 0);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // Z-92: Selected City or Province Golden Territory Glow
  if (selectedCity) {
    ctx.save();
    ctx.strokeStyle = isInkGold ? '#F2C96B' : '#9A6820';
    ctx.lineWidth = Math.max(1.5, scale * 2.2);
    for (const hid of selectedCity.hex_ids) {
      const [sx, sy] = camera.worldToScreen(world.x[hid], world.y[hid]);
      drawHexOutline(ctx, sx, sy, world.r[hid] * scale * HEX_DRAW_SCALE);
      ctx.stroke();
    }
    ctx.restore();
  } else if (selectedState) {
    ctx.save();
    ctx.strokeStyle = isInkGold ? 'rgba(242, 201, 107, 0.72)' : 'rgba(154, 104, 32, 0.72)';
    ctx.lineWidth = Math.max(1.2, scale * 1.8);
    const arr = topo.stateBands.get(selectedState.fips);
    if (arr) {
      ctx.beginPath();
      for (let k = 0; k < arr.length; k += 8) {
        const [x0, y0] = camera.worldToScreen(arr[k], arr[k + 1]);
        const [x1, y1] = camera.worldToScreen(arr[k + 2], arr[k + 3]);
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Z-94: Hovered Hex Crisp Highlight Ring
  if (hoveredHexId >= 0 && hoveredHexId < world.n) {
    const [sx, sy] = camera.worldToScreen(world.x[hoveredHexId], world.y[hoveredHexId]);
    const lw = Math.max(1.5, Math.min(2.4, scale * 2.2));
    const rPx = world.r[hoveredHexId] * scale * HEX_DRAW_SCALE;
    ctx.save();
    ctx.strokeStyle = isInkGold ? 'rgba(255, 240, 200, 0.94)' : '#1E2824';
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    drawHexOutline(ctx, sx, sy, rPx);
    ctx.stroke();
    ctx.restore();
  }

  if (toggles.borders && scale >= 0.24) {
    ctx.save();
    ctx.font = `600 11px ${SERIF_FONT}`;
    ctx.fillStyle = isInkGold ? '#e8dcc0' : '#363b33';
    ctx.strokeStyle = isInkGold ? '#18252a' : '#f2eedc';
    ctx.lineWidth = 3;
    for (const anchor of meta.island_anchors ?? []) {
      const [x, y] = camera.worldToScreen(anchor.x, anchor.y);
      const label = locale === 'en' ? anchor.name_en : anchor.name_zh;
      ctx.strokeText(label, x + 5, y);
      ctx.fillText(label, x + 5, y);
    }
    ctx.restore();
  }

  // Z-96: South China Sea Brass Cartographic Inset Box (rendered above base ocean/hexes cleanly in bottom-right!)
  if (toggles.scsInset) {
    drawIslandLabels(ctx, rc);
  }

  // Z-98: 60 Custom-Motif Chinese Wonders Medallions (P5)
  if (toggles.wonders && layers?.wonders) {
    drawP5Wonders(ctx, camera, layers.wonders, theme, locale, hasLens, hoveredWonderId, hits);
  }

  // Z-100: Bevelled Bronze/Gold Chinese City Banners (Beijing with ★ & Imperial Gold Frame!)
  if (toggles.banners) {
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const overlaps = (x0: number, y0: number, x1: number, y1: number) =>
      placed.some((b) => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0);

    // Priority list: Selected city -> Beijing -> Provincial Capitals & Megacities -> Remaining prefecture cities
    const prioritized = [...cities].sort((a, b) => {
      const score = (c: CityRecord) =>
        (selectedCity?.id === c.id ? 1e12 : 0) +
        (c.is_capital ? 5e11 : 0) +
        (c.is_prov_capital ? 4e7 : 0) +
        (c.id === '810000' || c.id === '710100' || c.id === '440300' ? 3.5e7 : 0) +
        c.pop;
      return score(b) - score(a);
    });

    const maxCities = scale < 0.24 ? 38 : scale < 0.42 ? 95 : scale < 0.78 ? 220 : prioritized.length;
    const fullLayout = Rpx >= 12;

    for (let i = 0; i < Math.min(maxCities, prioritized.length); i++) {
      const c = prioritized[i];
      const isSel = selectedCity?.id === c.id;
      const [sx, sy0] = camera.worldToScreen(c.x, c.y);
      if (sx < -120 || sx > w + 120 || sy0 < -50 || sy0 > h + 50) continue;

      const sy = Rpx >= 14 ? sy0 - Math.min(34, Rpx * 0.68) : sy0;
      const popLabel =
        locale === 'en'
          ? c.pop >= 1e6 ? `${(c.pop / 1e6).toFixed(c.pop >= 1e7 ? 0 : 1)}M` : `${Math.round(c.pop / 1e3)}K`
          : c.pop >= 1e7 ? `${(c.pop / 1e7).toFixed(1)}千万` : `${Math.round(c.pop / 1e4)}万`;
      const cityName = locale === 'en' ? c.name_en.toUpperCase() : c.short_name;
      const label = (c.is_capital ? '★ ' : '') + cityName;

      ctx.font = fullLayout ? `700 11px ${SERIF_FONT}` : `700 9.8px ${SERIF_FONT}`;
      const tw = ctx.measureText(label).width;
      const capW = fullLayout ? 38 : 32;
      const bh = fullLayout ? 22 : 19;
      const bw = Math.round(capW + tw + 18);
      const x0 = Math.round(sx - bw * 0.5);
      const y0 = Math.round(sy - bh * 0.5);
      const x1 = x0 + bw;
      const y1 = y0 + bh;

      if (!isSel && !c.is_capital && overlaps(x0 - 6, y0 - 5, x1 + 6, y1 + 5)) continue;
      placed.push({ x0, y0, x1, y1 });
      banners.push({ city: c, x0, y0, x1, y1 });

      const stRgb: Rgb255 = topo.stateColorByAbbr.get(c.state_abbr) ?? [62, 153, 101];
      const darkCapTxt = luminance255(stRgb) > 0.38;

      ctx.save();
      ctx.fillStyle = isInkGold ? 'rgba(0,0,0,0.52)' : 'rgba(28,24,16,0.28)';
      ctx.beginPath();
      ctx.roundRect(x0 + 1, y0 + 2, bw, bh, 5);
      ctx.fill();

      // Bevelled gold / bronze frame
      const rimG = ctx.createLinearGradient(0, y0, 0, y0 + bh);
      if (isSel || c.is_capital) {
        rimG.addColorStop(0, '#fff4c4');
        rimG.addColorStop(0.5, '#e6bd55');
        rimG.addColorStop(1, '#8d6418');
      } else {
        rimG.addColorStop(0, '#ecd08a');
        rimG.addColorStop(0.5, '#a8833f');
        rimG.addColorStop(1, '#4f3a1b');
      }
      ctx.fillStyle = rimG;
      ctx.beginPath();
      ctx.roundRect(x0, y0, bw, bh, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,14,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const b = 1.5;
      const wellG = ctx.createLinearGradient(0, y0 + b, 0, y0 + bh - b);
      if (isInkGold || c.is_capital) {
        wellG.addColorStop(0, '#221c15');
        wellG.addColorStop(1, '#12100d');
      } else {
        wellG.addColorStop(0, '#f9f5ea');
        wellG.addColorStop(1, '#eae1cd');
      }
      ctx.fillStyle = wellG;
      ctx.beginPath();
      ctx.roundRect(x0 + b, y0 + b, bw - b * 2, bh - b * 2, 3.6);
      ctx.fill();

      // Left Province-Mineral-Color Population Cap
      const capG = ctx.createLinearGradient(0, y0 + b, 0, y0 + bh - b);
      capG.addColorStop(0, cssRgb(shadeRgb(stRgb, 0.22)));
      capG.addColorStop(0.55, cssRgb(stRgb));
      capG.addColorStop(1, cssRgb(shadeRgb(stRgb, -0.32)));
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.roundRect(x0 + b, y0 + b, capW, bh - b * 2, [3.6, 2, 2, 3.6]);
      ctx.fill();

      ctx.fillStyle = darkCapTxt ? '#17110a' : '#fff8e6';
      ctx.font = fullLayout ? `700 8.8px ${SANS_FONT}` : `700 8px ${SANS_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(popLabel, x0 + b + capW * 0.5, y0 + bh * 0.5 + 0.4);

      ctx.font = fullLayout ? `700 11px ${SERIF_FONT}` : `700 9.8px ${SERIF_FONT}`;
      ctx.textAlign = 'left';
      if (isInkGold || c.is_capital) {
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillText(label, x0 + capW + 7, y0 + bh * 0.5 + 1.3);
        ctx.fillStyle = c.is_capital ? '#f6d876' : '#f8f0dc';
      } else {
        ctx.fillStyle = '#242019';
      }
      ctx.fillText(label, x0 + capW + 7, y0 + bh * 0.5 + 0.3);

      ctx.restore();
    }
  }

  return hits;
}
