/* oxlint-disable no-nested-ternary -- tables of sample shapes read best as choices on one line */
// Invented people: a smooth body made of round volumes melted together, dressed by growing its own surface outwards.
import * as THREE from 'three';

import { box, grain, paint, place, seeded, textureOf } from './shapes';

type Point = [number, number, number];
/** Distance to a surface, negative inside. */
type Field = (x: number, y: number, z: number) => number;

const clamp = (value: number, low = 0, high = 1) => Math.min(Math.max(value, low), high);

/** Melts two surfaces together over `by` metres. */
function melt(a: number, b: number, by: number): number {
  const share = clamp(0.5 + (0.5 * (b - a)) / by);
  return b + (a - b) * share - by * share * (1 - share);
}

/** A limb: round, thinner from one end to the other. */
function limb([ax, ay, az]: Point, [bx, by, bz]: Point, from: number, to: number): Field {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const length = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const along = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / length);
    return Math.hypot(x - ax - dx * along, y - ay - dy * along, z - az - dz * along) - (from + (to - from) * along);
  };
}

function egg([cx, cy, cz]: Point, [rx, ry, rz]: Point): Field {
  return (x, y, z) => {
    const [u, v, w] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const size = Math.hypot(u, v, w);
    const slope = Math.hypot(u / rx, v / ry, w / rz);
    return slope === 0 ? -Math.min(rx, ry, rz) : (size * (size - 1)) / slope;
  };
}

export type Build = 'woman' | 'man';

type Frame = {
  neck: Point;
  head: Point;
  shoulder: Point;
  elbow: Point;
  wrist: Point;
  hip: Point;
  knee: Point;
  ankle: Point;
};

const frames: Record<Build, Frame> = {
  man: {
    neck: [0, 1.52, -0.005],
    head: [0, 1.7, 0.015],
    shoulder: [0.185, 1.455, -0.005],
    elbow: [0.325, 1.2, -0.015],
    wrist: [0.43, 0.965, 0.05],
    hip: [0.092, 0.95, 0],
    knee: [0.115, 0.52, 0.012],
    ankle: [0.13, 0.1, -0.02],
  },
  woman: {
    neck: [0, 1.46, -0.005],
    head: [0, 1.632, 0.015],
    shoulder: [0.156, 1.395, -0.005],
    elbow: [0.275, 1.15, -0.015],
    wrist: [0.375, 0.93, 0.05],
    hip: [0.09, 0.92, 0],
    knee: [0.1, 0.5, 0.012],
    ankle: [0.112, 0.1, -0.02],
  },
};

type Body = { torso: Field; arms: Field; legs: Field; feet: Field; head: Field; all: Field };

