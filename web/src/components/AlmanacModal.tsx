import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import { useL } from '../i18n';
import type { WorldMeta } from '../types/world';

export const AlmanacModal: React.FC<{ meta: WorldMeta; onClose: () => void }> = ({ meta, onClose }) => {
  const { isEn, L } = useL();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div
        className="atlas-panel-brass w-[min(760px,100%)] max-h-[84vh] rounded-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold m-0" style={{ color: 'var(--brass-bright)' }}>
              {L('《坤舆百科》· 底图出处与公开数据源', 'Almanac — Boundary Provenance & Open Data Sources')}
            </h2>
            <p className="text-xs opacity-70 m-0 mt-0.5">
              {L('Milestone 1 — 行政区划底图 + 25 km China Albers 等面积六边形 + 双主题引擎 MVP', 'Milestone 1 — Administrative Boundaries + 25 km China Albers Hex Grid + Dual-Theme Engine MVP')}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Compliance Banner */}
          <div className="p-3.5 rounded-xl border border-[var(--brass)] bg-[var(--brass-soft)] space-y-1.5">
            <div className="flex items-center gap-1.5 font-display font-bold text-sm" style={{ color: 'var(--brass-bright)' }}>
              <ShieldCheck className="w-4 h-4" />
              {L('底图出处与审图状态', 'Boundary Provenance & Approval Status')}
            </div>
            <p className="m-0 leading-relaxed opacity-90">
              {isEn ? meta.nation.compliance_note_en : meta.nation.compliance_note_zh}
            </p>
            <p className="m-0 leading-relaxed opacity-80">
              {L(
                '投影体系：China Albers 等面积圆锥投影（+proj=aea +lat_1=25 +lat_2=47 +lon_0=105），单格中心距 25 km，单格面积 541.27 km²。高程与覆被按格心邻域采样，人口按省级总量校准。',
                'Projection: China Albers Equal-Area Conic (+lat_1=25 +lat_2=47 +lon_0=105), 25 km hex spacing (541.27 km² per tile). Elevation and cover use raster windows around cell centers. Population estimates are calibrated to provincial totals.',
              )}
            </p>
          </div>

          {/* Sources Table */}
          <div className="space-y-2">
            <h3 className="font-display text-sm font-bold m-0">{L('已接入公开数据源', 'Public Data Sources')}</h3>
            <div className="space-y-2">
              {meta.sources.map((src) => (
                <div key={src.id} className="p-3 rounded-xl bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-xs">{isEn ? src.title_en : src.title}</div>
                    <a
                      href={src.homepage}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[10.5px] shrink-0 underline opacity-80 hover:opacity-100"
                      style={{ color: 'var(--brass-bright)' }}
                    >
                      {src.vintage} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-[11px] opacity-70 mt-0.5">{src.publisher}</div>
                  <div className="text-[11px] opacity-85 mt-1">{src.used_for}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { L } = useL();
  const rows: [string, string][] = [
    ['↑ ↓ ← →', L('平滑平移全国地图', 'Smoothly pan the map')],
    ['+ / - / 滚轮 / 双击', L('平滑缩放地图视角（双击锚点拉近）', 'Zoom in / out smoothly (double-click to zoom)')],
    ['A / E / V', L('打开内阁顾问 / 县域探索器 / 双城双省 PK', 'Toggle Advisors / County Explorer / Showdown PK')],
    ['T', L('一键切换「墨青鎏金暗夜海图」与「千里江山·青绿宣纸舆图」', 'Toggle Ink & Gold vs Celadon Scroll theme')],
    ['L / Shift+L', L('循环切换山河地形与全部真实数据视角', 'Cycle through Terrain & all Data Lenses')],
    ['/ 或 Cmd+K', L('快速聚焦 省市模糊搜索', 'Focus fuzzy search across provinces and cities')],
    ['Esc', L('逐层关闭弹窗或侧边栏并复位全景', 'Close modal / drawer and reset view')],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div className="atlas-panel-brass w-[min(460px,100%)] rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
          <h2 className="font-display text-base font-bold m-0" style={{ color: 'var(--brass-bright)' }}>
            {L('舆图操作与快捷键', 'Controls & Shortcuts')}
          </h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[var(--surface-paper-hover)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-2 text-xs">
          {rows.map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between gap-3 py-1 border-b border-[var(--border-hairline)] last:border-0">
              <kbd className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[var(--surface-paper-subtle)] border border-[var(--border-hairline)] shrink-0">
                {k}
              </kbd>
              <span className="opacity-85 text-right">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
