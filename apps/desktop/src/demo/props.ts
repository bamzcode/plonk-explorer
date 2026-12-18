/* oxlint-disable no-nested-ternary -- tables of sample shapes read best as choices on one line */
// Invented things of a beach town, and which of them a name stands for.
import * as THREE from 'three';

import {
  ball,
  bar,
  box,
  canvasOf,
  type Draw,
  grain,
  outline,
  paint,
  place,
  seeded,
  seedOf,
  solid,
  textureOf,
  tube,
} from './shapes';
import { surfboard } from './vehicles';

const wood =
  (colour = '#c99a63', seed = 4): Draw =>
  (context, width, height) => {
    grain(colour, 16, seed)(context, width, height);
    const random = seeded(seed);
    for (let plank = 0; plank < 4; plank++) {
      const x = (plank / 4) * width;
      context.fillStyle = `rgba(40,20,5,${0.05 + random() * 0.12})`;
      context.fillRect(x, 0, width / 4, height);
      context.fillStyle = 'rgba(30,15,5,0.55)';
      context.fillRect(x, 0, 3, height);
      for (let line = 0; line < 12; line++) {
        context.strokeStyle = `rgba(70,35,10,${0.05 + random() * 0.14})`;
        context.beginPath();
        const at = x + random() * (width / 4);
        context.moveTo(at, 0);
        context.bezierCurveTo(at + 5, height * 0.3, at - 5, height * 0.7, at, height);
        context.stroke();
      }
    }
  };

const planks = (name: string, colour: string, repeat = 1) =>
  paint(name, colour, { rough: 0.82, map: textureOf(`${name}_diffuse`, 512, 512, wood(colour, seedOf(name)), repeat) });
const plain = (name: string, colour: string, rough = 0.6, metal = 0) =>
  paint(name, colour, { rough, metal, map: textureOf(`${name}_diffuse`, 128, 128, grain(colour, 9, seedOf(name)), 2) });

type Make = (seed: number) => THREE.Object3D;

function group(...parts: THREE.Object3D[]): THREE.Group {
  const all = new THREE.Group();
  for (const part of parts) all.add(part);
  return all;
}

const lifeguard: Make = () => {
  const hut = group();
  const post = planks('hut_posts', '#b98a55');
  const wall = planks('hut_boards', '#58c3bd');
  const trim = plain('hut_trim', '#fff3dc', 0.6);
  const roof = planks('hut_roof', '#ff8a6b');
  for (const x of [-1.1, 1.1]) {
    for (const z of [-1, 1]) {
      hut.add(place(box(0.14, 2.2, 0.14, post, 0.02), x, 1.05, z));
      hut.add(bar([x, 0.5, z], [-x * 0.3, 1.95, z], 0.04, post));
    }
  }
  hut.add(place(box(3.1, 0.12, 3, planks('hut_deck', '#d6ab75'), 0.02), 0, 2.15, 0.1));
  hut.add(place(box(2, 1.7, 1.75, wall, 0.03), 0, 3.05, -0.35));
  for (const x of [-1, 1]) hut.add(place(box(0.12, 1.75, 0.12, trim, 0.02), x, 3.05, 0.52));
  const glass = paint('hut_window', '#17313a', { rough: 0.08, metal: 0.3 });
  hut.add(place(box(1.35, 0.78, 0.05, glass, 0.01), 0, 3.25, 0.53));
  for (const y of [2.85, 3.65]) hut.add(place(box(1.5, 0.08, 0.1, trim, 0.02), 0, y, 0.545));
  for (const x of [-0.72, 0, 0.72]) hut.add(place(box(0.07, 0.8, 0.09, trim, 0.02), x, 3.25, 0.545));
  const slope = outline(
    [
      [-1.6, 0, 0.02],
      [1.6, 0, 0.02],
      [0, 0.72, 0.05],
    ],
    0.02,
  );
  hut.add(place(solid(slope, 2.75, 0.02, roof), 0, 3.9, 0.05));
  for (const x of [-1.48, 1.48]) {
    for (const z of [-1.3, 0.1, 1.5]) hut.add(place(box(0.07, 0.8, 0.07, trim, 0.015), x, 2.6, z));
    hut.add(place(box(0.09, 0.07, 2.9, trim, 0.02), x, 3, 0.1));
    hut.add(place(box(0.05, 0.05, 2.9, trim, 0.015), x, 2.66, 0.1));
  }
  for (const x of [-1, 1]) hut.add(place(box(1, 0.07, 0.09, trim, 0.02), x, 3, 1.5));
  for (let step = 0; step < 7; step++) {
    hut.add(place(box(0.8, 0.05, 0.22, post, 0.01), 0, 0.2 + step * 0.3, 3.15 - step * 0.25));
  }
  for (const x of [-0.42, 0.42]) hut.add(bar([x, 0, 3.3], [x, 2.2, 1.5], 0.045, post));
  hut.add(place(tube(0.025, 0.025, 1.6, trim, 10), 0.95, 5, -1.1));
  hut.add(place(box(0.62, 0.4, 0.015, plain('flag', '#ffd23f', 0.8), 0.005), 1.27, 5.55, -1.1));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.075, 14, 36), plain('life_ring', '#ff5a4d', 0.5));
  hut.add(place(ring, -1.02, 3.05, 0.1, [0, Math.PI / 2, 0]));
  return hut;
};