function bodyOf(build: Build): Body {
  const { neck, head, shoulder, elbow, wrist, hip, knee, ankle } = frames[build];
  const man = build === 'man';
  const top = shoulder[1];
  const chest = egg([0, top - 0.12, 0], man ? [0.168, 0.19, 0.112] : [0.138, 0.175, 0.1]);
  const bust = egg([0, top - 0.135, 0.045], man ? [0.14, 0.085, 0.075] : [0.125, 0.07, 0.085]);
  const waist = egg([0, top - 0.32, 0], man ? [0.142, 0.16, 0.1] : [0.108, 0.16, 0.085]);
  const pelvis = egg([0, hip[1] + 0.045, -0.008], man ? [0.152, 0.13, 0.11] : [0.155, 0.135, 0.112]);
  const yoke = limb(
    [-shoulder[0] + 0.02, top, 0],
    [shoulder[0] - 0.02, top, 0],
    man ? 0.062 : 0.05,
    man ? 0.062 : 0.05,
  );
  const trap = limb([0, neck[1] + 0.05, -0.01], [0, top - 0.05, -0.01], man ? 0.058 : 0.046, 0.085);
  const torso: Field = (x, y, z) => {
    let at = melt(chest(x, y, z), bust(x, y, z), 0.05);
    at = melt(at, waist(x, y, z), 0.08);
    at = melt(at, pelvis(x, y, z), 0.08);
    at = melt(at, yoke(x, y, z), 0.06);
    return melt(at, trap(x, y, z), 0.05);
  };
  const thick = man ? 1 : 0.84;
  const upper = limb(shoulder, elbow, 0.056 * thick, 0.042 * thick);
  const muscle = egg([shoulder[0] + 0.045, top - 0.085, 0.002], [0.05 * thick, 0.085 * thick, 0.052 * thick]);
  const fore = limb(elbow, wrist, 0.043 * thick, 0.028 * thick);
  const palm = egg([wrist[0] + 0.02, wrist[1] - 0.055, wrist[2] + 0.018], [0.026, 0.06, 0.04]);
  const fingers = limb(
    [wrist[0] + 0.026, wrist[1] - 0.09, wrist[2] + 0.028],
    [wrist[0] + 0.02, wrist[1] - 0.155, wrist[2] + 0.052],
    0.024,
    0.014,
  );
  const thumb = limb(
    [wrist[0] + 0.005, wrist[1] - 0.03, wrist[2] + 0.04],
    [wrist[0] - 0.005, wrist[1] - 0.085, wrist[2] + 0.078],
    0.014,
    0.01,
  );
  const arms: Field = (side, y, z) => {
    const x = Math.abs(side);
    let at = melt(upper(x, y, z), muscle(x, y, z), 0.03);
    at = melt(at, fore(x, y, z), 0.02);
    at = melt(at, palm(x, y, z), 0.025);
    at = melt(at, fingers(x, y, z), 0.015);
    return melt(at, thumb(x, y, z), 0.012);
  };
  const thigh = limb(hip, knee, man ? 0.088 : 0.087, 0.055);
  const calf = egg([knee[0] + 0.006, knee[1] - 0.14, -0.018], [0.053, 0.13, 0.056]);
  const shin = limb(knee, ankle, 0.052, 0.034);
  const seat = egg([hip[0] - 0.012, hip[1] + 0.005, -0.045], [0.085, 0.1, 0.088]);
  const legs: Field = (side, y, z) => {
    const x = Math.abs(side);
    let at = melt(thigh(x, y, z), shin(x, y, z), 0.03);
    at = melt(at, calf(x, y, z), 0.03);
    return melt(at, seat(x, y, z), 0.05);
  };
  const heel = egg([ankle[0], 0.045, ankle[2] - 0.01], [0.036, 0.045, 0.045]);
  const foot = limb([ankle[0], 0.05, ankle[2] + 0.01], [ankle[0] + 0.022, 0.03, ankle[2] + 0.155], 0.04, 0.03);
  const feet: Field = (side, y, z) => {
    const x = Math.abs(side);
    return Math.max(melt(heel(x, y, z), foot(x, y, z), 0.03), -y);
  };
  const [, hy, hz] = head;
  const big = man ? 1 : 0.95;
  const skull = egg([0, hy + 0.025, hz - 0.012], [0.077 * big, 0.098 * big, 0.094 * big]);
  const jaw = egg([0, hy - 0.052, hz + 0.018], [(man ? 0.056 : 0.048) * big, 0.058 * big, 0.06 * big]);
  const chin = egg([0, hy - 0.092, hz + 0.052], [0.024, 0.018, 0.02]);
  const nose = limb([0, hy + 0.012, hz + 0.082], [0, hy - 0.024, hz + 0.099], 0.008, 0.0115);
  const brow = limb([-0.035, hy + 0.028, hz + 0.066], [0.035, hy + 0.028, hz + 0.066], 0.013, 0.013);
  const lips = egg([0, hy - 0.056, hz + 0.074], [0.022, 0.0095, 0.012]);
  const ear = egg([0.078 * big, hy - 0.002, hz - 0.012], [0.009, 0.028, 0.017]);
  const face: Field = (x, y, z) => {
    let at = melt(skull(x, y, z), jaw(x, y, z), 0.045);
    at = melt(at, chin(x, y, z), 0.025);
    at = melt(at, brow(x, y, z), 0.022);
    at = melt(at, nose(x, y, z), 0.014);
    at = melt(at, lips(x, y, z), 0.008);
    return melt(at, ear(Math.abs(x), y, z), 0.006);
  };
  const throat = limb([0, neck[1] - 0.03, -0.012], [0, hy - 0.05, hz - 0.02], man ? 0.057 : 0.045, man ? 0.053 : 0.043);
  const headAndNeck: Field = (x, y, z) => melt(face(x, y, z), throat(x, y, z), 0.025);
  const all: Field = (x, y, z) => {
    let at = melt(torso(x, y, z), arms(x, y, z), 0.028);
    at = melt(at, legs(x, y, z), 0.035);
    at = melt(at, feet(x, y, z), 0.02);
    return melt(at, headAndNeck(x, y, z), 0.025);
  };
  return { torso, arms, legs, feet, head: headAndNeck, all };
}

