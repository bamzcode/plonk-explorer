/* oxlint-disable no-nested-ternary -- tables of sample shapes read best as choices on one line */
// An invented coast, with a town on it: where its ground is, what stands on it, and the map the app makes of that.
// Positions are in metres, x east, y north, z up, as the backend gives them.
import * as THREE from 'three';

import { facade } from './props';
import { canvasOf, grain, seeded } from './shapes';

function noise(x: number, y: number): number {
  const hash = (u: number, v: number) => {
    const value = Math.sin(u * 127.1 + v * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const [u, v] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - u, y - v].map((t) => t * t * (3 - 2 * t)) as [number, number];
  const top = hash(u, v) * (1 - fx) + hash(u + 1, v) * fx;
  const bottom = hash(u, v + 1) * (1 - fx) + hash(u + 1, v + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}
const rough = (x: number, y: number) =>
  noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

/** Where the sea begins, east of which there is only water; a bay bites into it. */
const coast = (y: number) =>
  2300 + Math.sin(y / 900) * 240 + (rough(y / 420, 3) - 0.5) * 260 - 620 * Math.exp(-(((y + 900) / 420) ** 2));

/** How far inland a point is, metres; negative in the sea. */
export function inland(x: number, y: number): number {
  const west = x + 2500 + Math.sin(y / 700) * 220 + (rough(y / 380, 9) - 0.5) * 420;
  const ends = Math.min(3300 - y + (rough(x / 350, 5) - 0.5) * 500, y + 2700 + (rough(x / 300, 7) - 0.5) * 500);
  const main = Math.min(coast(y) - x, west, ends);
  // Islands off the coast, and a lagoon between the beach and the town.
  let best = main;
  for (const [ix, iy, size] of [
    [3150, 900, 230],
    [3300, 320, 170],
    [2950, -420, 260],
    [3420, -1150, 210],
    [2250, -3150, 300],
    [1500, -3420, 210],
    [700, -3560, 170],
  ] as const) {
    best = Math.max(best, size * (0.8 + rough(x / 160, y / 160) * 0.5) - Math.hypot((x - ix) * 1.15, (y - iy) * 0.8));
  }
  const lagoon = 85 + 45 * Math.sin(y / 260) - Math.abs(coast(y) - 620 - x);
  if (y > -380 && y < 2500) best = Math.min(best, -lagoon);
  const lake = 330 * (0.75 + rough(x / 200, y / 200) * 0.5) - Math.hypot(x + 1350, (y - 1250) * 0.85);
  return Math.min(best, -lake);
}

export function ground(x: number, y: number): number {
  const from = inland(x, y);
  if (from < 0) return Math.max(from * 0.05, -14);
  const shore = Math.min(from / 55, 1) * 2.4;
  const hills =
    Math.max(0, rough((x + 4000) / 760, (y + 4000) / 760) - 0.44) * 260 * Math.min(Math.max((700 - x) / 1400, 0), 1);
  return shore + Math.min(from / 600, 1) * 2 + hills;
}

const BLOCK = 118;
const ROAD = 15;

/** How built-up a place is, from 0 (wild) to 1 (downtown). */
function urban(x: number, y: number): number {
  const from = inland(x, y);
  if (from < 70) return 0;
  const centre = Math.exp(-((Math.hypot(x - 1150, (y - 700) * 0.8) / 950) ** 2));
  const strip = Math.abs(coast(y) - x - 230) < 170 && Math.abs(y - 600) < 2100 ? 0.75 : 0;
  const suburb = Math.exp(-((Math.hypot(x + 100, y + 900) / 900) ** 2)) * 0.6;
  return Math.min(Math.max(centre, strip, suburb) * 1.15, 1);
}

export type Thing = { model: string; x: number; y: number; z: number; turn: number; scale: number };

export type Town = { things: Thing[]; roads: number[][]; lights: number[][]; models: string[] };

let made: Town | null = null;

export const TOWERS = Array.from({ length: 12 }, (_, index) => `vb_tower_${String.fromCharCode(97 + index)}`);
export const HOTELS = Array.from({ length: 8 }, (_, index) => `vb_hotel_deco_${String.fromCharCode(97 + index)}`);
export const HOUSES = Array.from({ length: 8 }, (_, index) => `vb_house_${String.fromCharCode(97 + index)}`);

export function town(): Town {
  if (made) return made;
  const random = seeded(42);
  const things: Thing[] = [];
  const roads: number[][] = [];
  const lights: number[][] = [];
  const add = (model: string, x: number, y: number, turn = 0, scale = 1) => {
    things.push({ model, x, y, z: ground(x, y), turn, scale });
  };
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)] as T;

  for (let column = -24; column < 24; column++) {
    for (let row = -26; row < 30; row++) {
      const [x0, y0] = [column * BLOCK, row * BLOCK];
      const [cx, cy] = [x0 + BLOCK / 2, y0 + BLOCK / 2];
      const dense = urban(cx, cy);
      if (dense < 0.16) continue;
      // Streets around the block, where both ends are on land.
      for (const [ax, ay, bx, by] of [
        [x0, y0, x0 + BLOCK, y0],
        [x0, y0, x0, y0 + BLOCK],
      ] as const) {
        if (inland(ax, ay) < 25 || inland(bx, by) < 25) continue;
        const main = (ay === by && row % 5 === 0) || (ax === bx && column % 5 === 0);
        roads.push([ax, ay, ground(ax, ay) + 0.3, bx, by, ground(bx, by) + 0.3, main ? 1 : 4]);
        for (let step = 0; step < 4; step++) {
          const t = (step + 0.5) / 4;
          const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
          const [ox, oy] = ax === bx ? [ROAD / 2 + 2, 0] : [0, ROAD / 2 + 2];
          if (dense > 0.3) {
            add('vb_streetlight_a', x + ox, y + oy, ax === bx ? Math.PI : -Math.PI / 2);
            lights.push([x + ox, y + oy, ground(x, y) + 6, 0x1ffd9a0]);
          }
          if (random() < 0.75)
            add(pick(['vb_palm_tall', 'vb_palm_mid']), x - ox, y - oy, random() * 6, 0.85 + random() * 0.4);
          if (random() < 0.3)
            add(
              pick(['surfvan', 'vesper', 'drover', 'corso']),
              x + (ax === bx ? 4 : 0),
              y + (ax === bx ? 0 : 4),
              ax === bx ? 0 : Math.PI / 2,
            );
          if (random() < 0.12)
            add(pick(['vb_bench_wood', 'vb_vending_a', 'vb_trashcan_a']), x - ox * 1.2, y - oy * 1.2, random() * 6);
        }
      }
      // What stands on it.
      const high = dense > 0.82 && cx < coast(cy) - 700;
      const strip = cx > coast(cy) - 480;
      const lots = high ? 2 : strip ? 3 : 4;
      const side = (BLOCK - ROAD * 2) / lots;
      for (let i = 0; i < lots; i++) {
        for (let j = 0; j < lots; j++) {
          const [x, y] = [x0 + ROAD + (i + 0.5) * side, y0 + ROAD + (j + 0.5) * side];
          if (inland(x, y) < 60 || random() < 0.09) continue;
          if (high) add(pick(TOWERS), x, y, Math.floor(random() * 4) * (Math.PI / 2), 0.75 + dense * random() * 0.75);
          else if (strip) add(pick(HOTELS), x, y, Math.PI / 2, 0.8 + random() * 0.35);
          else add(pick(HOUSES), x, y, Math.floor(random() * 4) * (Math.PI / 2), 0.85 + random() * 0.25);
          if (!high && random() < 0.7) add('vb_bush_a', x + side * 0.42, y + side * 0.4, random() * 6, 1 + random());
        }
      }
    }
  }
  // The beach.
  for (let y = -2300; y < 3000; y += 9) {
    const shore = coast(y);
    for (let spot = 0; spot < 3; spot++) {
      const x = shore - 14 - random() * 52;
      if (inland(x, y) < 10 || inland(x, y) > 80) continue;
      const turn = -Math.PI / 2 + (random() - 0.5) * 0.4;
      add(
        pick(['vb_parasol_a', 'vb_sunlounger_a', 'vb_sunlounger_a', 'vb_coolerbox', 'vb_surfboard_a']),
        x,
        y + random() * 7,
        turn,
      );
    }
    if (Math.round(y / 9) % 24 === 0 && inland(shore - 38, y) > 10) add('vb_lifeguard_hut', shore - 38, y, Math.PI / 2);
  }
  // Woods and marshes to the west, thicker in places.
  for (let tree = 0; tree < 46000; tree++) {
    const [x, y] = [-2900 + random() * 6600, -3700 + random() * 7200];
    const from = inland(x, y);
    if (from < 18 || urban(x, y) > 0.14) continue;
    if (rough(x / 260 + 20, y / 260) < 0.46 + random() * 0.18) continue;
    const pickFrom =
      from < 120
        ? ['vb_palm_mid', 'vb_palm_tall', 'vb_bush_a']
        : ['vb_cypress_a', 'vb_cypress_b', 'vb_bush_a', 'vb_palm_mid'];
    add(pick(pickFrom), x, y, random() * 6, 0.8 + random() * 0.6);
  }
  // The freeway, and the boats' ways.
  const line = (points: [number, number][], kind: number, lift: number) => {
    for (let index = 1; index < points.length; index++) {
      const [a, b] = [points[index - 1], points[index]];
      if (!a || !b) continue;
      roads.push([a[0], a[1], Math.max(ground(...a), 0) + lift, b[0], b[1], Math.max(ground(...b), 0) + lift, kind]);
    }
  };
  const curve = (points: [number, number][]) =>
    new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)))
      .getPoints(110)
      .map(({ x, y }): [number, number] => [x, y]);
  line(
    curve([
      [-1900, 2650],
      [-900, 2100],
      [200, 1650],
      [560, 700],
      [500, -300],
      [900, -1300],
      [1500, -2300],
      [1600, -3350],
    ]),
    0,
    1,
  );
  line(
    curve([
      [-2250, -300],
      [-1200, -150],
      [-200, 100],
      [520, 250],
      [1250, 330],
      [1900, 420],
    ]),
    0,
    1,
  );
  line(
    curve([
      [2700, 2600],
      [2650, 1500],
      [2780, 400],
      [2500, -700],
      [2800, -1900],
      [2600, -3000],
    ]),
    1 << 24,
    0.5,
  );
  const models = [...new Set(things.map(({ model }) => model))];
  made = { things, roads, lights, models };
  return made;
}

