import type * as THREE from 'three';
import { HEX_SIZE } from './cityAssets';
import { buildCityRoutes } from './cityRoutes';

export interface HexTileData {
  index: number;
  x: number;
  z: number;
  isAlt: boolean;
  isStreet: boolean;
  isBlock: boolean;
  demand: number;
  isLake: boolean;
  isFlood: boolean;
  isStore: boolean;
  hasBuilding: boolean;
}

export interface BuildingData {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
}

export interface StoreData {
  name: string;
  q: number;
  r: number;
  x: number;
  z: number;
  rotY: number;
}

export interface TreeData {
  x: number;
  z: number;
  scale: number;
}

export interface RainDropSeed {
  x: number;
  z: number;
  phase: number;
  speed: number;
}

export interface CityLayout {
  hexes: HexTileData[];
  buildings: BuildingData[];
  towers: BuildingData[];
  stores: StoreData[];
  trees: TreeData[];
  hotspotCoords: [number, number][];
  lakeCenter: [number, number];
  floodCenter: [number, number];
  baseRoutes: THREE.CatmullRomCurve3[];
  loopRoutes: THREE.CatmullRomCurve3[];
  monsoonRoutes: THREE.CatmullRomCurve3[];
  ghostRoutes: THREE.CatmullRomCurve3[];
  rainSeeds: RainDropSeed[];
}

const STORE_SPECS = [
  { name: 'Koramangala', q: -2, r: -3, rotY: 0.22 },
  { name: 'HSR', q: 2, r: -1, rotY: 0.4 },
  { name: 'BTM', q: -4, r: 3, rotY: 0.58 },
] as const;

const FLOOD_HEX_KEYS = new Set(['-1,4', '0,4', '-1,5']);

export function hexToWorld(q: number, r: number): [number, number] {
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SIZE * 1.5 * r;
  return [x, z];
}