const cooler: Make = (seed) => {
  const colours = [
    ['#3aa6c9', '#f7f4ec'],
    ['#ff6f61', '#fff4e2'],
    ['#5fbf7a', '#f7f4ec'],
    ['#ffc247', '#fff9ec'],
  ];
  const [body = '#3aa6c9', lid = '#f7f4ec'] = colours[seed % colours.length] ?? [];
  const metal = paint('hinge', '#d6dade', { rough: 0.25, metal: 1 });
  const label = paint('cooler_label', '#ffffff', {
    rough: 0.5,
    map: textureOf('cooler_label_diffuse', 512, 256, (context, w, h) => {
      context.fillStyle = lid;
      context.fillRect(0, 0, w, h);
      context.fillStyle = body;
      context.beginPath();
      context.arc(w * 0.23, h * 0.62, h * 0.27, Math.PI, 0);
      context.fill();
      for (let line = 0; line < 3; line++) context.fillRect(w * 0.1, h * (0.67 + line * 0.08), w * 0.26, 8);
      context.font = `700 ${h * 0.3}px Rubik, sans-serif`;
      context.textBaseline = 'middle';
      context.fillText('COSTA', w * 0.42, h * 0.43);
      context.font = `500 ${h * 0.14}px Rubik, sans-serif`;
      context.fillText('stays cold', w * 0.43, h * 0.68);
    }),
  });
  return group(
    place(box(0.72, 0.36, 0.42, plain('cooler_body', body, 0.45), 0.05), 0, 0.2, 0),
    place(box(0.75, 0.11, 0.45, plain('cooler_lid', lid, 0.45), 0.04), 0, 0.43, 0),
    place(box(0.42, 0.2, 0.012, label, 0.004), 0, 0.21, 0.212),
    place(box(0.1, 0.07, 0.03, metal, 0.01), 0, 0.385, 0.225),
    ...[1, -1].flatMap((side) => [
      place(box(0.03, 0.05, 0.2, plain('handle', '#2b2b33', 0.8), 0.012), side * 0.385, 0.3, 0),
      place(tube(0.045, 0.045, 0.03, plain('foot', '#2b2b33', 0.9), 18), side * 0.28, 0.015, 0.12),
      place(tube(0.045, 0.045, 0.03, plain('foot', '#2b2b33', 0.9), 18), side * 0.28, 0.015, -0.12),
    ]),
  );
};

