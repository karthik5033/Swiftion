import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

// Pill label drawn to a canvas texture. Replaces drei <Html>, whose extra React root
// throws 'removeChild' on unmount under React 19 when the page navigates away.
export function LabelSprite({ text, position, dot, height = 0.24, night = false }: {
  text: string;
  position: [number, number, number];
  dot?: string;
  height?: number;
  night?: boolean;
}) {
  const { texture, aspect } = useMemo(() => {
    const scale = 4;
    const font = `500 ${11 * scale}px "Instrument Sans Variable", system-ui, sans-serif`;
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.font = font;
    const padX = 10 * scale, dotW = dot ? 12 * scale : 0;
    const w = Math.ceil(probe.measureText(text).width + padX * 2 + dotW);
    const h = 22 * scale;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const r = h / 2 - 2;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, r);
    ctx.fillStyle = night ? 'rgba(11,15,20,0.92)' : 'rgba(255,255,255,0.96)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = night ? 'rgba(169,192,138,0.35)' : '#E3E5E1';
    ctx.stroke();
    if (dot) {
      ctx.beginPath();
      ctx.arc(padX + 3 * scale, h / 2, 3 * scale, 0, Math.PI * 2);
      ctx.fillStyle = dot;
      ctx.fill();
    }
    ctx.font = font;
    ctx.fillStyle = night ? '#F8FAFC' : '#1A1D21';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, padX + dotW, h / 2 + scale);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { texture: tex, aspect: w / h };
  }, [text, dot, night]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  );
}
