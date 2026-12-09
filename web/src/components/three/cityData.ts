import * as THREE from 'three';

export interface HexTileData {
  index: number;
  x: number;
  z: number;
  demand: number;
  isLake: boolean;
  isFlood: boolean;
  isStore: boolean;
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
  floodCoords: [number, number][];
  baseRoutes: THREE.CatmullRomCurve3[];
  loopRoutes: THREE.CatmullRomCurve3[];
  monsoonRoutes: THREE.CatmullRomCurve3[];
  ghostRoutes: THREE.CatmullRomCurve3[];
  rainSeeds: RainDropSeed[];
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

function makeCurve(points: [number, number, number][], closed = false): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'catmullrom',
    0.45,
  );
}

export function buildCityLayout(): CityLayout {
  const rand = mulberry32(202604);
  const hexSize = 0.255;
  const gridRadius = 11; // 1 + 3*11*12 = 397 hex tiles

  const lakeCenter: [number, number] = [2.15, 1.55];
  const storeTargets: [number, number][] = [
    [-2.0, -0.95],
    [0.15, -1.75],
    [1.65, -0.55],
  ];
  const hotspotCoords: [number, number][] = [
    [-1.4, 1.35],
    [0.55, 0.25],
    [-2.5, -0.15],
  ];
  const floodCoords: [number, number][] = [
    [0.95, 0.95],
    [0.45, 1.55],
    [1.45, 0.45],
  ];

  const hexes: HexTileData[] = [];
  const buildings: BuildingData[] = [];
  const towers: BuildingData[] = [];
  const stores: StoreData[] = [];

  const dist2 = (ax: number, az: number, bx: number, bz: number) =>
    Math.hypot(ax - bx, az - bz);

  let idx = 0;
  for (let q = -gridRadius; q <= gridRadius; q++) {
    const r1 = Math.max(-gridRadius, -q - gridRadius);
    const r2 = Math.min(gridRadius, -q + gridRadius);
    for (let r = r1; r <= r2; r++) {
      const x = hexSize * Math.sqrt(3) * (q + r / 2);
      const z = hexSize * 1.5 * r;

      const lakeDist = dist2(x, z, lakeCenter[0], lakeCenter[1]);
      const isLake = lakeDist < 1.02;

      const isFlood =
        !isLake && floodCoords.some(([fx, fz]) => dist2(x, z, fx, fz) < 0.34);

      const isStore =
        !isLake && storeTargets.some(([sx, sz]) => dist2(x, z, sx, sz) < 0.26);

      // Smooth multi-peak demand field
      let demand = 0.08 + rand() * 0.14;
      for (const [hx, hz] of hotspotCoords) {
        const d = dist2(x, z, hx, hz);
        demand += Math.exp(-(d * d) / 1.3) * 0.85;
      }
      demand = Math.min(1, isLake ? 0 : demand);

      hexes.push({ index: idx++, x, z, demand, isLake, isFlood, isStore });

      if (isLake || isStore || isFlood) continue;

      const roll = rand();
      if (roll < 0.62) {
        buildings.push({
          x: x + (rand() - 0.5) * 0.06,
          z: z + (rand() - 0.5) * 0.06,
          w: 0.14 + rand() * 0.11,
          d: 0.14 + rand() * 0.11,
          h: 0.12 + rand() * 0.28,
          rotY: Math.floor(rand() * 3) * (Math.PI / 3),
        });
      } else if (roll < 0.72) {
        towers.push({
          x: x + (rand() - 0.5) * 0.04,
          z: z + (rand() - 0.5) * 0.04,
          w: 0.16 + rand() * 0.07,
          d: 0.16 + rand() * 0.07,
          h: 0.52 + rand() * 0.42,
          rotY: (rand() - 0.5) * 0.4,
        });
      }
    }
  }

  for (const [sx, sz] of storeTargets) {
    stores.push({ x: sx, z: sz, rotY: 0.25 });
  }

  const yRoute = 0.19;
  const baseRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([
      [-2.0, yRoute, -0.95],
      [-2.35, yRoute, -0.35],
      [-1.95, yRoute, 0.55],
      [-1.4, yRoute, 1.35],
    ]),
    makeCurve([
      [0.15, yRoute, -1.75],
      [-0.35, yRoute, -0.85],
      [0.1, yRoute, -0.1],
      [0.55, yRoute, 0.25],
    ]),
    makeCurve([
      [1.65, yRoute, -0.55],
      [1.1, yRoute, 0.05],
      [0.75, yRoute, 0.85],
      [0.35, yRoute, 1.65],
    ]),
    makeCurve([
      [-2.0, yRoute, -0.95],
      [-0.95, yRoute, -1.35],
      [0.15, yRoute, -1.75],
      [1.15, yRoute, -1.15],
    ]),
  ];

  const loopRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve(
      [
        [-2.0, yRoute, -0.95],
        [-2.5, yRoute, -0.15],
        [-1.85, yRoute, 1.05],
        [-1.1, yRoute, 1.35],
        [-0.95, yRoute, 0.25],
      ],
      true,
    ),
    makeCurve(
      [
        [0.15, yRoute, -1.75],
        [-0.45, yRoute, -0.55],
        [0.25, yRoute, 0.45],
        [0.85, yRoute, 0.1],
        [0.95, yRoute, -0.95],
      ],
      true,
    ),
    makeCurve(
      [
        [1.65, yRoute, -0.55],
        [1.05, yRoute, -0.15],
        [0.45, yRoute, 1.1],
        [0.95, yRoute, 1.75],
        [1.95, yRoute, 0.45],
      ],
      true,
    ),
  ];

  // Monsoon detours bend cleanly west/north around the 3 flood hexes
  const monsoonRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([
      [-2.0, yRoute, -0.95],
      [-2.45, yRoute, -0.1],
      [-1.75, yRoute, 0.9],
      [-1.15, yRoute, 1.5],
    ]),
    makeCurve([
      [0.15, yRoute, -1.75],
      [-0.55, yRoute, -0.75],
      [-0.45, yRoute, 0.4],
      [-0.25, yRoute, 1.65],
    ]),
    makeCurve([
      [1.65, yRoute, -0.55],
      [2.15, yRoute, -0.15],
      [2.45, yRoute, 0.45],
      [1.35, yRoute, 2.35],
    ]),
    makeCurve([
      [-2.0, yRoute, -0.95],
      [-0.9, yRoute, -1.45],
      [0.15, yRoute, -1.75],
      [1.65, yRoute, -0.55],
    ]),
  ];

  const ghostRoutes: THREE.CatmullRomCurve3[] = [
    makeCurve([
      [-2.0, yRoute - 0.02, -0.95],
      [-1.1, yRoute - 0.02, -0.3],
      [-0.25, yRoute - 0.02, 0.45],
      [0.65, yRoute - 0.02, 1.85],
    ]),
    makeCurve([
      [1.65, yRoute - 0.02, -0.55],
      [0.55, yRoute - 0.02, -1.35],
      [-0.85, yRoute - 0.02, -1.45],
      [-2.2, yRoute - 0.02, 0.4],
    ]),
    makeCurve([
      [0.15, yRoute - 0.02, -1.75],
      [1.4, yRoute - 0.02, -1.2],
      [2.35, yRoute - 0.02, -0.1],
      [1.1, yRoute - 0.02, 1.95],
    ]),
  ];

  const rainSeeds: RainDropSeed[] = Array.from({ length: 160 }, () => ({
    x: (rand() - 0.5) * 7.2,
    z: (rand() - 0.5) * 6.8,
    phase: rand(),
    speed: 0.75 + rand() * 0.55,
  }));

  return {
    hexes,
    buildings,
    towers,
    stores,
    hotspotCoords,
    lakeCenter,
    floodCoords,
    baseRoutes,
    loopRoutes,
    monsoonRoutes,
    ghostRoutes,
    rainSeeds,
  };
}
