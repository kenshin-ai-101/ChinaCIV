/**
 * [INPUT]: 依赖 types/world 的 WonderItem/WondersLayer/ThemeMode/Locale、engine/camera 的 MapCamera、engine/picking 的 OverlayHits
 * [OUTPUT]: 对外提供 drawP5Wonders()（60 座定制纹样中华奇观地图图章渲染与拾取登记）与 WONDER_CATEGORY_COLORS
 * [POS]: OverlayRenderer 的 P5 奇观绘制子模块，在山河地形上绘制黄铜圆徽与 21 种手绘矢量纹样，在数据视角下优雅淡化且仍可悬停交互
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import type { Locale, ThemeMode, WonderCategory, WonderItem, WondersLayer } from '../../types/world';
import type { MapCamera } from '../camera';
import type { OverlayHits } from '../picking';

const SERIF_FONT = '"Noto Serif SC", "Songti SC", "STSong", "Fraunces", Georgia, serif';

export const WONDER_CATEGORY_COLORS: Record<WonderCategory, string> = {
  natural: '#3E9E6B',
  cultural: '#C96144',
  university: '#4E89D8',
  megaproject: '#DFA83C',
};

/**
 * Draw bespoke white/ivory vector mini-motif inside radius `s` centered at (0, 0).
 */
