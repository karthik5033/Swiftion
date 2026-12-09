import type * as THREE from 'three';
import type { RouteMaterials } from './cityAssets';
import type { StoreData } from './cityData';

interface StoreMarkersProps {
  stores: StoreData[];
}

export function StoreMarkers({ stores }: StoreMarkersProps) {
  return (
    <>
      {stores.map((s, idx) => (
        <group key={idx} position={[s.x, 0.19, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
            <ringGeometry args={[0.28, 0.335, 32]} />
            <meshStandardMaterial
              color="#0F6E68"
              emissive="#0F6E68"
              emissiveIntensity={0.75}
              transparent
              opacity={0.85}
              roughness={0.35}
              depthWrite={false}
            />
          </mesh>
          <group rotation={[0, s.rotY, 0]}>
            <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.42, 0.24, 0.38]} />
              <meshStandardMaterial color="#FBFBF9" roughness={0.8} metalness={0} />
            </mesh>
            <mesh position={[0, 0.244, 0]}>
              <boxGeometry args={[0.3, 0.028, 0.26]} />
              <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.45} roughness={0.4} />
            </mesh>
          </group>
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
