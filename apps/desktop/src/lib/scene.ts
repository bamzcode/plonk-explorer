// three.js scene for the model view, loaded on first use: import this module with `import()`.
import { convertFileSrc } from '@tauri-apps/api/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { type Capturable, pictureOf } from './capture';
import { onThemeChange, token } from './theme';

export type ModelStats = {
  meshes: number;
  triangles: number;
  size: [number, number, number];
  /** Textures the materials use, once loaded. */
  textures: number;
  /** File names of the textures that could not be loaded (the materials show without them). */
  missingTextures: string[];
  /** The GLB's animations (clips), playable with the handle. */
  animations: { name: string; duration: number }[];
  /** Bones of its skeleton (0 without one). */
  bones: number;
  /**
   * Its only mesh is a flat stand-in on a skeleton (an animal's or a ragdoll's physics skeleton): the bones are drawn
   * instead, and its size is theirs.
   */
  standIn: boolean;
};

/**
 * How the model is drawn: `lit` its own materials (textures and lights), `unlit` its textures without lighting,
 * `clay` plain grey shaded by the lights (shape only), `normals` surface directions as colours, `wireframe` the
 * triangle edges.
 */
export type RenderMode = 'lit' | 'unlit' | 'clay' | 'normals' | 'wireframe';

/** Where a camera stands and what it looks at, from the model's feet. */
export type CameraView = { position: [number, number, number]; target: [number, number, number] };

/** Sides one looks at a person from. */
export type Side = 'front' | 'three-quarter' | 'side' | 'back';

export type SceneHandle = {
  dispose: () => void;
  /** Where the camera is, to start the next view there. */
  camera: () => CameraView;
  /** Looks at the whole model from one side. */
  lookFrom: (side: Side) => void;
  setMode: (mode: RenderMode) => void;
  /** Where the camera stands around the model, in degrees from its front (0 to 360). */
  turn: () => number;
  /** Walks the camera around the model; it stops turning by itself. */
  setTurn: (degrees: number) => void;
  /** Shows the ground as a grid. */
  setGrid: (on: boolean) => void;
  frame: () => void;
  /** Plays animation `index` from the start (the others stop); `null` stops all and restores the rest pose. */
  play: (index: number | null) => void;
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: number) => void;
  /** Seconds into the playing animation. */
  time: () => number;
  seek: (seconds: number) => void;
  /**
   * Loads the animations of another GLB (a clip exported on its own, skeleton only) and makes them this model's:
   * their tracks drive the joints of the same name. Resolves to the new animation list.
   */
  loadAnimations: (glbPath: string) => Promise<{ name: string; duration: number }[]>;
  /** What captures of this view are made from. */
  capturable: Capturable;
  /** The materials on screen, read from the model itself (for exports that carry no material description). */
  materials: () => SceneMaterial[];
};

/** One material of the model on screen, and the textures it uses. */
export type SceneMaterial = {
  name: string;
  /** Meshes that use it. */
  meshes: number;
  textures: { slot: string; width: number; height: number; thumbnail: string | null }[];
};

/** Texture slots of three.js materials, with the names the panel shows. */
const SLOTS: [keyof THREE.MeshStandardMaterial, string][] = [
  ['map', 'base colour'],
  ['normalMap', 'normal'],
  ['roughnessMap', 'roughness'],
  ['metalnessMap', 'metalness'],
  ['aoMap', 'occlusion'],
  ['emissiveMap', 'emissive'],
  ['alphaMap', 'alpha'],
];

/** A small PNG of `texture`, or null when its image cannot be drawn. */
function thumbnailOf(texture: THREE.Texture): string | null {
  const image: unknown = texture.image;
  if (!(image instanceof ImageBitmap || image instanceof HTMLImageElement || image instanceof HTMLCanvasElement)) {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, 64, 64);
  return canvas.toDataURL('image/png');
}