function drawMotif(ctx: CanvasRenderingContext2D, motif: string, s: number) {
  ctx.save();
  ctx.strokeStyle = '#FDF7E7';
  ctx.fillStyle = '#FDF7E7';
  ctx.lineWidth = Math.max(1.1, s * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (motif) {
    case 'everest': {
      // Twin snow-capped alpine peak
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.45);
      ctx.lineTo(-s * 0.12, -s * 0.62);
      ctx.lineTo(s * 0.25, s * 0.08);
      ctx.lineTo(s * 0.44, -s * 0.22);
      ctx.lineTo(s * 0.74, s * 0.45);
      ctx.closePath();
      ctx.stroke();
      // Snow cap
      ctx.beginPath();
      ctx.moveTo(-s * 0.30, -s * 0.26);
      ctx.lineTo(-s * 0.12, -s * 0.62);
      ctx.lineTo(s * 0.05, -s * 0.28);
      ctx.lineTo(-s * 0.12, -s * 0.16);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mountain':
    case 'pine_peak': {
      // Classic three-peak shanshui silhouette
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.45);
      ctx.lineTo(-s * 0.36, -s * 0.18);
      ctx.lineTo(-s * 0.15, s * 0.06);
      ctx.lineTo(0, -s * 0.56);
      ctx.lineTo(s * 0.22, s * 0.04);
      ctx.lineTo(s * 0.45, -s * 0.18);
      ctx.lineTo(s * 0.72, s * 0.45);
      ctx.stroke();
      if (motif === 'pine_peak') {
        ctx.beginPath();
        ctx.moveTo(s * 0.10, -s * 0.42);
        ctx.lineTo(s * 0.56, -s * 0.48);
        ctx.moveTo(s * 0.22, -s * 0.28);
        ctx.lineTo(s * 0.48, -s * 0.32);
        ctx.stroke();
      }
      break;
    }
    case 'karst': {
      // Three slender vertical karst pillars
      for (const [dx, h] of [[-0.44, 0.46], [0, 0.66], [0.44, 0.38]] as const) {
        ctx.beginPath();
        ctx.moveTo(s * (dx - 0.15), s * 0.48);
        ctx.lineTo(s * (dx - 0.09), -s * h);
        ctx.quadraticCurveTo(s * dx, -s * (h + 0.14), s * (dx + 0.09), -s * h);
        ctx.lineTo(s * (dx + 0.15), s * 0.48);
        ctx.stroke();
      }
      break;
    }
    case 'waterfall': {
      // Terraced cascades + pool
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.44);
      ctx.lineTo(s * 0.55, -s * 0.44);
      for (const dx of [-0.28, 0, 0.28]) {
        ctx.moveTo(s * dx, -s * 0.42);
        ctx.lineTo(s * dx, s * 0.24);
      }
      ctx.moveTo(-s * 0.62, s * 0.46);
      ctx.quadraticCurveTo(0, s * 0.26, s * 0.62, s * 0.46);
      ctx.stroke();
      break;
    }
    case 'volcano': {
      // Caldera rim + crater lake
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.48);
      ctx.lineTo(-s * 0.34, -s * 0.32);
      ctx.quadraticCurveTo(0, -s * 0.12, s * 0.34, -s * 0.32);
      ctx.lineTo(s * 0.72, s * 0.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.30, s * 0.30, s * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lake':
    case 'pagoda_lake': {
      // Calm water ripples (+ tiny pavilion/pagoda for West Lake)
      if (motif === 'pagoda_lake') {
        ctx.beginPath();
        ctx.moveTo(-s * 0.16, s * 0.06);
        ctx.lineTo(0, -s * 0.60);
        ctx.lineTo(s * 0.16, s * 0.06);
        ctx.moveTo(-s * 0.28, -s * 0.18);
        ctx.lineTo(s * 0.28, -s * 0.18);
        ctx.stroke();
      }
      for (const dy of [0.16, 0.42]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.62, s * dy);
        ctx.quadraticCurveTo(-s * 0.30, s * (dy - 0.14), 0, s * dy);
        ctx.quadraticCurveTo(s * 0.30, s * (dy + 0.14), s * 0.62, s * dy);
        ctx.stroke();
      }
      break;
    }
    case 'river_source': {
      // Three diverging rivers (Sanjiangyuan)
      for (const ang of [-0.65, 0, 0.65]) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.48);
        ctx.quadraticCurveTo(Math.sin(ang) * s * 0.35, 0, Math.sin(ang) * s * 0.78, s * 0.48);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, -s * 0.48, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'canyon': {
      // Steep V-gorge + central torrent
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.48);
      ctx.lineTo(-s * 0.18, s * 0.46);
      ctx.moveTo(s * 0.68, -s * 0.48);
      ctx.lineTo(s * 0.18, s * 0.46);
      ctx.moveTo(0, -s * 0.20);
      ctx.lineTo(0, s * 0.50);
      ctx.stroke();
      break;
    }
    case 'rainforest': {
      // Lush canopy + trunk
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.12, s * 0.28, 0, Math.PI * 2);
      ctx.arc(s * 0.24, -s * 0.12, s * 0.28, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.34, s * 0.30, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * 0.04);
      ctx.lineTo(0, s * 0.54);
      ctx.stroke();
      break;
    }
    case 'grassland':
    case 'danxia': {
      // Rolling hills / striped ridges
      for (const dy of [-0.12, 0.18, 0.44]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.66, s * dy);
        ctx.quadraticCurveTo(-s * 0.20, s * (dy - 0.24), s * 0.18, s * (dy - 0.02));
        ctx.quadraticCurveTo(s * 0.46, s * (dy + 0.12), s * 0.68, s * (dy - 0.10));
        ctx.stroke();
      }
      break;
    }
    case 'palace': {
      // Imperial double-eave upturned roof (庑殿顶)
      ctx.beginPath();
      ctx.moveTo(-s * 0.64, -s * 0.14);
      ctx.quadraticCurveTo(0, -s * 0.58, s * 0.64, -s * 0.14);
      ctx.lineTo(-s * 0.64, -s * 0.14);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, -s * 0.10);
      ctx.lineTo(-s * 0.48, s * 0.44);
      ctx.moveTo(s * 0.48, -s * 0.10);
      ctx.lineTo(s * 0.48, s * 0.44);
      ctx.moveTo(0, -s * 0.10);
      ctx.lineTo(0, s * 0.44);
      ctx.moveTo(-s * 0.66, s * 0.46);
      ctx.lineTo(s * 0.66, s * 0.46);
      ctx.stroke();
      break;
    }
    case 'greatwall': {
      // Crenellated battlements
      ctx.beginPath();
      ctx.moveTo(-s * 0.66, s * 0.44);
      ctx.lineTo(-s * 0.66, -s * 0.26);
      ctx.lineTo(-s * 0.40, -s * 0.26);
      ctx.lineTo(-s * 0.40, -s * 0.04);
      ctx.lineTo(-s * 0.14, -s * 0.04);
      ctx.lineTo(-s * 0.14, -s * 0.34);
      ctx.lineTo(s * 0.14, -s * 0.34);
      ctx.lineTo(s * 0.14, -s * 0.04);
      ctx.lineTo(s * 0.40, -s * 0.04);
      ctx.lineTo(s * 0.40, -s * 0.26);
      ctx.lineTo(s * 0.66, -s * 0.26);
      ctx.lineTo(s * 0.66, s * 0.44);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'fortress': {
      // Historic pass gate & watchtower
      ctx.beginPath();
      ctx.moveTo(-s * 0.64, s * 0.46);
      ctx.lineTo(-s * 0.56, -s * 0.04);
      ctx.lineTo(s * 0.56, -s * 0.04);
      ctx.lineTo(s * 0.64, s * 0.46);
      ctx.moveTo(-s * 0.20, s * 0.46);
      ctx.arc(0, s * 0.24, s * 0.20, Math.PI, 0, false);
      ctx.lineTo(s * 0.20, s * 0.46);
      ctx.moveTo(-s * 0.42, -s * 0.14);
      ctx.lineTo(0, -s * 0.54);
      ctx.lineTo(s * 0.42, -s * 0.14);
      ctx.stroke();
      break;
    }
    case 'terracotta': {
      // Stylized Terracotta warrior silhouette
      ctx.beginPath();
      ctx.arc(0, -s * 0.34, s * 0.20, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, s * 0.46);
      ctx.lineTo(-s * 0.34, -s * 0.04);
      ctx.lineTo(s * 0.34, -s * 0.04);
      ctx.lineTo(s * 0.42, s * 0.46);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'grotto': {
      // Arched cave niche + inner halo
      ctx.beginPath();
      ctx.moveTo(-s * 0.52, s * 0.48);
      ctx.lineTo(-s * 0.52, -s * 0.05);
      ctx.arc(0, -s * 0.05, s * 0.52, Math.PI, 0, false);
      ctx.lineTo(s * 0.52, s * 0.48);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.26, s * 0.42);
      ctx.quadraticCurveTo(0, s * 0.04, s * 0.26, s * 0.42);
      ctx.stroke();
      break;
    }
    case 'potala': {
      // Stepped trapezoidal Tibetan palace
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, s * 0.46);
      ctx.lineTo(-s * 0.52, 0);
      ctx.lineTo(s * 0.52, 0);
      ctx.lineTo(s * 0.68, s * 0.46);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(-s * 0.32, -s * 0.44, s * 0.64, s * 0.42);
      break;
    }
    case 'garden': {
      // Suzhou moon-gate circle + roof arc
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, -s * 0.38);
      ctx.quadraticCurveTo(0, -s * 0.62, s * 0.58, -s * 0.38);
      ctx.stroke();
      break;
    }
    case 'tulou': {
      // Concentric circular earth rings
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'campus': {
      // Open book / academic crest
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.34);
      ctx.quadraticCurveTo(-s * 0.32, -s * 0.50, -s * 0.64, -s * 0.28);
      ctx.lineTo(-s * 0.64, s * 0.36);
      ctx.quadraticCurveTo(-s * 0.30, s * 0.22, 0, s * 0.40);
      ctx.quadraticCurveTo(s * 0.30, s * 0.22, s * 0.64, s * 0.36);
      ctx.lineTo(s * 0.64, -s * 0.28);
      ctx.quadraticCurveTo(s * 0.32, -s * 0.50, 0, -s * 0.34);
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(0, s * 0.40);
      ctx.stroke();
      break;
    }
    case 'dam': {
      // Curved dam wall + spillway
      ctx.beginPath();
      ctx.moveTo(-s * 0.64, -s * 0.38);
      ctx.quadraticCurveTo(0, -s * 0.14, s * 0.64, -s * 0.38);
      ctx.lineTo(s * 0.52, s * 0.42);
      ctx.lineTo(-s * 0.52, s * 0.42);
      ctx.closePath();
      ctx.stroke();
      for (const dx of [-0.22, 0, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(s * dx, -s * 0.12);
        ctx.lineTo(s * dx, s * 0.40);
        ctx.stroke();
      }
      break;
    }
    case 'telescope': {
      // FAST parabolic radio dish + receiver tripod
      ctx.beginPath();
      ctx.arc(0, -s * 0.16, s * 0.58, 0.18 * Math.PI, 0.82 * Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.38, s * 0.24);
      ctx.lineTo(0, -s * 0.42);
      ctx.lineTo(s * 0.38, s * 0.24);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.44, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bridge': {
      // Twin-pylon sea-crossing suspension bridge
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.24);
      ctx.lineTo(s * 0.72, s * 0.24);
      ctx.moveTo(-s * 0.36, s * 0.48);
      ctx.lineTo(-s * 0.36, -s * 0.46);
      ctx.moveTo(s * 0.36, s * 0.48);
      ctx.lineTo(s * 0.36, -s * 0.46);
      ctx.moveTo(-s * 0.72, s * 0.16);
      ctx.quadraticCurveTo(-s * 0.36, -s * 0.46, 0, s * 0.12);
      ctx.quadraticCurveTo(s * 0.36, -s * 0.46, s * 0.72, s * 0.16);
      ctx.stroke();
      break;
    }
    case 'airport': {
      // Radial starfish terminal emblem (Daxing)
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rocket': {
      // Civil space launch vehicle
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.66);
      ctx.quadraticCurveTo(s * 0.26, -s * 0.22, s * 0.22, s * 0.34);
      ctx.lineTo(-s * 0.22, s * 0.34);
      ctx.quadraticCurveTo(-s * 0.26, -s * 0.22, 0, -s * 0.66);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, s * 0.10);
      ctx.lineTo(-s * 0.46, s * 0.42);
      ctx.lineTo(-s * 0.20, s * 0.34);
      ctx.moveTo(s * 0.22, s * 0.10);
      ctx.lineTo(s * 0.46, s * 0.42);
      ctx.lineTo(s * 0.20, s * 0.34);
      ctx.stroke();
      break;
    }
    case 'railway': {
      // High-plateau arched viaduct (Qinghai-Tibet)
      ctx.beginPath();
      ctx.moveTo(-s * 0.68, -s * 0.14);
      ctx.lineTo(s * 0.68, -s * 0.14);
      ctx.moveTo(-s * 0.68, -s * 0.30);
      ctx.lineTo(s * 0.68, -s * 0.30);
      for (const cx of [-0.36, 0.36]) {
        ctx.moveTo(s * (cx - 0.26), s * 0.46);
        ctx.arc(s * cx, s * 0.18, s * 0.26, Math.PI, 0, false);
        ctx.lineTo(s * (cx + 0.26), s * 0.46);
      }
      ctx.stroke();
      break;
    }
    default: {
      // 4-point star emblem fallback
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.56);
      ctx.lineTo(s * 0.18, -s * 0.18);
      ctx.lineTo(s * 0.56, 0);
      ctx.lineTo(s * 0.18, s * 0.18);
      ctx.lineTo(0, s * 0.56);
      ctx.lineTo(-s * 0.18, s * 0.18);
      ctx.lineTo(-s * 0.56, 0);
      ctx.lineTo(-s * 0.18, -s * 0.18);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawP5Wonders(
  ctx: CanvasRenderingContext2D,
  camera: MapCamera,
  wondersLayer: WondersLayer,
  theme: ThemeMode,
  locale: Locale,
  hasLens: boolean,
  hoveredWonderId: string | null,
  hits: OverlayHits,
) {
  const { width: w, height: h, scale } = camera;
  const isInkGold = theme === 'ink_gold';
  const baseR = scale < 0.26 ? 7.8 : scale < 0.5 ? 9.4 : 11.2;
  const minSep = scale < 0.26 ? 13 : scale < 0.5 ? 11 : 0; // declutter tight megacity clusters only at wide zoom

  // Priority order: hovered first, then megaproject -> cultural -> natural -> university so iconic landmarks win wide-zoom slots
  const catRank: Record<WonderCategory, number> = { megaproject: 0, cultural: 1, natural: 2, university: 3 };
  const sorted = [...wondersLayer.items].sort((a, b) => {
    if (a.id === hoveredWonderId) return -1;
    if (b.id === hoveredWonderId) return 1;
    return catRank[a.category] - catRank[b.category];
  });

  const placed: { sx: number; sy: number; w: WonderItem; r: number }[] = [];

  for (const item of sorted) {
    const [sx, sy] = camera.worldToScreen(item.x, item.y);
    if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;

    const isHover = item.id === hoveredWonderId;
    if (!isHover && minSep > 0) {
      const tooClose = placed.some((p) => (p.sx - sx) ** 2 + (p.sy - sy) ** 2 < minSep * minSep);
      if (tooClose) continue;
    }
    const r = isHover ? baseR * 1.32 : baseR;
    placed.push({ sx, sy, w: item, r });
  }

  // Draw non-hovered first, hovered on top
  placed.reverse();

  ctx.save();
  for (const p of placed) {
    const { sx, sy, w: item, r } = p;
    const isHover = item.id === hoveredWonderId;
    const fill = WONDER_CATEGORY_COLORS[item.category];
    hits.wonders.push({ item, sx, sy, r: r + 2 });

    ctx.save();
    ctx.globalAlpha = isHover ? 1.0 : hasLens ? 0.52 : 0.94;
    ctx.translate(sx, sy);

    // Subtle ground shadow
    ctx.fillStyle = isInkGold ? 'rgba(0,0,0,0.52)' : 'rgba(20,24,18,0.28)';
    ctx.beginPath();
    ctx.arc(0.8, 1.8, r + 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Hover outer golden halo
    if (isHover) {
      ctx.strokeStyle = 'rgba(255, 232, 152, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bevelled antique-brass outer ring
    const rim = ctx.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#FFF2C0');
    rim.addColorStop(0.5, '#D8AD4C');
    rim.addColorStop(1, '#755318');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Inner category-colored enamel disc
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner specular bevel
    ctx.strokeStyle = 'rgba(255,250,234,0.34)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.3, 0, Math.PI * 2);
    ctx.stroke();

    // Custom hand-crafted motif
    drawMotif(ctx, item.motif, r * 0.72);

    // Label when zoomed in closely or hovered
    if (isHover || scale >= 0.62) {
      const label = locale === 'en' ? item.name_en : item.name_zh;
      ctx.font = isHover ? `700 11px ${SERIF_FONT}` : `600 9.5px ${SERIF_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = isInkGold ? 'rgba(10,16,24,0.88)' : 'rgba(248,244,232,0.92)';
      ctx.fillStyle = isHover
        ? isInkGold ? '#FFE59A' : '#7D4D10'
        : isInkGold ? '#F2E7CA' : '#26231C';
      ctx.strokeText(label, 0, r + 4);
      ctx.fillText(label, 0, r + 4);
    }

    ctx.restore();
  }
  ctx.restore();
}
