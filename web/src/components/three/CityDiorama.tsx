import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { LabelSprite } from './LabelSprite';
import { DioramaLights, RouteMeshes, StoreMarkers, useCityResources, useIsDesktop } from './CityDioramaParts';
import { buildCityLayout } from './cityData';
import { CAMERA_TARGETS, HEX_TILE_RADIUS, getAspectAdjustedCamera } from './cityAssets';
import type { CityStage } from './cityAssets';
import { GHOST_COUNT, PUCK_COUNT, TRAIL_STEPS, applyCityFrame, populateStaticBuildings } from './cityFrame';
import type { StageWeights } from './cityFrame';

const tempTargetVec = new THREE.Vector3();
const tempOrbitVec = new THREE.Vector3();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

interface CityDioramaProps {
  stage: CityStage;
  entrance: boolean;
  reducedMotion: boolean;
  night?: boolean;
}

export function CityDiorama({ stage, entrance, reducedMotion, night = false }: CityDioramaProps) {
  const layout = useMemo(() => buildCityLayout(), []);
  const res = useCityResources(layout, night);
  const isDesktop = useIsDesktop();
  const { camera, invalidate, size } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const hexMeshRef = useRef<THREE.InstancedMesh>(null);
  const demandPrismRef = useRef<THREE.InstancedMesh>(null);
  const bldgMeshRef = useRef<THREE.InstancedMesh>(null);
  const towerMeshRef = useRef<THREE.InstancedMesh>(null);
  const treeMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckDotMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckGlowMeshRef = useRef<THREE.InstancedMesh>(null);
  const trailMeshRef = useRef<THREE.InstancedMesh>(null);
  const ghostMeshRef = useRef<THREE.InstancedMesh>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);

  const weights = useRef<StageWeights>({
    forecast: 0,
    reposition: 0,
    batch: 0,
    monsoon: 0,
    camPos: new THREE.Vector3(...CAMERA_TARGETS[0].pos),
    lookAt: new THREE.Vector3(...CAMERA_TARGETS[0].look),
    clock: 0,
    entranceElapsed: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
  });

  useLayoutEffect(() => {
    populateStaticBuildings(layout, bldgMeshRef.current, towerMeshRef.current, treeMeshRef.current, night);
  }, [layout, night]);

  const getRefs = () => ({
    root: rootRef.current,
    hexMesh: hexMeshRef.current,
    demandPrismMesh: demandPrismRef.current,
    puckMesh: puckMeshRef.current,
    puckDotMesh: puckDotMeshRef.current,
    puckGlowMesh: puckGlowMeshRef.current,
    trailMesh: trailMeshRef.current,
    ghostMesh: ghostMeshRef.current,
    rainMesh: rainMeshRef.current,
    bldgMaterial: res.bldgMaterial,
  });

  useLayoutEffect(() => {
    const w = weights.current;
    if (reducedMotion || w.clock === 0) {
      w.forecast = stage === 1 ? 1 : 0;
      w.reposition = stage === 2 ? 1 : 0;
      w.batch = stage === 3 ? 1 : 0;
      w.monsoon = stage === 4 ? 1 : 0;
      const target = CAMERA_TARGETS[stage];
      getAspectAdjustedCamera(target.pos, target.look, size.width, size.height, w.camPos, stage === 0);
      w.lookAt.set(...target.look);
      camera.position.copy(w.camPos);
      camera.lookAt(w.lookAt);
      applyCityFrame(layout, getRefs(), res.routeMaterials, res.textures, w, 0, entrance, reducedMotion, night);
      invalidate();
    }
  });

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    const w = weights.current;
    w.clock += dt;
    if (entrance && w.entranceElapsed < 1.2) {
      w.entranceElapsed = Math.min(1.2, w.entranceElapsed + dt);
    }

    const rate = 1 - Math.exp(-5.2 * dt);
    w.forecast = THREE.MathUtils.lerp(w.forecast, stage === 1 ? 1 : 0, rate);
    w.reposition = THREE.MathUtils.lerp(w.reposition, stage === 2 ? 1 : 0, rate);
    w.batch = THREE.MathUtils.lerp(w.batch, stage === 3 ? 1 : 0, rate);
    w.monsoon = THREE.MathUtils.lerp(w.monsoon, stage === 4 ? 1 : 0, rate);

    w.smoothPointerX = THREE.MathUtils.lerp(w.smoothPointerX, state.pointer.x, rate);
    w.smoothPointerY = THREE.MathUtils.lerp(w.smoothPointerY, state.pointer.y, rate);

    const target = CAMERA_TARGETS[stage];
    getAspectAdjustedCamera(target.pos, target.look, size.width, size.height, tempTargetVec, stage === 0);
    w.camPos.lerp(tempTargetVec, rate * 0.78);
    tempTargetVec.set(...target.look);
    w.lookAt.lerp(tempTargetVec, rate * 0.78);

    if (night) {
      tempOrbitVec.copy(w.camPos).sub(w.lookAt);
      tempOrbitVec.applyAxisAngle(Y_AXIS, w.clock * 0.045);
      camera.position.copy(w.lookAt).add(tempOrbitVec);
      camera.position.x += w.smoothPointerX * 0.5;
      camera.position.y += w.smoothPointerY * 0.28;
    } else {
      camera.position.copy(w.camPos);
    }
    camera.lookAt(w.lookAt);

    applyCityFrame(layout, getRefs(), res.routeMaterials, res.textures, w, dt, entrance, false, night);
  });

  return (
    <>
      <DioramaLights night={night} />

      <group ref={rootRef}>
        <mesh geometry={res.plinthGeo} material={res.plinthMaterials} receiveShadow castShadow />

        <mesh geometry={res.roadRingGeo} position={[0, 0.004, 0]} receiveShadow>
          <meshStandardMaterial
            color={night ? '#121821' : '#E2E4DF'}
            emissive={night ? '#A9C08A' : '#000000'}
            emissiveIntensity={night ? 0.45 : 0}
            roughness={night ? 0.55 : 0.88}
            metalness={night ? 0.15 : 0}
          />
        </mesh>

        <instancedMesh ref={hexMeshRef} args={[undefined, undefined, layout.hexes.length]} receiveShadow castShadow>
          <cylinderGeometry args={[HEX_TILE_RADIUS, HEX_TILE_RADIUS, 1, 6]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive={night ? '#A9C08A' : '#000000'}
            emissiveIntensity={night ? 0.06 : 0}
            roughness={night ? 0.78 : 0.85}
            metalness={night ? 0.18 : 0}
          />
        </instancedMesh>

        <instancedMesh ref={demandPrismRef} args={[undefined, undefined, layout.hexes.length]}>
          <cylinderGeometry args={[0.21, 0.21, 1, 6]} />
          <meshStandardMaterial
            color={night ? '#A9C08A' : '#5C7440'}
            emissive={night ? '#A9C08A' : '#5C7440'}
            emissiveIntensity={night ? 1.6 : 0.32}
            toneMapped={!night}
            transparent
            opacity={night ? 0.52 : 0.56}
            roughness={0.25}
            depthWrite={false}
          />
        </instancedMesh>

        <mesh
          geometry={res.lakeGeo}
          position={[layout.lakeCenter[0], 0.022, layout.lakeCenter[1]]}
          receiveShadow
        >
          <meshStandardMaterial
            color={night ? '#0D252C' : '#DCE6EA'}
            emissive={night ? '#3A4A2A' : '#000000'}
            emissiveIntensity={night ? 0.25 : 0}
            roughness={night ? 0.2 : 0.3}
            metalness={night ? 0.3 : 0}
          />
        </mesh>

        <instancedMesh ref={treeMeshRef} args={[res.treeGeo, undefined, layout.trees.length]} castShadow receiveShadow>
          <meshStandardMaterial color={night ? '#14332E' : '#CFE0D5'} roughness={0.85} metalness={0} />
        </instancedMesh>

        <instancedMesh
          ref={bldgMeshRef}
          args={[undefined, undefined, layout.buildings.length]}
          material={res.bldgMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>

        <instancedMesh
          ref={towerMeshRef}
          args={[undefined, undefined, layout.towers.length]}
          material={res.bldgMaterial}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.58, 0.58, 1, 6]} />
        </instancedMesh>

        <StoreMarkers stores={layout.stores} isDesktop={isDesktop} night={night} />

        <RouteMeshes
          baseTubeGeos={res.baseTubeGeos}
          loopTubeGeos={res.loopTubeGeos}
          monsoonTubeGeos={res.monsoonTubeGeos}
          ghostTubeGeos={res.ghostTubeGeos}
          routeMaterials={res.routeMaterials}
        />

        <instancedMesh ref={puckGlowMeshRef} args={[undefined, undefined, PUCK_COUNT]}>
          <circleGeometry args={[0.17, 24]} />
          <meshBasicMaterial
            color={night ? '#A9C08A' : '#5C7440'}
            transparent
            opacity={night ? 0.45 : 0.25}
            blending={THREE.NormalBlending}
            depthWrite={false}
          />
        </instancedMesh>

        <instancedMesh ref={puckMeshRef} args={[res.puckGeo, undefined, PUCK_COUNT]} castShadow>
          <meshStandardMaterial
            color={night ? '#A9C08A' : '#5C7440'}
            emissive={night ? '#A9C08A' : '#5C7440'}
            emissiveIntensity={night ? 2.6 : 0.28}
            toneMapped={!night}
            roughness={0.35}
          />
        </instancedMesh>

        <instancedMesh ref={puckDotMeshRef} args={[undefined, undefined, PUCK_COUNT]}>
          <cylinderGeometry args={[0.034, 0.034, 0.014, 14]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive={night ? '#DCE8C8' : '#000000'}
            emissiveIntensity={night ? 1.5 : 0}
            toneMapped={!night}
            roughness={0.25}
          />
        </instancedMesh>

        <instancedMesh ref={trailMeshRef} args={[undefined, undefined, PUCK_COUNT * TRAIL_STEPS]}>
          <sphereGeometry args={[0.052, 10, 10]} />
          <meshStandardMaterial
            color={night ? '#C4D6AA' : '#5C7440'}
            emissive={night ? '#A9C08A' : '#5C7440'}
            emissiveIntensity={night ? 2.2 : 0.35}
            toneMapped={!night}
            transparent
            opacity={night ? 0.65 : 0.45}
            depthWrite={false}
          />
        </instancedMesh>

        <instancedMesh ref={ghostMeshRef} args={[res.puckGeo, undefined, GHOST_COUNT]}>
          <meshStandardMaterial
            color={night ? '#475569' : '#A7ADB3'}
            transparent
            opacity={night ? 0.42 : 0.4}
            roughness={0.65}
            depthWrite={false}
          />
        </instancedMesh>

        <instancedMesh ref={rainMeshRef} args={[undefined, undefined, layout.rainSeeds.length]}>
          <cylinderGeometry args={[0.007, 0.007, 0.28, 4]} />
          <meshStandardMaterial
            color={night ? '#C4D6AA' : '#7C98AB'}
            transparent
            opacity={night ? 0.45 : 0.6}
            roughness={0.4}
            depthWrite={false}
          />
        </instancedMesh>

        {stage === 4 && (
          <LabelSprite
            text="Silk Board flooded"
            dot={night ? '#F59E0B' : '#B7791F'}
            position={[layout.floodCenter[0], 0.42, layout.floodCenter[1]]}
            height={0.28}
            night={night}
          />
        )}
      </group>

      {!night && (
        <ContactShadows position={[0, -0.52, 0]} opacity={0.28} scale={14} blur={2.8} far={4} resolution={512} />
      )}
    </>
  );
}
