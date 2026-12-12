import * as THREE from 'three';

export type CityStage = 0 | 1 | 2 | 3 | 4;

export const HERO_HEX_TOP = 0.04;
export const ROUTE_Y = 0.085;
export const HEX_SIZE = 0.24;
export const HEX_GAP = 0.015;
export const HEX_TILE_RADIUS = HEX_SIZE - HEX_GAP / Math.sqrt(3);
export const PLINTH_RADIUS = 4.78;
export const PLINTH_BOUND_RADIUS = 4.73;

export const CAMERA_TARGETS: Record<CityStage, { pos: [number, number, number]; look: [number, number, number] }> = {
  0: { pos: [8.32, 9.7, 10.65], look: [0, 0.24, 0] },
  1: { pos: [7.6, 9.4, 9.6], look: [-0.2, 0.35, 0.1] },
  2: { pos: [8.0, 8.8, 9.4], look: [-0.25, 0.28, 0.1] },
  3: { pos: [7.0, 10.2, 8.8], look: [0, 0.24, 0] },
  4: { pos: [7.8, 8.6, 9.4], look: [0.25, 0.2, 0.45] },
};

const tempOffsetVec = new THREE.Vector3();

export function getAspectAdjustedCamera(
  basePos: [number, number, number],
  look: [number, number, number],
  width: number,
  height: number,
  out: THREE.Vector3,
  exactFit = false,
): void {
  out.set(basePos[0], basePos[1], basePos[2]);
  if (width <= 0 || height <= 0) return;
  const aspect = width / height;
  const halfTanV = Math.tan((30 * Math.PI) / 360);
  const halfTanH = halfTanV * aspect;

  tempOffsetVec.set(basePos[0] - look[0], basePos[1] - look[1], basePos[2] - look[2]);
  const baseDist = tempOffsetVec.length();
  if (baseDist <= 0) return;

  const sinElev = THREE.MathUtils.clamp(tempOffsetVec.y / baseDist, 0.2, 0.9);
  const cosElev = Math.sqrt(1 - sinElev * sinElev);

  const widthFitDist = PLINTH_BOUND_RADIUS / (0.85 * halfTanH);
  const belowOffset = Math.max(0, look[1] + 0.34);
  const aboveOffset = Math.max(0, 1.48 - look[1]);
  const vertBottomDist =
    (PLINTH_BOUND_RADIUS * sinElev + belowOffset * cosElev) / (0.93 * halfTanV) +
    PLINTH_BOUND_RADIUS * cosElev;
  const vertTopDist =
    (3.9 * sinElev + aboveOffset * cosElev) / (0.93 * halfTanV) - 3.9 * cosElev;

  const fitDist = Math.max(widthFitDist, vertBottomDist, vertTopDist);
  const targetDist = exactFit ? fitDist : Math.max(baseDist, fitDist * 0.94);

  tempOffsetVec.multiplyScalar(targetDist / baseDist);
  out.set(look[0] + tempOffsetVec.x, look[1] + tempOffsetVec.y, look[2] + tempOffsetVec.z);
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

function buildRoundedHexPath(path: THREE.Path, radius: number, cornerRadius: number): void {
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
      path.moveTo(pStart.x, pStart.y);
    } else {
      path.lineTo(pStart.x, pStart.y);
    }
    path.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  path.closePath();
}

export function createRoundedHexPlinthGeometry(
  radius = PLINTH_RADIUS,
  cornerRadius = 0.42,
  bodyDepth = 0.27,
  bevelSize = 0.055,
  bevelThickness = 0.04,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  buildRoundedHexPath(shape, radius, cornerRadius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -(bodyDepth + bevelThickness), 0);
  geo.computeVertexNormals();
  return geo;
}

export function createPlinthRoadRingGeometry(): THREE.ShapeGeometry {
  const outer = new THREE.Shape();
  buildRoundedHexPath(outer, 4.62, 0.38);
  const inner = new THREE.Path();
  buildRoundedHexPath(inner, 4.5, 0.36);
  outer.holes.push(inner);

  const geo = new THREE.ShapeGeometry(outer, 8);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createTreeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.022, 0),
    new THREE.Vector2(0.022, 0.03),
    new THREE.Vector2(0.076, 0.044),
    new THREE.Vector2(0.078, 0.072),
    new THREE.Vector2(0.056, 0.135),
    new THREE.Vector2(0.024, 0.19),
    new THREE.Vector2(0.008, 0.206),
    new THREE.Vector2(0, 0.21),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

export function createRiderPuckGeometry(radius = 0.09, height = 0.115): THREE.LatheGeometry {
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

export function createNightWindowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal window bands and top rim accent
  ctx.fillStyle = '#A9C08A';
  ctx.fillRect(0, 1, size, 2);
  for (let row = 10; row < size - 6; row += 12) {
    for (let col = 6; col < size - 6; col += 14) {
      if ((row + col) % 3 !== 0) {
        ctx.fillStyle = (row + col) % 5 === 0 ? '#C4D6AA' : '#1E8A7E';
        ctx.fillRect(col, row, 7, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRouteMaterials(textures: CityTextures, night = false): RouteMaterials {
  if (night) {
    return {
      base: new THREE.MeshStandardMaterial({
        color: '#A9C08A',
        emissive: '#A9C08A',
        emissiveIntensity: 2.2,
        toneMapped: false,
        alphaMap: textures.flowAlpha,
        transparent: true,
        opacity: 0.95,
        roughness: 0.25,
        depthWrite: false,
      }),
      loop: new THREE.MeshStandardMaterial({
        color: '#A9C08A',
        emissive: '#A9C08A',
        emissiveIntensity: 2.4,
        toneMapped: false,
        alphaMap: textures.flowAlpha,
        transparent: true,
        opacity: 0,
        roughness: 0.22,
        depthWrite: false,
      }),
      monsoon: new THREE.MeshStandardMaterial({
        color: '#C4D6AA',
        emissive: '#A9C08A',
        emissiveIntensity: 2.3,
        toneMapped: false,
        alphaMap: textures.flowAlpha,
        transparent: true,
        opacity: 0,
        roughness: 0.25,
        depthWrite: false,
      }),
      ghost: new THREE.MeshStandardMaterial({
        color: '#64748B',
        emissive: '#1E293B',
        emissiveIntensity: 0.25,
        alphaMap: textures.ghostAlpha,
        transparent: true,
        opacity: 0.32,
        roughness: 0.7,
        depthWrite: false,
      }),
    };
  }

  return {
    base: new THREE.MeshStandardMaterial({
      color: '#5C7440',
      emissive: '#5C7440',
      emissiveIntensity: 0.4,
      alphaMap: textures.flowAlpha,
      transparent: true,
      opacity: 0.9,
      roughness: 0.35,
      depthWrite: false,
    }),
    loop: new THREE.MeshStandardMaterial({
      color: '#5C7440',
      emissive: '#5C7440',
      emissiveIntensity: 0.45,
      alphaMap: textures.flowAlpha,
      transparent: true,
      opacity: 0,
      roughness: 0.32,
      depthWrite: false,
    }),
    monsoon: new THREE.MeshStandardMaterial({
      color: '#5C7440',
      emissive: '#5C7440',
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
