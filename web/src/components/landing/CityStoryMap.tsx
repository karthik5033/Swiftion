import { useEffect, useMemo, useRef, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { WebMercatorViewport, type MapViewState } from '@deck.gl/core';
import { ColumnLayer, PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers';
import { H3HexagonLayer, TripsLayer } from '@deck.gl/geo-layers';
import { PathStyleExtension } from '@deck.gl/extensions';
import { cellToLatLng, polygonToCells } from 'h3-js';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import Map from 'react-map-gl/maplibre';
import type { MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useReducedMotion } from '../three/useReducedMotion';

/**
 * Bengaluru South, told on the real map: 3D buildings from the basemap, H3 res-9 demand
 * cells (the simulator's grid), and rider trips snapped to real roads (web/public/story/trips.json,
 * built by web/scripts/build_story_data.py from backend/rushless/geo.py).
 *
 * stage 0  hero: the live shift, slow orbit
 * stage 1  forecast: demand rises zone by zone
 * stage 2  reposition: idle riders drift to the busiest stores
 * stage 3  batch & route: one rider, two drops, drawn on the road
 * stage 4  monsoon: Silk Board floods, the route bends round it
 * stage 5  stock-out: nearest store is out of stock, HSR Sector 2 takes the order
 * stage 6  control room: RushLess fleet beside the ghost baseline on the same orders
 */
export type MapStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

type LngLat = [number, number];
interface Trip {
  path: LngLat[];
  ts: number[];
}
interface StoryData {
  stores: { id: string; name: string; lat: number; lon: number }[];
  flood: { name: string; lat: number; lon: number; radius_m: number }[];
  hotspots: [number, number, number, number][];
  bbox: { south: number; north: number; west: number; east: number };
  loop: number;
  fleet: Trip[];
  reposition: Trip[];
  batch: { route: Trip; drops: LngLat[] };
  monsoon: { direct: Trip; detour: Trip };
  stockout: { nearest: Trip; reroute: Trip; customer: LngLat };
}
interface Cell {
  id: string;
  v: number;
  d: number;
  /** metres from the zone centre, for the forecast scan */
  dc: number;
}

let dataPromise: Promise<StoryData> | null = null;
const loadData = () => (dataPromise ??= fetch('/story/trips.json').then((r) => r.json() as Promise<StoryData>));

// ---------- easing ----------
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const CLIP_T: Record<MapStage, number> = { 0: 60, 1: 9.5, 2: 9.5, 3: 10.5, 4: 12, 5: 11, 6: 60 };
const STILL: Record<MapStage, number> = { 0: 24, 1: 6, 2: 5.5, 3: 7.5, 4: 8, 5: 7.8, 6: 30 };

type View = { longitude: number; latitude: number; zoom: number; pitch: number; bearing: number };
type RGBA = [number, number, number, number];
const withA = (c: RGBA, a: number): RGBA => [c[0], c[1], c[2], Math.round(c[3] * a)];
const VIEWS: Record<MapStage, View> = {
  0: { longitude: 77.6305, latitude: 12.9185, zoom: 13.35, pitch: 58, bearing: -18 },
  1: { longitude: 77.632, latitude: 12.9205, zoom: 13.45, pitch: 60, bearing: -28 },
  2: { longitude: 77.636, latitude: 12.917, zoom: 13.75, pitch: 54, bearing: -8 },
  3: { longitude: 77.6488, latitude: 12.9142, zoom: 15.15, pitch: 62, bearing: -34 },
  4: { longitude: 77.6275, latitude: 12.9185, zoom: 14.1, pitch: 58, bearing: 14 },
  5: { longitude: 77.6325, latitude: 12.9228, zoom: 12.85, pitch: 42, bearing: 38 },
  6: { longitude: 77.6305, latitude: 12.9205, zoom: 12.85, pitch: 45, bearing: -12 },
};

type Bounds = [number, number, number, number];
const FIT: Partial<Record<MapStage, Bounds>> = {
  1: [77.603, 12.899, 77.648, 12.94],
  2: [77.606, 12.9, 77.65, 12.938],
  3: [77.6435, 12.9085, 77.6545, 12.919],
  4: [77.607, 12.907, 77.647, 12.933],
  5: [77.617, 12.909, 77.648, 12.937],
  6: [77.603, 12.898, 77.657, 12.942],
};

/** What the viewer should notice, in order. `at` is seconds into the clip. */
const BEATS: Partial<Record<MapStage, { at: number; text: string }[]>> = {
  1: [
    { at: 0, text: 'Reading order history, rain and the match calendar' },
    { at: 1, text: 'Scanning every zone for orders 20 minutes ahead' },
    { at: 3.6, text: 'Hotspots rise in HSR, Koramangala and BTM' },
    { at: 6.4, text: 'Peak zones flagged for rider staging' },
  ],
  2: [
    { at: 0, text: 'Idle riders are scattered across the zone' },
    { at: 1.2, text: 'Each is sent to a store the forecast flagged' },
    { at: 4.6, text: 'They wait where the next orders will be' },
    { at: 7, text: 'The peak is absorbed: shorter pickup legs' },
  ],
  3: [
    { at: 0, text: 'Two orders from the same society, minutes apart' },
    { at: 1.2, text: 'The PyVRP solver batches them into one trip' },
    { at: 4, text: 'One gate entry, two doorsteps' },
    { at: 6.4, text: 'Both delivered inside the quoted window' },
  ],
  4: [
    { at: 0, text: 'Rain: every rider slows to 0.7×, 20 → 14 km/h' },
    { at: 1.2, text: 'Silk Board junction floods' },
    { at: 2.4, text: 'The shortest route runs straight through it' },
    { at: 4.8, text: 'The flood-aware router bends around it' },
    { at: 8, text: 'The ETA window widens instead of lying' },
  ],
  5: [
    { at: 0, text: 'A new order lands' },
    { at: 1.2, text: 'The nearest store is out of one item' },
    { at: 3.4, text: 'HSR Sector 2 can deliver it sooner' },
    { at: 7.2, text: 'Delivered: 11.1 min avg vs 25.8 baseline' },
  ],
};
const HOTSPOT_NAMES = ['HSR Layout', 'Koramangala', 'BTM Layout'];
const SCAN_M = 4200;
const SCAN_AT: [number, number] = [1, 4.6];

function theme(night: boolean) {
  return night
    ? {
        style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
        building: '#202226',
        accent: [169, 192, 138] as [number, number, number],
        head: [246, 250, 240] as [number, number, number],
        trail: [205, 224, 176] as [number, number, number],
        ghost: [150, 153, 160] as [number, number, number],
        text: [240, 239, 235, 255] as RGBA,
        chipBg: [24, 25, 27, 230] as RGBA,
        chipEdge: [255, 255, 255, 40] as RGBA,
        dim: 0.35,
      }
    : {
        style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
        building: '#e4e1d9',
        accent: [92, 116, 64] as [number, number, number],
        head: [29, 30, 32] as [number, number, number],
        trail: [92, 116, 64] as [number, number, number],
        ghost: [96, 92, 86] as [number, number, number],
        text: [29, 30, 32, 255] as RGBA,
        chipBg: [255, 255, 255, 240] as RGBA,
        chipEdge: [29, 30, 32, 30] as RGBA,
        dim: 0.45,
      };
}

/** where each trip's rider is at time `now` (straight-line interpolation between road vertices) */
function heads(trips: Trip[], now: number, out: LngLat[] = []) {
  out.length = 0;
  for (const t of trips) {
    const ts = t.ts;
    if (now < ts[0] || now > ts[ts.length - 1]) continue;
    let i = 1;
    while (i < ts.length - 1 && ts[i] < now) i++;
    const k = clamp01((now - ts[i - 1]) / Math.max(1e-6, ts[i] - ts[i - 1]));
    const a = t.path[i - 1];
    const b = t.path[i];
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  }
  return out;
}

const shift = (t: Trip, dt: number): Trip => ({ path: t.path, ts: t.ts.map((x) => x + dt) });
const endOf = (t: Trip) => t.ts[t.ts.length - 1];
const dashExt = [new PathStyleExtension({ dash: true })];
// movement draws over the demand columns, never hidden inside them
const ON_TOP = { depthCompare: 'always', depthWriteEnabled: false } as const;

interface Props {
  stage?: MapStage;
  night?: boolean;
  className?: string;
}

export default function CityStoryMap({ stage = 0, night = false, className = '' }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapRef>(null);
  const reducedMotion = useReducedMotion();
  const th = useMemo(() => theme(night), [night]);
  const [data, setData] = useState<StoryData | null>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  if (inView && !seen) setSeen(true);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const clock = useRef({ t: 0, g: 0 });
  const [frame, setFrame] = useState(() => ({ t: 0, g: 0, view: { ...VIEWS[stage] } as View }));

  useEffect(() => {
    let live = true;
    loadData().then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.01 });
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    io.observe(el);
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  // narrow frames zoom out so the whole zone stays in shot
  const zoomFit = Math.min(0, Math.log2(size.w / (size.h * 1.7)) * 0.85);
  const fitted = useMemo(() => {
    const out: Partial<Record<MapStage, View>> = {};
    if (size.w < 50 || size.h < 50) return out;
    for (const [k, b] of Object.entries(FIT) as [string, Bounds][]) {
      const s = Number(k) as MapStage;
      const pad = Math.min(36, size.w * 0.06, size.h * 0.08);
      const f = new WebMercatorViewport({ width: size.w, height: size.h }).fitBounds(
        [
          [b[0], b[1]],
          [b[2], b[3]],
        ],
        { padding: pad },
      );
      // a pitched camera magnifies the foreground; back off a little so the far edge stays in
      out[s] = { ...VIEWS[s], longitude: f.longitude, latitude: f.latitude, zoom: f.zoom + 0.1 - VIEWS[s].pitch / 400 };
    }
    return out;
  }, [size.w, size.h]);
  const targetView = (s: MapStage, g: number): View => {
    const v = fitted[s] ?? { ...VIEWS[s], zoom: VIEWS[s].zoom + zoomFit };
    return { ...v, bearing: s === 0 || s === 6 ? v.bearing + g * (s === 0 ? 1.4 : 0.8) : v.bearing };
  };

  // restart the clip on a stage change; the camera keeps its position and eases over
  useEffect(() => {
    clock.current.t = reducedMotion ? STILL[stage] : 0;
    if (reducedMotion) setFrame({ t: STILL[stage], g: STILL[stage], view: targetView(stage, 0) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, reducedMotion, zoomFit, fitted]);

  useEffect(() => {
    if (!inView || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      const c = clock.current;
      c.t = (c.t + dt) % CLIP_T[stage];
      c.g += dt;
      setFrame((f) => {
        const goal = targetView(stage, c.g);
        const k = 1 - Math.exp(-1.5 * dt); // critically-damped feel: eases out of every move
        const v = f.view;
        return {
          t: c.t,
          g: c.g,
          view: {
            longitude: v.longitude + (goal.longitude - v.longitude) * k,
            latitude: v.latitude + (goal.latitude - v.latitude) * k,
            zoom: v.zoom + (goal.zoom - v.zoom) * k,
            pitch: v.pitch + (goal.pitch - v.pitch) * k,
            bearing: v.bearing + (goal.bearing - v.bearing) * k,
          },
        };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reducedMotion, stage, zoomFit, fitted]);

  // demand surface on the simulator's own grid: H3 resolution 9 over the zone
  const cells = useMemo<Cell[]>(() => {
    if (!data) return [];
    const b = data.bbox;
    const ids = polygonToCells(
      [
        [b.south, b.west],
        [b.south, b.east],
        [b.north, b.east],
        [b.north, b.west],
      ],
      9,
    );
    const raw = ids.map((id) => {
      const [lat, lon] = cellToLatLng(id);
      let v = 0;
      let d = Infinity;
      const cy = (b.south + b.north) / 2;
      const cx = (b.west + b.east) / 2;
      const dc = Math.hypot((lat - cy) * 110574, (lon - cx) * 108800);
      for (const [w, hl, ho, s] of data.hotspots) {
        const dd = (lat - hl) ** 2 + (lon - ho) ** 2;
        v += w * Math.exp(-dd / (2 * s * s));
        d = Math.min(d, Math.sqrt(dd));
      }
      return { id, v, d, dc };
    });
    const max = Math.max(...raw.map((c) => c.v));
    return raw.map((c) => ({ ...c, v: c.v / max }));
  }, [data]);

  const fleet = useMemo(() => (data ? [...data.fleet, ...data.fleet.map((t) => shift(t, -data.loop))] : []), [data]);
  // ghost baseline: same orders, same roads and speed cap, but it leaves later (nearest store,
  // first free rider, no pre-positioning), so each delivery lands about 1.5x later
  const ghosts = useMemo(() => {
    if (!data) return [];
    const late = data.fleet.map((t) => shift(t, (t.ts[t.ts.length - 1] - t.ts[0]) * 0.5));
    return [...late, ...late.map((t) => shift(t, -data.loop)), ...late.map((t) => shift(t, -2 * data.loop))];
  }, [data]);

  const layers = useMemo(() => {
    if (!data) return [];
    const { t, g } = frame;
    const T = CLIP_T[stage];
    const A = th.accent;
    const fleetTime = g % data.loop;
    const out: unknown[] = [];

    // --- demand columns ---
    let demand = (c: Cell) => 0.32 + 0.08 * Math.sin(g * 0.7 + c.d * 400); // hero: the city breathing
    let demandOpacity = 0.42;
    if (stage === 1) {
      const fall = easeInOut(seg(t, T - 1.3, T - 0.2));
      const ring = easeInOut(seg(t, SCAN_AT[0], SCAN_AT[1])) * SCAN_M;
      demand = (c) => 0.75 * easeOut(clamp01((ring - c.dc) / 900)) * (1 - fall);
      demandOpacity = 0.85;
    } else if (stage === 2) {
      // riders arriving soak up the peak
      const absorb = easeInOut(seg(t, 1.2, 5.5));
      demand = () => 0.75 - absorb * 0.45;
      demandOpacity = 0.6;
    } else if (stage >= 3) {
      demand = () => 0.015; // close-up: demand becomes a flat tint so the route reads
      demandOpacity = stage === 5 ? 0 : stage === 6 ? 0.18 : 0.3;
    }
    out.push(
      new H3HexagonLayer<Cell>({
        id: 'demand',
        data: cells,
        getHexagon: (c) => c.id,
        extruded: true,
        coverage: 0.78,
        elevationScale: 1,
        getElevation: (c) => c.v * c.v * 800 * demand(c),
        getFillColor: (c) => [A[0], A[1], A[2], 10 + Math.round(c.v * c.v * 200)],
        material: { ambient: 0.55, diffuse: 0.7, shininess: 24, specularColor: [255, 255, 255] },
        opacity: demandOpacity,
        updateTriggers: { getElevation: [stage, Math.round(t * 40), Math.round(g * 10)] },
      }),
    );

    // --- live fleet (ambient everywhere, the star of the hero) ---
    const overview = stage === 0 || stage === 6;
    if (stage === 6) {
      out.push(
        new TripsLayer<Trip>({
          id: 'ghost',
          parameters: ON_TOP,
          data: ghosts,
          getPath: (d) => d.path,
          getTimestamps: (d) => d.ts,
          getColor: th.ghost,
          widthMinPixels: 2.2,
          capRounded: true,
          jointRounded: true,
          fadeTrail: true,
          trailLength: 10,
          currentTime: fleetTime,
          opacity: 0.85,
        }),
        new ScatterplotLayer<LngLat>({
          id: 'ghost-head',
          parameters: ON_TOP,
          data: heads(ghosts, fleetTime),
          getPosition: (d) => d,
          getFillColor: th.ghost,
          radiusMinPixels: 2.6,
          radiusMaxPixels: 2.6,
          updateTriggers: { getPosition: fleetTime },
        }),
      );
    }
    const fleetOpacity = overview ? 1 : th.dim * 0.6;
    out.push(
      new TripsLayer<Trip>({
        id: 'fleet',
          parameters: ON_TOP,
        data: fleet,
        getPath: (d) => d.path,
        getTimestamps: (d) => d.ts,
        getColor: th.trail,
        widthMinPixels: overview ? 3.2 : 1.6,
        capRounded: true,
        jointRounded: true,
        fadeTrail: true,
        trailLength: 12,
        currentTime: fleetTime,
        opacity: fleetOpacity,
      }),
    );
    if (overview) {
      const h = heads(fleet, fleetTime);
      out.push(
        new ScatterplotLayer<LngLat>({
          id: 'fleet-halo',
          parameters: ON_TOP,
          data: h,
          getPosition: (d) => d,
          getFillColor: [A[0], A[1], A[2], 70],
          radiusMinPixels: 9,
          radiusMaxPixels: 9,
          updateTriggers: { getPosition: fleetTime },
        }),
        new ScatterplotLayer<LngLat>({
          id: 'fleet-head',
          parameters: ON_TOP,
          data: h,
          getPosition: (d) => d,
          getFillColor: th.head,
          radiusMinPixels: 2.6,
          radiusMaxPixels: 2.6,
          updateTriggers: { getPosition: fleetTime },
        }),
      );
    }

    // --- reposition ---
    if (stage === 2) {
      const now = 0.6 + easeInOut(seg(t, 0.4, T - 1.6)) * Math.max(...data.reposition.map(endOf));
      const fade = 1 - easeInOut(seg(t, T - 0.9, T - 0.1));
      out.push(
        new TripsLayer<Trip>({
          id: 'repo',
          parameters: ON_TOP,
          data: data.reposition,
          getPath: (d) => d.path,
          getTimestamps: (d) => d.ts,
          getColor: A,
          widthMinPixels: 3.2,
          capRounded: true,
          jointRounded: true,
          fadeTrail: true,
          trailLength: 14,
          currentTime: now,
          opacity: fade,
        }),
        new ScatterplotLayer<LngLat>({
          id: 'repo-head',
          parameters: ON_TOP,
          data: heads(data.reposition, Math.min(now, Math.max(...data.reposition.map(endOf)) - 0.01)),
          getPosition: (d) => d,
          getFillColor: th.head,
          getLineColor: A,
          stroked: true,
          lineWidthMinPixels: 3,
          radiusMinPixels: 4,
          radiusMaxPixels: 4,
          opacity: fade,
          updateTriggers: { getPosition: now },
        }),
      );
    }

    // --- batch & route ---
    const chips: { pos: LngLat; text: string; a: number }[] = [];
    const win = (a: number, b: number) => easeOut(seg(t, a, a + 0.45)) * (1 - easeOut(seg(t, b, b + 0.45)));
    if (stage === 3) {
      const r = data.batch.route;
      const draw = easeInOut(seg(t, 1.2, 6.2));
      const fade = 1 - easeInOut(seg(t, T - 1, T - 0.2));
      const now = draw * endOf(r);
      out.push(
        new TripsLayer<Trip>({
          id: 'batch',
          parameters: ON_TOP,
          data: [r],
          getPath: (d) => d.path,
          getTimestamps: (d) => d.ts,
          getColor: A,
          widthMinPixels: 5,
          capRounded: true,
          jointRounded: true,
          trailLength: 1e4,
          currentTime: now,
          opacity: fade,
        }),
      );
      data.batch.drops.forEach((p, i) => {
        const land = easeOut(seg(t, 0.3 + i * 0.25, 0.9 + i * 0.25));
        const pulse = (t * 0.8 + i * 0.4) % 1;
        out.push(
          new ScatterplotLayer<LngLat>({
            id: `drop-ring-${i}`,
            data: [p],
            getPosition: (d) => d,
            filled: false,
            stroked: true,
            getLineColor: [A[0], A[1], A[2], Math.round((1 - pulse) * 220)],
            lineWidthMinPixels: 1.5,
            getRadius: 14 + pulse * 70,
            opacity: land * fade,
            updateTriggers: { getRadius: pulse, getLineColor: pulse },
          }),
          new ColumnLayer<LngLat>({
            id: `drop-pin-${i}`,
            data: [p],
            getPosition: (d) => d,
            diskResolution: 20,
            radius: 6,
            getElevation: 90 * land,
            getFillColor: A,
            opacity: fade,
            updateTriggers: { getElevation: land },
          }),
        );
      });
      if (draw > 0 && draw < 1) {
        out.push(
          new ScatterplotLayer<LngLat>({
            id: 'batch-head',
          parameters: ON_TOP,
            data: heads([r], now),
            getPosition: (d) => d,
            getFillColor: th.head,
            getLineColor: A,
            stroked: true,
            lineWidthMinPixels: 3,
            radiusMinPixels: 5,
            radiusMaxPixels: 5,
            updateTriggers: { getPosition: now },
          }),
        );
      }
      chips.push({ pos: data.batch.drops[0], text: '2 drops · 1 gate entry', a: win(1.4, 5.6) * fade });
      chips.push({ pos: data.batch.drops[1], text: '✓ Delivered inside the ETA window', a: win(6.4, T - 1.2) * fade });
    }

    // --- monsoon ---
    if (stage === 4) {
      const rain = easeInOut(seg(t, 0, 1.4));
      const fade = 1 - easeInOut(seg(t, T - 1, T - 0.2));
      const breathe = 1 + 0.06 * Math.sin(g * 2);
      out.push(
        new ScatterplotLayer({
          id: 'flood',
          parameters: ON_TOP,
          data: data.flood,
          getPosition: (d: StoryData['flood'][number]) => [d.lon, d.lat],
          getRadius: (d: StoryData['flood'][number]) => d.radius_m * breathe,
          getFillColor: [96, 165, 250, 55],
          getLineColor: [147, 197, 253, 200],
          stroked: true,
          lineWidthMinPixels: 1.2,
          opacity: rain * fade,
          updateTriggers: { getRadius: breathe },
        }),
        new PathLayer<Trip>({
          id: 'direct',
          parameters: ON_TOP,
          data: [data.monsoon.direct],
          getPath: (d: Trip) => d.path,
          getColor: [245, 158, 11, 230],
          widthMinPixels: 2.5,
          getDashArray: [3, 2.5],
          dashJustified: true,
          extensions: dashExt,
          opacity: easeOut(seg(t, 0.8, 1.8)) * fade,
        } as never),
      );
      const d = data.monsoon.detour;
      const draw = easeInOut(seg(t, 2.4, 7.4));
      out.push(
        new TripsLayer<Trip>({
          id: 'detour',
          parameters: ON_TOP,
          data: [d],
          getPath: (x) => x.path,
          getTimestamps: (x) => x.ts,
          getColor: A,
          widthMinPixels: 5,
          capRounded: true,
          jointRounded: true,
          trailLength: 1e4,
          currentTime: draw * endOf(d),
          opacity: fade,
        }),
      );
      if (draw > 0 && draw < 1) {
        out.push(
          new ScatterplotLayer<LngLat>({
            id: 'detour-head',
          parameters: ON_TOP,
            data: heads([d], draw * endOf(d)),
            getPosition: (x) => x,
            getFillColor: th.head,
            getLineColor: A,
            stroked: true,
            lineWidthMinPixels: 3,
            radiusMinPixels: 5,
            radiusMaxPixels: 5,
            updateTriggers: { getPosition: draw },
          }),
        );
      }
      const silk = data.flood[0];
      chips.push({ pos: [silk.lon, silk.lat], text: 'Silk Board flooded · rerouted', a: win(1.2, T - 1.4) * fade });
    }
    // --- stock-out: nearest store can't fill the basket, the next-soonest store takes it ---
    if (stage === 5) {
      const so = data.stockout;
      const fade = 1 - easeInOut(seg(t, T - 0.9, T - 0.15));
      const kora = data.stores[1];
      const hsr = data.stores[0];
      const amberPulse = (g * 0.9) % 1;
      const draw = easeInOut(seg(t, 3.4, 7));
      const now = draw * endOf(so.reroute);
      const land = easeOut(seg(t, 0.2, 0.8));
      const custPulse = (t * 0.8) % 1;
      out.push(
        new ScatterplotLayer({
          id: 'oos-ring',
          parameters: ON_TOP,
          data: [kora],
          getPosition: (d: StoryData['stores'][number]) => [d.lon, d.lat],
          filled: true,
          stroked: true,
          getFillColor: [245, 158, 11, 40],
          getLineColor: [245, 158, 11, Math.round((1 - amberPulse) * 230)],
          lineWidthMinPixels: 2,
          getRadius: 70 + amberPulse * 160,
          opacity: easeOut(seg(t, 0.9, 1.5)) * fade,
          updateTriggers: { getRadius: amberPulse, getLineColor: amberPulse },
        }),
        new PathLayer<Trip>({
          id: 'oos-nearest',
          parameters: ON_TOP,
          data: [so.nearest],
          getPath: (d: Trip) => d.path,
          getColor: th.ghost,
          widthMinPixels: 2.5,
          getDashArray: [3, 2.5],
          dashJustified: true,
          extensions: dashExt,
          opacity: easeOut(seg(t, 0.9, 1.8)) * (1 - 0.7 * easeInOut(seg(t, 2.8, 3.4))) * fade,
        } as never),
        new TripsLayer<Trip>({
          id: 'oos-reroute',
          parameters: ON_TOP,
          data: [so.reroute],
          getPath: (d) => d.path,
          getTimestamps: (d) => d.ts,
          getColor: A,
          widthMinPixels: 5,
          capRounded: true,
          jointRounded: true,
          trailLength: 1e4,
          currentTime: now,
          opacity: fade,
        }),
        new ScatterplotLayer<LngLat>({
          id: 'oos-cust-ring',
          parameters: ON_TOP,
          data: [so.customer],
          getPosition: (d) => d,
          filled: false,
          stroked: true,
          getLineColor: [A[0], A[1], A[2], Math.round((1 - custPulse) * 220)],
          lineWidthMinPixels: 1.5,
          getRadius: 20 + custPulse * 110,
          opacity: land * fade,
          updateTriggers: { getRadius: custPulse, getLineColor: custPulse },
        }),
        new ColumnLayer<LngLat>({
          id: 'oos-cust-pin',
          data: [so.customer],
          getPosition: (d) => d,
          diskResolution: 20,
          radius: 9,
          getElevation: 140 * land,
          getFillColor: A,
          opacity: fade,
          updateTriggers: { getElevation: land },
        }),
      );
      if (draw > 0 && draw < 1) {
        out.push(
          new ScatterplotLayer<LngLat>({
            id: 'oos-head',
            parameters: ON_TOP,
            data: heads([so.reroute], now),
            getPosition: (d) => d,
            getFillColor: th.head,
            getLineColor: A,
            stroked: true,
            lineWidthMinPixels: 3,
            radiusMinPixels: 5,
            radiusMaxPixels: 5,
            updateTriggers: { getPosition: now },
          }),
        );
      }
      chips.push({ pos: so.customer, text: 'New order', a: win(0.4, 2.4) * fade });
      chips.push({ pos: [kora.lon, kora.lat], text: 'Nearest store · out of stock', a: win(1.2, 3.6) * fade });
      chips.push({ pos: [hsr.lon, hsr.lat], text: 'HSR Sector 2 · bag ready on arrival', a: win(3.4, 6.4) * fade });
      chips.push({ pos: so.customer, text: '✓ Delivered · 11.1 min avg vs 25.8 baseline', a: win(7.2, T - 1.1) * fade });
    }
    if (stage === 1) {
      const scan = seg(t, SCAN_AT[0], SCAN_AT[1]);
      const b = data.bbox;
      const centre: LngLat = [(b.west + b.east) / 2, (b.south + b.north) / 2];
      if (scan > 0 && scan < 1) {
        out.push(
          new ScatterplotLayer<LngLat>({
            id: 'scan',
            parameters: ON_TOP,
            data: [centre],
            getPosition: (d) => d,
            filled: true,
            stroked: true,
            getFillColor: [A[0], A[1], A[2], 18],
            getLineColor: [A[0], A[1], A[2], 210],
            lineWidthMinPixels: 2,
            getRadius: easeInOut(scan) * SCAN_M,
            opacity: 1 - easeInOut(seg(scan, 0.75, 1)),
            updateTriggers: { getRadius: scan },
          }),
        );
      }
      data.hotspots.slice(0, 3).forEach((h, i) => {
        chips.push({ pos: [h[2], h[1]], text: `${HOTSPOT_NAMES[i]} · peak`, a: win(3.6 + i * 0.45, T - 1.5) });
      });
    }
    if (stage === 2) {
      const s = data.stores[0];
      chips.push({ pos: [s.lon, s.lat], text: 'Riders wait where orders will be', a: win(2, T - 1.4) });
    }

    // --- dark stores: light beacons + a slow sonar ring ---
    const pulse = (g * 0.45) % 1;
    out.push(
      new ColumnLayer({
        id: 'beacon',
        data: data.stores,
        getPosition: (d: StoryData['stores'][number]) => [d.lon, d.lat],
        diskResolution: 24,
        radius: 16,
        getElevation: stage >= 3 && stage !== 6 ? 150 : 520,
        updateTriggers: { getElevation: stage },
        getFillColor: [A[0], A[1], A[2], 230],
        material: { ambient: 0.9, diffuse: 0.3 },
      }),
      new ScatterplotLayer({
        id: 'sonar',
          parameters: ON_TOP,
        data: data.stores,
        getPosition: (d: StoryData['stores'][number]) => [d.lon, d.lat],
        filled: false,
        stroked: true,
        getLineColor: [A[0], A[1], A[2], Math.round((1 - pulse) * 200)],
        lineWidthMinPixels: 1.4,
        getRadius: 60 + pulse * 420,
        updateTriggers: { getRadius: pulse, getLineColor: pulse },
      }),
      new TextLayer({
        id: 'store-names',
        parameters: ON_TOP,
        data: data.stores,
        getPosition: (d: StoryData['stores'][number]) => [d.lon, d.lat, 560],
        getText: (d: StoryData['stores'][number]) => d.name.toUpperCase(),
        getSize: 10,
        getColor: th.text,
        fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
        characterSet: 'auto',
        getPixelOffset: [0, -10],
        opacity: 0.7,
      }),
      new TextLayer<(typeof chips)[number]>({
        id: 'chips',
        parameters: ON_TOP,
        data: chips.filter((c) => c.a > 0.01),
        getPosition: (d) => [d.pos[0], d.pos[1], 160],
        getText: (d) => d.text,
        getSize: 12,
        getColor: (d) => withA(th.text, d.a),
        background: true,
        getBackgroundColor: (d) => withA(th.chipBg, d.a),
        getBorderColor: (d) => withA(th.chipEdge, d.a),
        getBorderWidth: 1,
        backgroundPadding: [10, 6],
        backgroundBorderRadius: 999,
        fontFamily: "'Instrument Sans Variable', system-ui, sans-serif",
        characterSet: 'auto',
        getPixelOffset: (d) => [0, -22 - (1 - d.a) * 6],
        updateTriggers: {
          getColor: chips.map((c) => c.a),
          getBackgroundColor: chips.map((c) => c.a),
          getBorderColor: chips.map((c) => c.a),
          getPixelOffset: chips.map((c) => c.a),
        },
      }),
    );
    return out;
  }, [data, frame, stage, th, cells, fleet, ghosts]);

  const onMapLoad = () => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    // a calm, label-free basemap: our own labels carry the story
    for (const l of map.getStyle().layers ?? []) {
      if (l.type === 'symbol') map.setLayoutProperty(l.id, 'visibility', 'none');
    }
    const src = Object.keys(map.getStyle().sources ?? {})[0];
    if (src && !map.getLayer('story-buildings')) {
      map.addLayer({
        id: 'story-buildings',
        type: 'fill-extrusion',
        source: src,
        'source-layer': 'building',
        minzoom: 12,
        paint: {
          'fill-extrusion-color': th.building,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.92,
        },
      });
    }
  };

  return (
    <div ref={wrap} className={`relative h-full w-full overflow-hidden ${className}`} aria-hidden="true">
      {seen ? (
        <DeckGL viewState={frame.view as MapViewState} controller={false} layers={layers as never} style={{ position: 'absolute', inset: '0' }}>
          <Map
            workerUrl={workerUrl}
            key={th.style}
            ref={mapRef}
            mapStyle={th.style}
            onLoad={onMapLoad}
            attributionControl={{ compact: true }}
            interactive={false}
          />
        </DeckGL>
      ) : null}
      {stage === 4 ? <div className="story-rain pointer-events-none absolute inset-0" style={{ opacity: easeOut(seg(frame.t, 0, 1.2)) * (1 - easeInOut(seg(frame.t, CLIP_T[4] - 1, CLIP_T[4] - 0.2))) }} /> : null}
      <StoryHud stage={stage} t={frame.t} />
    </div>
  );
}

function StoryHud({ stage, t }: { stage: MapStage; t: number }) {
  const beats = BEATS[stage];
  if (!beats) return null;
  let i = 0;
  while (i < beats.length - 1 && t >= beats[i + 1].at) i++;
  return (
    <div className="pointer-events-none absolute left-3 top-3 right-3 sm:left-4 sm:top-4 sm:right-auto sm:max-w-[360px]">
      <div className="rounded-xl border border-edge bg-night-2/90 px-3.5 py-2.5 shadow-[0_6px_24px_rgb(0_0_0/0.08)] backdrop-blur">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-haze tabular-nums">
          <span className="text-glow">Step {i + 1}/{beats.length}</span>
          <span className="flex flex-1 gap-1">
            {beats.map((b, k) => (
              <span key={b.at} className="h-[3px] flex-1 overflow-hidden rounded-full bg-fg/10">
                <span
                  className="block h-full origin-left bg-glow"
                  style={{ transform: `scaleX(${k < i ? 1 : k > i ? 0 : clamp01((t - b.at) / ((beats[k + 1]?.at ?? CLIP_T[stage]) - b.at))})` }}
                />
              </span>
            ))}
          </span>
        </div>
        <div key={i} className="story-beat mt-1.5 text-[13px] sm:text-sm leading-snug text-fg">
          {beats[i].text}
        </div>
      </div>
    </div>
  );
}
