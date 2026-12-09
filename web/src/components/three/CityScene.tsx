import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { CAMERA_TARGETS } from './cityAssets';
import type { CityStage } from './cityAssets';
import { CityDiorama } from './CityDiorama';
import { useReducedMotion } from './useReducedMotion';

export type { CityStage };

interface CitySceneProps {
  stage?: CityStage;
  entrance?: boolean;
  className?: string;
}

export default function CityScene({ stage = 0, entrance = false, className = '' }: CitySceneProps) {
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
        camera={{ position: CAMERA_TARGETS[0].pos, fov: 30, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
        style={{ background: 'transparent' }}
      >
        <CityDiorama stage={stage} entrance={entrance} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