function sceneMaterials(meshes: Map<THREE.Mesh, THREE.Material | THREE.Material[]>): SceneMaterial[] {
  const found = new Map<THREE.Material, SceneMaterial>();
  for (const own of meshes.values()) {
    for (const material of Array.isArray(own) ? own : [own]) {
      const known = found.get(material);
      if (known) {
        known.meshes += 1;
        continue;
      }
      const textures: SceneMaterial['textures'] = [];
      for (const [key, slot] of SLOTS) {
        const value: unknown = Reflect.get(material, key);
        if (!(value instanceof THREE.Texture)) continue;
        const image: unknown = value.image;
        const width = image instanceof ImageBitmap || image instanceof HTMLImageElement ? image.width : 0;
        const height = image instanceof ImageBitmap || image instanceof HTMLImageElement ? image.height : 0;
        textures.push({ slot, width, height, thumbnail: thumbnailOf(value) });
      }
      found.set(material, { name: material.name || `material ${found.size + 1}`, meshes: 1, textures });
    }
  }
  return [...found.values()];
}

/** Bounds of `object`: its meshes, or, for a skeleton without meshes, its joints. */
function boundsOf(object: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3().setFromObject(object);
  if (!box.isEmpty()) return box;
  object.updateMatrixWorld(true);
  object.traverse((node) => {
    if (node !== object) box.expandByPoint(node.getWorldPosition(new THREE.Vector3()));
  });
  return box.isEmpty() ? new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5)) : box;
}

/** The bones of `object`'s skeleton (joints of a skin), in tree order. */
function bonesOf(object: THREE.Object3D): THREE.Bone[] {
  const bones: THREE.Bone[] = [];
  object.traverse((node) => {
    if (node instanceof THREE.Bone) bones.push(node);
  });
  return bones;
}

/** Bounds of the joints alone. */
function jointBounds(bones: THREE.Object3D[]): THREE.Box3 {
  const box = new THREE.Box3();
  for (const bone of bones) box.expandByPoint(bone.getWorldPosition(new THREE.Vector3()));
  return box;
}

/** How many meshes `object` has, and their triangles. */
function meshCount(object: THREE.Object3D): { meshes: number; triangles: number } {
  let meshes = 0;
  let triangles = 0;
  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    meshes += 1;
    const geometry: unknown = node.geometry;
    if (!(geometry instanceof THREE.BufferGeometry)) return;
    triangles += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
  });
  return { meshes, triangles };
}

/**
 * The bones of a skinned model whose meshes are only a stand-in for a body: few triangles, no texture and flat (the
 * physics skeleton of an animal or a ragdoll carries a 32-triangle square). Null for any other model.
 */
export function standInBones(object: THREE.Object3D, textures: number): THREE.Bone[] | null {
  const bones = bonesOf(object);
  const { triangles } = meshCount(object);
  if (bones.length < 2 || textures > 0 || triangles === 0 || triangles > 256) return null;
  object.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  return longest > 0 && Math.min(size.x, size.y, size.z) < longest * 0.01 ? bones : null;
}

/** A round dot, for the joints. */
let dot: THREE.Texture | null = null;
function dotTexture(): THREE.Texture {
  if (dot) return dot;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(16, 16, 14, 0, Math.PI * 2);
    context.fill();
  }
  dot = new THREE.CanvasTexture(canvas);
  return dot;
}

/**
 * Lines from each joint to its parent and a dot on each joint: the bones an animation moves, for a skeleton without
 * meshes (a clip exported on its own) or with a stand-in for one. `update` follows the joints each frame.
 */
