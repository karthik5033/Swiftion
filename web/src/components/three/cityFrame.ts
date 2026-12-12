import * as THREE from 'three';
import type { CityLayout } from './cityData';
import { HERO_HEX_TOP, ROUTE_Y } from './cityAssets';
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
  puckGlowMesh: THREE.InstancedMesh | null;
  trailMesh: THREE.InstancedMesh | null;
  ghostMesh: THREE.InstancedMesh | null;
  rainMesh: THREE.InstancedMesh | null;
  bldgMaterial: THREE.MeshStandardMaterial | null;
}

export const PUCK_COUNT = 14;
export const GHOST_COUNT = 6;
export const TRAIL_STEPS = 5;

const STREET_A = new THREE.Color('#F8F9F7');
const STREET_B = new THREE.Color('#F5F6F3');
const BLOCK_A = new THREE.Color('#ECEEE9');
const BLOCK_B = new THREE.Color('#E8EAE4');
const HEX_DIM = new THREE.Color('#E2E4DF');
const LAKE_COLOR = new THREE.Color('#DCE6EA');
const AMBER_COLOR = new THREE.Color('#B7791F');
const BLDG_BASE = new THREE.Color('#FBFBF9');
const BLDG_DIM = new THREE.Color('#E5E7E3');

const NIGHT_STREET_A = new THREE.Color('#0B0F14');
const NIGHT_STREET_B = new THREE.Color('#0E131B');
const NIGHT_BLOCK_A = new THREE.Color('#101722');
const NIGHT_BLOCK_B = new THREE.Color('#131C29');
const NIGHT_HEX_DIM = new THREE.Color('#06080C');
const NIGHT_LAKE_COLOR = new THREE.Color('#0D252C');
const NIGHT_AMBER_COLOR = new THREE.Color('#D97706');
const NIGHT_BLDG_BASE = new THREE.Color('#212C3D');
const NIGHT_BLDG_DIM = new THREE.Color('#141B26');
const NIGHT_INST_A = new THREE.Color('#DCE7F4');
const NIGHT_INST_B = new THREE.Color('#F2F7FC');

const MAX_TILT_RAD = THREE.MathUtils.degToRad(4);

const dummy = new THREE.Object3D();
const tempColor = new THREE.Color();
const tempVec = new THREE.Vector3();
const repoVec = new THREE.Vector3();