function leaf(length: number, material: THREE.Material): THREE.Mesh {
  const steps = 9;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const wide = Math.sin(Math.min(t * 1.25 + 0.08, 1) * Math.PI) * 0.34 + 0.03;
    const y = Math.sin(t * 2.1) * length * 0.2 - t * t * length * 0.42;
    const droop = 0.15 + t * 0.25;
    for (const side of [-1, 0, 1]) positions.push(side * wide, y - Math.abs(side) * droop * 0.7, t * length);
    if (step === steps) break;
    const at = step * 3;
    for (const left of [0, 1])
      indices.push(at + left, at + left + 3, at + left + 1, at + left + 1, at + left + 3, at + left + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      positions.flatMap((_, index) =>
        index % 3 === 0 ? [(Math.floor(index / 3) % 3) / 2, Math.floor(index / 9) / steps] : [],
      ),
      2,
    ),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export function palm(height = 7.5, seed = 1): THREE.Group {
  const random = seeded(seed);
  const tree = group();
  const bark = paint('palm_bark', '#9c7c59', {
    rough: 0.95,
    map: textureOf('palm_bark_diffuse', 128, 512, (context, w, h) => {
      grain('#a98a66', 30, 2)(context, w, h);
      context.fillStyle = 'rgba(60,38,20,0.5)';
      for (let ring = 0; ring < 14; ring++) context.fillRect(0, (ring / 14) * h, w, 5);
    }),
  });
  const bend = 0.6 + random() * 0.8;
  const path = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bend * 0.1, height * 0.55, 0),
    new THREE.Vector3(bend, height, bend * 0.2),
  );
  const trunk = new THREE.TubeGeometry(path, 22, 0.15, 12);
  const position = trunk.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    const t = Math.floor(index / 13) / 22;
    const centre = path.getPoint(t);
    const size = (1.45 - t * 0.6) * (1 + (t < 0.04 ? 0.35 : 0));
    position.setXYZ(
      index,
      centre.x + (position.getX(index) - centre.x) * size,
      centre.y + (position.getY(index) - centre.y) * size,
      centre.z + (position.getZ(index) - centre.z) * size,
    );
  }
  trunk.computeVertexNormals();
  tree.add(new THREE.Mesh(trunk, bark));
  const green = paint('palm_leaf', '#4f9a4c', {
    rough: 0.75,
    both: true,
    map: textureOf('palm_leaf_diffuse', 256, 512, (context, w, h) => {
      grain('#4d9549', 18, 3)(context, w, h);
      context.fillStyle = '#9dc76a';
      context.fillRect(w / 2 - 6, 0, 12, h);
      context.strokeStyle = 'rgba(22,58,24,0.75)';
      context.lineWidth = 5;
      for (let y = -w / 2; y < h; y += 17) {
        for (const side of [-1, 1]) {
          context.beginPath();
          context.moveTo(w / 2, y);
          context.lineTo(w / 2 + (side * w) / 2, y + w * 0.32);
          context.stroke();
        }
      }
    }),
  });
  const top = path.getPoint(1);
  for (let index = 0; index < 17; index++) {
    const one = leaf(2.5 + random() * 0.9, green);
    one.position.copy(top).add(new THREE.Vector3(0, -0.02, 0));
    one.rotation.set(
      -0.6 + (index % 4) * 0.36 + random() * 0.15,
      (index / 17) * Math.PI * 4.1 + random() * 0.3,
      0,
      'YXZ',
    );
    tree.add(one);
  }
  const nut = plain('coconut', '#7a4f2c', 0.8);
  for (let index = 0; index < 4; index++) {
    const angle = index * 1.7;
    tree.add(place(ball(0.13, nut), top.x + Math.cos(angle) * 0.18, top.y - 0.14, top.z + Math.sin(angle) * 0.18));
  }
  return tree;
}

const bush: Make = (seed) => {
  const random = seeded(seed);
  const green = plain('bush_leaf', '#5c9a50', 0.9);
  const flower = plain('bush_flower', '#ff9ccf', 0.7);
  const all = group();
  for (let index = 0; index < 13; index++) {
    const angle = random() * Math.PI * 2;
    const out = random() * 0.5;
    all.add(
      place(
        new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + random() * 0.2, 2), green),
        Math.cos(angle) * out,
        0.26 + random() * 0.36,
        Math.sin(angle) * out,
      ),
    );
  }
  for (let index = 0; index < 24; index++) {
    const direction = new THREE.Vector3(random() - 0.5, random() * 0.7, random() - 0.5)
      .normalize()
      .multiplyScalar(0.72);
    all.add(place(ball(0.035, flower), direction.x, 0.3 + direction.y * 0.85, direction.z));
  }
  return all;
};

const cone: Make = () => {
  const orange = plain('cone_rubber', '#ff6a2b', 0.55);
  const white = paint('cone_band', '#f7f7f5', { rough: 0.3 });
  return group(
    place(box(0.4, 0.035, 0.4, plain('cone_foot', '#2d2a30', 0.9), 0.016), 0, 0.018, 0),
    place(tube(0.035, 0.145, 0.66, orange, 40), 0, 0.365, 0),
    place(tube(0.0705, 0.0935, 0.135, white, 40), 0, 0.455, 0),
    place(tube(0.052, 0.061, 0.06, white, 40), 0, 0.58, 0),
  );
};

const bench: Make = () => {
  const slat = planks('bench_slats', '#c68f58');
  const iron = plain('bench_iron', '#24343b', 0.5, 0.6);
  const all = group();
  for (let index = 0; index < 4; index++)
    all.add(place(box(1.7, 0.035, 0.1, slat, 0.012), 0, 0.45, -0.16 + index * 0.12));
  for (let index = 0; index < 3; index++)
    all.add(place(box(1.7, 0.1, 0.03, slat, 0.012), 0, 0.6 + index * 0.13, -0.25 - index * 0.035, [-0.22, 0, 0]));
  for (const x of [-0.7, 0.7]) {
    all.add(bar([x, 0, 0.18], [x, 0.43, 0.18], 0.022, iron), bar([x, 0, -0.2], [x, 0.92, -0.35], 0.022, iron));
    all.add(bar([x, 0.43, 0.2], [x, 0.43, -0.25], 0.02, iron), bar([x, 0.65, 0.2], [x, 0.65, -0.28], 0.02, iron));
    all.add(bar([x, 0.43, 0.19], [x, 0.65, 0.19], 0.018, iron));
  }
  return all;
};

