import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Environment, Lightformer } from "@react-three/drei";
import { LabelSprite } from "./LabelSprite";
import {
  HERO_HEX_TOP,
  createCityTextures,
  createLakeGeometry,
  createNightWindowTexture,
  createPlinthRoadRingGeometry,
  createRiderPuckGeometry,
  createRoundedHexPlinthGeometry,
  createRouteMaterials,
  createTreeGeometry,
  disposeCityResources,
} from './cityAssets';
import type { RouteMaterials } from './cityAssets';
import type { CityLayout, StoreData } from './cityData';

export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function useCityResources(layout: CityLayout, night = false) {
  const plinthGeo = useMemo(() => createRoundedHexPlinthGeometry(), []);
  const roadRingGeo = useMemo(() => createPlinthRoadRingGeometry(), []);
  const treeGeo = useMemo(() => createTreeGeometry(), []);
  const puckGeo = useMemo(() => createRiderPuckGeometry(0.09, 0.115), []);
  const lakeGeo = useMemo(() => createLakeGeometry(), []);
  const textures = useMemo(() => createCityTextures(), []);
  const nightWindowTex = useMemo(() => (night ? createNightWindowTexture() : null), [night]);
  const routeMaterials = useMemo(() => createRouteMaterials(textures, night), [textures, night]);

  const bldgMaterial = useMemo(
    () =>
      night
        ? new THREE.MeshStandardMaterial({
            color: '#212C3D',
            emissive: '#A9C08A',
            emissiveMap: nightWindowTex,
            emissiveIntensity: 0.65,
            roughness: 0.55,
            metalness: 0.25,
          })
        : new THREE.MeshStandardMaterial({ color: '#FBFBF9', roughness: 0.8, metalness: 0 }),
    [night, nightWindowTex],
  );

  const plinthMaterials = useMemo(
    () =>
      night
        ? [
            new THREE.MeshStandardMaterial({ color: '#0B0F14', roughness: 0.72, metalness: 0.18 }),
            new THREE.MeshStandardMaterial({ color: '#121821', roughness: 0.72, metalness: 0.18 }),
          ]
        : [
            new THREE.MeshStandardMaterial({ color: '#F2F3F0', roughness: 0.88, metalness: 0 }),
            new THREE.MeshStandardMaterial({ color: '#EEF0EC', roughness: 0.88, metalness: 0 }),
          ],
    [night],
  );

  const baseTubeGeos = useMemo(
    () => layout.baseRoutes.map((c) => new THREE.TubeGeometry(c, 40, 0.05, 10, false)),
    [layout],
  );
  const loopTubeGeos = useMemo(
    () => layout.loopRoutes.map((c) => new THREE.TubeGeometry(c, 52, 0.05, 10, true)),
    [layout],
  );
  const monsoonTubeGeos = useMemo(
    () => layout.monsoonRoutes.map((c) => new THREE.TubeGeometry(c, 44, 0.05, 10, false)),
    [layout],
  );
  const ghostTubeGeos = useMemo(
    () => layout.ghostRoutes.map((c) => new THREE.TubeGeometry(c, 44, 0.03, 8, false)),
    [layout],
  );

  useEffect(() => {
    const texList: THREE.Texture[] = [textures.flowAlpha, textures.ghostAlpha];
    if (nightWindowTex) texList.push(nightWindowTex);
    return () =>
      disposeCityResources(
        [
          plinthGeo,
          roadRingGeo,
          treeGeo,
          puckGeo,
          lakeGeo,
          ...baseTubeGeos,
          ...loopTubeGeos,
          ...monsoonTubeGeos,
          ...ghostTubeGeos,
        ],
        [bldgMaterial, ...plinthMaterials, ...Object.values(routeMaterials)],
        texList,
      );
  }, [
    plinthGeo,
    roadRingGeo,
    treeGeo,
    puckGeo,
    lakeGeo,
    textures,
    nightWindowTex,
    bldgMaterial,
    plinthMaterials,
    routeMaterials,
    baseTubeGeos,
    loopTubeGeos,
    monsoonTubeGeos,
    ghostTubeGeos,
  ]);

  return {
    plinthGeo,
    roadRingGeo,
    treeGeo,
    puckGeo,
    lakeGeo,
    textures,
    routeMaterials,
    bldgMaterial,
    plinthMaterials,
    baseTubeGeos,
    loopTubeGeos,
    monsoonTubeGeos,
    ghostTubeGeos,
  };
}