export function pointsBuffer(): ArrayBuffer {
  const { things, models } = town();
  const place = new Map(models.map((model, index) => [model, index]));
  const view = new DataView(new ArrayBuffer(things.length * 16));
  things.forEach(({ model, x, y, z }, index) => {
    view.setFloat32(index * 16, x, true);
    view.setFloat32(index * 16 + 4, y, true);
    // The middle of a tall thing is higher than its foot: it shows on the map.
    const lift = model.startsWith('vb_tower') ? 60 : model.startsWith('vb_hotel') ? 18 : 2;
    view.setFloat32(index * 16 + 8, z + lift, true);
    view.setUint32(index * 16 + 12, place.get(model) ?? 0, true);
  });
  return view.buffer;
}

export function roadsBuffer(): ArrayBuffer {
  const { roads } = town();
  const view = new DataView(new ArrayBuffer(roads.length * 28));
  roads.forEach((road, index) => {
    for (let part = 0; part < 6; part++) view.setFloat32(index * 28 + part * 4, road[part] ?? 0, true);
    view.setUint32(index * 28 + 24, road[6] ?? 0, true);
  });
  return view.buffer;
}

export function lightsBuffer(): ArrayBuffer {
  const { lights } = town();
  const view = new DataView(new ArrayBuffer(lights.length * 16));
  lights.forEach((light, index) => {
    for (let part = 0; part < 3; part++) view.setFloat32(index * 16 + part * 4, light[part] ?? 0, true);
    view.setUint32(index * 16 + 12, light[3] ?? 0, true);
  });
  return view.buffer;
}

