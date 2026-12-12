import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { CAMERA_TARGETS } from './cityAssets';
import type { CityStage } from './cityAssets';
import { CityDiorama } from './CityDiorama';
import { useIsDesktop } from './CityDioramaParts';
import { useReducedMotion } from './useReducedMotion';

export type { CityStage };

interface CitySceneProps {
  stage?: CityStage;
  entrance?: boolean;
  night?: boolean;
  className?: string;
}

export default function CityScene({
  stage = 0,
  entrance = false,
  night = false,
  className = '',
}: CitySceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const reducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();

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
          toneMappingExposure: night ? 1.1 : 1.05,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = night ? 1.1 : 1.05;
          if (night) {
            gl.setClearColor('#05070A', 0);
          }
        }}
        style={{ background: 'transparent' }}
      >
        {night && <fog attach="fog" args={['#05070A', 17, 35]} />}
        <CityDiorama stage={stage} entrance={entrance} reducedMotion={reducedMotion} night={night} />
        {night && isDesktop && !reducedMotion && (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.72} />
            <Vignette darkness={0.6} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
