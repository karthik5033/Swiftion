import * as THREE from 'three';
import type { CityLayout } from './cityData';

export interface StageWeights {
  forecast: number;
  reposition: number;
  batch: number;
  monsoon: number;
  camPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  clock: number;
}

export interface DioramaRefs {
  root: THREE.Group | null;
  hexMesh: THREE.InstancedMesh | null;
  puckMesh: THREE.InstancedMesh | null;
  ghostMesh: THREE.InstancedMesh | null;
  rainMesh: THREE.InstancedMesh | null;
}

export interface RouteMaterials {
  base: THREE.MeshStandardMaterial;
  loop: THREE.MeshStandardMaterial;
  monsoon: THREE.MeshStandardMaterial;
  ghost: THREE.MeshStandardMaterial;
}

const CLAY_COLOR = new THREE.Color('#F7F7F5');
const TEAL_COLOR = new THREE.Color('#0F6E68');
const TEAL_MID = new THREE.Color('#5AA7A1');
const AMBER_COLOR = new THREE.Color('#B7791F');
const LAKE_HEX_COLOR = new THREE.Color('#DCE7ED');

const dummy = new THREE.Object3D();
const tempColor = new THREE.Color();
const tempVec = new THREE.Vector3();

export function populateStaticBuildings(
  layout: CityLayout,
  bldgMesh: THREE.InstancedMesh | null,
  towerMesh: THREE.InstancedMesh | null,
): void {
  if (bldgMesh) {
    layout.buildings.forEach((b, i) => {
      dummy.position.set(b.x, 0.11 + b.h / 2, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      bldgMesh.setMatrixAt(i, dummy.matrix);
    });
    bldgMesh.instanceMatrix.needsUpdate = true;
  }

  if (towerMesh) {
    layout.towers.forEach((t, i) => {
      dummy.position.set(t.x, 0.11 + t.h / 2, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.w, t.h, t.d);
      dummy.updateMatrix();
      towerMesh.setMatrixAt(i, dummy.matrix);
    });
    towerMesh.instanceMatrix.needsUpdate = true;
  }
}

export function applyCityFrame(
  layout: CityLayout,
  refs: DioramaRefs,
  materials: RouteMaterials,
  w: StageWeights,
  tClock: number,
  pointerX: number,
  pointerY: number,
  reducedMotion: boolean,
): void {
  if (refs.root) {
    refs.root.position.y = reducedMotion ? 0 : Math.sin(tClock * 0.9) * 0.035;
    refs.root.rotation.y = reducedMotion ? 0 : pointerX * 0.05;
    refs.root.rotation.x = reducedMotion ? 0 : -pointerY * 0.025;
  }

  if (refs.hexMesh) {
    const demandLift = Math.max(w.forecast, w.reposition * 0.72);
    for (let i = 0; i < layout.hexes.length; i++) {
      const hex = layout.hexes[i];
      let height = 0.09;
      let yCenter = 0.065;

      if (hex.isLake) {
        height = 0.04;
        yCenter = 0.04;
        tempColor.copy(LAKE_HEX_COLOR);
      } else if (hex.isFlood) {
        height = THREE.MathUtils.lerp(0.09, 0.045, w.monsoon);
        yCenter = THREE.MathUtils.lerp(0.065, 0.022, w.monsoon);
        tempColor.copy(CLAY_COLOR).lerp(AMBER_COLOR, w.monsoon * 0.9);
      } else {
        const boost = hex.demand * 0.56 * demandLift;
        height = 0.09 + boost;
        yCenter = 0.065 + boost / 2;
        tempColor.copy(CLAY_COLOR);
        if (demandLift > 0.01) {
          const targetTint = hex.demand > 0.55 ? TEAL_COLOR : TEAL_MID;
          tempColor.lerp(targetTint, hex.demand * demandLift * 0.85);
        }
      }

      dummy.position.set(hex.x, yCenter, hex.z);
      dummy.rotation.set(0, Math.PI / 6, 0);
      dummy.scale.set(1, height, 1);
      dummy.updateMatrix();
      refs.hexMesh.setMatrixAt(i, dummy.matrix);
      refs.hexMesh.setColorAt(i, tempColor);
    }
    refs.hexMesh.instanceMatrix.needsUpdate = true;
    if (refs.hexMesh.instanceColor) refs.hexMesh.instanceColor.needsUpdate = true;
  }

  materials.base.opacity = Math.max(0.06, 0.88 * (1 - w.batch) * (1 - w.monsoon));
  materials.loop.opacity = Math.max(0, w.batch * 0.92 * (1 - w.monsoon));
  materials.monsoon.opacity = w.monsoon * 0.92;
  materials.ghost.opacity = 0.28 + w.batch * 0.22;

  if (refs.puckMesh) {
    const activeCurves =
      w.monsoon > 0.5
        ? layout.monsoonRoutes
        : w.batch > 0.5
          ? layout.loopRoutes
          : layout.baseRoutes;

    for (let i = 0; i < 12; i++) {
      const curve = activeCurves[i % activeCurves.length];
      const progress = (((tClock * (0.14 + (i % 3) * 0.025) + i / 12) % 1) + 1) % 1;
      curve.getPointAt(progress, tempVec);

      if (w.reposition > 0.02) {
        const hotspot = layout.hotspotCoords[i % layout.hotspotCoords.length];
        const angle = i * 1.1 + tClock * 0.45;
        tempVec.x = THREE.MathUtils.lerp(tempVec.x, hotspot[0] + Math.cos(angle) * 0.22, w.reposition);
        tempVec.z = THREE.MathUtils.lerp(tempVec.z, hotspot[1] + Math.sin(angle) * 0.22, w.reposition);
        tempVec.y = THREE.MathUtils.lerp(tempVec.y, 0.54, w.reposition);
      }

      dummy.position.copy(tempVec);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      refs.puckMesh.setMatrixAt(i, dummy.matrix);
    }
    refs.puckMesh.instanceMatrix.needsUpdate = true;
  }

  if (refs.ghostMesh) {
    for (let i = 0; i < 5; i++) {
      const curve = layout.ghostRoutes[i % layout.ghostRoutes.length];
      const progress = (((tClock * 0.085 + i * 0.21) % 1) + 1) % 1;
      curve.getPointAt(progress, tempVec);
      dummy.position.copy(tempVec);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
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
        const yCycle = 3.2 - ((tClock * drop.speed * 1.6 + drop.phase * 3.2) % 3.2);
        dummy.position.set(drop.x, Math.max(0.15, yCycle), drop.z);
        dummy.rotation.set(0, 0, 0.08);
        dummy.scale.set(1, rainScale, 1);
      }
      dummy.updateMatrix();
      refs.rainMesh.setMatrixAt(i, dummy.matrix);
    }
    refs.rainMesh.instanceMatrix.needsUpdate = true;
  }
}