const parasol: Make = (seed) => {
  const [a = '#ff7d66', b = '#fff3dd'] =
    [
      ['#ff7d66', '#fff3dd'],
      ['#43b5b0', '#fdf6e6'],
      ['#ffc247', '#ffffff'],
    ][seed % 3] ?? [];
  const canvas = paint('parasol_cloth', a, {
    rough: 0.8,
    both: true,
    map: textureOf('parasol_cloth_diffuse', 512, 64, (context, w, h) => {
      for (let part = 0; part < 8; part++) {
        context.fillStyle = part % 2 ? b : a;
        context.fillRect((part / 8) * w, 0, w / 8, h);
      }
    }),
  });
  const cover = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.52, 8, 4, true), canvas);
  const pole = planks('parasol_pole', '#d9b27c');
  const all = group(
    place(cover, 0, 2.2, 0),
    place(tube(0.028, 0.028, 2.5, pole, 14), 0, 1.25, 0),
    place(ball(0.05, pole), 0, 2.52, 0),
  );
  for (let rib = 0; rib < 8; rib++) {
    const angle = (rib / 8) * Math.PI * 2 + Math.PI / 8;
    all.add(bar([0, 1.75, 0], [Math.sin(angle) * 0.75, 2.17, Math.cos(angle) * 0.75], 0.008, pole));
  }
  return all;
};

const lounger: Make = (seed) => {
  const frame = planks('lounger_wood', '#d5a66d');
  const cushion = plain('lounger_cushion', ['#fdf1dc', '#49b3ad', '#ff9472'][seed % 3] ?? '#fdf1dc', 0.9);
  const all = group();
  for (const x of [-0.33, 0.33]) {
    all.add(place(box(0.06, 0.06, 1.9, frame, 0.015), x, 0.3, 0));
    for (const z of [-0.75, 0.75]) all.add(place(box(0.06, 0.3, 0.06, frame, 0.015), x, 0.15, z));
  }
  for (let slat = 0; slat < 9; slat++) all.add(place(box(0.66, 0.03, 0.09, frame, 0.01), 0, 0.33, -0.2 + slat * 0.13));
  all.add(place(box(0.62, 0.09, 1.2, cushion, 0.04), 0, 0.39, 0.32));
  all.add(place(box(0.62, 0.09, 0.82, cushion, 0.04), 0, 0.6, -0.6, [0.6, 0, 0]));
  all.add(place(box(0.5, 0.1, 0.2, plain('pillow', '#fff8ea', 0.9), 0.05), 0, 0.84, -0.83, [0.6, 0, 0]));
  return all;
};

const streetlight: Make = () => {
  const steel = plain('lamp_steel', '#3f5b60', 0.4, 0.7);
  const glow = paint('lamp_glow', '#ffe9b8', { glow: 0.9, rough: 0.3 });
  const path = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 4.6, 0),
    new THREE.Vector3(0, 6, 0),
    new THREE.Vector3(0.4, 6.35, 0),
    new THREE.Vector3(1.7, 6.2, 0),
  );
  return group(
    place(tube(0.17, 0.22, 0.5, steel, 20), 0, 0.25, 0),
    place(tube(0.055, 0.09, 4.4, steel, 18), 0, 2.45, 0),
    new THREE.Mesh(new THREE.TubeGeometry(path, 26, 0.045, 12), steel),
    place(box(0.72, 0.1, 0.26, steel, 0.045), 1.85, 6.19, 0, [0, 0, -0.06]),
    place(box(0.55, 0.03, 0.19, glow, 0.012), 1.87, 6.132, 0, [0, 0, -0.06]),
  );
};