export function jointLines(root: THREE.Object3D): { lines: THREE.Group; update: () => void; dispose: () => void } {
  const pairs: [THREE.Object3D, THREE.Object3D][] = [];
  const bones = bonesOf(root);
  // A skin's joints are bones; a skeleton exported alone may have plain nodes.
  const joints: THREE.Object3D[] = bones.length > 0 ? bones : [];
  root.traverse((node) => {
    if (bones.length > 0) {
      if (node instanceof THREE.Bone && node.parent instanceof THREE.Bone) pairs.push([node.parent, node]);
    } else if (node !== root && node.parent && node.parent !== root) {
      pairs.push([node.parent, node]);
      joints.push(node);
    }
  });
  const positions = new Float32Array(pairs.length * 6);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  const material = new THREE.LineBasicMaterial({ color: token('--app-accent'), depthTest: false, transparent: true });
  const segments = new THREE.LineSegments(geometry, material);
  const dots = new Float32Array(joints.length * 3);
  const dotGeometry = new THREE.BufferGeometry();
  const dotAttribute = new THREE.BufferAttribute(dots, 3);
  dotGeometry.setAttribute('position', dotAttribute);
  const dotMaterial = new THREE.PointsMaterial({
    color: token('--app-accent'),
    map: dotTexture(),
    alphaTest: 0.5,
    size: 7,
    sizeAttenuation: false,
    depthTest: false,
    transparent: true,
  });
  const points = new THREE.Points(dotGeometry, dotMaterial);
  const lines = new THREE.Group();
  lines.add(segments, points);
  segments.renderOrder = 1;
  points.renderOrder = 2;
  const point = new THREE.Vector3();
  function update() {
    root.updateMatrixWorld(true);
    pairs.forEach(([parent, child], index) => {
      parent.getWorldPosition(point).toArray(positions, index * 6);
      child.getWorldPosition(point).toArray(positions, index * 6 + 3);
    });
    joints.forEach((joint, index) => joint.getWorldPosition(point).toArray(dots, index * 3));
    attribute.needsUpdate = true;
    dotAttribute.needsUpdate = true;
    geometry.computeBoundingSphere();
    dotGeometry.computeBoundingSphere();
  }
  update();
  function dispose() {
    geometry.dispose();
    material.dispose();
    dotGeometry.dispose();
    dotMaterial.dispose();
  }
  return { lines, update, dispose };
}

/** Materials the other modes swap in, made once per scene. */
function modeMaterials() {
  return {
    clay: new THREE.MeshStandardMaterial({ color: 0xc9c2d3, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
    normals: new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }),
    wireframe: new THREE.MeshBasicMaterial({ color: 0x9b8fae, wireframe: true }),
  };
}

/** The material's textures and colour without lighting; other material kinds fall back to white. */
function unlitOf(material: THREE.Material): THREE.MeshBasicMaterial {
  const textured = material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial;
  return new THREE.MeshBasicMaterial({
    map: textured ? material.map : null,
    color: textured ? material.color : 0xffffff,
    vertexColors: material.vertexColors,
    transparent: material.transparent,
    opacity: material.opacity,
    alphaTest: material.alphaTest,
    side: material.side,
  });
}

/** Prefix GLTFLoader puts before the relative URIs of a GLB's resources; {@link loadingManager} replaces it. */
const RESOURCE = 'plonk-resource:';

/**
 * A loading manager that serves the GLB's relative resources (its PNG textures) from beside it on disk, and records
 * the ones that fail. Needed because `convertFileSrc` percent-encodes the whole path into one URL segment, so
 * resolving `textures/a.png` against the GLB's URL would land at the server root, and every texture would fail.
 */
