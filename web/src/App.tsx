import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapCamera } from './engine/camera';
import { HexRenderer } from './engine/webgl/HexRenderer';
import { renderBackdropSea, renderMapOverlay } from './engine/overlay/OverlayRenderer';
import {
  computeHexBounds,
  HexSpatialIndex,
  hitTestScreen,
  type BannerHitBox,
  type PickedItem,
} from './engine/picking';
import { useAppStore } from './store/useAppStore';
import { useL } from './i18n';
import { TopBar } from './components/TopBar';
import { LensDock } from './components/LensDock';
import { MapTooltip } from './components/MapTooltip';
import { Minimap } from './components/Minimap';
import { DetailDrawer } from './components/DetailDrawer';
import { AlmanacModal, HelpModal } from './components/AlmanacModal';
import type { CityRecord, MapLayersData, StateRecord, WorldHexData, WorldMeta } from './types/world';

export default function App() {
  const { locale, L } = useL();
  const {
    theme,
    mode,
    activeLensId,
    bandSlice,
    selectedCityId,
    selectedStateFips,
    hoveredHexId,
    almanacOpen,
    helpOpen,
    layers: toggles,
    setLens,
    toggleTheme,
    openCity,
    openState,
    closeSidePanel,
    setHoveredHex,
    setAlmanacOpen,
    setHelpOpen,
  } = useAppStore();

  const [meta, setMeta] = useState<WorldMeta | null>(null);
  const [world, setWorld] = useState<WorldHexData | null>(null);
  const [cities, setCities] = useState<CityRecord[]>([]);
  const [states, setStates] = useState<StateRecord[]>([]);
  const [layersData, setLayersData] = useState<MapLayersData | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number; picked: PickedItem | null }>({
    x: 0,
    y: 0,
    picked: null,
  });
  const [camTick, setCamTick] = useState(0);

  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);

  const cameraRef = useRef(new MapCamera());
  const rendererRef = useRef<HexRenderer | null>(null);
  const hexIndexRef = useRef<HexSpatialIndex | null>(null);
  const hitStateRef = useRef<{ banners: BannerHitBox[] }>({ banners: [] });

  const dragRef = useRef<{ active: boolean; sx: number; sy: number; moved: boolean }>({
    active: false,
    sx: 0,
    sy: 0,
    moved: false,
  });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const wasPinchRef = useRef(false);
  const lastTapRef = useRef<{ t: number; x: number; y: number }>({ t: 0, x: 0, y: 0 });
  const pendingTapRef = useRef<number | null>(null);
  const rafDirtyRef = useRef(true);
  const initialHashRef = useRef(window.location.hash);
  const hashHydratedRef = useRef(false);

  // Load M1 JSON bundles
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [mRes, wRes, cRes, sRes, lRes] = await Promise.all([
          fetch('/data/meta.json'),
          fetch('/data/world_hex.json'),
          fetch('/data/cities.json'),
          fetch('/data/states.json'),
          fetch('/data/layers.json'),
        ]);
        if (!mRes.ok || !wRes.ok || !cRes.ok || !sRes.ok || !lRes.ok) {
          throw new Error('Failed to load /data/*.json bundles. Run `uv run python -m chinaciv_etl.build_all` first.');
        }
        const [m, w, c, s, l] = await Promise.all([
          mRes.json(),
          wRes.json(),
          cRes.json(),
          sRes.json(),
          lRes.json(),
        ]);
        if (cancelled) return;
        setMeta(m);
        setWorld(w);
        setCities(c);
        setStates(s);
        setLayersData(l);
        hexIndexRef.current = new HexSpatialIndex(w);

        const hash = new URLSearchParams(initialHashRef.current.replace(/^#/, ''));
        if (hash.get('lens')) useAppStore.getState().setLens(hash.get('lens'));
        if (hash.get('city')) useAppStore.getState().openCity(hash.get('city')!);
        else if (hash.get('state')) useAppStore.getState().openState(hash.get('state')!);
        hashHydratedRef.current = true;
      } catch (err) {
        if (!cancelled) setLoadErr(String(err));
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Sync URL hash cleanly
  useEffect(() => {
    if (!hashHydratedRef.current) return;
    const p = new URLSearchParams();
    if (locale === 'en') p.set('lang', 'en');
    if (theme === 'celadon_scroll') p.set('theme', 'celadon_scroll');
    if (activeLensId) p.set('lens', activeLensId);
    if (mode === 'city' && selectedCityId) p.set('city', selectedCityId);
    else if (mode === 'state' && selectedStateFips) p.set('state', selectedStateFips);
    const s = p.toString();
    window.history.replaceState(null, '', s ? `#${s}` : window.location.pathname);
  }, [locale, theme, activeLensId, mode, selectedCityId, selectedStateFips]);

  const activeLens = useMemo(
    () => (meta && activeLensId ? meta.lenses.find((l) => l.id === activeLensId) ?? null : null),
    [meta, activeLensId],
  );
  const selectedCity = useMemo(
    () => (selectedCityId ? cities.find((c) => c.id === selectedCityId) ?? null : null),
    [cities, selectedCityId],
  );
  const selectedState = useMemo(
    () => (selectedStateFips ? states.find((s) => s.fips === selectedStateFips) ?? null : null),
    [states, selectedStateFips],
  );
  const stateByFips = useMemo(() => new Map(states.map((s) => [s.fips, s])), [states]);

  const highlightHexSet = useMemo<Set<number> | null>(() => {
    if (!world) return null;
    if (selectedCity) return new Set(selectedCity.hex_ids);
    if (selectedState) {
      const s = new Set<number>();
      for (let i = 0; i < world.n; i++) if (world.st[i] === selectedState.fips) s.add(i);
      return s;
    }
    return null;
  }, [world, selectedCity, selectedState]);

  const requestDraw = useCallback(() => {
    rafDirtyRef.current = true;
  }, []);

  const resetView = useCallback(() => {
    if (!meta) return;
    closeSidePanel();
    cameraRef.current.fitBounds(meta.bounds_km, { padTop: 58, padBottom: 74, animate: true });
    requestDraw();
  }, [meta, closeSidePanel, requestDraw]);

  // Initialize WebGL2 HexRenderer & Camera
  useEffect(() => {
    if (!meta || !world || !glCanvasRef.current) return;
    const renderer = new HexRenderer(glCanvasRef.current);
    renderer.loadWorld(world);
    rendererRef.current = renderer;

    const cam = cameraRef.current;
    cam.setBounds(meta.bounds_km);
    cam.resize(window.innerWidth, window.innerHeight);
    cam.fitBounds(meta.bounds_km, { padLeft: 26, padRight: 26, padTop: 56, padBottom: 74, animate: false });

    const initCam = new URLSearchParams(initialHashRef.current.replace(/^#/, '')).get('cam');
    if (initCam) {
      const parts = initCam.split(',').map(Number);
      if (parts.length === 3 && parts.every((v) => Number.isFinite(v))) {
        cam.cx = parts[0];
        cam.cy = parts[1];
        cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, parts[2]));
      }
    }
    requestDraw();

    const onResize = () => {
      cam.resize(window.innerWidth, window.innerHeight);
      requestDraw();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [meta, world, requestDraw]);

  useEffect(() => {
    if (!world || !rendererRef.current) return;
    rendererRef.current.updateColors(world, activeLens, theme, bandSlice);
    requestDraw();
  }, [world, activeLens, theme, bandSlice, requestDraw]);

  useEffect(() => {
    if (!rendererRef.current) return;
    rendererRef.current.updateHighlights(highlightHexSet, hoveredHexId);
    requestDraw();
  }, [highlightHexSet, hoveredHexId, requestDraw]);

  // Auto-frame selected province or city beside right inspector drawer
  useEffect(() => {
    if (!world || !meta) return;
    const wide = window.innerWidth >= 960;
    if (selectedCity) {
      const box = computeHexBounds(selectedCity.hex_ids, world);
      cameraRef.current.fitBounds(box, { padLeft: 44, padRight: wide ? 410 : 24, padTop: 64, padBottom: 88, animate: true });
      requestDraw();
    } else if (selectedState) {
      const hids: number[] = [];
      for (let i = 0; i < world.n; i++) if (world.st[i] === selectedState.fips && world.reg[i] === 0) hids.push(i);
      if (hids.length > 0) {
        const box = computeHexBounds(hids, world);
        cameraRef.current.fitBounds(box, { padLeft: 44, padRight: wide ? 410 : 24, padTop: 64, padBottom: 88, animate: true });
        requestDraw();
      }
    }
  }, [selectedCity, selectedState, world, meta, requestDraw]);

  useEffect(() => {
    requestDraw();
  }, [layersData, toggles, theme, locale, activeLens, requestDraw]);

  // Triple-canvas RAF loop (Backdrop Sea + WebGL2 Hexes + Foreground Chinese Art/Borders/Banners)
  useEffect(() => {
    if (!meta || !world) return;
    let rafId = 0;
    let tickCounter = 0;

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const animating = cameraRef.current.step(now);
      if (!animating && !rafDirtyRef.current) return;
      rafDirtyRef.current = false;

      const cam = cameraRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      if (bgCanvasRef.current) {
        const bg = bgCanvasRef.current;
        const pw = Math.round(cam.width * dpr);
        const ph = Math.round(cam.height * dpr);
        if (bg.width !== pw || bg.height !== ph) { bg.width = pw; bg.height = ph; }
        const ctx = bg.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderBackdropSea(ctx, cam, meta, layersData, theme, locale, toggles.scsInset);
        }
      }

      rendererRef.current?.render(cam, theme, dpr, false);

      if (fgCanvasRef.current) {
        const fg = fgCanvasRef.current;
        const pw = Math.round(cam.width * dpr);
        const ph = Math.round(cam.height * dpr);
        if (fg.width !== pw || fg.height !== ph) { fg.width = pw; fg.height = ph; }
        const ctx = fg.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          hitStateRef.current = renderMapOverlay(ctx, {
            camera: cam,
            theme,
            locale,
            meta,
            world,
            cities,
            states,
            layers: layersData,
            toggles,
            hasLens: activeLens !== null,
            selectedCity,
            selectedState,
            hoveredHexId,
          });
        }
      }

      tickCounter++;
      if (tickCounter % 3 === 0 || !animating) setCamTick((t) => t + 1);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [meta, world, cities, states, layersData, toggles, theme, locale, activeLens, selectedCity, selectedState, hoveredHexId]);

  // Keyboard pan, zoom, theme (T), lens cycle (L), help (?), Esc
  useEffect(() => {
    const PAN_SPEED = 750;
    const PAN_KEYS: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], a: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0],
      ArrowUp: [0, -1], w: [0, -1],
      ArrowDown: [0, 1], s: [0, 1],
    };
    const held = new Set<string>();
    const updatePan = () => {
      let x = 0, y = 0;
      for (const k of held) { x += PAN_KEYS[k][0]; y += PAN_KEYS[k][1]; }
      cameraRef.current.setPanVelocity(Math.sign(x) * PAN_SPEED, Math.sign(y) * PAN_SPEED);
      if (x || y) requestDraw();
    };
    const isTyping = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const st = useAppStore.getState();
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (k === 'Escape') {
        if (isTyping(e.target)) { (e.target as HTMLElement).blur(); return; }
        if (st.helpOpen) { setHelpOpen(false); return; }
        if (st.almanacOpen) { setAlmanacOpen(false); return; }
        if (st.mode !== 'explore') {
          closeSidePanel();
          if (meta) cameraRef.current.fitBounds(meta.bounds_km, { padTop: 56, padBottom: 74, animate: true });
          requestDraw();
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (e.key === '?') { e.preventDefault(); setHelpOpen(!st.helpOpen); return; }
      if (st.helpOpen || st.almanacOpen) return;

      if (PAN_KEYS[k]) {
        e.preventDefault();
        held.add(k);
        updatePan();
      } else if (k === '+' || k === '=') {
        e.preventDefault();
        const cam = cameraRef.current;
        cam.zoomByAnimated(cam.width * 0.5, cam.height * 0.5, 1.5, 220);
        requestDraw();
      } else if (k === '-' || k === '_') {
        e.preventDefault();
        const cam = cameraRef.current;
        cam.zoomByAnimated(cam.width * 0.5, cam.height * 0.5, 1 / 1.5, 220);
        requestDraw();
      } else if (k === 'l' && meta) {
        const ids: (string | null)[] = [null, ...meta.lenses.map((l) => l.id)];
        const curIdx = ids.indexOf(st.activeLensId);
        setLens(ids[(curIdx + (e.shiftKey ? -1 : 1) + ids.length) % ids.length]);
      } else if (k === 't') {
        toggleTheme();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (held.delete(k)) updatePan();
    };
    const onBlur = () => { if (held.size > 0) { held.clear(); updatePan(); } };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      cameraRef.current.setPanVelocity(0, 0);
    };
  }, [meta, closeSidePanel, toggleTheme, setLens, setAlmanacOpen, setHelpOpen, requestDraw]);

  // Pointer pan, pinch-zoom, double-click zoom, click picking
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    pointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (pointersRef.current.size === 2) {
      if (pendingTapRef.current !== null) { window.clearTimeout(pendingTapRef.current); pendingTapRef.current = null; }
      dragRef.current.active = false;
      wasPinchRef.current = true;
      const pts = Array.from(pointersRef.current.values());
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
        midX: (pts[0].x + pts[1].x) * 0.5,
        midY: (pts[0].y + pts[1].y) * 0.5,
      };
      setHoverInfo((h) => (h.picked ? { ...h, picked: null } : h));
      return;
    }

    if (pointersRef.current.size === 1) {
      wasPinchRef.current = false;
      dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      cameraRef.current.panByScreen(midX - pinchRef.current.midX, midY - pinchRef.current.midY);
      const ratio = dist / pinchRef.current.dist;
      if (Math.abs(ratio - 1) > 0.002) cameraRef.current.zoomAtScreen(midX, midY, ratio);
      pinchRef.current = { dist, midX, midY };
      requestDraw();
      return;
    }

    if (dragRef.current.active && !wasPinchRef.current) {
      const dx = e.clientX - dragRef.current.sx;
      const dy = e.clientY - dragRef.current.sy;
      if (Math.hypot(dx, dy) > 3) dragRef.current.moved = true;
      dragRef.current.sx = e.clientX;
      dragRef.current.sy = e.clientY;
      cameraRef.current.panByScreen(dx, dy);
      setHoverInfo((h) => (h.picked ? { ...h, picked: null } : h));
      requestDraw();
      return;
    }

    const [wx, wy] = cameraRef.current.screenToWorld(sx, sy);
    const picked = hitTestScreen(sx, sy, wx, wy, hitStateRef.current.banners, hexIndexRef.current);
    setHoverInfo({ x: e.clientX, y: e.clientY, picked });
    const nextHex = picked?.kind === 'hex' ? picked.hexId : -1;
    if (nextHex !== useAppStore.getState().hoveredHexId) setHoveredHex(nextHex);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (wasPinchRef.current) {
      if (pointersRef.current.size === 0) wasPinchRef.current = false;
      dragRef.current.active = false;
      return;
    }

    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved || !world) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    const now = performance.now();
    const DOUBLE_MS = 280;
    const prev = lastTapRef.current;
    if (now - prev.t <= DOUBLE_MS && Math.hypot(sx - prev.x, sy - prev.y) <= 22) {
      if (pendingTapRef.current !== null) { window.clearTimeout(pendingTapRef.current); pendingTapRef.current = null; }
      lastTapRef.current = { t: 0, x: 0, y: 0 };
      cameraRef.current.zoomByAnimated(sx, sy, 2.0, 260);
      requestDraw();
      return;
    }
    lastTapRef.current = { t: now, x: sx, y: sy };

    const [wx, wy] = cameraRef.current.screenToWorld(sx, sy);
    const picked = hitTestScreen(sx, sy, wx, wy, hitStateRef.current.banners, hexIndexRef.current);
    if (!picked) return;

    if (pendingTapRef.current !== null) window.clearTimeout(pendingTapRef.current);
    pendingTapRef.current = window.setTimeout(() => {
      pendingTapRef.current = null;
      if (picked.kind === 'city') {
        openCity(picked.city.id);
      } else if (picked.kind === 'hex') {
        const hid = picked.hexId;
        const cid = world.cbsa[hid];
        if (cid && cities.some((c) => c.id === cid) && cameraRef.current.scale >= 0.45) openCity(cid);
        else openState(world.st[hid]);
      }
    }, DOUBLE_MS);
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    cameraRef.current.zoomAtScreen(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0014));
    requestDraw();
  };

  if (loadErr) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6">
        <div className="atlas-panel-brass rounded-2xl p-6 max-w-lg space-y-2">
          <h1 className="font-display text-lg font-bold m-0" style={{ color: 'var(--brass-bright)' }}>
            {L('舆图数据加载异常', 'Data Bundle Load Error')}
          </h1>
          <p className="text-xs opacity-80 font-mono-num">{loadErr}</p>
        </div>
      </div>
    );
  }

  if (!meta || !world) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center font-display text-lg font-bold border animate-pulse"
          style={{ background: '#B83D32', borderColor: '#E8C574', color: '#FDF5E2' }}
        >
          坤
        </div>
        <div className="font-display text-sm tracking-widest" style={{ color: 'var(--brass-bright)' }}>
          {L('正在铺展《坤舆九州志》25 km 等面积六角舆图…', 'Loading TERRA SINICA 25 km Equal-Area Hex Atlas...')}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Layer 1: Backdrop Sea, Wave Patterns, DataV-Clipped Neighbor Land & Coastal Halo */}
      <canvas ref={bgCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none" />
      {/* Layer 2: WebGL2 25 km Flat Equal-Area Hex Terrain & Data Lenses */}
      <canvas ref={glCanvasRef} className="fixed inset-0 w-full h-full pointer-events-none" />
      {/* Layer 3: Interactive Canvas2D Overlay (Chinese Landforms, Rivers, 34 Province Ribbons, 3D Cities, SCS Inset, Banners) */}
      <canvas
        ref={fgCanvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { dragRef.current.active = false; pointersRef.current.clear(); }}
        onPointerLeave={() => {
          setHoverInfo((h) => (h.picked ? { ...h, picked: null } : h));
          setHoveredHex(-1);
        }}
        onWheel={onWheel}
        className="fixed inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      <TopBar meta={meta} cities={cities} states={states} onResetView={resetView} />

      <Minimap
        world={world}
        meta={meta}
        activeLens={activeLens}
        cameraRef={cameraRef}
        camTick={camTick}
        onJump={(wx, wy, immediate) => {
          if (immediate) cameraRef.current.jumpToWorld(wx, wy);
          else cameraRef.current.flyTo(wx, wy, cameraRef.current.scale, 320);
          requestDraw();
        }}
      />

      <LensDock lenses={meta.lenses} world={world} powerPlants={layersData?.power_plants ?? null} />

      <DetailDrawer
        selectedCity={selectedCity}
        selectedState={selectedState}
        world={world}
        cities={cities}
        stateByFips={stateByFips}
        onSelectCity={openCity}
        onSelectState={openState}
        onFlyClose={(x, y) => {
          cameraRef.current.flyTo(x, y, 2.2, 520);
          requestDraw();
        }}
        onClose={closeSidePanel}
      />

      <MapTooltip
        x={hoverInfo.x}
        y={hoverInfo.y}
        picked={hoverInfo.picked}
        world={world}
        activeLens={activeLens}
        stateByFips={stateByFips}
      />

      {almanacOpen && <AlmanacModal meta={meta} onClose={() => setAlmanacOpen(false)} />}
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