const vending: Make = (seed) => {
  const colour = ['#e8483f', '#2f8fce', '#22a27b'][seed % 3] ?? '#e8483f';
  const front = paint('vending_front', colour, {
    rough: 0.2,
    glow: 0,
    map: textureOf('vending_front_diffuse', 512, 768, (context, w, h) => {
      context.fillStyle = '#12202a';
      context.fillRect(0, 0, w, h);
      const random = seeded(7);
      const tones = ['#ff6f61', '#ffd23f', '#43b5b0', '#c9b3ff', '#f7f4ec', '#7bd389'];
      for (let row = 0; row < 6; row++) {
        context.fillStyle = '#31434f';
        context.fillRect(18, 102 + row * 106, w - 36, 9);
        for (let can = 0; can < 7; can++) {
          context.fillStyle = tones[Math.floor(random() * tones.length)] ?? '#fff';
          context.beginPath();
          context.roundRect(30 + can * 66, 26 + row * 106, 46, 76, 9);
          context.fill();
          context.fillStyle = 'rgba(255,255,255,0.4)';
          context.fillRect(37 + can * 66, 32 + row * 106, 7, 62);
        }
      }
    }),
  });
  const shell = plain('vending_shell', colour, 0.35);
  const dark = plain('vending_slot', '#141419', 0.8);
  return group(
    place(box(0.95, 1.88, 0.78, shell, 0.04), 0, 0.97, 0),
    place(box(0.66, 1.2, 0.02, front, 0.004), -0.1, 1.16, 0.39),
    place(box(0.15, 0.26, 0.02, dark, 0.008), 0.35, 1.32, 0.39),
    place(box(0.62, 0.17, 0.02, dark, 0.008), -0.1, 0.32, 0.39),
    place(box(0.1, 0.07, 0.03, paint('keypad', '#d6ff3f', { glow: 0.4 }), 0.008), 0.35, 1.37, 0.395),
  );
};

const dumpster: Make = () => {
  const green = plain('dumpster_steel', '#2f7d6b', 0.6, 0.3);
  const lid = plain('dumpster_lid', '#22262b', 0.8);
  const side = outline(
    [
      [-0.62, 0, 0.03],
      [0.55, 0, 0.03],
      [0.68, 1.02, 0.03],
      [-0.62, 1.28, 0.03],
    ],
    0.03,
  );
  const body = solid(side, 1.9, 0.02, green);
  body.rotation.y = -Math.PI / 2;
  const all = group(place(body, 0, 0.16, 0));
  for (const x of [-0.48, 0.48]) all.add(place(box(0.93, 0.05, 1.36, lid, 0.02), x, 1.34, 0.02, [0.2, 0, 0]));
  for (const x of [-0.6, 0, 0.6]) all.add(place(box(0.06, 0.95, 0.06, green, 0.015), x, 0.65, 0.63, [0.12, 0, 0]));
  for (const x of [-0.8, 0.8])
    for (const z of [-0.45, 0.45]) all.add(place(tube(0.09, 0.09, 0.06, lid, 18), x, 0.09, z, [0, 0, Math.PI / 2]));
  for (const x of [-0.99, 0.99]) all.add(place(box(0.07, 0.11, 0.8, green, 0.02), x, 0.72, 0));
  return all;
};

const crate: Make = () => {
  const boards = planks('crate_boards', '#c79a64');
  const all = group(place(box(0.72, 0.72, 0.72, planks('crate_inside', '#9b7446'), 0.01), 0, 0.4, 0));
  for (const y of [0.05, 0.75]) {
    for (const z of [-0.365, 0.365]) all.add(place(box(0.8, 0.1, 0.05, boards, 0.008), 0, y, z));
    for (const x of [-0.375, 0.375]) all.add(place(box(0.05, 0.1, 0.72, boards, 0.008), x, y, 0));
  }
  for (const x of [-0.36, 0.36])
    for (const z of [-0.375, 0.375]) all.add(place(box(0.1, 0.72, 0.05, boards, 0.008), x, 0.4, z));
  for (const z of [-0.375, 0.375]) all.add(place(box(0.09, 0.86, 0.035, boards, 0.008), 0, 0.4, z, [0, 0, 0.78]));
  return all;
};

const barrel: Make = (seed) => {
  const coat = plain('barrel_paint', ['#2f78b5', '#d9552f', '#e0a52c'][seed % 3] ?? '#2f78b5', 0.45, 0.35);
  const all = group(place(tube(0.29, 0.29, 0.88, coat, 44), 0, 0.44, 0));
  for (const y of [0.02, 0.3, 0.58, 0.86]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.291, 0.014, 10, 48), coat);
    all.add(place(ring, 0, y, 0, [Math.PI / 2, 0, 0]));
  }
  all.add(place(tube(0.035, 0.035, 0.03, plain('cap', '#c8ccd0', 0.3, 1), 14), 0.16, 0.89, 0));
  return all;
};

