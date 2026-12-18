// What the sample models are made of: solids with rounded edges, patterns drawn on a canvas, and the files they become.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** The same numbers every time, so the sample never changes. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number for a name. */
export function seedOf(text: string): number {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16777619);
  return hash >>> 0;
}

export type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void;

export function canvasOf(width: number, height: number, draw: Draw): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context) draw(context, width, height);
  return canvas;
}

/** Fine grain over a colour, so a surface is not one flat value. */
export function grain(colour: string, strength = 10, seed = 1): Draw {
  return (context, width, height) => {
    context.fillStyle = colour;
    context.fillRect(0, 0, width, height);
    const random = seeded(seed);
    const picture = context.getImageData(0, 0, width, height);
    for (let at = 0; at < picture.data.length; at += 4) {
      const by = (random() - 0.5) * strength;
      for (let channel = 0; channel < 3; channel++) {
        picture.data[at + channel] = Math.min(Math.max((picture.data[at + channel] ?? 0) + by, 0), 255);
      }
    }
    context.putImageData(picture, 0, 0);
  };
}

export function textureOf(name: string, width: number, height: number, draw: Draw, repeat = 1): THREE.Texture {
  const texture = new THREE.CanvasTexture(canvasOf(width, height, draw));
  texture.name = name;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  return texture;
}

type Look = {
  rough?: number;
  metal?: number;
  glow?: number;
  map?: THREE.Texture;
  both?: boolean;
  alpha?: number;
};

export function paint(
  name: string,
  colour: string,
  { rough = 0.6, metal = 0, glow = 0, map, both = false, alpha = 1 }: Look = {},
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    name,
    color: map ? '#ffffff' : colour,
    roughness: rough,
    metalness: metal,
    map: map ?? null,
    side: both ? THREE.DoubleSide : THREE.FrontSide,
    transparent: alpha < 1,
    opacity: alpha,
  });
  if (glow > 0) {
    material.emissive = new THREE.Color(colour);
    material.emissiveIntensity = glow;
  }
  return material;
}

export function place(
  object: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  turn: [number, number, number] = [0, 0, 0],
): THREE.Object3D {
  object.position.set(x, y, z);
  object.rotation.set(...turn);
  return object;
}

export function box(width: number, height: number, depth: number, material: THREE.Material, radius = 0.02): THREE.Mesh {
  const round = Math.min(radius, width / 2.01, height / 2.01, depth / 2.01);
  return new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 3, round), material);
}

export function tube(top: number, bottom: number, height: number, material: THREE.Material, sides = 24): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, sides), material);
}

/** A bar from one point to another. */
export function bar(
  from: [number, number, number],
  to: [number, number, number],
  radius: number,
  material: THREE.Material,
  end = radius,
): THREE.Mesh {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const mesh = tube(end, radius, a.distanceTo(b), material, 12);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

export function ball(
  radius: number,
  material: THREE.Material,
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), material);
  mesh.scale.set(...scale);
  return mesh;
}

/** A closed outline whose corners are rounded by `radius` (or by the third number of a corner). */
export function outline(corners: [number, number, number?][], radius = 0.06): THREE.Shape {
  const shape = new THREE.Shape();
  const count = corners.length;
  corners.forEach(([x, y, own], index) => {
    const before = corners[(index + count - 1) % count] ?? [0, 0];
    const after = corners[(index + 1) % count] ?? [0, 0];
    const towards = ([tx, ty]: [number, number, number?]) => {
      const length = Math.hypot(tx - x, ty - y) || 1;
      const by = Math.min(own ?? radius, length / 2.05) / length;
      return [x + (tx - x) * by, y + (ty - y) * by] as const;
    };
    const [ax, ay] = towards(before);
    const [bx, by] = towards(after);
    if (index === 0) shape.moveTo(ax, ay);
    else shape.lineTo(ax, ay);
    shape.quadraticCurveTo(x, y, bx, by);
  });
  shape.closePath();
  return shape;
}

/** `shape` given a thickness along Z (centred), its edges bevelled and shaded smooth where they are round. */
export function solid(shape: THREE.Shape, thickness: number, bevel: number, material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  geometry.translate(0, 0, -thickness / 2 + bevel);
  return new THREE.Mesh(toCreasedNormals(geometry, 0.6), material);
}

/** Leans the sides of a solid in above `from`, by `lean` a metre. */
export function lean(mesh: THREE.Mesh, from: number, by: number): THREE.Mesh {
  const position = mesh.geometry.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    const over = position.getY(index) - from;
    if (over > 0) position.setZ(index, position.getZ(index) * (1 - over * by));
  }
  mesh.geometry.computeVertexNormals();
  mesh.geometry = toCreasedNormals(mesh.geometry, 0.6);
  return mesh;
}

/** The files the app asks for: a path as the backend would give it, and what is at it. */
const files = new Map<string, string>();

export function urlOf(path: string): string {
  return files.get(path) ?? path;
}

export function keep(path: string, content: BlobPart, type: string): string {
  if (!files.has(path)) files.set(path, URL.createObjectURL(new Blob([content], { type })));
  return path;
}

const written = new Map<string, Promise<string>>();

/** Writes `object` as the GLB at `path`, the first time; resolves to the path. */
export function writeGlb(
  path: string,
  make: () => THREE.Object3D | { scene: THREE.Object3D; animations: THREE.AnimationClip[] },
): Promise<string> {
  let pending = written.get(path);
  if (!pending) {
    pending = (async () => {
      const made = make();
      const { scene, animations } = made instanceof THREE.Object3D ? { scene: made, animations: [] } : made;
      scene.updateMatrixWorld(true);
      const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations });
      if (!(glb instanceof ArrayBuffer)) throw new Error('not a GLB');
      return keep(path, glb, 'model/gltf-binary');
    })();
    written.set(path, pending);
  }
  return pending;
}
