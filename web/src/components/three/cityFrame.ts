import * as THREE from 'three';
import type { CityLayout } from './cityData';
import type { CityTextures, RouteMaterials } from './cityAssets';

export interface StageWeights {
  forecast: number;
  reposition: number;
  batch: number;
  monsoon: number;
  camPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  clock: number;
  entranceElapsed: number;
  smoothPointerX: number;
  smoothPointerY: number;
}

export interface DioramaRefs {
  root: THREE.Group | null;
  hexMesh: THREE.InstancedMesh | null;
  demandPrismMesh: THREE.InstancedMesh | null;
  puckMesh: THREE.InstancedMesh | null;
  puckDotMesh: THREE.InstancedMesh | null;
  trailMesh: THREE.InstancedMesh | null;
  ghostMesh: THREE.InstancedMesh | null;
  rainMesh: THREE.InstancedMesh | null;
  bldgMaterial: THREE.MeshStandardMaterial | null;
}

export const PUCK_COUNT = 14;
export const GHOST_COUNT = 6;
export const TRAIL_STEPS = 5;

const HEX_A = new THREE.Color('#F4F5F2');
const HEX_B = new THREE.Color('#F0F2EE');
const HEX_AO = new THREE.Color('#E3E6E0');
const HEX_DIM = new THREE.Color('#E2E4DF');
const LAKE_COLOR = new THREE.Color('#DCE6EA');
const AMBER_COLOR = new THREE.Color('#B7791F');
const BLDG_BASE = new THREE.Color('#FBFBF9');
const BLDG_DIM = new THREE.Color('#E5E7E3');

const MAX_TILT_RAD = THREE.MathUtils.degToRad(4);
const HERO_HEX_TOP = 0.19;

const dummy = new THREE.Object3D();
const tempColor = new THREE.Color();
const tempVec = new THREE.Vector3();
const repoVec = new THREE.Vector3();