/** The surface where a field is zero, as a mesh of cells of `step` metres (naive surface nets). */
function surface(field: Field, low: Point, high: Point, step: number): THREE.BufferGeometry {
  const size = low.map((from, axis) => Math.ceil(((high[axis] ?? 0) - from) / step) + 1);
  const [nx = 1, ny = 1, nz = 1] = size;
  const values = new Float32Array(nx * ny * nz);
  const at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) values[at(x, y, z)] = field(low[0] + x * step, low[1] + y * step, low[2] + z * step);
    }
  }
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const indices: number[] = [];
  const value = (index: number) => values[index] ?? 1;
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        let [sx, sy, sz, crossings] = [0, 0, 0, 0];
        for (let edge = 0; edge < 12; edge++) {
          const axis = edge >> 2;
          const [one, two] = [edge & 1, (edge >> 1) & 1];
          const start = axis === 0 ? [0, one, two] : axis === 1 ? [one, 0, two] : [one, two, 0];
          const [ox = 0, oy = 0, oz = 0] = start;
          const a = value(at(x + ox, y + oy, z + oz));
          const b = value(at(x + ox + +(axis === 0), y + oy + +(axis === 1), z + oz + +(axis === 2)));
          if (a < 0 === b < 0) continue;
          const share = a / (a - b);
          sx += ox + (axis === 0 ? share : 0);
          sy += oy + (axis === 1 ? share : 0);
          sz += oz + (axis === 2 ? share : 0);
          crossings += 1;
        }
        if (crossings === 0) continue;
        vertexOf[at(x, y, z)] = positions.length / 3;
        positions.push(
          low[0] + (x + sx / crossings) * step,
          low[1] + (y + sy / crossings) * step,
          low[2] + (z + sz / crossings) * step,
        );
      }
    }
  }
  const cell = (x: number, y: number, z: number) => vertexOf[at(x, y, z)] ?? -1;
  for (let z = 1; z < nz - 1; z++) {
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const here = value(at(x, y, z)) < 0;
        const sides: [boolean, number, number, number, number][] = [
          [value(at(x + 1, y, z)) < 0, cell(x, y - 1, z - 1), cell(x, y, z - 1), cell(x, y, z), cell(x, y - 1, z)],
          [value(at(x, y + 1, z)) < 0, cell(x - 1, y, z - 1), cell(x - 1, y, z), cell(x, y, z), cell(x, y, z - 1)],
          [value(at(x, y, z + 1)) < 0, cell(x - 1, y - 1, z), cell(x, y - 1, z), cell(x, y, z), cell(x - 1, y, z)],
        ];
        for (const [there, a, b, c, d] of sides) {
          if (here === there || a < 0 || b < 0 || c < 0 || d < 0) continue;
          if (here) indices.push(a, b, c, a, c, d);
          else indices.push(a, c, b, a, d, c);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  // Normals from the field itself: smoother than from the triangles.
  const normals = new Float32Array(positions.length);
  const uvs = new Float32Array((positions.length / 3) * 2);
  const reach = step * 0.6;
  for (let index = 0; index < positions.length; index += 3) {
    const [x = 0, y = 0, z = 0] = [positions[index], positions[index + 1], positions[index + 2]];
    const slope = new THREE.Vector3(
      field(x + reach, y, z) - field(x - reach, y, z),
      field(x, y + reach, z) - field(x, y - reach, z),
      field(x, y, z + reach) - field(x, y, z - reach),
    ).normalize();
    normals.set([slope.x, slope.y, slope.z], index);
    uvs.set([x + z * 0.35, y], (index / 3) * 2);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export type Pattern = 'plain' | 'palms' | 'stripes' | 'denim' | 'print';

function cloth(name: string, colour: string, second: string, pattern: Pattern): THREE.MeshStandardMaterial {
  if (pattern === 'plain') {
    return paint(name, colour, { rough: 0.88, map: textureOf(`${name}_diffuse`, 256, 256, grain(colour, 14, 3), 5) });
  }
  const draw = (context: CanvasRenderingContext2D, width: number, height: number) => {
    grain(colour, pattern === 'denim' ? 30 : 10, 5)(context, width, height);
    if (pattern === 'stripes') {
      context.fillStyle = second;
      for (let y = 0; y < height; y += height / 8) context.fillRect(0, y, width, height / 16);
    }
    if (pattern === 'print') {
      // A sunset of bars across the chest; the rest of the square stays plain.
      context.fillStyle = second;
      context.beginPath();
      context.arc(width / 2, height * 0.5, width * 0.2, Math.PI, 0);
      context.fill();
      for (let bar = 0; bar < 4; bar++)
        context.fillRect(width * 0.3, height * (0.53 + bar * 0.05), width * 0.4, height * 0.022);
    }
    if (pattern === 'palms') {
      const random = seeded(9);
      for (let leaf = 0; leaf < 22; leaf++) {
        const [x, y, turn] = [random() * width, random() * height, random() * Math.PI * 2];
        for (const [ox, oy] of [
          [0, 0],
          [width, 0],
          [-width, 0],
          [0, height],
          [0, -height],
        ]) {
          context.save();
          context.translate(x + (ox ?? 0), y + (oy ?? 0));
          context.rotate(turn);
          context.fillStyle = leaf % 3 === 0 ? '#ffb98a' : second;
          for (let blade = -4; blade <= 4; blade++) {
            context.save();
            context.rotate(blade * 0.24);
            context.beginPath();
            context.ellipse(0, -width * 0.085, width * 0.011, width * 0.075, 0, 0, Math.PI * 2);
            context.fill();
            context.restore();
          }
          context.restore();
        }
      }
    }
  };
  const repeat = { denim: 5, stripes: 4, palms: 2.4, print: 2.2 }[pattern];
  const texture = textureOf(`${name}_diffuse`, 512, 512, draw, repeat);
  if (pattern === 'print') {
    texture.offset.set(0.5, -0.4);
    // One print on the chest, and none further down.
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  return paint(name, colour, { rough: 0.88, map: texture });
}

export type Wear =
  | { slot: 'top'; cut: 'tee' | 'shirt' | 'tank'; colour: string; second: string; pattern: Pattern }
  | { slot: 'outer'; colour: string; second: string; pattern: Pattern }
  | { slot: 'bottom'; cut: 'shorts' | 'jeans' | 'skirt'; colour: string; second: string; pattern: Pattern }
  | { slot: 'feet'; colour: string; second: string }
  | { slot: 'head'; cut: 'cap' | 'bucket'; colour: string }
  | { slot: 'eyes'; colour: string };

export type Hairdo = { cut: 'short' | 'bob' | 'long' | 'bun' | 'beard'; colour: string };

export type Person = {
  build: Build;
  skin: string;
  wear: Wear[];
  hair: Hairdo[];
  /** Grows or thins the whole body, metres. */
  weight?: number;
};

const boneNames = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'upperarm_l',
  'forearm_l',
  'hand_l',
  'upperarm_r',
  'forearm_r',
  'hand_r',
  'thigh_l',
  'calf_l',
  'foot_l',
  'thigh_r',
  'calf_r',
  'foot_r',
] as const;
type BoneName = (typeof boneNames)[number];

function rig(build: Build): {
  bones: Map<BoneName, THREE.Bone>;
  ends: Map<BoneName, [Point, Point]>;
  root: THREE.Bone;
} {
  const { neck, head, shoulder, elbow, wrist, hip, knee, ankle } = frames[build];
  const flip = ([x, y, z]: Point): Point => [-x, y, z];
  const spine: Point = [0, hip[1] + 0.15, 0];
  const chest: Point = [0, shoulder[1] - 0.16, 0];
  const pelvis: Point = [0, hip[1] + 0.02, 0];
  const top: Point = [0, head[1] + 0.12, head[2]];
  const finger: Point = [wrist[0] + 0.03, wrist[1] - 0.14, wrist[2] + 0.04];
  const toe: Point = [ankle[0], 0.03, 0.14];
  const list: [BoneName, BoneName | null, Point, Point][] = [
    ['pelvis', null, pelvis, spine],
    ['spine', 'pelvis', spine, chest],
    ['chest', 'spine', chest, neck],
    ['neck', 'chest', neck, [0, head[1] - 0.09, 0]],
    ['head', 'neck', [0, head[1] - 0.09, 0], top],
    ['upperarm_l', 'chest', shoulder, elbow],
    ['forearm_l', 'upperarm_l', elbow, wrist],
    ['hand_l', 'forearm_l', wrist, finger],
    ['upperarm_r', 'chest', flip(shoulder), flip(elbow)],
    ['forearm_r', 'upperarm_r', flip(elbow), flip(wrist)],
    ['hand_r', 'forearm_r', flip(wrist), flip(finger)],
    ['thigh_l', 'pelvis', hip, knee],
    ['calf_l', 'thigh_l', knee, ankle],
    ['foot_l', 'calf_l', ankle, toe],
    ['thigh_r', 'pelvis', flip(hip), flip(knee)],
    ['calf_r', 'thigh_r', flip(knee), flip(ankle)],
    ['foot_r', 'calf_r', flip(ankle), flip(toe)],
  ];
  const bones = new Map<BoneName, THREE.Bone>();
  const ends = new Map<BoneName, [Point, Point]>();
  let root = new THREE.Bone();
  for (const [name, parent, from, to] of list) {
    const bone = new THREE.Bone();
    bone.name = name;
    ends.set(name, [from, to]);
    const over = parent ? bones.get(parent) : null;
    const start = parent ? (ends.get(parent)?.[0] ?? [0, 0, 0]) : [0, 0, 0];
    bone.position.set(from[0] - (start[0] ?? 0), from[1] - (start[1] ?? 0), from[2] - (start[2] ?? 0));
    if (over) over.add(bone);
    else root = bone;
    bones.set(name, bone);
  }
  return { bones, ends, root };
}

/** Ties a surface to the bones nearest it. */
function skin(geometry: THREE.BufferGeometry, ends: Map<BoneName, [Point, Point]>) {
  const position = geometry.getAttribute('position');
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  const lines = boneNames.map((name) => {
    const [from, to] = ends.get(name) ?? [
      [0, 0, 0],
      [0, 1, 0],
    ];
    return limb(from, to, 0, 0);
  });
  for (let vertex = 0; vertex < position.count; vertex++) {
    const [x, y, z] = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
    const near = lines
      .map((line, bone) => ({ bone, away: line(x, y, z) }))
      .sort((one, two) => one.away - two.away)
      .slice(0, 3);
    const first = near[0]?.away ?? 0;
    const shares = near.map(({ away }) => Math.max(1 - (away - first) / 0.035, 0) ** 2);
    const total = shares.reduce((sum, share) => sum + share, 0) || 1;
    near.forEach(({ bone }, slot) => {
      indices[vertex * 4 + slot] = bone;
      weights[vertex * 4 + slot] = (shares[slot] ?? 0) / total;
    });
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
}

/** What a garment covers, as a field: the body grown outwards, and cut where the garment ends. */
function garmentField(wear: Wear, body: Body, frame: Frame): { field: Field; low: Point; high: Point } | null {
  const { shoulder, elbow, hip, knee, neck } = frame;
  const top = shoulder[1];
  const sleeve = (x: number, y: number, z: number, share: number) => {
    const [dx, dy, dz] = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]];
    const length = Math.hypot(dx, dy, dz);
    return (
      ((Math.abs(x) - shoulder[0]) * dx + (y - shoulder[1]) * dy + (z - shoulder[2]) * dz) / length - length * share
    );
  };
  const collar = (x: number, y: number, z: number, deep: number) =>
    0.074 - Math.hypot(x, (z - 0.012) * 1.05, (y - neck[1] - 0.012) * deep);
  if (wear.slot === 'top' || wear.slot === 'outer') {
    const outer = wear.slot === 'outer';
    const loose = outer ? 0.034 : wear.cut === 'shirt' ? 0.024 : wear.cut === 'tank' ? 0.01 : 0.017;
    const long = outer ? 1.95 : wear.cut === 'tank' ? -0.02 : wear.cut === 'shirt' ? 0.74 : 0.6;
    const hem = hip[1] + (outer ? 0.03 : wear.cut === 'tank' ? 0.06 : -0.01);
    const field: Field = (x, y, z) => {
      const trunk = melt(body.torso(x, y, z), body.legs(x, y, z), 0.05);
      const fold = Math.sin(y * 46 + x * 21) * Math.sin(x * 33 - y * 17) * 0.0022;
      let at = melt(trunk, body.arms(x, y, z), 0.05) - loose - fold - clamp((top - y - 0.15) * 0.05, 0, 0.018);
      const onArm = body.arms(x, y, z) < trunk && Math.abs(x) > shoulder[0] * 0.9;
      at = Math.max(at, hem - y, onArm ? sleeve(x, y, z, long) : -1);
      at = Math.max(at, collar(x, y, z, outer ? 0.35 : 0.55));
      if (outer || (wear.slot === 'top' && wear.cut === 'shirt')) {
        // Open in front, wider towards the neck.
        const open = outer ? 0.05 + clamp(y - hem) * 0.06 : clamp((y - (top - 0.16)) * 0.34, 0, 0.06);
        if (z > 0 && open > 0) at = Math.max(at, Math.min(open - Math.abs(x), z + 0.02));
      }
      return at;
    };
    return { field, low: [-0.54, hem - 0.03, -0.24], high: [0.54, neck[1] + 0.1, 0.26] };
  }
  if (wear.slot === 'bottom') {
    const waist = hip[1] + 0.115;
    const end = wear.cut === 'shorts' ? knee[1] + 0.1 : wear.cut === 'skirt' ? knee[1] + 0.16 : 0.095;
    const loose = wear.cut === 'jeans' ? 0.011 : 0.02;
    const field: Field = (x, y, z) => {
      const down = clamp((hip[1] - y) / 0.5);
      let at =
        melt(body.torso(x, y, z), body.legs(x, y, z), 0.05) -
        loose -
        (wear.cut === 'jeans' ? down * 0.012 : down * 0.026);
      if (wear.cut === 'skirt') {
        const round = Math.hypot(x, z * 1.25) - (0.165 + clamp(waist - y, 0, 1) * 0.24);
        at = y < hip[1] + 0.05 ? Math.min(at, round) : at;
      }
      return Math.max(at, y - waist, end - y);
    };
    return { field, low: [-0.34, end - 0.03, -0.24], high: [0.34, waist + 0.03, 0.24] };
  }
  if (wear.slot === 'feet') {
    const field: Field = (x, y, z) =>
      Math.max(melt(body.feet(x, y, z), body.legs(x, y, z), 0.02) - 0.013, y - 0.105, 0.022 - y);
    return { field, low: [-0.26, 0, -0.14], high: [0.26, 0.14, 0.26] };
  }
  return null;
}

function hairField({ cut }: Hairdo, body: Body, { head }: Frame): Field {
  const [, y0, z0] = head;
  const strand = (x: number, y: number, z: number) => Math.sin(Math.atan2(x, z - z0) * 46 + y * 26) * 0.0016;
  if (cut === 'beard') {
    return (x, y, z) =>
      Math.max(
        body.head(x, y, z) - 0.006 - strand(x, y, z),
        y - (y0 - 0.05 + Math.max(Math.abs(x) - 0.03, 0) * 1.3),
        y0 - 0.115 - y,
        z0 + 0.0 - z,
        0.0165 - Math.hypot(x, (y - y0 + 0.056) * 1.35, 0),
      );
  }
  const line = (x: number, z: number) => {
    // Where it starts: high over the face, down behind the ears.
    const front = clamp((z - z0 - 0.012) / 0.075);
    const behind = cut === 'short' || cut === 'bun' ? y0 - 0.055 : y0 - 0.1;
    return behind + (y0 + 0.07 - behind) * front ** 0.45 + (Math.abs(x) < 0.02 ? 0.004 : 0);
  };
  const bob = egg([0, y0 + 0.004, z0 - 0.028], [0.103, 0.128, 0.104]);
  const back = limb([0, y0 + 0.02, z0 - 0.045], [0, y0 - 0.27, z0 - 0.078], 0.088, 0.056);
  const bun = egg([0, y0 + 0.095, z0 - 0.085], [0.043, 0.041, 0.043]);
  return (x, y, z) => {
    const cap = Math.max(body.head(x, y, z) - (cut === 'short' ? 0.013 : 0.017), line(x, z) - y);
    let at = cap;
    if (cut === 'bob')
      at = melt(cap, Math.max(bob(x, y, z), z - z0 - 0.026 - clamp(y - y0 - 0.03) * 0.6, y0 - 0.098 - y), 0.02);
    if (cut === 'long') at = melt(cap, Math.max(back(x, y, z), z - z0 - 0.018), 0.03);
    if (cut === 'bun') at = melt(cap, bun(x, y, z), 0.016);
    return at - strand(x, y, z);
  };
}

/** Someone standing, dressed, with bones to move them by. */
export function person({ build, skin: tone, wear, hair, weight = 0 }: Person): THREE.Group {
  const frame = frames[build];
  const body = bodyOf(build);
  const { bones, ends, root } = rig(build);
  const group = new THREE.Group();
  group.name = 'person';
  group.add(root);
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneNames.map((name) => bones.get(name) ?? new THREE.Bone()));
  const heavier = (field: Field): Field => {
    if (weight === 0) return field;
    const middle = frame.hip[1] + 0.12;
    return (x, y, z) => field(x, y, z) - weight * Math.exp(-(((y - middle) / 0.26) ** 2)) - weight * 0.25;
  };
  const grown: Body = { ...body, torso: heavier(body.torso), legs: heavier(body.legs), all: heavier(body.all) };
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    skin(geometry, ends);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.name = name;
    group.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
  };

  const garments = wear.flatMap((item) => {
    const made = garmentField(item, grown, frame);
    return made ? [{ item, ...made }] : [];
  });
  // The skin under cloth is left out, so it never shows through.
  const bare: Field = (x, y, z) => {
    let at = grown.all(x, y, z);
    for (const { field, item } of garments) {
      const hidden = item.slot === 'feet' ? 0.004 : 0.012;
      at = Math.max(at, -(field(x, y, z) + hidden));
    }
    return at;
  };
  const flesh = paint('skin', tone, { rough: 0.52, map: textureOf('skin_diffuse', 256, 256, grain(tone, 7, 11), 4) });
  add('body', surface(bare, [-0.54, -0.02, -0.22], [0.54, frame.head[1] + 0.16, 0.26], 0.0105), flesh);
  garments.forEach(({ item, field, low, high }) => {
    const second = 'second' in item ? item.second : item.colour;
    const material =
      item.slot === 'feet'
        ? paint('shoes', item.colour, { rough: 0.6 })
        : cloth(item.slot, item.colour, second, 'pattern' in item ? item.pattern : 'plain');
    add(item.slot, surface(field, low, high, 0.0095), material);
    if (item.slot === 'feet') {
      const sole: Field = (x, y, z) => Math.max(body.feet(x, Math.max(y, 0.03), z) - 0.018, y - 0.026, -y - 0.004);
      add(
        'soles',
        surface(sole, [-0.26, -0.02, -0.14], [0.26, 0.05, 0.26], 0.01),
        paint('soles', item.second, { rough: 0.8 }),
      );
    }
  });
  const [, hy, hz] = frame.head;
  for (const style of hair) {
    const under = wear.some(({ slot }) => slot === 'head');
    const field = hairField(style, body, frame);
    const kept: Field = under ? (x, y, z) => Math.max(field(x, y, z), y - hy - 0.06) : field;
    add(
      style.cut === 'beard' ? 'beard' : 'hair',
      surface(kept, [-0.14, hy - 0.4, hz - 0.19], [0.14, hy + 0.18, hz + 0.16], 0.0068),
      paint('hair', style.colour, {
        rough: 0.5,
        map: textureOf('hair_diffuse', 128, 128, grain(style.colour, 24, 21), 9),
      }),
    );
  }

  // What is worn on the head follows its bone alone.
  const headBone = bones.get('head');
  const offset = ends.get('head')?.[0] ?? [0, 0, 0];
  const onHead = new THREE.Group();
  onHead.position.set(-offset[0], -offset[1], -offset[2]);
  headBone?.add(onHead);
  for (const item of wear) {
    if (item.slot === 'eyes') {
      const lens = paint('lenses', item.colour, { rough: 0.08, metal: 0.4 });
      const rim = paint('glasses_frame', '#16131b', { rough: 0.35 });
      for (const side of [1, -1]) {
        onHead.add(
          place(box(0.054, 0.039, 0.008, rim, 0.004), side * 0.032, hy + 0.006, hz + 0.09, [0, side * 0.16, 0]),
        );
        onHead.add(
          place(box(0.047, 0.032, 0.01, lens, 0.004), side * 0.032, hy + 0.006, hz + 0.0905, [0, side * 0.16, 0]),
        );
        onHead.add(
          place(box(0.006, 0.01, 0.1, rim, 0.002), side * 0.077, hy + 0.012, hz + 0.034, [0, side * -0.12, 0]),
        );
      }
      onHead.add(place(box(0.014, 0.007, 0.008, rim, 0.002), 0, hy + 0.012, hz + 0.0935));
    }
    if (item.slot === 'head') {
      const felt = paint('hat', item.colour, {
        rough: 0.85,
        map: textureOf('hat_diffuse', 128, 128, grain(item.colour, 16, 8), 4),
      });
      const size = build === 'man' ? 1 : 0.96;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.1 * size, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), felt);
      crown.scale.set(0.95, 1.02, 1.13);
      onHead.add(place(crown, 0, hy + 0.044, hz - 0.013));
      if (item.cut === 'cap') {
        const peak = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088 * size, 0.094 * size, 0.008, 32, 1, false, -1.15, 2.3),
          felt,
        );
        peak.scale.z = 1.35;
        onHead.add(place(peak, 0, hy + 0.047, hz + 0.058, [0.2, 0, 0]));
      } else {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * size, 0.142 * size, 0.045, 36, 1, true), felt);
        felt.side = THREE.DoubleSide;
        brim.scale.z = 1.12;
        onHead.add(place(brim, 0, hy + 0.034, hz - 0.013));
      }
    }
  }
  return group;
}