export function isStreetCoord(q: number, r: number): boolean {
  return r === -4 || r === 0 || r === 4 || q === -5 || q === -1 || q === 3;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function getZoneIndex(q: number, r: number): number {
  const rowBand = r < -4 ? 0 : r < 0 ? 1 : r < 4 ? 2 : 3;
  const colBand = q < -5 ? 0 : q < -1 ? 1 : q < 3 ? 2 : 3;
  return rowBand * 4 + colBand;
}

export function buildCityLayout(): CityLayout {
  const rand = mulberry32(202607);
  const gridRadius = 10; // 331 hex tiles inside rounded-hex plinth

  const lakeCenter: [number, number] = [2.25, 1.35];
  const hotspotCoords: [number, number][] = [
    [-1.45, -1.08], // Koramangala
    [0.62, -0.36], // HSR
    [-1.04, 1.08], // BTM
    [-0.45, 2.25], // Bommanahalli
  ];
  const floodCenter: [number, number] = [0.62, 1.56];

  const storeKeyMap = new Map<string, number>();
  STORE_SPECS.forEach((s, idx) => {
    storeKeyMap.set(`${s.q},${s.r}`, idx);
  });

  const hexes: HexTileData[] = [];
  const blockCandidates: { hexIdx: number; zone: number; x: number; z: number }[] = [];
  const shoreCandidates: { x: number; z: number; dist: number }[] = [];

  let idx = 0;
  for (let q = -gridRadius; q <= gridRadius; q++) {
    const r1 = Math.max(-gridRadius, -q - gridRadius);
    const r2 = Math.min(gridRadius, -q + gridRadius);
    for (let r = r1; r <= r2; r++) {
      const [x, z] = hexToWorld(q, r);
      const key = `${q},${r}`;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));

      const dLake = dist2(x, z, lakeCenter[0], lakeCenter[1]);
      const isLake = dLake < 0.8;
      const isFlood = !isLake && FLOOD_HEX_KEYS.has(key);
      const isStore = !isLake && storeKeyMap.has(key);
      const isStreet = !isLake && (isStreetCoord(q, r) || ring === 8);
      const isBlock = !isLake && !isFlood && !isStore && !isStreet && ring <= 7 && dLake >= 1.24;

      let demand = 0.06 + rand() * 0.1;
      for (const [hx, hz] of hotspotCoords) {
        const d = dist2(x, z, hx, hz);
        demand += Math.exp(-(d * d) / 0.9) * 0.82;
      }
      demand = Math.min(1, isLake ? 0 : demand);

      const hexIdx = idx++;
      hexes.push({
        index: hexIdx,
        x,
        z,
        isAlt: ((q - r) & 1) === 0,
        isStreet,
        isBlock,
        demand,
        isLake,
        isFlood,
        isStore,
        hasBuilding: false,
      });

      if (isBlock) {
        blockCandidates.push({ hexIdx, zone: getZoneIndex(q, r), x, z });
      } else if (!isLake && !isFlood && !isStore && !isStreet && dLake >= 0.84 && dLake <= 1.32 && ring <= 9) {
        shoreCandidates.push({ x, z, dist: dLake });
      }
    }
  }

  const stores: StoreData[] = STORE_SPECS.map((s) => {
    const [x, z] = hexToWorld(s.q, s.r);
    return { name: s.name, q: s.q, r: s.r, x, z, rotY: s.rotY };
  });

  // Group block candidates by neighbourhood zone to distribute 14-16 hex-prism towers cleanly
  const zoneBuckets = new Map<number, typeof blockCandidates>();
  for (const cand of blockCandidates) {
    const list = zoneBuckets.get(cand.zone);
    if (list) list.push(cand);
    else zoneBuckets.set(cand.zone, [cand]);
  }

  const towers: BuildingData[] = [];
  const usedHexes = new Set<number>();
  for (const [, bucket] of zoneBuckets) {
    for (let i = bucket.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [bucket[i], bucket[j]] = [bucket[j], bucket[i]];
    }
    const maxTowers = bucket.length >= 8 ? 2 : 1;
    let placed = 0;
    for (const cand of bucket) {
      if (placed >= maxTowers) break;
      if (towers.some((t) => dist2(t.x, t.z, cand.x, cand.z) < 0.72)) continue;
      usedHexes.add(cand.hexIdx);
      hexes[cand.hexIdx].hasBuilding = true;
      const w = 0.27 + rand() * 0.06;
      towers.push({
        x: cand.x + (rand() - 0.5) * 0.015,
        z: cand.z + (rand() - 0.5) * 0.015,
        w,
        d: w,
        h: 0.8 + rand() * 0.6,
        rotY: Math.floor(rand() * 3) * (Math.PI / 6),
      });
      placed++;
    }
  }

  // Fill ~92% of remaining block hexes with chunky low-to-mid-rise blocks (60-75% hex width)
  const buildings: BuildingData[] = [];
  for (const cand of blockCandidates) {
    if (usedHexes.has(cand.hexIdx)) continue;
    if (rand() < 0.08) continue;
    hexes[cand.hexIdx].hasBuilding = true;
    buildings.push({
      x: cand.x + (rand() - 0.5) * 0.02,
      z: cand.z + (rand() - 0.5) * 0.02,
      w: 0.25 + rand() * 0.065,
      d: 0.24 + rand() * 0.065,
      h: 0.15 + rand() * 0.45,
      rotY: Math.floor(rand() * 3) * (Math.PI / 3),
    });
  }

  // Place small sage trees along the lake shore
  for (let i = shoreCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shoreCandidates[i], shoreCandidates[j]] = [shoreCandidates[j], shoreCandidates[i]];
  }
  const trees: TreeData[] = [];
  for (const cand of shoreCandidates) {
    if (trees.length >= 13) break;
    if (trees.some((t) => dist2(t.x, t.z, cand.x, cand.z) < 0.36)) continue;
    trees.push({
      x: cand.x + (rand() - 0.5) * 0.08,
      z: cand.z + (rand() - 0.5) * 0.08,
      scale: 0.85 + rand() * 0.35,
    });
  }

  const routes = buildCityRoutes(stores);

  const rainSeeds: RainDropSeed[] = Array.from({ length: 180 }, () => ({
    x: (rand() - 0.5) * 7.6,
    z: (rand() - 0.5) * 7.2,
    phase: rand(),
    speed: 0.8 + rand() * 0.55,
  }));

  return {
    hexes,
    buildings,
    towers,
    stores,
    trees,
    hotspotCoords,
    lakeCenter,
    floodCenter,
    ...routes,
    rainSeeds,
  };
}