export const BOUNDS: [number, number, number, number] = [-3000, -3900, 3900, 3500];

/** The ground from above, lit from the north-west. */
export async function groundImage(): Promise<ArrayBuffer> {
  const [x0, y0, x1, y1] = BOUNDS;
  const width = 690;
  const height = Math.round((width * (y1 - y0)) / (x1 - x0));
  const canvas = canvasOf(width, height, (context) => {
    const picture = context.createImageData(width, height);
    const step = (x1 - x0) / width;
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const [x, y] = [x0 + column * step, y1 - row * step];
        const here = ground(x, y);
        const light = 0.75 + (here - ground(x - step, y + step)) * 0.055;
        const tone = here < 0 ? [34, 48, 72] : here < 2.2 ? [196, 176, 134] : [112, 116, 98];
        const at = (row * width + column) * 4;
        for (let channel = 0; channel < 3; channel++) {
          picture.data[at + channel] = Math.min(
            Math.max((tone[channel] ?? 0) * (here < 0 ? 1 + here * 0.03 : light), 0),
            255,
          );
        }
        picture.data[at + 3] = 255;
      }
    }
    context.putImageData(picture, 0, 0);
  });
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  return blob ? blob.arrayBuffer() : new ArrayBuffer(0);
}

// ---- The world in 3D: every thing as a node of the tree, and its model baked for the graphics card ----