const neonSign: Make = () => {
  const panel = plain('sign_panel', '#1d1a2b', 0.5);
  const tubeOf = (points: [number, number][], colour: string) => {
    const path = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0.1)));
    return new THREE.Mesh(
      new THREE.TubeGeometry(path, 60, 0.028, 10),
      paint(`neon_${colour.slice(1)}`, colour, { glow: 1.4, rough: 0.3 }),
    );
  };
  const arc = Array.from({ length: 15 }, (_, step): [number, number] => {
    const angle = (step / 14) * Math.PI;
    return [Math.cos(angle) * 0.62, 2.02 + Math.sin(angle) * 0.62];
  });
  const all = group(place(box(2.2, 1.7, 0.12, panel, 0.1), 0, 2.25, 0), tubeOf(arc, '#ffb03b'));
  for (let line = 0; line < 3; line++) {
    const half = 0.75 - line * 0.16;
    const y = 1.9 - line * 0.13;
    all.add(
      tubeOf(
        [
          [-half, y],
          [-half / 3, y + 0.03],
          [half / 3, y - 0.03],
          [half, y],
        ],
        '#43e0d8',
      ),
    );
  }
  for (const x of [-0.8, 0.8])
    all.add(place(tube(0.05, 0.06, 1.5, plain('sign_post', '#8b9499', 0.4, 0.8), 16), x, 0.75, -0.02));
  return all;
};

const table: Make = () => {
  const boards = planks('table_boards', '#c08a52');
  const all = group();
  for (let board = 0; board < 5; board++)
    all.add(place(box(1.8, 0.045, 0.15, boards, 0.01), 0, 0.74, -0.32 + board * 0.16));
  for (const z of [-0.72, 0.72])
    for (const by of [-0.08, 0.08]) all.add(place(box(1.8, 0.045, 0.15, boards, 0.01), 0, 0.45, z + by));
  for (const x of [-0.62, 0.62]) {
    all.add(bar([x, 0, 0.75], [x, 0.72, 0.18], 0.042, boards), bar([x, 0, -0.75], [x, 0.72, -0.18], 0.042, boards));
    all.add(place(box(0.07, 0.07, 1.64, boards, 0.01), x, 0.4, 0));
  }
  return all;
};

const buoy: Make = () => {
  const red = plain('buoy_paint', '#e8483f', 0.45);
  const steel = plain('buoy_steel', '#e9e4da', 0.4, 0.4);
  const all = group(
    place(tube(0.62, 0.72, 0.36, red, 44), 0, 0.2, 0),
    place(tube(0.2, 0.46, 0.9, red, 32), 0, 0.82, 0),
  );
  for (let leg = 0; leg < 4; leg++) {
    const angle = (leg / 4) * Math.PI * 2;
    all.add(
      bar(
        [Math.cos(angle) * 0.36, 0.5, Math.sin(angle) * 0.36],
        [Math.cos(angle) * 0.1, 1.9, Math.sin(angle) * 0.1],
        0.02,
        steel,
      ),
    );
  }
  all.add(place(ball(0.12, paint('buoy_lamp', '#ffd23f', { glow: 1 })), 0, 2, 0));
  return all;
};

/** The front of a building of the sample town: rounded corners, bands and rows of windows. */
export function facade(wall: string, trim: string, floors: number, columns: number, seed: number): HTMLCanvasElement {
  return canvasOf(512, 512, (context, w, h) => {
    grain(wall, 9, seed)(context, w, h);
    const random = seeded(seed);
    const [cell, row] = [w / columns, h / floors];
    for (let floor = 0; floor < floors; floor++) {
      context.fillStyle = trim;
      context.fillRect(0, floor * row + row * 0.86, w, row * 0.09);
      context.fillStyle = 'rgba(30,10,40,0.22)';
      context.fillRect(0, floor * row + row * 0.95, w, row * 0.05);
      for (let column = 0; column < columns; column++) {
        const [x, y] = [column * cell + cell * 0.18, floor * row + row * 0.24];
        const lit = random();
        context.fillStyle = trim;
        context.fillRect(x - 4, y - 4, cell * 0.64 + 8, row * 0.56 + 8);
        context.fillStyle = lit > 0.82 ? '#ffd79a' : lit > 0.4 ? '#2b4a5c' : '#3d6478';
        context.fillRect(x, y, cell * 0.64, row * 0.56);
        context.fillStyle = 'rgba(255,255,255,0.18)';
        context.fillRect(x, y, cell * 0.64, row * 0.14);
        context.fillStyle = trim;
        context.fillRect(x + cell * 0.31, y, 4, row * 0.56);
      }
    }
  });
}