type Move = {
  name: string;
  seconds: number;
  hip?: (t: number) => Point;
  turn: Partial<Record<BoneName, (t: number) => Point>>;
};

const wave = (t: number, shift = 0) => Math.sin((t + shift) * Math.PI * 2);

/** The sample moves: turns of each bone (radians) along the move, from 0 to 1. */
export const moves: Move[] = [
  {
    name: 'idle',
    seconds: 4,
    hip: (t) => [0.006 * wave(t), 0.003 * wave(t, 0.25), 0],
    turn: {
      chest: (t) => [0.02 * wave(t), 0.03 * wave(t), 0],
      head: (t) => [0.03 * wave(t, 0.2), 0.16 * wave(t), 0],
      upperarm_l: (t) => [0.03 * wave(t), 0, -0.3],
      upperarm_r: (t) => [0.03 * wave(t), 0, 0.3],
      forearm_l: () => [-0.25, 0, 0],
      forearm_r: () => [-0.25, 0, 0],
    },
  },
  {
    name: 'walk',
    seconds: 1.1,
    hip: (t) => [0, -0.018 + 0.016 * wave(t * 2), 0],
    turn: {
      spine: (t) => [0.04, 0.08 * wave(t), 0],
      head: (t) => [0, -0.06 * wave(t), 0],
      thigh_l: (t) => [-0.5 * wave(t), 0, 0],
      thigh_r: (t) => [0.5 * wave(t), 0, 0],
      calf_l: (t) => [0.12 + 0.7 * Math.max(wave(t, 0.2 + 0.5), 0), 0, 0],
      calf_r: (t) => [0.12 + 0.7 * Math.max(wave(t, 0.2), 0), 0, 0],
      foot_l: (t) => [0.15 * wave(t, 0.3), 0, 0],
      foot_r: (t) => [-0.15 * wave(t, 0.3), 0, 0],
      upperarm_l: (t) => [0.42 * wave(t), 0, -0.32],
      upperarm_r: (t) => [-0.42 * wave(t), 0, 0.32],
      forearm_l: (t) => [-0.45 + 0.2 * wave(t), 0, 0],
      forearm_r: (t) => [-0.45 - 0.2 * wave(t), 0, 0],
    },
  },
  {
    name: 'run',
    seconds: 0.7,
    hip: (t) => [0, -0.05 + 0.045 * wave(t * 2), 0],
    turn: {
      spine: (t) => [0.2, 0.14 * wave(t), 0],
      head: (t) => [-0.12, -0.1 * wave(t), 0],
      thigh_l: (t) => [-0.22 - 0.85 * wave(t), 0, 0],
      thigh_r: (t) => [-0.22 + 0.85 * wave(t), 0, 0],
      calf_l: (t) => [0.45 + 1.15 * Math.max(wave(t, 0.68), 0), 0, 0],
      calf_r: (t) => [0.45 + 1.15 * Math.max(wave(t, 0.18), 0), 0, 0],
      upperarm_l: (t) => [0.15 + 0.75 * wave(t), 0, -0.34],
      upperarm_r: (t) => [0.15 - 0.75 * wave(t), 0, 0.34],
      forearm_l: () => [-1.5, 0, 0],
      forearm_r: () => [-1.5, 0, 0],
    },
  },
  {
    name: 'wave_hello',
    seconds: 2.4,
    turn: {
      head: (t) => [0, -0.12, 0.06 * wave(t)],
      upperarm_l: () => [0, 0, 1.75],
      forearm_l: (t) => [-0.3, 0, 0.45 + 0.35 * wave(t * 3)],
      upperarm_r: () => [0, 0, 0.3],
      forearm_r: () => [-0.25, 0, 0],
    },
  },
];

/** A move as an animation the bones of {@link person} play. */
export function clipOf(name: string, build: Build): THREE.AnimationClip {
  const move = moves.find((item) => item.name === name) ?? moves[0];
  if (!move) return new THREE.AnimationClip(name, 1, []);
  const frames = 24;
  const times = Array.from({ length: frames + 1 }, (_, frame) => (frame / frames) * move.seconds);
  const { bones } = rig(build);
  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, turn] of Object.entries(move.turn)) {
    const values = times.flatMap((_, frame) =>
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn(frame / frames))).toArray(),
    );
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }
  const start = bones.get('pelvis')?.position ?? new THREE.Vector3();
  const { hip } = move;
  if (hip) {
    const values = times.flatMap((_, frame) => {
      const [x, y, z] = hip(frame / frames);
      return [start.x + x, start.y + y, start.z + z];
    });
    tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, values));
  }
  return new THREE.AnimationClip(name, move.seconds, tracks);
}
