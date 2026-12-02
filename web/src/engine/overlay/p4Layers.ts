/**
 * [INPUT]: 依赖 types/world 的 P4 图层数据、camera 的投影换算与 picking 的命中结构
 * [OUTPUT]: 对外提供 drawP4Layers()（高铁线、矿产点位、港口、机场、48 条多模国家大动脉弧线与省资源徽章）
 * [POS]: OverlayRenderer 的 P4 专题渲染模块，双主题（墨青鎏金 / 青绿宣纸）自适应配色，同步生成精确屏幕命中集合供悬停浮窗使用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type {
  CorridorMode,
  LayerToggles,
  Locale,
  MapLayersData,
  ThemeMode,
} from '../../types/world';
import type { MapCamera } from '../camera';
import type { OverlayHits } from '../picking';

const TAU = Math.PI * 2;
const SANS_FONT = '"Inter", "PingFang SC", -apple-system, system-ui, sans-serif';
const SERIF_FONT = '"Noto Serif SC", "Songti SC", Georgia, serif';

const CORRIDOR_STYLE: Record<
  CorridorMode,
  { ink: string; celadon: string; dash: number[]; glyphZh: string; glyphEn: string }
> = {
  hsr: { ink: '#32D1B6', celadon: '#157A6E', dash: [7, 4], glyphZh: '高', glyphEn: 'H' },
  air: { ink: '#64C2F5', celadon: '#1F6CA8', dash: [9, 4, 2, 4], glyphZh: '航', glyphEn: 'A' },
  maritime: { ink: '#4A90E8', celadon: '#1E5299', dash: [12, 5], glyphZh: '港', glyphEn: 'M' },
  energy: { ink: '#F2C55A', celadon: '#B07414', dash: [3, 4], glyphZh: '能', glyphEn: 'E' },
};

export interface P4DrawParams {
  ctx: CanvasRenderingContext2D;
  camera: MapCamera;
  theme: ThemeMode;
  locale: Locale;
  layers: MapLayersData;
  toggles: LayerToggles;
  hoveredCorridorId: string | null;
  hits: OverlayHits;
}

export function drawP4BaseLines(params: P4DrawParams): void {
  const { ctx, camera, theme, layers, toggles } = params;
  if (!toggles.hsrLines || !layers.hsr_lines || layers.hsr_lines.length === 0) return;

  const isInkGold = theme === 'ink_gold';
  const lw = Math.max(1.0, Math.min(2.6, camera.scale * 2.8));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = new Path2D();
  for (let i = 0; i < layers.hsr_lines.length; i++) {
    const seg = layers.hsr_lines[i];
    if (seg.length < 2) continue;
    for (let j = 0; j < seg.length; j++) {
      const [sx, sy] = camera.worldToScreen(seg[j][0], seg[j][1]);
      if (j === 0) path.moveTo(sx, sy);
      else path.lineTo(sx, sy);
    }
  }
  ctx.strokeStyle = isInkGold ? 'rgba(8, 22, 26, 0.72)' : 'rgba(248, 244, 232, 0.80)';
  ctx.lineWidth = lw + 1.5;
  ctx.stroke(path);

  ctx.strokeStyle = isInkGold ? 'rgba(50, 209, 182, 0.85)' : 'rgba(22, 122, 108, 0.86)';
  ctx.lineWidth = lw;
  ctx.stroke(path);
  ctx.restore();
}

export function drawP4PointsAndCorridors(params: P4DrawParams): void {
  const { ctx, camera, theme, locale, layers, toggles, hoveredCorridorId, hits } = params;
  const { width: w, height: h, scale } = camera;
  const isInkGold = theme === 'ink_gold';
  const Rpx = 25 * scale;
  const k = Math.max(0.55, Math.min(1.5, Rpx / 16));

  // Z-62: USGS MRDS Mineral Deposits (1,092 historical records across 12 groups)
  if (toggles.mines && layers.mines) {
    const m = layers.mines;
    ctx.save();
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = isInkGold ? 'rgba(10,12,16,0.88)' : 'rgba(250,246,236,0.92)';
    const r = Math.max(2.4, Math.min(4.6, 2.8 * k));
    for (let i = 0; i < m.pts.length; i++) {
      const pt = m.pts[i];
      const [sx, sy] = camera.worldToScreen(pt[0], pt[1]);
      if (sx < -16 || sy < -16 || sx > w + 16 || sy > h + 16) continue;
      const g = m.groups[pt[2]];
      const color = g?.color ?? '#888';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r);
      ctx.lineTo(sx + r * 0.85, sy);
      ctx.lineTo(sx, sy + r);
      ctx.lineTo(sx - r * 0.85, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      hits.mines.push({
        pt,
        groupZh: g?.zh ?? '',
        groupEn: g?.en ?? '',
        color,
        sx,
        sy,
        r,
      });
    }
    ctx.restore();
  }

  // Z-64: MOT 2025 Principal Ports (24 coastal + 40 inland, drawn small->large)
  if (toggles.ports && layers.ports) {
    const pts = layers.ports.pts;
    const order = pts.map((_, i) => i).sort((a, b) => pts[a][2] - pts[b][2]);
    ctx.save();
    for (const i of order) {
      const pt = pts[i];
      const [px, py, cargoWt, , , kindIdx] = pt;
      const [sx, sy] = camera.worldToScreen(px, py);
      if (sx < -24 || sy < -24 || sx > w + 24 || sy > h + 24) continue;
      const isBillionTon = cargoWt >= 10_000;
      const r = Math.max(3.4, Math.min(11.5, (2.2 + Math.sqrt(Math.max(cargoWt, 100)) * 0.022) * k));
      const fill = kindIdx === 0
        ? (isInkGold ? '#2F88E8' : '#1E63B5')
        : (isInkGold ? '#38B8A4' : '#1E8275');

      // Rounded square maritime badge
      ctx.beginPath();
      ctx.roundRect(sx - r, sy - r, r * 2, r * 2, Math.max(2, r * 0.35));
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = isBillionTon ? 1.6 : 1.0;
      ctx.strokeStyle = isBillionTon
        ? (isInkGold ? '#F6D472' : '#9E6A14')
        : (isInkGold ? 'rgba(12,18,28,0.9)' : 'rgba(252,248,238,0.95)');
      ctx.stroke();

      // Anchor dot / bar inside large ports
      if (r >= 5.2) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy - r * 0.22, Math.max(1.1, r * 0.18), 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r * 0.1);
        ctx.lineTo(sx, sy + r * 0.42);
        ctx.moveTo(sx - r * 0.35, sy + r * 0.2);
        ctx.quadraticCurveTo(sx, sy + r * 0.56, sx + r * 0.35, sy + r * 0.2);
        ctx.stroke();
      }
      hits.ports.push({ item: pt, sx, sy, r });
    }
    ctx.restore();
  }

  // Z-66: CAAC 2025 Civil Airports (268 airports, drawn small->large so 41 hubs >=10M sit on top)
  if (toggles.airports && layers.airports) {
    const pts = layers.airports.pts;
    const order = pts.map((_, i) => i).sort((a, b) => pts[a][2] - pts[b][2]);
    ctx.save();
    for (const i of order) {
      const pt = pts[i];
      const [px, py, pax] = pt;
      const [sx, sy] = camera.worldToScreen(px, py);
      if (sx < -24 || sy < -24 || sx > w + 24 || sy > h + 24) continue;
      const isHub = pax >= 10_000_000;
      const r = Math.max(2.3, Math.min(11.5, (1.8 + Math.sqrt(Math.max(pax, 10_000) / 1e4) * 0.088) * k));

      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, TAU);
      ctx.fillStyle = isHub
        ? (isInkGold ? '#1B3A5C' : '#1E4C7A')
        : (isInkGold ? 'rgba(92, 184, 240, 0.85)' : 'rgba(42, 118, 178, 0.82)');
      ctx.fill();
      ctx.lineWidth = isHub ? 1.7 : 0.85;
      ctx.strokeStyle = isHub
        ? (isInkGold ? '#F6D472' : '#B87E1E')
        : (isInkGold ? 'rgba(10,16,24,0.88)' : 'rgba(252,248,238,0.92)');
      ctx.stroke();

      // Miniature swept-wing jet glyph on >=10M hub airports
      if (isHub && r >= 5.2) {
        const s = r * 0.56;
        ctx.fillStyle = '#FFF7DE';
        ctx.beginPath();
        ctx.moveTo(sx, sy - s);
        ctx.lineTo(sx + s * 0.22, sy - s * 0.25);
        ctx.lineTo(sx + s * 0.92, sy + s * 0.12);
        ctx.lineTo(sx + s * 0.2, sy + s * 0.2);
        ctx.lineTo(sx + s * 0.16, sy + s * 0.72);
        ctx.lineTo(sx + s * 0.45, sy + s * 0.92);
        ctx.lineTo(sx, sy + s * 0.78);
        ctx.lineTo(sx - s * 0.45, sy + s * 0.92);
        ctx.lineTo(sx - s * 0.16, sy + s * 0.72);
        ctx.lineTo(sx - s * 0.2, sy + s * 0.2);
        ctx.lineTo(sx - s * 0.92, sy + s * 0.12);
        ctx.lineTo(sx - s * 0.22, sy - s * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      hits.airports.push({ item: pt, sx, sy, r });
    }
    ctx.restore();
  }

  // Z-85: 48 Hoverable Multimodal National Corridors (HSR / Air / Maritime / Energy UHVDC & Gas)
  if (toggles.corridors && layers.corridors) {
    const items = layers.corridors.items;
    const anyHover = Boolean(hoveredCorridorId);
    // Draw hovered corridor last so its golden glow sits cleanly on top
    const ordered = anyHover
      ? [...items].sort((a, b) => (a.id === hoveredCorridorId ? 1 : b.id === hoveredCorridorId ? -1 : a.weight - b.weight))
      : [...items].sort((a, b) => a.weight - b.weight);

    ctx.save();
    for (const c of ordered) {
      const [x0, y0] = camera.worldToScreen(c.p0[0], c.p0[1]);
      const [cx, cy] = camera.worldToScreen(c.cp[0], c.cp[1]);
      const [x1, y1] = camera.worldToScreen(c.p1[0], c.p1[1]);
      if (
        Math.max(x0, cx, x1) < -40 || Math.min(x0, cx, x1) > w + 40 ||
        Math.max(y0, cy, y1) < -40 || Math.min(y0, cy, y1) > h + 40
      ) continue;

      // Sample 14 points along quadratic Bezier for exact screen hit-testing
      const sampled: [number, number][] = [];
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const u = 1 - t;
        sampled.push([
          u * u * x0 + 2 * u * t * cx + t * t * x1,
          u * u * y0 + 2 * u * t * cy + t * t * y1,
        ]);
      }
      hits.corridors.push({ corridor: c, pts: sampled });

      const st = CORRIDOR_STYLE[c.mode];
      const isHov = hoveredCorridorId === c.id;
      const alpha = anyHover ? (isHov ? 1.0 : 0.16) : 0.84;
      const baseW = Math.max(1.25, (1.15 + (c.weight - 6) * 0.28) * Math.min(1.4, Math.max(0.75, scale * 2.2)));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      if (isHov) {
        // Golden outer halo on hover
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.strokeStyle = isInkGold ? 'rgba(246, 212, 114, 0.45)' : 'rgba(186, 126, 22, 0.38)';
        ctx.lineWidth = baseW + 6.5;
        ctx.stroke();
      }

      // Dark/paper backing stroke for figure-ground clarity
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.strokeStyle = isInkGold ? 'rgba(8, 12, 18, 0.72)' : 'rgba(250, 246, 236, 0.85)';
      ctx.lineWidth = baseW + 1.8;
      ctx.stroke();

      // Mode-styled dashed core
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.strokeStyle = isHov ? '#FFF2C2' : (isInkGold ? st.ink : st.celadon);
      ctx.lineWidth = isHov ? baseW + 1.0 : baseW;
      ctx.setLineDash(isHov ? [] : st.dash);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint rings
      const epR = isHov ? 4.8 : 2.6;
      ctx.fillStyle = isHov ? '#F6D472' : (isInkGold ? st.ink : st.celadon);
      ctx.strokeStyle = isInkGold ? '#10161F' : '#FAF6EC';
      ctx.lineWidth = 1.1;
      for (const [ex, ey] of [[x0, y0], [x1, y1]]) {
        ctx.beginPath();
        ctx.arc(ex, ey, epR, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }

      // Midpoint vehicle medallion badge (shown on hover or high-weight trunks / zoomed in)
      const chordPx = Math.hypot(x1 - x0, y1 - y0);
      if (isHov || (chordPx >= 95 && (c.weight >= 9 || scale >= 0.36))) {
        const mx = 0.25 * x0 + 0.5 * cx + 0.25 * x1;
        const my = 0.25 * y0 + 0.5 * cy + 0.25 * y1;
        const br = isHov ? 9.5 : 7.0;
        ctx.beginPath();
        ctx.arc(mx, my, br, 0, TAU);
        ctx.fillStyle = isHov ? '#231D14' : (isInkGold ? '#141B24' : '#FAF6EC');
        ctx.fill();
        ctx.lineWidth = isHov ? 1.8 : 1.2;
        ctx.strokeStyle = isHov ? '#F6D472' : (isInkGold ? st.ink : st.celadon);
        ctx.stroke();

        ctx.fillStyle = isHov ? '#FFF4C8' : (isInkGold ? st.ink : st.celadon);
        ctx.font = `700 ${isHov ? 10 : 8.2}px ${SANS_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(locale === 'en' ? st.glyphEn : st.glyphZh, mx, my + 0.5);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Z-88: Provincial Mineral Resource Badges (Civ-style circular brass medallions below province centers)
  if (toggles.resourceBadges && layers.prov_resources) {
    ctx.save();
    const r = Math.max(7.5, Math.min(11.0, 7.5 + scale * 4.5));
    const gap = r * 2 + 4;
    for (const pr of layers.prov_resources) {
      const [sx, sy0] = camera.worldToScreen(pr.x, pr.y);
      const sy = sy0 + Math.max(16, Math.min(28, Rpx * 1.1));
      if (sx < -60 || sy < -30 || sx > w + 60 || sy > h + 30) continue;
      const n = pr.items.length;
      const startX = sx - ((n - 1) * gap) * 0.5;
      for (let j = 0; j < n; j++) {
        const it = pr.items[j];
        const bx = startX + j * gap;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.arc(bx + 1, sy + 1.5, r, 0, TAU);
        ctx.fill();
        // Colored disc + brass rim
        ctx.fillStyle = it.color;
        ctx.beginPath();
        ctx.arc(bx, sy, r, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isInkGold ? '#E8C574' : '#7E5D28';
        ctx.stroke();
        // Element symbol
        ctx.fillStyle = '#FFFDF5';
        ctx.font = `700 ${Math.round(r * 0.92)}px ${SANS_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.sym, bx, sy + 0.4);
      }
      // Tiny province total pill underneath when zoomed in
      if (scale >= 0.30) {
        ctx.font = `600 9px ${SERIF_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const lbl = `${pr.abbr}·${pr.total}`;
        ctx.strokeStyle = isInkGold ? 'rgba(10,14,20,0.85)' : 'rgba(250,246,236,0.9)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(lbl, sx, sy + r + 2);
        ctx.fillStyle = isInkGold ? '#F2DFB0' : '#2E2A22';
        ctx.fillText(lbl, sx, sy + r + 2);
      }
    }
    ctx.restore();
  }
}