export function DioramaLights({ night = false }: { night?: boolean }) {
  if (night) {
    return (
      <>
        <ambientLight intensity={0.28} color="#94A3B8" />
        <directionalLight
          position={[7, 11, 6]}
          intensity={0.95}
          color="#CBD5E1"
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
        <directionalLight position={[-7, 5, -5]} intensity={0.65} color="#A9C08A" />
        {/* local light rig: no remote HDR download, works offline */}
        <Environment resolution={64} environmentIntensity={0.25}>
          <Lightformer intensity={1.4} color="#C4D6AA" position={[0, 6, -4]} scale={[12, 6, 1]} />
          <Lightformer intensity={0.7} color="#94A3B8" position={[-6, 3, 4]} scale={[6, 6, 1]} />
        </Environment>
      </>
    );
  }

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
      {/* local light rig: no remote HDR download, works offline */}
      <Environment resolution={64} environmentIntensity={0.35}>
        <Lightformer intensity={2} position={[0, 6, -4]} scale={[12, 6, 1]} />
        <Lightformer intensity={0.8} color="#E6F0FF" position={[-6, 3, 4]} scale={[6, 6, 1]} />
      </Environment>
    </>
  );
}

interface StoreMarkersProps {
  stores: StoreData[];
  isDesktop: boolean;
  night?: boolean;
}

export function StoreMarkers({ stores, isDesktop, night = false }: StoreMarkersProps) {
  return (
    <>
      {stores.map((s) => (
        <group key={s.name} position={[s.x, HERO_HEX_TOP, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
            <ringGeometry args={[0.24, 0.295, 32]} />
            <meshStandardMaterial
              color={night ? '#A9C08A' : '#5C7440'}
              emissive={night ? '#A9C08A' : '#5C7440'}
              emissiveIntensity={night ? 2.2 : 0.75}
              toneMapped={!night}
              transparent
              opacity={night ? 0.95 : 0.85}
              roughness={0.35}
              depthWrite={false}
            />
          </mesh>
          <group rotation={[0, s.rotY, 0]}>
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.36, 0.24, 0.34]} />
              <meshStandardMaterial
                color={night ? '#1E293B' : '#FBFBF9'}
                roughness={night ? 0.55 : 0.8}
                metalness={night ? 0.2 : 0}
              />
            </mesh>
            <mesh position={[0, 0.244, 0]}>
              <boxGeometry args={[0.26, 0.028, 0.24]} />
              <meshStandardMaterial
                color={night ? '#A9C08A' : '#5C7440'}
                emissive={night ? '#A9C08A' : '#5C7440'}
                emissiveIntensity={night ? 2.4 : 0.45}
                toneMapped={!night}
                roughness={0.4}
              />
            </mesh>
          </group>
          {isDesktop && (
            <LabelSprite text={s.name} position={[0, 0.48, 0]} night={night} />
          )}
        </group>
      ))}
    </>
  );
}

interface RouteMeshesProps {
  baseTubeGeos: THREE.TubeGeometry[];
  loopTubeGeos: THREE.TubeGeometry[];
  monsoonTubeGeos: THREE.TubeGeometry[];
  ghostTubeGeos: THREE.TubeGeometry[];
  routeMaterials: RouteMaterials;
}

export function RouteMeshes({
  baseTubeGeos,
  loopTubeGeos,
  monsoonTubeGeos,
  ghostTubeGeos,
  routeMaterials,
}: RouteMeshesProps) {
  return (
    <>
      {baseTubeGeos.map((geo, i) => (
        <mesh key={`base-${i}`} geometry={geo} material={routeMaterials.base} />
      ))}
      {loopTubeGeos.map((geo, i) => (
        <mesh key={`loop-${i}`} geometry={geo} material={routeMaterials.loop} />
      ))}
      {monsoonTubeGeos.map((geo, i) => (
        <mesh key={`monsoon-${i}`} geometry={geo} material={routeMaterials.monsoon} />
      ))}
      {ghostTubeGeos.map((geo, i) => (
        <mesh key={`ghost-route-${i}`} geometry={geo} material={routeMaterials.ghost} />
      ))}
    </>
  );
}
