// Small pictures of models, drawn once each by one hidden view: import this module with `import()`.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { modelPreview } from './model';
import { texturePreview } from './resource';
import { jointLines, loadGlb, standInBones } from './scene';

const SIZE = 320;

/** Pictures kept: a long scroll through a list drops the oldest. */
const KEPT = 600;

const pictures = new Map<string, Promise<string>>();
/** The ones drawn, for lists that show a picture only when it costs nothing. */
const drawn = new Map<string, string>();
const waiting: (() => Promise<void>)[] = [];
let working = false;

/** Asked for last, drawn first: what is on screen now matters more than what was scrolled past. */
async function work() {
  if (working) return;
  working = true;
  try {
    for (let next = waiting.pop(); next; next = waiting.pop()) await next();
  } finally {
    working = false;
  }
}

let renderer: THREE.WebGLRenderer | null = null;
let surroundings: THREE.Texture | null = null;

/** How far `camera` stands from the middle of `box` for every corner to be in the picture, with a little room. */
function distanceTo(box: THREE.Box3, camera: THREE.PerspectiveCamera): number {
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const reach = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.9;
  const turn = camera.quaternion.clone().invert();
  let distance = 0.01;
  for (let corner = 0; corner < 8; corner++) {
    const at = new THREE.Vector3(corner & 1 ? 1 : -1, corner & 2 ? 1 : -1, corner & 4 ? 1 : -1).multiply(half);
    at.applyQuaternion(turn);
    distance = Math.max(distance, at.z + Math.max(Math.abs(at.x), Math.abs(at.y)) / reach);
  }
  return distance;
}

function draw(object: THREE.Object3D): string {
  renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (!surroundings) {
    const studio = new THREE.PMREMGenerator(renderer);
    surroundings = studio.fromScene(new RoomEnvironment(), 0.04).texture;
    studio.dispose();
  }
  const scene = new THREE.Scene();
  scene.environment = surroundings;
  scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.1);
  sun.position.set(3, 8, 5);
  scene.add(sun, object);
  const box = new THREE.Box3().setFromObject(object);
  const centre = box.getCenter(new THREE.Vector3());
  const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.01);
  const camera = new THREE.PerspectiveCamera(30, 1, radius / 50, radius * 50);
  // The same corner the 3D view opens on, so a picture and its model match.
  const direction = new THREE.Vector3(0.78, 0.36, 1).normalize();
  camera.position.copy(centre).add(direction);
  camera.lookAt(centre);
  camera.position.copy(centre).addScaledVector(direction, distanceTo(box, camera));
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/webp', 0.85);
}

function release(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const geometry: unknown = child.geometry;
    if (geometry instanceof THREE.BufferGeometry) geometry.dispose();
    const own: unknown = child.material;
    for (const material of Array.isArray(own) ? own : [own]) {
      if (!(material instanceof THREE.Material)) continue;
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

/** The first texture of the resource at `path`, small, as a data URL. */
async function drawTexture(root: string, path: string): Promise<string> {
  const url = await texturePreview(root, path, 0);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(SIZE / Math.max(image.width, image.height, 1), 1);
    canvas.width = Math.max(Math.round(image.width * scale), 1);
    canvas.height = Math.max(Math.round(image.height * scale), 1);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function drawModel(root: string, path: string): Promise<string> {
  const loaded = await loadGlb(await modelPreview(root, path), []);
  // A physics skeleton is drawn as its bones, not as the flat square that stands in for a body.
  if (standInBones(loaded.scene, loaded.textures)) {
    const bones = jointLines(loaded.scene);
    const url = draw(bones.lines);
    bones.dispose();
    release(loaded.scene);
    return url;
  }
  const url = draw(loaded.scene);
  release(loaded.scene);
  return url;
}

/** Who waits for a picture, until its turn comes. */
const asked = new Map<string, (() => boolean)[]>();

const waitingFor = new Map<string, Set<() => void>>();

/** Calls `listener` when the picture of `path` has been drawn; returns what stops it. */
export function onThumbnail(path: string, listener: () => void): () => void {
  const listeners = waitingFor.get(path) ?? new Set();
  listeners.add(listener);
  waitingFor.set(path, listeners);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) waitingFor.delete(path);
  };
}

/** The picture of `path` when there is one already. */
export function drawnThumbnail(path: string): string | null {
  return drawn.get(path) ?? null;
}

/**
 * A picture of the model or the first texture at `path` (`<archive>#<offset>`), as a data URL; a model is exported
 * the first time. When its turn comes and nobody who asked says it is `wanted` any more, it is not drawn.
 */
export function thumbnail(
  root: string,
  path: string,
  of: 'model' | 'texture' = 'model',
  wanted: () => boolean = () => true,
): Promise<string> {
  let pending = pictures.get(path);
  if (!pending || asked.has(path)) asked.set(path, [...(asked.get(path) ?? []), wanted]);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    waiting.push(async () => {
      try {
        const stillWanted = asked.get(path)?.some((isWanted) => isWanted()) ?? true;
        asked.delete(path);
        if (!stillWanted) {
          pictures.delete(path);
          throw new Error('scrolled past');
        }
        const url = await (of === 'model' ? drawModel(root, path) : drawTexture(root, path));
        drawn.set(path, url);
        for (const listener of waitingFor.get(path) ?? []) listener();
        resolve(url);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
    void work();
  });
  pictures.set(path, pending);
  const oldest = pictures.keys().next().value;
  if (pictures.size > KEPT && oldest !== undefined) {
    pictures.delete(oldest);
    drawn.delete(oldest);
  }
  return pending;
}