const building: Make = (seed) => {
  const [wall = '#ffc9b5', trim = '#fff6e8', accent = '#46b5ae'] =
    [
      ['#ffc9b5', '#fff6e8', '#46b5ae'],
      ['#a9dcd5', '#ffffff', '#ff8a6b'],
      ['#f7e3a8', '#ffffff', '#5aa9c9'],
      ['#d9c8f2', '#fffaf0', '#ffb347'],
    ][seed % 4] ?? [];
  const picture = (floors: number, columns: number) => {
    const map = new THREE.CanvasTexture(facade(wall, trim, floors, columns, seed));
    map.name = 'facade_diffuse';
    map.colorSpace = THREE.SRGBColorSpace;
    return paint('facade', wall, { rough: 0.8, map });
  };
  const smooth = plain('stucco', wall, 0.85);
  const white = plain('trim', trim, 0.7);
  const fins = plain('fin', accent, 0.6);
  const tall = 5 + (seed % 3);
  const height = tall * 3.2;
  const side = picture(tall, 5);
  const block = new THREE.Mesh(new THREE.BoxGeometry(15, height, 12), [side, side, smooth, smooth, side, side]);
  const all = group(place(block, 0, height / 2 + 0.6, 0), place(box(16, 1.2, 13, white, 0.1), 0, 0.6, 0));
  all.add(place(box(15.6, 0.5, 12.6, white, 0.1), 0, height + 0.75, 0));
  for (const x of [-0.9, 0, 0.9])
    all.add(
      place(
        box(0.35, height + 4 - Math.abs(x) * 1.6, 1.2, fins, 0.1),
        x,
        (height + 4 - Math.abs(x) * 1.6) / 2 + 0.6,
        6.2,
      ),
    );
  for (let floor = 1; floor < tall; floor++) {
    for (const x of [-4.6, 4.6]) all.add(place(box(5.2, 0.16, 1.3, white, 0.06), x, floor * 3.2 + 0.9, 6.5));
  }
  all.add(place(box(4.4, 0.3, 2.6, fins, 0.1), 0, 3.6, 7));
  return all;
};

const rock: Make = (seed) => {
  const random = seeded(seed);
  const geometry = new THREE.IcosahedronGeometry(0.8, 4);
  const position = geometry.getAttribute('position');
  const bumps = Array.from({ length: 12 }, () =>
    new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
  );
  const point = new THREE.Vector3();
  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index).normalize();
    const cut = Math.min(...bumps.map((bump, at) => (0.62 + (at % 4) * 0.08) / Math.max(point.dot(bump), 0.2)), 1);
    position.setXYZ(index, point.x * cut * 1.1, point.y * cut * 0.75, point.z * cut * 0.9);
  }
  geometry.computeVertexNormals();
  return group(place(new THREE.Mesh(geometry, plain('rock', '#a9a197', 0.95)), 0, 0.42, 0));
};

const fence: Make = () => {
  const white = planks('fence_paint', '#f4efe4');
  const all = group();
  for (let post = 0; post <= 12; post++) all.add(place(box(0.09, 0.95, 0.025, white, 0.01), -1.2 + post * 0.2, 0.5, 0));
  for (const y of [0.3, 0.75]) all.add(place(box(2.5, 0.07, 0.03, white, 0.01), 0, y, -0.028));
  return all;
};

const counter: Make = () =>
  group(
    place(box(2.6, 1, 0.62, planks('counter_boards', '#58bdb7'), 0.02), 0, 0.5, 0),
    place(box(2.8, 0.07, 0.8, planks('counter_top', '#d9ad77'), 0.02), 0, 1.03, 0),
    place(box(0.42, 0.3, 0.32, plain('till', '#2a2731', 0.5), 0.04), 0.8, 1.22, 0),
  );

const shelf: Make = (seed) => {
  const frame = planks('shelf_wood', '#c69359');
  const random = seeded(seed);
  const all = group();
  for (const x of [-0.95, 0.95]) all.add(place(box(0.05, 2, 0.4, frame, 0.01), x, 1, 0));
  for (let row = 0; row < 5; row++) {
    all.add(place(box(1.9, 0.04, 0.4, frame, 0.01), 0, 0.12 + row * 0.45, 0));
    if (row === 4) continue;
    for (let item = 0; item < 6; item++) {
      const tone = ['#ff8a6b', '#43b5b0', '#ffd23f', '#c9b3ff', '#f7f1e4'][Math.floor(random() * 5)] ?? '#fff';
      all.add(
        place(
          box(0.22, 0.1 + random() * 0.16, 0.28, plain(`stock_${tone.slice(1)}`, tone, 0.8), 0.02),
          -0.75 + item * 0.3,
          0.22 + row * 0.45,
          0,
        ),
      );
    }
  }
  return all;
};

