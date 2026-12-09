import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { useReducedMotion } from './useReducedMotion';

interface EtaConeProps {
  narrow: boolean;
  className?: string;
}

function ConeModel({ narrow, reducedMotion }: { narrow: boolean; reducedMotion: boolean }) {
  const outerConeRef = useRef<THREE.Mesh>(null);
  const innerCoreRef = useRef<THREE.Mesh>(null);
  const ringTopRef = useRef<THREE.Mesh>(null);
  const ringMidRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const widthRef = useRef(narrow ? 0.54 : 1);
  const clockRef = useRef(0);
  const { invalidate } = useThree();

  const applyScale = (w: number, t: number) => {
    if (outerConeRef.current) {
      outerConeRef.current.scale.set(w, 1, w);
    }
    if (innerCoreRef.current) {
      innerCoreRef.current.scale.set(w * 0.72, 1, w * 0.72);
    }
    if (ringTopRef.current) {
      ringTopRef.current.scale.set(w, w, 1);
    }
    if (ringMidRef.current) {
      ringMidRef.current.scale.set(w * 0.7, w * 0.7, 1);
    }
    if (groupRef.current) {
      groupRef.current.rotation.y = reducedMotion ? 0.3 : 0.3 + Math.sin(t * 0.5) * 0.14;
    }
  };

  useLayoutEffect(() => {
    if (!reducedMotion) return;
    widthRef.current = narrow ? 0.54 : 1;
    applyScale(widthRef.current, 0);
    invalidate();
  });

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    clockRef.current += dt;
    const target = narrow ? 0.54 : 1;
    widthRef.current = THREE.MathUtils.lerp(widthRef.current, target, 1 - Math.exp(-7 * dt));
    applyScale(widthRef.current, clockRef.current);
  });

  return (
    <>
      <ambientLight intensity={0.78} color="#FFFFFF" />
      <directionalLight
        position={[4, 6, 4]}
        intensity={1.3}
        color="#FFF8EE"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
      />
      {/* local light rig: no remote HDR download, works offline */}
      <Environment resolution={64} environmentIntensity={0.35}>
        <Lightformer intensity={2} position={[0, 6, -4]} scale={[12, 6, 1]} />
        <Lightformer intensity={0.8} color="#E6F0FF" position={[-6, 3, 4]} scale={[6, 6, 1]} />
      </Environment>

      <group ref={groupRef} position={[0, -0.55, 0]}>
        {/* Clean clay base */}
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[1.45, 1.5, 0.08, 48]} />
          <meshStandardMaterial color="#F7F7F5" roughness={0.86} metalness={0.02} />
        </mesh>

        {/* Origin dispatch pin */}
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.1, 24]} />
          <meshStandardMaterial color="#1A1D21" roughness={0.6} />
        </mesh>

        {/* Central predicted trajectory axis */}
        <mesh position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 1.85, 12]} />
          <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.25} />
        </mesh>

        {/* Outer translucent conformal interval cone (inverted: narrow at origin, widens over time) */}
        <mesh ref={outerConeRef} position={[0, 1.05, 0]} rotation={[Math.PI, 0, 0]}>
          <cylinderGeometry args={[0.12, 1.08, 1.85, 48, 1, false]} />
          <meshStandardMaterial
            color="#0F6E68"
            transparent
            opacity={0.22}
            roughness={0.35}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Inner higher-density interval band */}
        <mesh ref={innerCoreRef} position={[0, 1.05, 0]} rotation={[Math.PI, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.85, 1.82, 40, 1, false]} />
          <meshStandardMaterial
            color="#0F6E68"
            transparent
            opacity={0.32}
            roughness={0.3}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Confidence bound rings */}
        <mesh ref={ringTopRef} position={[0, 1.97, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.08, 0.018, 12, 64]} />
          <meshStandardMaterial color="#0F6E68" emissive="#0F6E68" emissiveIntensity={0.35} />
        </mesh>

        <mesh ref={ringMidRef} position={[0, 1.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.92, 0.014, 10, 48]} />
          <meshStandardMaterial color="#0F6E68" transparent opacity={0.65} />
        </mesh>
      </group>

      <ContactShadows position={[0, -0.58, 0]} opacity={0.25} scale={5} blur={2.4} far={3} />
    </>
  );
}

export default function EtaCone({ narrow, className = '' }: EtaConeProps) {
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
        dpr={[1, 1.75]}
        frameloop={!inView ? 'never' : reducedMotion ? 'demand' : 'always'}
        camera={{ position: [2.8, 1.9, 3.6], fov: 30, near: 0.1, far: 30 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        style={{ background: 'transparent' }}
      >
        <ConeModel narrow={narrow} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