/** Two blocks of the town: the streets fall at the same places of every square. */
const TILE = 236;

type Tile = { column: number; row: number };
const tiles: Tile[] = [];
for (let column = -13; column < 17; column++) {
  for (let row = -17; row < 16; row++) {
    const reach = [0, 0.5, 1].flatMap((u) => [0, 0.5, 1].map((v) => inland((column + u) * TILE, (row + v) * TILE)));
    if (Math.max(...reach) > -160) tiles.push({ column, row });
  }
}

/** Keys of the world's models: the things' first, then a tile of ground each. */
const keyOfModel = (index: number) => 1000 + index;
const keyOfTile = (index: number) => 500_000 + index;

const reachOf = (model: string) => {
  if (model.startsWith('vb_tower')) return 9000;
  if (/hotel|house/.test(model)) return 3200;
  if (/palm|cypress/.test(model)) return 1500;
  if (/lifeguard|surfvan|vesper|drover|corso/.test(model)) return 650;
  return 320;
};

export function worldTreeBuffer(): ArrayBuffer {
  const { things, models } = town();
  const index = new Map(models.map((model, at) => [model, at]));
  const view = new DataView(new ArrayBuffer((things.length + tiles.length) * 64));
  let node = 0;
  const write = (key: number, at: [number, number, number], turn: number, scale: number, far: number) => {
    const start = node * 64;
    view.setFloat64(start, key, true);
    // From x east, y north, z up to three.js: x, z, -y.
    const place = [at[0], at[2], -at[1], 0, Math.sin(turn / 2), 0, Math.cos(turn / 2), scale, scale, scale];
    place.forEach((value, part) => view.setFloat32(start + 8 + part * 4, value, true));
    view.setFloat32(start + 48, 0, true);
    view.setFloat32(start + 52, far, true);
    view.setInt32(start + 56, -1, true);
    view.setUint32(start + 60, 1, true);
    node += 1;
  };
  tiles.forEach(({ column, row }, at) =>
    write(keyOfTile(at), [(column + 0.5) * TILE, (row + 0.5) * TILE, 0], 0, 1, 12000),
  );
  for (const { model, x, y, z, turn, scale } of things) {
    write(keyOfModel(index.get(model) ?? 0), [x, y, z], turn, scale, reachOf(model));
  }
  return view.buffer;
}

/** A picture as the graphics card reads it (BC1), with its smaller copies. */
function bake(canvas: HTMLCanvasElement): Uint8Array {
  const mips = Math.log2(canvas.width) - 3;
  let total = 4;
  for (let mip = 0; mip < mips; mip++) total += (canvas.width >> mip) ** 2 / 2;
  const bytes = new Uint8Array(total);
  bytes[1] = canvas.width === 512 ? 2 : canvas.width === 256 ? 1 : 0;
  const view = new DataView(bytes.buffer);
  let out = 4;
  for (let mip = 0; mip < mips; mip++) {
    const side = canvas.width >> mip;
    const small = canvasOf(side, side, (context) => {
      context.imageSmoothingQuality = 'high';
      context.drawImage(canvas, 0, 0, side, side);
    });
    const data = small.getContext('2d')?.getImageData(0, 0, side, side).data ?? new Uint8ClampedArray(side * side * 4);
    const value = (at: number) => data[at] ?? 0;
    const light = (at: number) => value(at) * 3 + value(at + 1) * 6 + value(at + 2);
    const pack = (at: number) => ((value(at) >> 3) << 11) | ((value(at + 1) >> 2) << 5) | (value(at + 2) >> 3);
    for (let by = 0; by < side; by += 4) {
      for (let bx = 0; bx < side; bx += 4) {
        // The brightest and the darkest of 16 pixels, and how far each is between them.
        let [high, low] = [(by * side + bx) * 4, (by * side + bx) * 4];
        for (let pixel = 1; pixel < 16; pixel++) {
          const at = ((by + (pixel >> 2)) * side + bx + (pixel & 3)) * 4;
          if (light(at) > light(high)) high = at;
          if (light(at) < light(low)) low = at;
        }
        if (pack(high) < pack(low)) [high, low] = [low, high];
        view.setUint16(out, pack(high), true);
        view.setUint16(out + 2, pack(low), true);
        const span = light(high) - light(low);
        let bits = 0;
        if (pack(high) !== pack(low) && span !== 0) {
          for (let pixel = 0; pixel < 16; pixel++) {
            const at = ((by + (pixel >> 2)) * side + bx + (pixel & 3)) * 4;
            const share = (light(at) - light(low)) / span;
            const code = share > 0.83 ? 0 : share > 0.5 ? 2 : share > 0.17 ? 3 : 1;
            bits |= code << (pixel * 2);
          }
        }
        view.setUint32(out + 4, bits >>> 0, true);
        out += 8;
      }
    }
  }
  return bytes;
}