/** Parts of a made-up gun: plain blocks and tubes, like none there is. */
function weaponPart(name: string): THREE.Object3D {
  const steel = plain('gun_steel', '#4a4f57', 0.4, 0.75);
  const grip = plain('gun_grip', '#24222a', 0.85);
  const accent = plain('gun_wood', '#a9713f', 0.6);
  if (name.includes('barrel')) {
    const long = name.includes('long') ? 0.42 : 0.28;
    return group(
      place(tube(0.011, 0.011, long, steel, 22), 0, 0, long / 2, [Math.PI / 2, 0, 0]),
      place(tube(0.017, 0.017, 0.055, steel, 22), 0, 0, long, [Math.PI / 2, 0, 0]),
    );
  }
  if (name.includes('stock')) {
    const shape = outline(
      [
        [0, 0.03, 0.01],
        [0, -0.028, 0.01],
        [-0.24, -0.1, 0.02],
        [-0.26, 0.022, 0.02],
      ],
      0.02,
    );
    const one = solid(shape, 0.036, 0.008, name.includes('wood') ? accent : grip);
    one.rotation.y = -Math.PI / 2;
    return group(one);
  }
  if (name.includes('mag')) {
    return group(
      place(
        box(0.026, name.includes('ext') ? 0.22 : 0.15, 0.062, steel, 0.008),
        0,
        name.includes('ext') ? -0.11 : -0.075,
        0,
        [-0.14, 0, 0],
      ),
    );
  }
  if (name.includes('sight')) {
    return group(
      place(box(0.03, 0.012, 0.09, grip, 0.004), 0, 0.006, 0),
      place(tube(0.021, 0.021, 0.095, steel, 26), 0, 0.034, 0, [Math.PI / 2, 0, 0]),
      place(tube(0.017, 0.017, 0.097, paint('lens', '#3fb6c9', { rough: 0.05, metal: 0.4 }), 26), 0, 0.034, 0, [
        Math.PI / 2,
        0,
        0,
      ]),
    );
  }
  if (name.includes('guard'))
    return group(place(box(0.044, 0.05, 0.24, name.includes('wood') ? accent : grip, 0.012), 0, 0, 0.12));
  const all = group(
    place(box(0.04, 0.072, 0.3, steel, 0.01), 0, 0, 0),
    place(box(0.016, 0.012, 0.28, grip, 0.004), 0, 0.042, 0),
  );
  all.add(place(box(0.032, 0.12, 0.046, grip, 0.012), 0, -0.085, -0.1, [0.3, 0, 0]));
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 24), steel);
  all.add(place(loop, 0, -0.052, -0.048, [0, Math.PI / 2, 0]));
  return all;
}

const makers: [RegExp, Make][] = [
  [/lifeguard/, lifeguard],
  [
    /surfboard/,
    (seed) =>
      surfboard(
        ...((
          [
            ['#ff8a5c', '#fff4df'],
            ['#43b5b0', '#fff4df'],
            ['#ffd23f', '#e8483f'],
          ] as [string, string][]
        )[seed % 3] ?? ['#ff8a5c', '#fff4df']),
      ),
  ],
  [/cooler|icebox/, cooler],
  [/palm/, (seed) => palm(6.5 + (seed % 5) * 0.5, seed)],
  [/bush|hedge|shrub/, bush],
  [/cone/, cone],
  [/picnic|table/, table],
  [/bench/, bench],
  [/parasol|umbrella/, parasol],
  [/lounger|deckchair/, lounger],
  [/street_?light|lamp/, streetlight],
  [/vending/, vending],
  [/dumpster|trash/, dumpster],
  [/crate|pallet/, crate],
  [/barrel_drum|drum|barrel/, barrel],
  [/neon|sign/, neonSign],
  [/buoy/, buoy],
  [/rock|boulder/, rock],
  [/fence|railing/, fence],
  [/counter/, counter],
  [/shelf/, shelf],
  [/motel|hotel|shop|house|bld/, building],
];

export function prop(name: string): THREE.Object3D {
  if (name.startsWith('wp_')) return weaponPart(name);
  // One without a name is anything.
  const make = makers.find(([words]) => words.test(name))?.[1] ?? makers[seedOf(name) % makers.length]?.[1] ?? crate;
  return make(seedOf(name.replace(/_(?:s?lod\d*|hi)$/, '')) % 997);
}