export function populateStaticBuildings(
  layout: CityLayout,
  bldgMesh: THREE.InstancedMesh | null,
  towerMesh: THREE.InstancedMesh | null,
): void {
  if (bldgMesh) {
    layout.buildings.forEach((b, i) => {
      dummy.position.set(b.x, HERO_HEX_TOP + b.h / 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      bldgMesh.setMatrixAt(i, dummy.matrix);
    });
    bldgMesh.instanceMatrix.needsUpdate = true;
  }

  if (towerMesh) {
    layout.towers.forEach((t, i) => {
      dummy.position.set(t.x, HERO_HEX_TOP + t.h / 2, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.w, t.h, t.d);
      dummy.updateMatrix();
      towerMesh.setMatrixAt(i, dummy.matrix);
    });
    towerMesh.instanceMatrix.needsUpdate = true;
  }
}

function samplePuckPosition(
  index: number,
  tSample: number,
  layout: CityLayout,
  w: StageWeights,
  out: THREE.Vector3,
): void {
  const activeCurves =
    w.monsoon > 0.5
      ? layout.monsoonRoutes
      : w.batch > 0.5
        ? layout.loopRoutes
        : layout.baseRoutes;

  const curve = activeCurves[index % activeCurves.length];
  const speed = 0.14 + (index % 3) * 0.024;
  const progress = (((tSample * speed + index / PUCK_COUNT) % 1) + 1) % 1;
  curve.getPointAt(progress, out);

  if (w.reposition > 0.01) {
    const store = layout.stores[index % layout.stores.length];
    const hotspot = layout.hotspotCoords[index % layout.hotspotCoords.length];
    const angle = index * 1.45;
    const targetX = hotspot[0] + Math.cos(angle) * 0.26;
    const targetZ = hotspot[1] + Math.sin(angle) * 0.26;

    const cycle = (((tSample * 0.28 + index * 0.11) % 1) + 1) % 1;
    const moveT = Math.min(1, cycle / 0.78);
    const eased = moveT * moveT * (3 - 2 * moveT);
    const arcLift = Math.sin(eased * Math.PI) * 0.08;

    repoVec.set(
      THREE.MathUtils.lerp(store.x, targetX, eased),
      0.235 + arcLift,
      THREE.MathUtils.lerp(store.z, targetZ, eased),
    );
    out.lerp(repoVec, w.reposition);
  }
}

export function applyCityFrame(
  layout: CityLayout,
  refs: DioramaRefs,
  materials: RouteMaterials,
  textures: CityTextures,
  w: StageWeights,
  dt: number,
  entrance: boolean,
  reducedMotion: boolean,
): void {
  if (refs.root) {
    let riseY = 0;
    if (entrance && !reducedMotion) {
      const p = Math.min(1, w.entranceElapsed / 1.2);
      const easeOutCubic = 1 - Math.pow(1 - p, 3);
      riseY = -0.4 * (1 - easeOutCubic);
    }
    const idleY = reducedMotion ? 0 : Math.sin(w.clock * 1.1) * 0.03;
    refs.root.position.y = riseY + idleY;

    refs.root.rotation.y = reducedMotion
      ? 0
      : w.clock * 0.04 + w.smoothPointerX * MAX_TILT_RAD;
    refs.root.rotation.x = reducedMotion ? 0 : -w.smoothPointerY * MAX_TILT_RAD * 0.85;
  }

  if (refs.bldgMaterial) {
    refs.bldgMaterial.color.copy(BLDG_BASE).lerp(BLDG_DIM, w.forecast * 0.85);
  }

  if (refs.hexMesh) {
    for (let i = 0; i < layout.hexes.length; i++) {
      const hex = layout.hexes[i];
      let height = HERO_HEX_TOP;
      let yCenter = HERO_HEX_TOP / 2;

      if (hex.isLake) {
        height = 0.09;
        yCenter = 0.045;
        tempColor.copy(LAKE_COLOR);
      } else if (hex.isFlood) {
        height = THREE.MathUtils.lerp(HERO_HEX_TOP, 0.04, w.monsoon);
        yCenter = height / 2;
        tempColor.copy(hex.isAlt ? HEX_A : HEX_B).lerp(AMBER_COLOR, w.monsoon * 0.92);
      } else {
        tempColor.copy(hex.isAlt ? HEX_A : HEX_B);
        if (hex.hasBuilding || hex.isStore) {
          tempColor.lerp(HEX_AO, 0.35);
        }
        if (w.forecast > 0.01 && hex.demand <= 0.32) {
          tempColor.lerp(HEX_DIM, w.forecast * 0.72);
        }
      }

      dummy.position.set(hex.x, yCenter, hex.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      refs.hexMesh.setMatrixAt(i, dummy.matrix);
      refs.hexMesh.setColorAt(i, tempColor);
    }
    refs.hexMesh.instanceMatrix.needsUpdate = true;
    if (refs.hexMesh.instanceColor) refs.hexMesh.instanceColor.needsUpdate = true;
  }

  if (refs.demandPrismMesh) {
    const prismWeight = Math.max(w.forecast, w.reposition * 0.72);
    for (let i = 0; i < layout.hexes.length; i++) {
      const hex = layout.hexes[i];
      if (prismWeight < 0.01 || hex.isLake || hex.isFlood || hex.demand <= 0.24) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0, 0, 0);
      } else {
        const h = Math.max(0.03, hex.demand * 1.2 * prismWeight);
        dummy.position.set(hex.x, HERO_HEX_TOP + h / 2, hex.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, h, 1);
      }
      dummy.updateMatrix();
      refs.demandPrismMesh.setMatrixAt(i, dummy.matrix);
    }
    refs.demandPrismMesh.instanceMatrix.needsUpdate = true;
  }

  if (!reducedMotion && dt > 0) {
    textures.flowAlpha.offset.x -= dt * 0.48;
    textures.ghostAlpha.offset.x -= dt * 0.18;
  }

  materials.base.opacity = Math.max(0, 0.9 * (1 - w.batch) * (1 - w.monsoon));
  materials.loop.opacity = Math.max(0, 0.95 * w.batch * (1 - w.monsoon));
  materials.monsoon.opacity = Math.max(0, 0.95 * w.monsoon);
  materials.ghost.opacity = 0.16 + w.batch * 0.64;

  if (refs.puckMesh && refs.puckDotMesh) {
    for (let i = 0; i < PUCK_COUNT; i++) {
      samplePuckPosition(i, w.clock, layout, w, tempVec);

      dummy.position.set(tempVec.x, tempVec.y - 0.025, tempVec.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      refs.puckMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tempVec.x, tempVec.y + 0.064, tempVec.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      refs.puckDotMesh.setMatrixAt(i, dummy.matrix);

      if (refs.trailMesh) {
        for (let k = 0; k < TRAIL_STEPS; k++) {
          const trailIdx = i * TRAIL_STEPS + k;
          if (w.reposition < 0.03) {
            dummy.position.set(0, -10, 0);
            dummy.scale.set(0, 0, 0);
          } else {
            samplePuckPosition(i, w.clock - (k + 1) * 0.11, layout, w, tempVec);
            const s = (1 - k * 0.16) * w.reposition;
            dummy.position.set(tempVec.x, tempVec.y + 0.012, tempVec.z);
            dummy.scale.set(s, s * 0.55, s);
          }
          dummy.updateMatrix();
          refs.trailMesh.setMatrixAt(trailIdx, dummy.matrix);
        }
      }
    }
    refs.puckMesh.instanceMatrix.needsUpdate = true;
    refs.puckDotMesh.instanceMatrix.needsUpdate = true;
    if (refs.trailMesh) refs.trailMesh.instanceMatrix.needsUpdate = true;
  }

  if (refs.ghostMesh) {
    for (let i = 0; i < GHOST_COUNT; i++) {
      const curve = layout.ghostRoutes[i % layout.ghostRoutes.length];
      const progress = (((w.clock * 0.08 + i / GHOST_COUNT) % 1) + 1) % 1;
      curve.getPointAt(progress, tempVec);
      dummy.position.set(tempVec.x, tempVec.y - 0.022, tempVec.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.92, 0.9, 0.92);
      dummy.updateMatrix();
      refs.ghostMesh.setMatrixAt(i, dummy.matrix);
    }
    refs.ghostMesh.instanceMatrix.needsUpdate = true;
  }

  if (refs.rainMesh) {
    const rainScale = w.monsoon;
    for (let i = 0; i < layout.rainSeeds.length; i++) {
      const drop = layout.rainSeeds[i];
      if (rainScale < 0.02) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0, 0, 0);
      } else {
        const yCycle = 3.4 - ((w.clock * drop.speed * 1.65 + drop.phase * 3.4) % 3.4);
        dummy.position.set(drop.x, Math.max(0.22, yCycle), drop.z);
        dummy.rotation.set(0, 0, 0.09);
        dummy.scale.set(1, rainScale, 1);
      }
      dummy.updateMatrix();
      refs.rainMesh.setMatrixAt(i, dummy.matrix);
    }
    refs.rainMesh.instanceMatrix.needsUpdate = true;
  }
}
