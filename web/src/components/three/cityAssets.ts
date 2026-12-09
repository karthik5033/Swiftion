import * as THREE from 'three';

export type CityStage = 0 | 1 | 2 | 3 | 4;

export const CAMERA_TARGETS: Record<CityStage, { pos: [number, number, number]; look: [number, number, number] }> = {
  0: { pos: [9.4, 8.6, 11.2], look: [0, 0.22, 0] },
  1: { pos: [8.4, 8.8, 10.2], look: [-0.2, 0.35, 0.1] },
  2: { pos: [8.8, 7.8, 9.6], look: [-0.25, 0.28, 0.1] },
  3: { pos: [7.6, 9.6, 9.2], look: [0, 0.22, 0] },
  4: { pos: [8.4, 7.6, 9.8], look: [0.35, 0.18, 0.55] },
};

const tempOffsetVec = new THREE.Vector3();

export function getAspectAdjustedCamera(
  basePos: [number, number, number],
  look: [number, number, number],
  width: number,
  height: number,
  out: THREE.Vector3,
): void {
  out.set(basePos[0], basePos[1], basePos[2]);
  if (width <= 0 || height <= 0) return;
  const aspect = width / height;
  const halfTanV = Math.tan((30 * Math.PI) / 360);
  const minDist = 5.35 / (halfTanV * Math.max(0.75, Math.min(aspect, 1.8)));
  tempOffsetVec.set(basePos[0] - look[0], basePos[1] - look[1], basePos[2] - look[2]);
  const baseDist = tempOffsetVec.length();
  if (minDist > baseDist && baseDist > 0) {
    tempOffsetVec.multiplyScalar(minDist / baseDist);
    out.set(look[0] + tempOffsetVec.x, look[1] + tempOffsetVec.y, look[2] + tempOffsetVec.z);
  }
}

export interface RouteMaterials {
  base: THREE.MeshStandardMaterial;
  loop: THREE.MeshStandardMaterial;
  monsoon: THREE.MeshStandardMaterial;
  ghost: THREE.MeshStandardMaterial;
}

export interface CityTextures {
  flowAlpha: THREE.DataTexture;
  ghostAlpha: THREE.DataTexture;
}

export function createRoundedHexPlinthGeometry(
  radius = 4.52,
  cornerRadius = 0.42,
  bodyDepth = 0.27,
  bevelSize = 0.055,
  bevelThickness = 0.04,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pts.push(new THREE.Vector2(Math.cos(a) * radius, Math.sin(a) * radius));
  }

  for (let i = 0; i < 6; i++) {
    const prev = pts[(i + 5) % 6];
    const curr = pts[i];
    const next = pts[(i + 1) % 6];

    const toPrev = prev.clone().sub(curr).normalize().multiplyScalar(cornerRadius);
    const toNext = next.clone().sub(curr).normalize().multiplyScalar(cornerRadius);

    const pStart = curr.clone().add(toPrev);
    const pEnd = curr.clone().add(toNext);

    if (i === 0) {
      shape.moveTo(pStart.x, pStart.y);
    } else {
      shape.lineTo(pStart.x, pStart.y);
    }
    shape.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  // Top face sits at y = 0, bottom face sits at y = -0.35
  geo.translate(0, -(bodyDepth + bevelThickness), 0);
  geo.computeVertexNormals();
  return geo;
}

export function createRiderPuckGeometry(radius = 0.07, height = 0.088): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.88, 0),
    new THREE.Vector2(radius, height * 0.16),
    new THREE.Vector2(radius, height * 0.62),
    new THREE.Vector2(radius * 0.86, height * 0.88),
    new THREE.Vector2(radius * 0.55, height * 0.98),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

export function createLakeGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.82, -0.2);
  shape.bezierCurveTo(-0.88, 0.35, -0.35, 0.82, 0.28, 0.78);
  shape.bezierCurveTo(0.84, 0.74, 0.95, 0.12, 0.76, -0.38);
  shape.bezierCurveTo(0.56, -0.82, -0.15, -0.84, -0.58, -0.62);
  shape.bezierCurveTo(-0.76, -0.52, -0.8, -0.38, -0.82, -0.2);
  const geo = new THREE.ShapeGeometry(shape, 28);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createCityTextures(): CityTextures {
  const width = 64;
  const flowData = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const t = i / width;
    let alpha = 85;
    if (t < 0.66) {
      const k = t / 0.66;
      alpha = Math.round(110 + Math.sin(k * Math.PI) * 145);
    }
    const off = i * 4;
    flowData[off] = alpha;
    flowData[off + 1] = alpha;
    flowData[off + 2] = alpha;
    flowData[off + 3] = 255;
  }
  const flowAlpha = new THREE.DataTexture(flowData, width, 1, THREE.RGBAFormat);
  flowAlpha.wrapS = THREE.RepeatWrapping;
  flowAlpha.wrapT = THREE.RepeatWrapping;
  flowAlpha.repeat.set(8, 1);
  flowAlpha.needsUpdate = true;

  const ghostData = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const t = i / width;
    const alpha = t < 0.5 ? 255 : 0;
    const off = i * 4;
    ghostData[off] = alpha;
    ghostData[off + 1] = alpha;
    ghostData[off + 2] = alpha;
    ghostData[off + 3] = 255;
  }
  const ghostAlpha = new THREE.DataTexture(ghostData, width, 1, THREE.RGBAFormat);
  ghostAlpha.wrapS = THREE.RepeatWrapping;
  ghostAlpha.wrapT = THREE.RepeatWrapping;
  ghostAlpha.repeat.set(16, 1);
  ghostAlpha.needsUpdate = true;

  return { flowAlpha, ghostAlpha };
}

export function createRouteMaterials(textures: CityTextures): RouteMaterials {
  return {
    base: new THREE.MeshStandardMaterial({
      color: '#0F6E68',
      emissive: '#0F6E68',
      emissiveIntensity: 0.4,
      alphaMap: textures.flowAlpha,
      transparent: true,
      opacity: 0.9,
      roughness: 0.35,
      depthWrite: false,
    }),
    loop: new THREE.MeshStandardMaterial({
      color: '#0F6E68',
      emissive: '#0F6E68',
      emissiveIntensity: 0.45,
      alphaMap: textures.flowAlpha,
      transparent: true,
      opacity: 0,
      roughness: 0.32,
      depthWrite: false,
    }),
    monsoon: new THREE.MeshStandardMaterial({
      color: '#0F6E68',
      emissive: '#0F6E68',
      emissiveIntensity: 0.42,
      alphaMap: textures.flowAlpha,
      transparent: true,
      opacity: 0,
      roughness: 0.35,
      depthWrite: false,
    }),
    ghost: new THREE.MeshStandardMaterial({
      color: '#8D939A',
      alphaMap: textures.ghostAlpha,
      transparent: true,
      opacity: 0.25,
      roughness: 0.7,
      depthWrite: false,
    }),
  };
}

export function disposeCityResources(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
  textures: THREE.Texture[],
): void {
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
