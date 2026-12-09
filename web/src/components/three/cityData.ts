import type * as THREE from 'three';
import { buildCityRoutes } from './cityRoutes';

export interface HexTileData {
  index: number;
  x: number;
  z: number;
  isAlt: boolean;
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
  x: number;
  z: number;
  rotY: number;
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
  hotspotCoords: [number, number][];
  lakeCenter: [number, number];
  floodCenter: [number, number];
  baseRoutes: THREE.CatmullRomCurve3[];
  loopRoutes: THREE.CatmullRomCurve3[];
  monsoonRoutes: THREE.CatmullRomCurve3[];
  ghostRoutes: THREE.CatmullRomCurve3[];
  rainSeeds: RainDropSeed[];
}

interface ClusterSpec {
  name: string;
  center: [number, number];
  radius: number;
  towerCount: number;
}

const CLUSTERS: ClusterSpec[] = [
  { name: 'Koramangala', center: [-1.85, -1.55], radius: 0.98, towerCount: 3 },
  { name: 'Ejipura', center: [0.65, -2.05], radius: 0.92, towerCount: 2 },
  { name: 'BTM', center: [-2.25, 0.85], radius: 0.98, towerCount: 3 },
  { name: 'HSR', center: [0.25, 0.2], radius: 0.94, towerCount: 2 },
  { name: 'Agara', center: [2.35, -0.55], radius: 0.9, towerCount: 2 },
  { name: 'Bommanahalli', center: [-0.45, 2.35], radius: 0.94, towerCount: 2 },
];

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

export function buildCityLayout(): CityLayout {
  const rand = mulberry32(202607);
  const hexSize = 0.24;
  const gridRadius = 10; // 331 hex tiles inside rounded-hex plinth

  const lakeCenter: [number, number] = [2.2, 1.45];
  const storeTargets: [number, number][] = [
    [-1.25, -1.05], // Koramangala dark store
    [0.45, -0.35], // HSR dark store
    [-1.55, 1.15], // BTM dark store
  ];
  const hotspotCoords: [number, number][] = [
    [-1.85, -1.55], // Koramangala
    [0.25, 0.2], // HSR
    [-2.25, 0.85], // BTM
    [-0.45, 2.35], // Bommanahalli
  ];
  const floodSpots: [number, number][] = [
    [0.55, 1.25],
    [0.85, 1.45],
    [0.4, 1.65],
  ];
  const floodCenter: [number, number] = [0.6, 1.45];

  const hexes: HexTileData[] = [];
  const clusterCandidates: { hexIdx: number; clusterIdx: number; x: number; z: number }[] = [];

  let idx = 0;
  for (let q = -gridRadius; q <= gridRadius; q++) {
    const r1 = Math.max(-gridRadius, -q - gridRadius);
    const r2 = Math.min(gridRadius, -q + gridRadius);
    for (let r = r1; r <= r2; r++) {
      const x = hexSize * Math.sqrt(3) * (q + r / 2);
      const z = hexSize * 1.5 * r;

      const isLake = dist2(x, z, lakeCenter[0], lakeCenter[1]) < 0.88;
      const isFlood = !isLake && floodSpots.some(([fx, fz]) => dist2(x, z, fx, fz) < 0.27);
      const isStore = !isLake && storeTargets.some(([sx, sz]) => dist2(x, z, sx, sz) < 0.22);

      let demand = 0.06 + rand() * 0.1;
      for (const [hx, hz] of hotspotCoords) {
        const d = dist2(x, z, hx, hz);
        demand += Math.exp(-(d * d) / 0.85) * 0.82;
      }
      demand = Math.min(1, isLake ? 0 : demand);

      const hexIdx = idx++;
      hexes.push({
        index: hexIdx,
        x,
        z,
        isAlt: ((q - r) & 1) === 0,
        demand,
        isLake,
        isFlood,
        isStore,
        hasBuilding: false,
      });

      if (isLake || isFlood || isStore) continue;
      if (storeTargets.some(([sx, sz]) => dist2(x, z, sx, sz) < 0.4)) continue;

      let bestCluster = -1;
      let bestDist = Infinity;
      for (let c = 0; c < CLUSTERS.length; c++) {
        const d = dist2(x, z, CLUSTERS[c].center[0], CLUSTERS[c].center[1]);
        if (d <= CLUSTERS[c].radius && d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }
      if (bestCluster >= 0) {
        clusterCandidates.push({ hexIdx, clusterIdx: bestCluster, x, z });
      }
    }
  }

  // Snap each store to its nearest hex center for crisp alignment
  const stores: StoreData[] = storeTargets.map(([sx, sz], i) => {
    let closest = hexes[0];
    let minD = Infinity;
    for (const h of hexes) {
      if (h.isLake || h.isFlood) continue;
      const d = dist2(h.x, h.z, sx, sz);
      if (d < minD) {
        minD = d;
        closest = h;
      }
    }
    closest.isStore = true;
    return { x: closest.x, z: closest.z, rotY: 0.22 + i * 0.18 };
  });

  // Pick 14 clearly taller towers distributed across the 6 neighbourhoods
  const towers: BuildingData[] = [];
  const usedHexes = new Set<number>();
  for (let c = 0; c < CLUSTERS.length; c++) {
    const spec = CLUSTERS[c];
    const pool = clusterCandidates.filter((item) => item.clusterIdx === c);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let placed = 0;
    for (const cand of pool) {
      if (placed >= spec.towerCount) break;
      const tooClose = towers.some((t) => dist2(t.x, t.z, cand.x, cand.z) < 0.54);
      if (tooClose) continue;
      usedHexes.add(cand.hexIdx);
      hexes[cand.hexIdx].hasBuilding = true;
      towers.push({
        x: cand.x + (rand() - 0.5) * 0.03,
        z: cand.z + (rand() - 0.5) * 0.03,
        w: 0.17 + rand() * 0.05,
        d: 0.17 + rand() * 0.05,
        h: 0.68 + rand() * 0.42,
        rotY: (rand() - 0.5) * 0.35,
      });
      placed++;
    }
  }

  // Fill up to ~96 regular buildings (~110 total structures) in the 6 clusters
  const remaining = clusterCandidates.filter((c) => !usedHexes.has(c.hexIdx));
  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
  }
  const targetRegular = Math.min(96, remaining.length);
  const buildings: BuildingData[] = [];
  for (let i = 0; i < targetRegular; i++) {
    const cand = remaining[i];
    hexes[cand.hexIdx].hasBuilding = true;
    buildings.push({
      x: cand.x + (rand() - 0.5) * 0.045,
      z: cand.z + (rand() - 0.5) * 0.045,
      w: 0.15 + rand() * 0.08,
      d: 0.15 + rand() * 0.08,
      h: 0.11 + rand() * 0.22,
      rotY: Math.floor(rand() * 3) * (Math.PI / 3),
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
    hotspotCoords,
    lakeCenter,
    floodCenter,
    ...routes,
    rainSeeds,
  };
}
