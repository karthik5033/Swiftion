import * as THREE from 'three';

export interface RouteSets {
  baseRoutes: THREE.CatmullRomCurve3[];
  loopRoutes: THREE.CatmullRomCurve3[];
  monsoonRoutes: THREE.CatmullRomCurve3[];
  ghostRoutes: THREE.CatmullRomCurve3[];
}

function makeCurve(points: [number, number, number][], closed = false): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    closed,
    'catmullrom',
    0.45,
  );
}

export function buildCityRoutes(stores: { x: number; z: number }[]): RouteSets {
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

  // Stage 4: 10 routes bending cleanly around the Silk Board flood zone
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

  return { baseRoutes, loopRoutes, monsoonRoutes, ghostRoutes };
}
