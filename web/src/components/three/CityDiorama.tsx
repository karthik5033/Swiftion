import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html } from '@react-three/drei';
import { RouteMeshes, StoreMarkers } from './CityDioramaParts';
import { buildCityLayout } from './cityData';
import {
  CAMERA_TARGETS,
  createCityTextures,
  createLakeGeometry,
  createRiderPuckGeometry,
  createRoundedHexPlinthGeometry,
  createRouteMaterials,
  disposeCityResources,
  getAspectAdjustedCamera,
} from './cityAssets';
import type { CityStage } from './cityAssets';
import {
  GHOST_COUNT,
  PUCK_COUNT,
  TRAIL_STEPS,
  applyCityFrame,
  populateStaticBuildings,
} from './cityFrame';
import type { StageWeights } from './cityFrame';

const tempTargetVec = new THREE.Vector3();

interface CityDioramaProps {
  stage: CityStage;
  entrance: boolean;
  reducedMotion: boolean;
}

export function CityDiorama({ stage, entrance, reducedMotion }: CityDioramaProps) {
  const layout = useMemo(() => buildCityLayout(), []);
  const { camera, invalidate, size } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const hexMeshRef = useRef<THREE.InstancedMesh>(null);
  const demandPrismRef = useRef<THREE.InstancedMesh>(null);
  const bldgMeshRef = useRef<THREE.InstancedMesh>(null);
  const towerMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckDotMeshRef = useRef<THREE.InstancedMesh>(null);
  const trailMeshRef = useRef<THREE.InstancedMesh>(null);
  const ghostMeshRef = useRef<THREE.InstancedMesh>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);

  const plinthGeo = useMemo(() => createRoundedHexPlinthGeometry(), []);
  const puckGeo = useMemo(() => createRiderPuckGeometry(0.07, 0.088), []);
  const lakeGeo = useMemo(() => createLakeGeometry(), []);
  const textures = useMemo(() => createCityTextures(), []);
  const routeMaterials = useMemo(() => createRouteMaterials(textures), [textures]);

  const bldgMaterial = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#FBFBF9', roughness: 0.8, metalness: 0 }),
    [],
  );

  const plinthMaterials = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: '#F2F3F0', roughness: 0.88, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: '#EEF0EC', roughness: 0.88, metalness: 0 }),
    ],
    [],
  );

  const baseTubeGeos = useMemo(
    () => layout.baseRoutes.map((c) => new THREE.TubeGeometry(c, 36, 0.035, 10, false)),
    [layout],
  );
  const loopTubeGeos = useMemo(
    () => layout.loopRoutes.map((c) => new THREE.TubeGeometry(c, 48, 0.035, 10, true)),
    [layout],
  );
  const monsoonTubeGeos = useMemo(
    () => layout.monsoonRoutes.map((c) => new THREE.TubeGeometry(c, 40, 0.035, 10, false)),
    [layout],
  );
  const ghostTubeGeos = useMemo(
    () => layout.ghostRoutes.map((c) => new THREE.TubeGeometry(c, 44, 0.025, 8, false)),
    [layout],
  );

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

  useEffect(() => {
    return () =>
      disposeCityResources(
        [plinthGeo, puckGeo, lakeGeo, ...baseTubeGeos, ...loopTubeGeos, ...monsoonTubeGeos, ...ghostTubeGeos],
        [bldgMaterial, ...plinthMaterials, ...Object.values(routeMaterials)],
        [textures.flowAlpha, textures.ghostAlpha],
      );
  }, [plinthGeo, puckGeo, lakeGeo, textures, bldgMaterial, plinthMaterials, routeMaterials, baseTubeGeos, loopTubeGeos, monsoonTubeGeos, ghostTubeGeos]);

  useLayoutEffect(() => {
    populateStaticBuildings(layout, bldgMeshRef.current, towerMeshRef.current);
  }, [layout]);

  const getRefs = () => ({
    root: rootRef.current,
    hexMesh: hexMeshRef.current,
    demandPrismMesh: demandPrismRef.current,
    puckMesh: puckMeshRef.current,
    puckDotMesh: puckDotMeshRef.current,
    trailMesh: trailMeshRef.current,
    ghostMesh: ghostMeshRef.current,
    rainMesh: rainMeshRef.current,
    bldgMaterial,
  });

  useLayoutEffect(() => {
    const w = weights.current;
    if (reducedMotion || w.clock === 0) {
      w.forecast = stage === 1 ? 1 : 0;
      w.reposition = stage === 2 ? 1 : 0;
      w.batch = stage === 3 ? 1 : 0;
      w.monsoon = stage === 4 ? 1 : 0;
      const target = CAMERA_TARGETS[stage];
      getAspectAdjustedCamera(target.pos, target.look, size.width, size.height, w.camPos);
      w.lookAt.set(...target.look);
      camera.position.copy(w.camPos);
      camera.lookAt(w.lookAt);
      applyCityFrame(layout, getRefs(), routeMaterials, textures, w, 0, entrance, reducedMotion);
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
    getAspectAdjustedCamera(target.pos, target.look, size.width, size.height, tempTargetVec);
    w.camPos.lerp(tempTargetVec, rate * 0.78);
    tempTargetVec.set(...target.look);
    w.lookAt.lerp(tempTargetVec, rate * 0.78);

    camera.position.copy(w.camPos);
    camera.lookAt(w.lookAt);

    applyCityFrame(layout, getRefs(), routeMaterials, textures, w, dt, entrance, false);
  });

  return (
    <>
      <ambientLight intensity={0.35} color="#FFFFFF" />
      <directionalLight
        position={[7, 11, 6]}
        intensity={1.45}
        color="#FFF4E6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-radius={3.5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight position={[-7, 5, -5]} intensity={0.42} color="#E6F0FF" />
      <Environment preset="apartment" environmentIntensity={0.35} />

      <group ref={rootRef}>
        <mesh geometry={plinthGeo} material={plinthMaterials} receiveShadow castShadow />

        <instancedMesh ref={hexMeshRef} args={[undefined, undefined, layout.hexes.length]} receiveShadow castShadow>
          <cylinderGeometry args={[0.226, 0.226, 1, 6]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.85} metalness={0} />
        </instancedMesh>

        <instancedMesh ref={demandPrismRef} args={[undefined, undefined, layout.hexes.length]}>
          <cylinderGeometry args={[0.205, 0.205, 1, 6]} />
          <meshStandardMaterial
            color="#0F6E68"
            emissive="#0F6E68"
            emissiveIntensity={0.32}
            transparent
            opacity={0.56}
            roughness={0.25}
            depthWrite={false}
          />
        </instancedMesh>

        <mesh
          geometry={lakeGeo}
          position={[layout.lakeCenter[0], 0.135, layout.lakeCenter[1]]}
          receiveShadow
        >
          <meshStandardMaterial color="#DCE6EA" roughness={0.3} metalness={0} />
        </mesh>

        <instancedMesh
          ref={bldgMeshRef}
          args={[undefined, undefined, layout.buildings.length]}
          material={bldgMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>

        <instancedMesh
          ref={towerMeshRef}
          args={[undefined, undefined, layout.towers.length]}
          material={bldgMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>

        <StoreMarkers stores={layout.stores} />

        <RouteMeshes
          baseTubeGeos={baseTubeGeos}
          loopTubeGeos={loopTubeGeos}
          monsoonTubeGeos={monsoonTubeGeos}
          ghostTubeGeos={ghostTubeGeos}
          routeMaterials={routeMaterials}
        />

        <instancedMesh ref={puckMeshRef} args={[puckGeo, undefined, PUCK_COUNT]} castShadow>
          <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.28} roughness={0.35} />
        </instancedMesh>

        <instancedMesh ref={puckDotMeshRef} args={[undefined, undefined, PUCK_COUNT]}>
          <cylinderGeometry args={[0.026, 0.026, 0.012, 14]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
        </instancedMesh>

        <instancedMesh ref={trailMeshRef} args={[undefined, undefined, PUCK_COUNT * TRAIL_STEPS]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial
            color="#0F6E68"
            emissive="#0F6E68"
            emissiveIntensity={0.35}
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </instancedMesh>

        <instancedMesh ref={ghostMeshRef} args={[puckGeo, undefined, GHOST_COUNT]}>
          <meshStandardMaterial color="#A7ADB3" transparent opacity={0.4} roughness={0.65} depthWrite={false} />
        </instancedMesh>

        <instancedMesh ref={rainMeshRef} args={[undefined, undefined, layout.rainSeeds.length]}>
          <cylinderGeometry args={[0.007, 0.007, 0.28, 4]} />
          <meshStandardMaterial color="#7C98AB" transparent opacity={0.6} roughness={0.4} depthWrite={false} />
        </instancedMesh>

        {stage === 4 && (
          <Html position={[layout.floodCenter[0], 0.56, layout.floodCenter[1]]} center zIndexRange={[10, 0]}>
            <div className="pointer-events-none select-none whitespace-nowrap rounded-full bg-paper/95 border border-line px-2.5 py-1 text-[11px] font-medium text-ink shadow-soft flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber shrink-0" />
              <span>Silk Board flooded</span>
            </div>
          </Html>
        )}
      </group>

      <ContactShadows position={[0, -0.52, 0]} opacity={0.28} scale={14} blur={2.8} far={4} resolution={512} />
    </>
  );
}