const pictures = new Map<string, Uint8Array>();

/** Keeps a picture of the world under a key of 16 hex digits. */
function keepPicture(canvas: HTMLCanvasElement): string {
  const key = (pictures.size + 1).toString(16).padStart(16, '0');
  pictures.set(key, bake(canvas));
  return key;
}

const plainPictures = new Map<string, string>();
function plainPicture(colour: string): string {
  const known = plainPictures.get(colour);
  if (known) return known;
  const key = keepPicture(canvasOf(128, 128, grain(colour, 12, 5)));
  plainPictures.set(colour, key);
  return key;
}

type Baked = {
  texture: string;
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  both: boolean;
  colours?: Float32Array;
};

function writeModel(key: number, name: string, parts: Baked[]): ArrayBuffer {
  const all = new THREE.Box3();
  const ready = parts.map(({ geometry, matrix, ...rest }) => {
    const own = (geometry.index ? geometry : geometry.clone()).clone().applyMatrix4(matrix);
    own.computeBoundingBox();
    if (own.boundingBox) all.union(own.boundingBox);
    const count = own.getAttribute('position').count;
    const indices = own.index ? Uint32Array.from(own.index.array) : Uint32Array.from({ length: count }, (_, at) => at);
    return { own, indices, ...rest };
  });
  const sphere = all.getBoundingSphere(new THREE.Sphere());
  const title = new TextEncoder().encode(name);
  const body =
    20 +
    ready.reduce((sum, { own, indices }) => sum + 20 + own.getAttribute('position').count * 28 + indices.length * 4, 0);
  const buffer = new ArrayBuffer(16 + ((title.length + 3) & ~3) + body);
  const view = new DataView(buffer);
  view.setFloat64(0, key, true);
  view.setUint32(8, title.length, true);
  view.setUint32(12, body, true);
  new Uint8Array(buffer, 16).set(title);
  let at = 16 + ((title.length + 3) & ~3);
  [sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius].forEach((value, part) =>
    view.setFloat32(at + part * 4, value, true),
  );
  view.setUint32(at + 16, ready.length, true);
  at += 20;
  for (const { own, indices, texture, both, colours } of ready) {
    const [position, normal, uv] = [own.getAttribute('position'), own.getAttribute('normal'), own.getAttribute('uv')];
    view.setUint8(at, 0);
    view.setUint8(at + 1, both ? 1 : 0);
    view.setUint32(at + 4, Number.parseInt(texture.slice(8), 16), true);
    view.setUint32(at + 8, Number.parseInt(texture.slice(0, 8), 16), true);
    view.setUint32(at + 12, position.count, true);
    view.setUint32(at + 16, indices.length, true);
    at += 20;
    for (let vertex = 0; vertex < position.count; vertex++) {
      view.setFloat32(at, position.getX(vertex), true);
      view.setFloat32(at + 4, position.getY(vertex), true);
      view.setFloat32(at + 8, position.getZ(vertex), true);
      view.setInt8(at + 12, normal.getX(vertex) * 127);
      view.setInt8(at + 13, normal.getY(vertex) * 127);
      view.setInt8(at + 14, normal.getZ(vertex) * 127);
      view.setFloat32(at + 16, uv ? uv.getX(vertex) : 0, true);
      view.setFloat32(at + 20, uv ? uv.getY(vertex) : 0, true);
      for (let channel = 0; channel < 3; channel++)
        view.setUint8(at + 24 + channel, (colours?.[vertex * 3 + channel] ?? 1) * 255);
      view.setUint8(at + 27, 255);
      at += 28;
    }
    for (const index of indices) {
      view.setUint32(at, index, true);
      at += 4;
    }
  }
  return buffer;
}