function loadingManager(glbPath: string, failed: string[]): THREE.LoadingManager {
  // A path can mix separators (`…\models/data/…/model.glb` on Windows): split on both, join with the platform's.
  const separator = glbPath.includes('\\') ? '\\' : '/';
  const folder = glbPath.split(/[\\/]/).slice(0, -1);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith(RESOURCE)) return url;
    // Resolve `.` and `..` here: a texture shared between exports can sit in a sibling folder, and the asset
    // protocol's scope check wants a plain path.
    const parts = [...folder];
    for (const part of decodeURIComponent(url.slice(RESOURCE.length)).split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.' && part !== '') parts.push(part);
    }
    return convertFileSrc(parts.join(separator));
  });
  manager.onError = (url) => failed.push(decodeURIComponent(url.split(/%5C|%2F|\//i).at(-1) ?? url));
  return manager;
}

/** A model loaded: its scene and animations, how many of its textures loaded and the files of those that did not. */
export type LoadedModel = {
  scene: THREE.Object3D;
  /** The file each texture comes from. */
  files: Map<THREE.Texture, string>;
  animations: THREE.AnimationClip[];
  textures: number;
  missing: string[];
};

/** Entry `index` of the glTF JSON array `key` (`textures`, `images`…), as an object. */
function entryOf(json: unknown, key: string, index: unknown): object | null {
  if (typeof json !== 'object' || json === null || typeof index !== 'number') return null;
  const list: unknown = Reflect.get(json, key);
  const entry: unknown = Array.isArray(list) ? list[index] : null;
  return typeof entry === 'object' && entry !== null ? entry : null;
}

export async function loadGlb(path: string, failed: string[]): Promise<LoadedModel> {
  const loader = new GLTFLoader(loadingManager(path, failed));
  loader.setResourcePath(RESOURCE);
  const gltf = await loader.loadAsync(convertFileSrc(path));
  // Each texture of the GLB as the loader resolved it (already loaded: no new request); null when it failed.
  const resolved: unknown[] = await gltf.parser.getDependencies('texture');
  const json: unknown = gltf.parser.json;
  const missing: string[] = [];
  resolved.forEach((texture, index) => {
    if (texture) return;
    const source: unknown = Reflect.get(entryOf(json, 'textures', index) ?? {}, 'source');
    const image = entryOf(json, 'images', source);
    const uri: unknown = image ? Reflect.get(image, 'uri') : null;
    missing.push(typeof uri === 'string' ? (decodeURIComponent(uri).split('/').at(-1) ?? uri) : `texture ${index + 1}`);
  });
  const files = new Map<THREE.Texture, string>();
  const folder = path.split(/[\\/]/).slice(0, -1);
  for (const [object, place] of gltf.parser.associations) {
    if (!(object instanceof THREE.Texture)) continue;
    const source: unknown = Reflect.get(entryOf(json, 'textures', place.textures) ?? {}, 'source');
    const uri: unknown = Reflect.get(entryOf(json, 'images', source) ?? {}, 'uri');
    if (typeof uri !== 'string') continue;
    const parts = [...folder];
    for (const part of decodeURIComponent(uri).split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.' && part !== '') parts.push(part);
    }
    files.set(object, parts.join('/'));
  }
  return {
    scene: gltf.scene,
    files,
    animations: gltf.animations,
    textures: resolved.filter(Boolean).length,
    missing,
  };
}

/** One model of an assembly: a GLB and the column-major matrix that places it. */
type AssemblyPart = { name: string; glb: string; matrix: number[] };

function isAssemblyPart(value: unknown): value is AssemblyPart {
  if (typeof value !== 'object' || value === null) return false;
  const name: unknown = Reflect.get(value, 'name');
  const glb: unknown = Reflect.get(value, 'glb');
  const matrix: unknown = Reflect.get(value, 'matrix');
  return (
    typeof name === 'string' &&
    typeof glb === 'string' &&
    Array.isArray(matrix) &&
    matrix.length === 16 &&
    matrix.every((item) => typeof item === 'number')
  );
}

/**
 * Whether `path` is an assembly manifest (`*.json`: several GLBs, each with its matrix, written by the
 * backend) rather than one GLB.
 */
export function isAssembly(path: string): boolean {
  return path.toLowerCase().endsWith('.json');
}

/** The GLB at `path`, or every model of the assembly manifest at `path` placed in one group. */
async function loadModel(path: string, failed: string[]): Promise<LoadedModel> {
  if (!isAssembly(path)) return loadGlb(path, failed);
  const response = await fetch(convertFileSrc(path));
  const manifest: unknown = await response.json();
  const models: unknown = typeof manifest === 'object' && manifest !== null ? Reflect.get(manifest, 'models') : null;
  if (!Array.isArray(models) || !models.every(isAssemblyPart)) throw new Error(`${path} is not an assembly`);
  const group = new THREE.Group();
  // A model placed many times (a map area's trees, lamps…) is loaded once; each placement is a clone sharing its
  // geometry and materials.
  const unique = [...new Set(models.map((part) => part.glb))];
  const loaded = new Map(await Promise.all(unique.map(async (glb) => [glb, await loadGlb(glb, failed)] as const)));
  const placedOnce = new Set<string>();
  for (const part of models) {
    const source = loaded.get(part.glb);
    if (!source) continue;
    // The first placement is the model itself: a clone of a rigged one would lose its bones.
    const placed = placedOnce.has(part.glb) ? source.scene.clone() : source.scene;
    placedOnce.add(part.glb);
    placed.name = part.name;
    placed.applyMatrix4(new THREE.Matrix4().fromArray(part.matrix));
    group.add(placed);
  }
  const sources = [...loaded.values()];
  return {
    scene: group,
    files: new Map(),
    animations: [],
    textures: sources.reduce((sum, source) => sum + source.textures, 0),
    missing: sources.flatMap((source) => source.missing),
  };
}

/** Height of the controls drawn over the bottom of the view, pixels. */
const CONTROLS = 44;

/**
 * Renders the GLB file at `glbPath` in `host`, orbit controls on, model standing on a grid at the origin (glTF is
 * Y-up, in metres). Calls `onReady` once loaded, `onError` when it cannot be. Returns how to drive and dispose it.
 */
export function mountScene(
  host: HTMLElement,
  glbPath: string,
  onReady: (stats: ModelStats) => void,
  onError: (error: unknown) => void,
  options: { autoRotate?: boolean; camera?: CameraView | null } = {},
): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // A soft studio all around, for paint and metal to reflect, and one sun that throws the shadow.
  const studio = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const surroundings = studio.fromScene(room, 0.04);
  scene.environment = surroundings.texture;
  scene.environmentIntensity = 0.75;
  studio.dispose();
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const shadowGround = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.28 }));
  shadowGround.rotation.x = -Math.PI / 2;
  shadowGround.receiveShadow = true;
  scene.add(shadowGround);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  // Previews turn slowly until the user takes the camera.
  controls.autoRotate = options.autoRotate === true;
  controls.autoRotateSpeed = 1.5;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
  });

  let model: THREE.Object3D | null = null;
  let grid: THREE.GridHelper | null = null;
  let frameId = 0;
  const timer = new THREE.Timer();
  let mixer: THREE.AnimationMixer | null = null;
  let clips: THREE.AnimationClip[] = [];
  let action: THREE.AnimationAction | null = null;
  let paused = false;
  let speed = 1;
  let disposed = false;
  /** Each mesh's own material(s), restored by the `lit` mode. */
  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const replacements = modeMaterials();
  const unlit = new Map<THREE.Material, THREE.MeshBasicMaterial>();
  let mode: RenderMode = 'lit';
  let gridOn = false;
  /** The bones drawn for a model without meshes, or with a stand-in for them. */
  let joints: ReturnType<typeof jointLines> | null = null;
  /** The bones that stand for the model, when its meshes are a stand-in: the view is framed on them. */
  let shownBones: THREE.Bone[] | null = null;

  function apply() {
    for (const [mesh, own] of originals) {
      if (mode === 'lit') {
        mesh.material = own;
      } else if (mode === 'unlit') {
        const swap = (material: THREE.Material) => {
          let flat = unlit.get(material);
          if (!flat) {
            flat = unlitOf(material);
            unlit.set(material, flat);
          }
          return flat;
        };
        mesh.material = Array.isArray(own) ? own.map(swap) : swap(own);
      } else {
        mesh.material = replacements[mode];
      }
    }
  }

  /** How far the camera stands for a ball of `radius` to fit the view, whatever its shape. */
  function distanceFor(radius: number): number {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tall = Math.max(host.clientHeight, 1);
    const up = Math.atan((half * Math.max(tall - CONTROLS, 1)) / tall);
    const across = Math.atan(half * Math.max(camera.aspect, 0.01));
    return radius / Math.sin(Math.min(up, across));
  }

  /** Stands the camera in `direction` from the middle of the model, the whole of it in view. */
  function standAt(direction: THREE.Vector3) {
    if (!model) return;
    const size = (shownBones ? jointBounds(shownBones) : boundsOf(model)).getSize(new THREE.Vector3());
    const radius = Math.max(size.length() / 2, 0.05);
    const distance = distanceFor(radius);
    camera.near = distance / 400;
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
    controls.target.set(0, size.y / 2, 0);
    camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance);
    controls.update();
  }

  // People and vehicles face +Z: they are first seen from the front, a little to their side and from above.
  const frame = () => standAt(new THREE.Vector3(0.78, 0.36, 1));

  /** The colours of the theme on show. */
  function paint() {
    scene.background = new THREE.Color(token('--app-stage'));
    if (!grid) return;
    const lines: unknown = grid.material;
    if (lines instanceof THREE.LineBasicMaterial) lines.color.set(token('--app-stage-grid'));
  }
  const stopPainting = onThemeChange(paint);

  function resize() {
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    // The model stands in the middle of what is left above the controls.
    camera.setViewOffset(clientWidth, clientHeight, 0, CONTROLS / 2, clientWidth, clientHeight);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const failed: string[] = [];
  loadModel(glbPath, failed).then(
    (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      const { meshes, triangles } = meshCount(model);
      const bones = bonesOf(model);
      shownBones = standInBones(model, gltf.textures);
      const standIn = shownBones !== null;
      if (standIn) {
        model.traverse((object) => {
          if (object instanceof THREE.Mesh) object.visible = false;
        });
      }
      // Centre on the origin, standing on the ground.
      model.updateMatrixWorld(true);
      const box = shownBones ? jointBounds(shownBones) : boundsOf(model);
      const centre = box.getCenter(new THREE.Vector3());
      model.position.set(-centre.x, -box.min.y, -centre.z);
      scene.add(model);
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        const own: unknown = object.material;
        if (own instanceof THREE.Material) originals.set(object, own);
        else if (Array.isArray(own) && own.every((item): item is THREE.Material => item instanceof THREE.Material)) {
          originals.set(object, own);
        }
      });
      apply();

      const size = box.getSize(new THREE.Vector3());
      const span = Math.ceil(Math.max(size.x, size.z, 1) * 2);
      grid = new THREE.GridHelper(span, Math.min(span * 2, 200));
      const lines: unknown = grid.material;
      // One colour for every line, the material's: the theme changes it.
      if (lines instanceof THREE.LineBasicMaterial) lines.vertexColors = false;
      grid.visible = gridOn;
      scene.add(grid);
      paint();
      const reach = Math.max(size.length() / 2, 0.05);
      sun.position.set(reach * 1.1, reach * 3, reach * 1.6);
      const shadowCamera = sun.shadow.camera;
      shadowCamera.left = -reach * 1.5;
      shadowCamera.right = reach * 1.5;
      shadowCamera.top = reach * 1.5;
      shadowCamera.bottom = -reach * 1.5;
      shadowCamera.near = reach * 0.1;
      shadowCamera.far = reach * 8;
      sun.shadow.normalBias = reach * 0.01;
      shadowCamera.updateProjectionMatrix();
      shadowGround.scale.setScalar(reach * 8);
      frame();
      if (options.camera) {
        camera.position.fromArray(options.camera.position);
        controls.target.fromArray(options.camera.target);
        controls.update();
      }

      if (meshes === 0 || standIn) {
        joints = jointLines(model);
        scene.add(joints.lines);
      }
      // Ready before onReady, so the caller can start an animation from it.
      if (gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        clips = gltf.animations;
      }
      onReady({
        meshes,
        triangles: Math.round(triangles),
        size: [size.x, size.y, size.z],
        textures: gltf.textures,
        missingTextures: [...new Set(gltf.missing)],
        animations: clips.map((clip, index) => ({
          name: clip.name || `animation ${index + 1}`,
          duration: clip.duration,
        })),
        bones: bones.length,
        standIn,
      });
    },
    (error: unknown) => !disposed && onError(error),
  );

  function render() {
    frameId = requestAnimationFrame(render);
    timer.update();
    const delta = timer.getDelta();
    // Nothing to draw for a view that is not on screen (another page or tab is over it).
    if (host.clientWidth === 0) return;
    if (mixer && !paused) mixer.update(delta * speed);
    joints?.update();
    controls.update();
    renderer.render(scene, camera);
  }
  render();

  /** Looks at the whole model from one side: people face +Z. */
  function lookFrom(side: Side) {
    controls.autoRotate = false;
    const [x, z] = { front: [0, 1], 'three-quarter': [0.7, 0.7], side: [1, 0], back: [0, -1] }[side];
    standAt(new THREE.Vector3(x, 0.12, z));
  }

  function setTurn(degrees: number) {
    controls.autoRotate = false;
    const from = camera.position.clone().sub(controls.target);
    const around = new THREE.Spherical().setFromVector3(from);
    around.theta = THREE.MathUtils.degToRad(degrees);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(around));
    controls.update();
  }

  /** The model cut out, without what is behind it. */
  function drawAlone() {
    const behind = scene.background;
    scene.background = null;
    if (grid) grid.visible = false;
    renderer.render(scene, camera);
    scene.background = behind;
    if (grid) grid.visible = gridOn;
  }

  return {
    frame,
    lookFrom,
    setTurn,
    turn: () => (THREE.MathUtils.radToDeg(controls.getAzimuthalAngle()) + 360) % 360,
    camera: () => ({
      position: [camera.position.x, camera.position.y, camera.position.z],
      target: [controls.target.x, controls.target.y, controls.target.z],
    }),
    capturable: {
      canvas: renderer.domElement,
      picture: () => pictureOf(renderer.domElement, drawAlone),
    },
    setMode(next) {
      mode = next;
      apply();
    },
    setGrid(on) {
      gridOn = on;
      if (grid) grid.visible = on;
    },
    play(index) {
      if (!mixer) return;
      mixer.stopAllAction();
      action = null;
      const clip = index === null ? undefined : clips[index];
      if (!clip) return;
      action = mixer.clipAction(clip);
      action.reset().play();
    },
    setPaused(next) {
      paused = next;
    },
    setSpeed(next) {
      speed = next;
    },
    time() {
      return action ? action.time : 0;
    },
    seek(seconds) {
      if (!action || !mixer) return;
      action.time = seconds;
      mixer.update(0);
    },
    async loadAnimations(path) {
      const gltf = await new GLTFLoader().loadAsync(convertFileSrc(path));
      if (disposed || !model) return [];
      mixer ??= new THREE.AnimationMixer(model);
      mixer.stopAllAction();
      for (const clip of clips) mixer.uncacheClip(clip);
      action = null;
      clips = gltf.animations;
      return clips.map((clip, index) => ({ name: clip.name || `animation ${index + 1}`, duration: clip.duration }));
    },
    materials() {
      return sceneMaterials(originals);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      mixer?.stopAllAction();
      observer.disconnect();
      stopPainting();
      surroundings.dispose();
      room.dispose();
      shadowGround.geometry.dispose();
      shadowGround.material.dispose();
      sun.dispose();
      joints?.dispose();
      controls.dispose();
      for (const [mesh, own] of originals) {
        const geometry: unknown = mesh.geometry;
        if (geometry instanceof THREE.BufferGeometry) geometry.dispose();
        for (const material of Array.isArray(own) ? own : [own]) {
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          material.dispose();
        }
      }
      // The unlit copies share the originals' textures, disposed above.
      for (const material of [...unlit.values(), ...Object.values(replacements)]) material.dispose();
      grid?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