export function populateStaticBuildings(
  layout: CityLayout,
  bldgMesh: THREE.InstancedMesh | null,
  towerMesh: THREE.InstancedMesh | null,
  treeMesh: THREE.InstancedMesh | null = null,
  night = false,
): void {
  if (bldgMesh) {
    layout.buildings.forEach((b, i) => {
      dummy.position.set(b.x, HERO_HEX_TOP + b.h / 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      bldgMesh.setMatrixAt(i, dummy.matrix);
      if (night) {
        tempColor.copy(NIGHT_INST_A).lerp(NIGHT_INST_B, (i % 5) / 4);
        bldgMesh.setColorAt(i, tempColor);
      }
    });
    bldgMesh.instanceMatrix.needsUpdate = true;
    if (night && bldgMesh.instanceColor) bldgMesh.instanceColor.needsUpdate = true;
  }

  if (towerMesh) {
    layout.towers.forEach((t, i) => {
      dummy.position.set(t.x, HERO_HEX_TOP + t.h / 2, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.w, t.h, t.d);
      dummy.updateMatrix();
      towerMesh.setMatrixAt(i, dummy.matrix);
      if (night) {
        tempColor.copy(NIGHT_INST_B);
        towerMesh.setColorAt(i, tempColor);
      }
    });
    towerMesh.instanceMatrix.needsUpdate = true;
    if (night && towerMesh.instanceColor) towerMesh.instanceColor.needsUpdate = true;
  }

  if (treeMesh) {
    layout.trees.forEach((tr, i) => {
      dummy.position.set(tr.x, HERO_HEX_TOP, tr.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(tr.scale, tr.scale, tr.scale);
      dummy.updateMatrix();
      treeMesh.setMatrixAt(i, dummy.matrix);
    });
    treeMesh.instanceMatrix.needsUpdate = true;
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
      ROUTE_Y + arcLift,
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
  night = false,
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

  const streetA = night ? NIGHT_STREET_A : STREET_A;
  const streetB = night ? NIGHT_STREET_B : STREET_B;
  const blockA = night ? NIGHT_BLOCK_A : BLOCK_A;
  const blockB = night ? NIGHT_BLOCK_B : BLOCK_B;
  const hexDim = night ? NIGHT_HEX_DIM : HEX_DIM;
  const lakeColor = night ? NIGHT_LAKE_COLOR : LAKE_COLOR;
  const amberColor = night ? NIGHT_AMBER_COLOR : AMBER_COLOR;
  const bldgBase = night ? NIGHT_BLDG_BASE : BLDG_BASE;
  const bldgDim = night ? NIGHT_BLDG_DIM : BLDG_DIM;

  if (refs.bldgMaterial) {
    refs.bldgMaterial.color.copy(bldgBase).lerp(bldgDim, w.forecast * 0.85);
  }

  if (refs.hexMesh) {
    for (let i = 0; i < layout.hexes.length; i++) {
      const hex = layout.hexes[i];
      let height = HERO_HEX_TOP;
      let yCenter = HERO_HEX_TOP / 2;

      if (hex.isLake) {
        height = 0.015;
        yCenter = 0.0075;
        tempColor.copy(lakeColor);
      } else if (hex.isFlood) {
        height = THREE.MathUtils.lerp(HERO_HEX_TOP, 0.012, w.monsoon);
        yCenter = height / 2;
        tempColor.copy(hex.isAlt ? streetA : streetB).lerp(amberColor, w.monsoon * 0.92);
      } else {
        const isBlockTile = hex.isBlock || hex.isStore;
        tempColor.copy(isBlockTile ? (hex.isAlt ? blockA : blockB) : hex.isAlt ? streetA : streetB);
        if (w.forecast > 0.01 && hex.demand <= 0.32) {
          tempColor.lerp(hexDim, w.forecast * 0.72);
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
      const puckBaseY = tempVec.y - 0.04;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(tempVec.x, puckBaseY, tempVec.z);
      dummy.updateMatrix();
      refs.puckMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tempVec.x, puckBaseY + 0.115, tempVec.z);
      dummy.updateMatrix();
      refs.puckDotMesh.setMatrixAt(i, dummy.matrix);

      if (refs.puckGlowMesh) {
        dummy.position.set(tempVec.x, Math.max(HERO_HEX_TOP + 0.005, puckBaseY), tempVec.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        refs.puckGlowMesh.setMatrixAt(i, dummy.matrix);
      }

      if (refs.trailMesh) {
        for (let k = 0; k < TRAIL_STEPS; k++) {
          const trailIdx = i * TRAIL_STEPS + k;
          if (w.reposition < 0.03) {
            dummy.position.set(0, -10, 0);
            dummy.scale.set(0, 0, 0);
          } else {
            samplePuckPosition(i, w.clock - (k + 1) * 0.11, layout, w, tempVec);
            const s = (1 - k * 0.16) * w.reposition;
            dummy.position.set(tempVec.x, tempVec.y + 0.014, tempVec.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(s, s * 0.55, s);
          }
          dummy.updateMatrix();
          refs.trailMesh.setMatrixAt(trailIdx, dummy.matrix);
        }
      }
    }
    refs.puckMesh.instanceMatrix.needsUpdate = true;
    refs.puckDotMesh.instanceMatrix.needsUpdate = true;
    if (refs.puckGlowMesh) refs.puckGlowMesh.instanceMatrix.needsUpdate = true;
    if (refs.trailMesh) refs.trailMesh.instanceMatrix.needsUpdate = true;
  }

  if (refs.ghostMesh) {
    for (let i = 0; i < GHOST_COUNT; i++) {
      const curve = layout.ghostRoutes[i % layout.ghostRoutes.length];
      const progress = (((w.clock * 0.08 + i / GHOST_COUNT) % 1) + 1) % 1;
      curve.getPointAt(progress, tempVec);
      dummy.position.set(tempVec.x, tempVec.y - 0.03, tempVec.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.84, 0.82, 0.84);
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