const still = new THREE.Matrix4();
let sand: string | null = null;
let streets: string | null = null;

const away = (value: number) => Math.abs(value - Math.round(value / BLOCK) * BLOCK);
const onLand = (tone: number[], shade: number) => tone.map((value) => Math.min(value * shade, 1));

/** Streets around two by two blocks, with their kerbs and lines. */
function streetPicture(): string {
  return keepPicture(
    canvasOf(512, 512, (context, w, h) => {
      const size = (metres: number) => (metres / TILE) * w;
      grain('#93a86c', 14, 4)(context, w, h);
      const strip = (colour: string, wide: number) => {
        context.fillStyle = colour;
        for (const at of [0, BLOCK, TILE]) {
          context.fillRect(size(at) - size(wide) / 2, 0, size(wide), h);
          context.fillRect(0, size(at) - size(wide) / 2, w, size(wide));
        }
      };
      strip('#d3cdc0', ROAD + 5);
      strip('#5d5d66', ROAD);
      context.fillStyle = '#e2cc78';
      for (const at of [0, BLOCK, TILE]) {
        for (let step = 0; step < TILE; step += 9) {
          if (away(step) < ROAD / 2) continue;
          context.fillRect(size(at) - 0.6, size(step), 1.2, size(4.5));
          context.fillRect(size(step), size(at) - 0.6, size(4.5), 1.2);
        }
      }
    }),
  );
}

/** A square of ground: sand by the water, then grass, and streets where the town is. */
function tileModel(index: number): ArrayBuffer {
  const { column, row } = tiles[index] ?? { column: 0, row: 0 };
  const [x0, y0] = [column * TILE, row * TILE];
  const parts = 4;
  const side = TILE / parts;
  sand ??= keepPicture(canvasOf(256, 256, grain('#f3ead2', 16, 8)));
  streets ??= streetPicture();
  const made: Baked[] = [];
  // Street and wild ground are two pictures: each small square of the tile takes one of them.
  for (const town of [true, false]) {
    const [positions, uvs, colours, indices]: number[][] = [[], [], [], []];
    for (let i = 0; i < parts; i++) {
      for (let j = 0; j < parts; j++) {
        const middle: [number, number] = [x0 + (i + 0.5) * side, y0 + (j + 0.5) * side];
        const block: [number, number] = [
          (Math.floor(middle[0] / BLOCK) + 0.5) * BLOCK,
          (Math.floor(middle[1] / BLOCK) + 0.5) * BLOCK,
        ];
        if (town !== (urban(...block) >= 0.16 && inland(...middle) > 45)) continue;
        const cells = 6;
        const start = (positions?.length ?? 0) / 3;
        for (let v = 0; v <= cells; v++) {
          for (let u = 0; u <= cells; u++) {
            const [dx, dy] = [(i + u / cells) * side, (j + v / cells) * side];
            const [x, y] = [x0 + dx, y0 + dy];
            positions?.push(dx - TILE / 2, ground(x, y), TILE / 2 - dy);
            uvs?.push(town ? dx / TILE : dx / 20, town ? 1 - dy / TILE : dy / 20);
            const from = inland(x, y);
            const shade = 0.84 + rough(x / 60, y / 60) * 0.3;
            const green = Math.min(Math.max((from - 62) / 26, 0), 1);
            const wild = [0.95 - green * 0.42, 0.86 - green * 0.14, 0.66 - green * 0.3];
            colours?.push(...onLand(town ? [0.95, 0.95, 0.95] : from < 3 ? [0.72, 0.64, 0.5] : wild, shade));
          }
        }
        for (let v = 0; v < cells; v++) {
          for (let u = 0; u < cells; u++) {
            const at = start + v * (cells + 1) + u;
            indices?.push(at, at + 1, at + cells + 2, at, at + cells + 2, at + cells + 1);
          }
        }
      }
    }
    if (!indices?.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions ?? [], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs ?? [], 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    made.push({
      texture: town ? streets : sand,
      geometry,
      matrix: still,
      both: false,
      colours: new Float32Array(colours ?? []),
    });
  }
  return writeModel(keyOfTile(index), 'vb_ground', made);
}

function boxWith(width: number, height: number, depth: number, across: number, up: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0);
  const uv = geometry.getAttribute('uv');
  const normal = geometry.getAttribute('normal');
  for (let vertex = 0; vertex < uv.count; vertex++) {
    const flat = Math.abs(normal.getY(vertex)) > 0.5;
    uv.setXY(vertex, flat ? 0.02 : uv.getX(vertex) * across, flat ? 0.985 : uv.getY(vertex) * up);
  }
  return geometry;
}

