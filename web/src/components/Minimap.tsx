import React, { useEffect, useRef } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useL } from '../i18n';
import {
  COVER_RGB,
  COVER_RGB_CELADON,
  NO_DATA_RGB255,
  lensNorm,
  sampleRamp,
} from '../features/lenses/lensConfig';
import type { MapCamera } from '../engine/camera';
import type { LensMeta, WorldHexData, WorldMeta } from '../types/world';

interface MinimapProps {
  world: WorldHexData;
  meta: WorldMeta;
  activeLens: LensMeta | null;
  cameraRef: React.MutableRefObject<MapCamera>;
  camTick: number;
  onJump: (wx: number, wy: number, immediate?: boolean) => void;
}

export const Minimap: React.FC<MinimapProps> = ({ world, meta, activeLens, cameraRef, camTick, onJump }) => {
  const { L } = useL();
  const { minimapOpen, toggleMinimap, theme } = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const W = 216;
  const H = 148;

  useEffect(() => {
    if (!minimapOpen) return;
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const [bx0, by0, bx1, by1] = meta.bounds_km;
    const sx = (wx: number) => ((wx - bx0) / (bx1 - bx0)) * (W - 14) + 7;
    const sy = (wy: number) => ((by1 - wy) / (by1 - by0)) * (H - 14) + 7;

    const isCeladon = theme === 'celadon_scroll';
    ctx.fillStyle = isCeladon ? '#D6DFD8' : '#0D2640';
    ctx.fillRect(0, 0, W, H);

    const lVals = activeLens ? world.lenses[activeLens.id] : null;
    const coverPal = isCeladon ? COVER_RGB_CELADON : COVER_RGB;
    const noData01: [number, number, number] = [
      NO_DATA_RGB255[0] / 255,
      NO_DATA_RGB255[1] / 255,
      NO_DATA_RGB255[2] / 255,
    ];

    for (let i = 0; i < world.n; i += 2) {
      let rgb: [number, number, number];
      if (!activeLens || !lVals) {
        const cov = world.cover ? world.cover[i] : 5;
        const c255 = coverPal[cov] ?? [140, 166, 108];
        rgb = [c255[0] / 255, c255[1] / 255, c255[2] / 255];
      } else {
        const v = lVals[i];
        if (v == null || Number.isNaN(v)) rgb = noData01;
        else rgb = sampleRamp(activeLens.ramp, lensNorm(activeLens, v));
      }
      ctx.fillStyle = `rgb(${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)})`;
      ctx.fillRect(sx(world.x[i]), sy(world.y[i]), 2.0, 2.0);
    }

    // SCS inset mini box indicator
    const scs = meta.insets?.SCS;
    if (scs) {
      const [ib0, ib1, ib2, ib3] = scs.box;
      ctx.strokeStyle = isCeladon ? 'rgba(154,118,56,0.75)' : 'rgba(232,197,116,0.65)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx(ib0), sy(ib3), sx(ib2) - sx(ib0), sy(ib1) - sy(ib3));
    }

    // Live camera viewport frame
    const cam = cameraRef.current;
    const [wx0, wy1] = cam.screenToWorld(0, 0);
    const [wx1, wy0] = cam.screenToWorld(cam.width, cam.height);
    const rx0 = sx(wx0), ry0 = sy(wy1);
    const rw = Math.max(8, sx(wx1) - rx0);
    const rh = Math.max(6, sy(wy0) - ry0);
    ctx.strokeStyle = isCeladon ? '#9A5B22' : '#F2C96B';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx0, ry0, rw, rh);
    ctx.fillStyle = isCeladon ? 'rgba(154, 118, 56, 0.14)' : 'rgba(242, 201, 107, 0.12)';
    ctx.fillRect(rx0, ry0, rw, rh);
  }, [minimapOpen, world, meta, activeLens, theme, camTick, cameraRef]);

  const clientToWorld = (clientX: number, clientY: number, el: HTMLCanvasElement): [number, number] => {
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const [bx0, by0, bx1, by1] = meta.bounds_km;
    const wx = bx0 + ((px - 7) / (W - 14)) * (bx1 - bx0);
    const wy = by1 - ((py - 7) / (H - 14)) * (by1 - by0);
    return [wx, wy];
  };

  return (
    <div className="fixed bottom-3 left-3 z-20 hidden lg:block">
      {minimapOpen ? (
        <div className="atlas-panel-brass rounded-lg overflow-hidden">
          <div className="relative">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingRef.current = true;
                const [wx, wy] = clientToWorld(e.clientX, e.clientY, e.currentTarget);
                onJump(wx, wy, false);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const [wx, wy] = clientToWorld(e.clientX, e.clientY, e.currentTarget);
                onJump(wx, wy, true);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
              }}
              style={{ width: W, height: H }}
              className="block cursor-crosshair touch-none"
            />
            <button
              onClick={toggleMinimap}
              className="absolute top-1.5 right-1.5 p-1 rounded bg-black/50 text-amber-200 hover:bg-black/75 cursor-pointer"
              title={L('折叠小地图', 'Collapse minimap')}
            >
              <Minimize2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={toggleMinimap}
          className="atlas-panel-brass px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" style={{ color: 'var(--brass)' }} /> {L('舆图缩略', 'Minimap')}
        </button>
      )}
    </div>
  );
};
