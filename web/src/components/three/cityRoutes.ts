import * as THREE from 'three';
import { HEX_SIZE, ROUTE_Y } from './cityAssets';

export interface RouteSets {
  baseRoutes: THREE.CatmullRomCurve3[];
  loopRoutes: THREE.CatmullRomCurve3[];
  monsoonRoutes: THREE.CatmullRomCurve3[];
  ghostRoutes: THREE.CatmullRomCurve3[];
}

function hexPt(q: number, r: number, y = ROUTE_Y): [number, number, number] {
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const z = HEX_SIZE * 1.5 * r;
  return [x, y, z];
}

function makeStreetCurve(
  coords: [number, number][],
  closed = false,
  y = ROUTE_Y,
  tension = 0.25,
): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    coords.map(([q, r]) => {
      const [x, py, z] = hexPt(q, r, y);
      return new THREE.Vector3(x, py, z);
    }),
    closed,
    'catmullrom',
    tension,
  );
}

export function buildCityRoutes(stores: { q: number; r: number }[]): RouteSets {
  const s0: [number, number] = [stores[0].q, stores[0].r]; // Koramangala (-2, -3)
  const s1: [number, number] = [stores[1].q, stores[1].r]; // HSR (2, -1)
  const s2: [number, number] = [stores[2].q, stores[2].r]; // BTM (-4, 3)

  // 10 active delivery routes starting at the 3 dark stores and following 1-tile-wide streets
  const baseRoutes: THREE.CatmullRomCurve3[] = [
    makeStreetCurve([s0, [-2, -4], [-1, -4], [-1, -6], [-1, -7]]),
    makeStreetCurve([s0, [-2, -4], [-5, -4], [-5, -2], [-5, 0]]),
    makeStreetCurve([s0, [-1, -3], [-1, 0], [-3, 0], [-5, 0]]),
    makeStreetCurve([s0, [-2, -4], [1, -4], [3, -4], [6, -4]]),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-1, 2], [-1, 4]]),
    makeStreetCurve([s1, [3, -1], [3, -4], [3, -6], [3, -8]]),
    makeStreetCurve([s1, [3, -1], [3, 0], [5, 0], [8, 0]]),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-1, 4], [-1, 7], [-1, 8]]),
    makeStreetCurve([s2, [-5, 3], [-5, 0], [-7, 0], [-8, 0]]),
    makeStreetCurve([s2, [-4, 4], [-1, 4], [-1, 6], [-1, 8]]),
  ];

  // Stage 3: 10 tight merged loops starting & ending at the 3 stores along streets
  const loopRoutes: THREE.CatmullRomCurve3[] = [
    makeStreetCurve([s0, [-2, -4], [-1, -4], [-1, 0], [-5, 0], [-5, -4]], true),
    makeStreetCurve([s0, [-2, -4], [3, -4], [3, -7], [1, -8], [-1, -7], [-1, -4]], true),
    makeStreetCurve([s0, [-1, -3], [-1, 0], [-5, 0], [-5, -4], [-2, -4]], true),
    makeStreetCurve([s1, [3, -1], [3, -4], [-1, -4], [-1, 0], [2, 0]], true),
    makeStreetCurve([s1, [3, -1], [3, -4], [8, -4], [8, 0], [3, 0]], true),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-1, 4], [-5, 4], [-5, 0]], true),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-1, 8], [-5, 8], [-5, 0]], true),
    makeStreetCurve([s2, [-5, 3], [-5, 0], [-8, 0], [-8, 4], [-5, 4]], true),
    makeStreetCurve([s2, [-4, 4], [-1, 4], [-1, 0], [-5, 0], [-5, 4]], true),
    makeStreetCurve([s2, [-5, 3], [-5, 8], [-1, 8], [-1, 4], [-4, 4]], true),
  ];

  // Stage 4: routes bending cleanly around the Silk Board flood zone (-1,4), (0,4), (-1,5)
  const monsoonRoutes: THREE.CatmullRomCurve3[] = [
    ...baseRoutes.slice(0, 4),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-5, 0], [-5, 4]]),
    baseRoutes[5],
    baseRoutes[6],
    makeStreetCurve([s1, [2, 0], [-5, 0], [-5, 4], [-5, 8], [-1, 8]]),
    baseRoutes[8],
    makeStreetCurve([s2, [-5, 3], [-5, 4], [-5, 8], [-3, 8], [-1, 8]]),
  ];

  // Long unbatched baseline ghost routes crossing the whole zone along streets
  const yGhost = ROUTE_Y - 0.014;
  const ghostRoutes: THREE.CatmullRomCurve3[] = [
    makeStreetCurve([s0, [-1, -3], [-1, 0], [3, 0], [3, -4], [7, -4]], false, yGhost),
    makeStreetCurve([s1, [2, 0], [-1, 0], [-1, -4], [-5, -4], [-5, 4], [-8, 4]], false, yGhost),
    makeStreetCurve([s2, [-5, 3], [-5, 0], [-1, 0], [-1, -4], [3, -4], [3, -7]], false, yGhost),
    makeStreetCurve([s0, [-2, -4], [-5, -4], [-5, 4], [-5, 8], [-1, 8]], false, yGhost),
    makeStreetCurve([s2, [-4, 4], [-5, 4], [-5, 0], [3, 0], [3, -4], [7, -4]], false, yGhost),
  ];

  return { baseRoutes, loopRoutes, monsoonRoutes, ghostRoutes };
}