const walls: [string, string][] = [
  ['#ffc9b5', '#fff6e8'],
  ['#a9dcd5', '#ffffff'],
  ['#f7e3a8', '#ffffff'],
  ['#d9c8f2', '#fffaf0'],
  ['#f6f1e7', '#8fd0cb'],
  ['#ffd9a0', '#fff8ea'],
  ['#bfe0ee', '#ffffff'],
  ['#ffb8b0', '#fff3ea'],
];
const glassWalls: [string, string][] = [
  ['#8fb3c4', '#dfeaf0'],
  ['#b9c7d6', '#ffffff'],
  ['#e8dfd0', '#ffffff'],
  ['#7fa7b8', '#cfe3ea'],
];

/** The model of a building, seen from the street or from the air. */
function buildingModel(key: number, name: string): ArrayBuffer {
  const letter = (name.codePointAt(name.length - 1) ?? 97) - 97;
  const random = seeded(letter * 31 + name.length);
  const parts: Baked[] = [];
  const add = (texture: string, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0) =>
    parts.push({ texture, geometry, matrix: new THREE.Matrix4().makeTranslation(x, y, z), both: false });
  if (name.startsWith('vb_tower')) {
    const [wall, trim] = glassWalls[letter % 4] ?? ['#8fb3c4', '#dfeaf0'];
    const front = keepPicture(facade(wall, trim, 10, 8, letter + 1));
    const height = 62 + random() * 88;
    const [w, d] = [25 + random() * 9, 22 + random() * 8];
    add(plainPicture('#e9e3d7'), boxWith(w + 8, 9, d + 8, 1, 1));
    add(front, boxWith(w, height, d, 1, height / 34), 0, 8);
    if (letter % 2) add(front, boxWith(w * 0.7, height * 0.22, d * 0.7, 0.7, (height * 0.22) / 34), 0, height + 8);
    add(plainPicture(trim), boxWith(w * 0.4, 5, d * 0.4, 1, 1), 0, height * (letter % 2 ? 1.22 : 1) + 8);
    for (const side of [-1, 1]) add(plainPicture(trim), boxWith(1.1, height + 3, d + 1.2, 1, 1), side * (w / 2), 8);
  } else if (name.startsWith('vb_hotel')) {
    const [wall, trim] = walls[letter % 8] ?? ['#ffc9b5', '#fff6e8'];
    const floors = 4 + (letter % 4);
    const height = floors * 3.6;
    add(keepPicture(facade(wall, trim, 4, 6, letter + 40)), boxWith(21, height, 19, 1, floors / 4), 0, 0.6);
    add(plainPicture(trim), boxWith(22, 0.9, 20, 1, 1), 0, height + 0.4);
    add(plainPicture(trim), boxWith(21.6, 0.7, 20.6, 1, 1));
    const accent = ['#46b5ae', '#ff8a6b', '#5aa9c9', '#ffb347'][letter % 4] ?? '#46b5ae';
    for (const x of [-1.6, 0, 1.6])
      add(plainPicture(accent), boxWith(0.7, height + 6 - Math.abs(x), 1.6, 1, 1), x, 0, 9.8);
    for (let floor = 1; floor < floors; floor++) {
      for (const x of [-6.6, 6.6]) add(plainPicture(trim), boxWith(7.4, 0.28, 1.9, 1, 1), x, floor * 3.6 + 0.3, 10);
    }
    add(plainPicture('#6ccbd8'), boxWith(7, 0.25, 4, 1, 1), 4, height + 1.2, -3);
  } else {
    const [wall, trim] = walls[(letter * 3) % 8] ?? ['#ffc9b5', '#fff6e8'];
    add(
      keepPicture(facade(wall, trim, 1 + (letter % 2), 4, letter + 80)),
      boxWith(13, 3.6 + (letter % 2) * 3, 9.5, 1, 1),
    );
    const shape = new THREE.Shape([new THREE.Vector2(-5.4, 0), new THREE.Vector2(5.4, 0), new THREE.Vector2(0, 2.5)]);
    const roof = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false })
      .translate(0, 0, -7)
      .rotateY(Math.PI / 2);
    const tile = ['#c9694a', '#8d6f63', '#d98a5f', '#7f8f96'][letter % 4] ?? '#c9694a';
    const indexed = roof.setIndex(Array.from({ length: roof.getAttribute('position').count }, (_, at) => at));
    const uv = indexed.getAttribute('uv');
    for (let at = 0; at < uv.count; at++) uv.setXY(at, uv.getX(at) * 0.2, uv.getY(at) * 0.2);
    add(plainPicture(tile), indexed, 0, 3.6 + (letter % 2) * 3);
    if (letter % 3 === 0) add(plainPicture('#63cfe0'), boxWith(6, 0.2, 3.4, 1, 1), 0, 0.05, 9);
  }
  return writeModel(key, name, parts);
}

