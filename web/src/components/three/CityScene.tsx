import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment } from '@react-three/drei';
import { buildCityLayout } from './cityData';
import { applyCityFrame, populateStaticBuildings } from './cityFrame';
import type { RouteMaterials, StageWeights } from './cityFrame';
import { useReducedMotion } from './useReducedMotion';

export type CityStage = 0 | 1 | 2 | 3 | 4;

interface CitySceneProps {
  stage?: CityStage;
  className?: string;
}

const CAMERA_TARGETS: Record<CityStage, { pos: [number, number, number]; look: [number, number, number] }> = {
  0: { pos: [6.4, 5.3, 6.9], look: [0, 0.15, 0] },
  1: { pos: [5.4, 5.8, 6.2], look: [-0.4, 0.25, 0.2] },
  2: { pos: [5.9, 4.9, 5.7], look: [-0.3, 0.2, 0.15] },
  3: { pos: [4.8, 6.2, 5.4], look: [0, 0.18, 0] },
  4: { pos: [5.6, 4.6, 6.1], look: [0.45, 0.12, 0.45] },
};

const tempTargetVec = new THREE.Vector3();

function CityDiorama({ stage, reducedMotion }: { stage: CityStage; reducedMotion: boolean }) {
  const layout = useMemo(() => buildCityLayout(), []);
  const { camera, invalidate } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const hexMeshRef = useRef<THREE.InstancedMesh>(null);
  const bldgMeshRef = useRef<THREE.InstancedMesh>(null);
  const towerMeshRef = useRef<THREE.InstancedMesh>(null);
  const puckMeshRef = useRef<THREE.InstancedMesh>(null);
  const ghostMeshRef = useRef<THREE.InstancedMesh>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);

  const materials = useMemo<RouteMaterials>(
    () => ({
      base: new THREE.MeshStandardMaterial({
        color: '#0F6E68',
        emissive: '#0F6E68',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.85,
        roughness: 0.35,
      }),
      loop: new THREE.MeshStandardMaterial({
        color: '#0F6E68',
        emissive: '#0F6E68',
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0,
        roughness: 0.35,
      }),
      monsoon: new THREE.MeshStandardMaterial({
        color: '#0F6E68',
        emissive: '#0F6E68',
        emissiveIntensity: 0.5,
        transparent: true,
        opacity: 0,
        roughness: 0.35,
      }),
      ghost: new THREE.MeshStandardMaterial({
        color: '#A7ADB3',
        transparent: true,
        opacity: 0.28,
        roughness: 0.7,
      }),
    }),
    [],
  );

  const weights = useRef<StageWeights>({
    forecast: 0,
    reposition: 0,
    batch: 0,
    monsoon: 0,
    camPos: new THREE.Vector3(...CAMERA_TARGETS[0].pos),
    lookAt: new THREE.Vector3(...CAMERA_TARGETS[0].look),
    clock: 0,
  });

  const baseTubeGeos = useMemo(
    () => layout.baseRoutes.map((c) => new THREE.TubeGeometry(c, 36, 0.024, 8, false)),
    [layout],
  );
  const loopTubeGeos = useMemo(
    () => layout.loopRoutes.map((c) => new THREE.TubeGeometry(c, 48, 0.028, 8, true)),
    [layout],
  );
  const monsoonTubeGeos = useMemo(
    () => layout.monsoonRoutes.map((c) => new THREE.TubeGeometry(c, 40, 0.026, 8, false)),
    [layout],
  );
  const ghostTubeGeos = useMemo(
    () => layout.ghostRoutes.map((c) => new THREE.TubeGeometry(c, 36, 0.017, 6, false)),
    [layout],
  );

  useEffect(() => {
    return () => {
      [...baseTubeGeos, ...loopTubeGeos, ...monsoonTubeGeos, ...ghostTubeGeos].forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [baseTubeGeos, loopTubeGeos, monsoonTubeGeos, ghostTubeGeos, materials]);

  useLayoutEffect(() => {
    populateStaticBuildings(layout, bldgMeshRef.current, towerMeshRef.current);
  }, [layout]);

  const getRefs = () => ({
    root: rootRef.current,
    hexMesh: hexMeshRef.current,
    puckMesh: puckMeshRef.current,
    ghostMesh: ghostMeshRef.current,
    rainMesh: rainMeshRef.current,
  });

  useLayoutEffect(() => {
    const w = weights.current;
    if (reducedMotion || w.clock === 0) {
      w.forecast = stage === 1 ? 1 : 0;
      w.reposition = stage === 2 ? 1 : 0;
      w.batch = stage === 3 ? 1 : 0;
      w.monsoon = stage === 4 ? 1 : 0;
      const target = CAMERA_TARGETS[stage];
      w.camPos.set(...target.pos);
      w.lookAt.set(...target.look);
      camera.position.copy(w.camPos);
      camera.lookAt(w.lookAt);
      applyCityFrame(layout, getRefs(), materials, w, 0.35, 0, 0, reducedMotion);
      invalidate();
    }
  });

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    const w = weights.current;
    w.clock += dt;

    const rate = 1 - Math.exp(-5.2 * dt);
    w.forecast = THREE.MathUtils.lerp(w.forecast, stage === 1 ? 1 : 0, rate);
    w.reposition = THREE.MathUtils.lerp(w.reposition, stage === 2 ? 1 : 0, rate);
    w.batch = THREE.MathUtils.lerp(w.batch, stage === 3 ? 1 : 0, rate);
    w.monsoon = THREE.MathUtils.lerp(w.monsoon, stage === 4 ? 1 : 0, rate);

    const target = CAMERA_TARGETS[stage];
    tempTargetVec.set(...target.pos);
    w.camPos.lerp(tempTargetVec, rate * 0.75);
    tempTargetVec.set(...target.look);
    w.lookAt.lerp(tempTargetVec, rate * 0.75);

    camera.position.set(
      w.camPos.x + state.pointer.x * 0.25,
      w.camPos.y + state.pointer.y * 0.14,
      w.camPos.z,
    );
    camera.lookAt(w.lookAt);

    applyCityFrame(layout, getRefs(), materials, w, w.clock, state.pointer.x, state.pointer.y, false);
  });

  return (
    <>
      <ambientLight intensity={0.72} color="#FFFFFF" />
      <directionalLight
        position={[6.5, 9.5, 5.5]}
        intensity={1.35}
        color="#FFF8EE"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <Environment preset="city" environmentIntensity={0.22} />

      <group ref={rootRef}>
        <mesh position={[0, -0.04, 0]} receiveShadow>
          <cylinderGeometry args={[3.95, 4.05, 0.12, 6]} />
          <meshStandardMaterial color="#EFEFEA" roughness={0.92} metalness={0} />
        </mesh>

        <instancedMesh ref={hexMeshRef} args={[undefined, undefined, layout.hexes.length]} receiveShadow castShadow>
          <cylinderGeometry args={[0.24, 0.24, 1, 6]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.85} metalness={0.02} />
        </instancedMesh>

        <mesh position={[layout.lakeCenter[0], 0.085, layout.lakeCenter[1]]} rotation={[-Math.PI / 2, 0, 0.2]} receiveShadow>
          <circleGeometry args={[0.92, 24]} />
          <meshStandardMaterial color="#CEDDE5" roughness={0.55} metalness={0.04} />
        </mesh>

        <instancedMesh ref={bldgMeshRef} args={[undefined, undefined, layout.buildings.length]} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#F7F7F5" roughness={0.85} metalness={0.02} />
        </instancedMesh>

        <instancedMesh ref={towerMeshRef} args={[undefined, undefined, layout.towers.length]} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#F1F2EE" roughness={0.84} metalness={0.02} />
        </instancedMesh>

        {layout.stores.map((s, idx) => (
          <group key={idx} position={[s.x, 0.11, s.z]} rotation={[0, s.rotY, 0]}>
            <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.38, 0.22, 0.34]} />
              <meshStandardMaterial color="#F7F7F5" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.226, 0]}>
              <boxGeometry args={[0.28, 0.024, 0.24]} />
              <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.22} roughness={0.5} />
            </mesh>
          </group>
        ))}

        {baseTubeGeos.map((geo, i) => (
          <mesh key={`base-${i}`} geometry={geo} material={materials.base} />
        ))}
        {loopTubeGeos.map((geo, i) => (
          <mesh key={`loop-${i}`} geometry={geo} material={materials.loop} />
        ))}
        {monsoonTubeGeos.map((geo, i) => (
          <mesh key={`monsoon-${i}`} geometry={geo} material={materials.monsoon} />
        ))}
        {ghostTubeGeos.map((geo, i) => (
          <mesh key={`ghost-route-${i}`} geometry={geo} material={materials.ghost} />
        ))}

        <instancedMesh ref={puckMeshRef} args={[undefined, undefined, 12]} castShadow>
          <cylinderGeometry args={[0.068, 0.068, 0.055, 16]} />
          <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.35} roughness={0.35} />
        </instancedMesh>

        <instancedMesh ref={ghostMeshRef} args={[undefined, undefined, 5]}>
          <cylinderGeometry args={[0.062, 0.062, 0.05, 14]} />
          <meshStandardMaterial color="#A7ADB3" transparent opacity={0.52} roughness={0.65} />
        </instancedMesh>

        <instancedMesh ref={rainMeshRef} args={[undefined, undefined, layout.rainSeeds.length]}>
          <cylinderGeometry args={[0.006, 0.006, 0.24, 4]} />
          <meshStandardMaterial color="#8AA4B5" transparent opacity={0.55} roughness={0.4} />
        </instancedMesh>
      </group>

      <ContactShadows position={[0, -0.11, 0]} opacity={0.28} scale={11} blur={2.2} far={4} />
    </>
  );
}

export default function CityScene({ stage = 0, className = '' }: CitySceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className={`w-full h-full ${className}`} aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 2]}
        frameloop={reducedMotion || !inView ? 'demand' : 'always'}
        camera={{ position: CAMERA_TARGETS[0].pos, fov: 30, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <CityDiorama stage={stage} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
