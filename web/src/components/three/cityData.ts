import * as THREE from 'three';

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

function makeCurve(points: [number, number, number][], closed = false): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'catmullrom',
    0.45,
  );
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

  const s0: [number, number] = [stores[0].x, stores[0].z];
  const s1: [number, number] = [stores[1].x, stores[1].z];
  const s2: [number, number] = [stores[2].x, stores[2].z];
  const yR = 0.235;

  // 10 active delivery routes, every route starting at one of the 3 dark stores
  const baseRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([[s0[0], yR, s0[1]], [-1.65, yR, -1.35], [-2.15, yR, -1.75]]),
    makeCurve([[s0[0], yR, s0[1]], [-0.45, yR, -1.55], [0.55, yR, -2.1]]),
    makeCurve([[s0[0], yR, s0[1]], [-1.95, yR, -0.85], [-2.45, yR, -0.55]]),
    makeCurve([[s1[0], yR, s1[1]], [0.75, yR, -1.15], [1.05, yR, -1.9]]),
    makeCurve([[s1[0], yR, s1[1]], [1.35, yR, -0.45], [2.4, yR, -0.6]]),
    makeCurve([[s1[0], yR, s1[1]], [0.25, yR, 0.15], [0.15, yR, 0.75]]),
    makeCurve([[s1[0], yR, s1[1]], [0.45, yR, 0.7], [0.35, yR, 1.55], [-0.15, yR, 2.35]]),
    makeCurve([[s2[0], yR, s2[1]], [-2.05, yR, 0.9], [-2.7, yR, 0.65]]),
    makeCurve([[s2[0], yR, s2[1]], [-2.1, yR, 1.45], [-2.4, yR, 1.75]]),
    makeCurve([[s2[0], yR, s2[1]], [-1.1, yR, 1.75], [-0.65, yR, 2.45]]),
  ];

  // Stage 3: 10 tight merged loops starting & ending at the 3 stores
  const loopRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([[s0[0], yR, s0[1]], [-1.85, yR, -1.95], [-2.45, yR, -1.55], [-1.75, yR, -1.0]], true),
    makeCurve([[s0[0], yR, s0[1]], [-0.55, yR, -1.35], [0.45, yR, -1.85], [-0.25, yR, -2.15]], true),
    makeCurve([[s0[0], yR, s0[1]], [-1.8, yR, -0.75], [-2.3, yR, -0.95], [-1.95, yR, -1.45]], true),
    makeCurve([[s1[0], yR, s1[1]], [0.75, yR, -1.35], [1.15, yR, -2.0], [0.35, yR, -1.75]], true),
    makeCurve([[s1[0], yR, s1[1]], [1.55, yR, -0.35], [2.55, yR, -0.35], [2.05, yR, -0.95]], true),
    makeCurve([[s1[0], yR, s1[1]], [0.85, yR, 0.25], [0.35, yR, 0.85], [-0.15, yR, 0.25]], true),
    makeCurve([[s1[0], yR, s1[1]], [-0.25, yR, 0.55], [-0.35, yR, 1.65], [0.25, yR, 0.75]], true),
    makeCurve([[s2[0], yR, s2[1]], [-2.15, yR, 0.45], [-2.75, yR, 0.75], [-2.25, yR, 1.25]], true),
    makeCurve([[s2[0], yR, s2[1]], [-2.25, yR, 1.4], [-2.35, yR, 1.85], [-1.65, yR, 1.55]], true),
    makeCurve([[s2[0], yR, s2[1]], [-1.05, yR, 1.9], [-0.45, yR, 2.55], [-0.25, yR, 1.85]], true),
  ];

  // Stage 4: 10 routes bending cleanly west/east around the Silk Board flood zone
  const monsoonRoutes: THREE.CatmullRomCurve3[] = [
    ...baseRoutes.slice(0, 6),
    makeCurve([[s1[0], yR, s1[1]], [-0.15, yR, 0.55], [-0.4, yR, 1.45], [-0.15, yR, 2.4]]),
    baseRoutes[7],
    baseRoutes[8],
    makeCurve([[s2[0], yR, s2[1]], [-1.25, yR, 1.95], [-0.65, yR, 2.55], [0.15, yR, 2.45]]),
  ];

  // Long unbatched baseline ghost routes crossing the whole zone
  const ghostRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([[s0[0], yR - 0.015, s0[1]], [-0.4, yR - 0.015, -0.4], [0.85, yR - 0.015, 0.85], [1.95, yR - 0.015, 0.1]]),
    makeCurve([[s1[0], yR - 0.015, s1[1]], [-0.85, yR - 0.015, -0.95], [-2.1, yR - 0.015, -0.15], [-2.4, yR - 0.015, 1.4]]),
    makeCurve([[s2[0], yR - 0.015, s2[1]], [-0.5, yR - 0.015, 0.45], [0.85, yR - 0.015, -0.85], [1.1, yR - 0.015, -2.0]]),
    makeCurve([[s0[0], yR - 0.015, s0[1]], [-1.8, yR - 0.015, 0.35], [-0.9, yR - 0.015, 1.85], [0.25, yR - 0.015, 2.45]]),
    makeCurve([[s2[0], yR - 0.015, s2[1]], [-0.25, yR - 0.015, 1.25], [1.35, yR - 0.015, 0.55], [2.45, yR - 0.015, -0.65]]),
  ];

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
    baseRoutes,
    loopRoutes,
    monsoonRoutes,
    ghostRoutes,
    rainSeeds,
  };
}