/** Any model made of meshes, baked: each material's picture small, its colour in the corners. */
function bakeObject(key: number, name: string, object: THREE.Object3D): ArrayBuffer {
  object.updateMatrixWorld(true);
  const parts: Baked[] = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const own: unknown = child.material;
    const material: unknown = Array.isArray(own) ? own[0] : own;
    const geometry: unknown = child.geometry;
    if (!(material instanceof THREE.MeshStandardMaterial) || !(geometry instanceof THREE.BufferGeometry)) return;
    const image: unknown = material.map?.image;
    let texture = plainPictures.get(`${name}:${material.name}`);
    if (!texture) {
      texture =
        image instanceof HTMLCanvasElement
          ? keepPicture(canvasOf(128, 128, (context) => context.drawImage(image, 0, 0, 128, 128)))
          : plainPicture(`#${material.color.getHexString()}`);
      plainPictures.set(`${name}:${material.name}`, texture);
    }
    parts.push({ texture, geometry, matrix: child.matrixWorld.clone(), both: material.side === THREE.DoubleSide });
  });
  return writeModel(key, name, parts);
}

function cypress(letter: string): THREE.Object3D {
  const random = seeded(letter.codePointAt(0) ?? 1);
  const tree = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ name: 'bark', color: '#7b6248' });
  const leaves = new THREE.MeshStandardMaterial({ name: 'leaves', color: letter === 'a' ? '#56813f' : '#6d9148' });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 6, 8), bark);
  trunk.position.y = 3;
  tree.add(trunk);
  for (let part = 0; part < 7; part++) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + random() * 1.1, 1), leaves);
    const angle = random() * 6;
    crown.position.set(Math.cos(angle) * 1.5, 5 + random() * 3.2, Math.sin(angle) * 1.5);
    crown.scale.y = 0.72;
    tree.add(crown);
  }
  return tree;
}

/** The models asked for, one after the other; `make` gives the object of a name that is not a building. */
export function worldModelsBuffer(keys: number[], make: (name: string) => THREE.Object3D): ArrayBuffer {
  const { models } = town();
  const made = keys.map((key) => {
    if (key >= 500_000) return tileModel(key - 500_000);
    const name = models[key - 1000] ?? '';
    if (/^vb_(?:tower|hotel|house)/.test(name)) return buildingModel(key, name);
    return bakeObject(key, name, name.startsWith('vb_cypress') ? cypress(name.slice(-1)) : make(name));
  });
  const whole = new Uint8Array(made.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of made) {
    whole.set(new Uint8Array(part), at);
    at += part.byteLength;
  }
  return whole.buffer;
}

export function worldTexturesBuffer(keys: string[]): ArrayBuffer {
  const found = keys.map((key) => pictures.get(key) ?? new Uint8Array(4));
  const view = new DataView(new ArrayBuffer(found.reduce((sum, bytes) => sum + 4 + ((bytes.length + 3) & ~3), 0)));
  let at = 0;
  for (const bytes of found) {
    view.setUint32(at, bytes.length, true);
    new Uint8Array(view.buffer).set(bytes, at + 4);
    at += 4 + ((bytes.length + 3) & ~3);
  }
  return view.buffer;
}
