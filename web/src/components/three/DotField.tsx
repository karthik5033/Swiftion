import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { useReducedMotion } from './useReducedMotion';

// Dot-matrix terrain: a grid of points rolled by slow waves, with bright
// "order streaks" racing along a few lanes (riders crossing the city).
const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  attribute float aRand;
  varying float vH;
  varying float vStreak;
  varying float vFade;

  float streak(vec3 p, float laneZ, float speed, float offset) {
    float head = mod(uTime * speed + offset, 52.0) - 26.0;
    float lane = exp(-pow(p.z - laneZ, 2.0) * 3.0);
    float behind = head - p.x;
    float tail = step(0.0, behind) * exp(-behind * 0.28);
    return lane * tail;
  }

  void main() {
    vec3 p = position;
    float w = sin(p.x * 0.32 + uTime * 0.5) * 0.35
            + sin(p.z * 0.55 - uTime * 0.35) * 0.25
            + sin((p.x + p.z) * 0.17 + uTime * 0.22) * 0.45;
    float s = streak(p, -3.0, 7.0, 0.0)
            + streak(p, 1.5, 9.0, 18.0)
            + streak(p, 5.5, 6.0, 34.0);
    s = clamp(s, 0.0, 1.0);
    p.y += w * 0.55 + s * 0.35;

    vH = w;
    vStreak = s;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.75 + aRand * 0.5 + s * 1.4) * (9.0 / -mv.z);
    vFade = smoothstep(34.0, 8.0, -mv.z) * smoothstep(26.0, 15.0, abs(position.x));
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uAccent;
  varying float vH;
  varying float vStreak;
  varying float vFade;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    vec3 col = mix(uColor, uAccent, vStreak);
    float a = (0.28 + 0.55 * smoothstep(-0.9, 0.9, vH) + vStreak) * vFade;
    gl_FragColor = vec4(col, a);
  }
`;

function Field({ color, accent, animate }: { color: string; accent: string; animate: boolean }) {
  const material = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const cols = 150;
    const rows = 64;
    const pos = new Float32Array(cols * rows * 3);
    const rand = new Float32Array(cols * rows);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pos[i * 3] = (c / (cols - 1) - 0.5) * 52;
        pos[i * 3 + 1] = 0;
        pos[i * 3 + 2] = (r / (rows - 1) - 0.5) * 22;
        rand[i] = Math.random();
        i++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
    return g;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 4 },
      uSize: { value: 2.4 * Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accent) },
    }),
    [color, accent],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    if (!material.current) return;
    if (animate) material.current.uniforms.uTime.value += delta;
    // gentle pointer parallax
    const cam = state.camera;
    cam.position.x += (state.pointer.x * 1.6 - cam.position.x) * 0.03;
    cam.lookAt(0, -1, 0);
  });

  return (
    <points geometry={geometry}>
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

interface DotFieldProps {
  color?: string;
  accent?: string;
  className?: string;
}

/** Decorative 3D dot-matrix terrain. Meant for dark bands (additive blending). */
export default function DotField({ color = '#9a9c9f', accent = '#c4d6aa', className = '' }: DotFieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`pointer-events-none ${className}`} aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={!inView ? 'never' : reducedMotion ? 'demand' : 'always'}
        camera={{ position: [0, 4.2, 14], fov: 40, near: 0.1, far: 60 }}
        gl={{ antialias: false, alpha: true }}
        // wrapper is pointer-events-none, so read the pointer from the page instead
        eventSource={document.body}
        eventPrefix="client"
        style={{ background: 'transparent' }}
      >
        <Field color={color} accent={accent} animate={!reducedMotion} />
      </Canvas>
    </div>
  );
}
