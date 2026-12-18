// Invented vehicles: none is a model of the game, nor of a real make.
import * as THREE from 'three';

import { ball, box, grain, lean, outline, paint, place, seedOf, solid, textureOf, tube } from './shapes';

type Corner = [number, number, number?];

type Plan = {
  width: number;
  /** Side views, the front towards +X, metres. The body is cut around the wheels. */
  body: Corner[];
  glass: Corner[];
  roof: Corner[];
  /** Where the posts between the windows stand: from and to, along X. */
  posts: [number, number][];
  wheels: [number, number];
  wheel: number;
  /** Height the sides start to lean in from, and by how much a metre. */
  belt: number;
  lean: number;
  colours: [string, string];
  lamps: { y: number; z: number; round: boolean };
  extra?: (car: THREE.Group, plan: Plan) => void;
};

const rubber = () => paint('tyre_rubber', '#1b1b1e', { rough: 0.92 });
const chrome = () => paint('chrome', '#dfe3e8', { rough: 0.16, metal: 1 });
const dark = () => paint('underbody', '#17171a', { rough: 0.9 });

function wheel(radius: number, width: number, rimColour: string): THREE.Group {
  const group = new THREE.Group();
  const half = width / 2;
  const profile = [
    [radius * 0.62, -half],
    [radius * 0.9, -half],
    [radius * 0.98, -half * 0.75],
    [radius, -half * 0.4],
    [radius, half * 0.4],
    [radius * 0.98, half * 0.75],
    [radius * 0.9, half],
    [radius * 0.62, half],
  ].map(([x = 0, y = 0]) => new THREE.Vector2(x, y));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), rubber());
  const rim = paint('wheel_rim', rimColour, { rough: 0.32, metal: 0.7 });
  const dish = tube(radius * 0.63, radius * 0.63, width * 0.7, rim, 40);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.035, 10, 48), chrome());
  lip.rotation.x = Math.PI / 2;
  lip.position.y = half * 0.92;
  const cap = ball(radius * 0.26, chrome(), [1, 0.42, 1]);
  cap.position.y = half * 0.72;
  group.add(tyre, dish, lip, cap);
  for (let hole = 0; hole < 8; hole++) {
    const angle = (hole / 8) * Math.PI * 2;
    const dot = tube(radius * 0.07, radius * 0.07, 0.01, dark(), 14);
    dot.position.set(Math.cos(angle) * radius * 0.43, width * 0.35 + 0.002, Math.sin(angle) * radius * 0.43);
    group.add(dot);
  }
  return group;
}

/** The lower body, cut around its wheels. Its first two corners are the bottom, back to front. */
function cutBody(corners: Corner[], wheels: [number, number], radius: number): THREE.Shape {
  const [first, bottom, ...others] = outline(corners, 0.1).curves;
  const points = first?.getPoints(10) ?? [];
  const low = points.at(-1)?.y ?? 0;
  const cut = radius * 1.17;
  const height = radius - low;
  for (const x of [...wheels].sort((one, two) => one - two)) {
    const start = Math.asin(height / cut);
    for (let step = 0; step <= 22; step++) {
      const angle = Math.PI + start - ((Math.PI + start * 2) * step) / 22;
      points.push(new THREE.Vector2(x + Math.cos(angle) * cut, radius + Math.sin(angle) * cut));
    }
  }
  if (bottom) points.push(...bottom.getPoints(1).slice(1));
  for (const curve of others) points.push(...curve.getPoints(10).slice(1));
  return new THREE.Shape(points.slice(0, -1));
}

function build(plan: Plan): THREE.Group {
  const { width, colours, wheels, wheel: radius } = plan;
  const car = new THREE.Group();
  const flake = (name: string, colour: string) =>
    paint(name, colour, {
      rough: 0.28,
      metal: 0.12,
      map: textureOf(`${name}_diffuse`, 256, 256, grain(colour, 5, seedOf(name)), 0.6),
    });
  const main = flake('body_paint', colours[0]);
  const second = flake('body_paint_2', colours[1]);
  const glass = paint('window_glass', '#18222b', { rough: 0.06, metal: 0.35 });

  car.add(lean(solid(cutBody(plan.body, wheels, radius), width, 0.07, main), plan.belt, plan.lean));
  car.add(lean(solid(outline(plan.glass, 0.08), width - 0.05, 0.05, glass), plan.belt, plan.lean));
  car.add(lean(solid(outline(plan.roof, 0.09), width, 0.07, second), plan.belt, plan.lean));

  // The posts are the window band again, cut between two planes and a little wider.
  const band = outline(plan.glass, 0.08).getPoints(10);
  const heights = (x: number) => {
    const crossings = band.flatMap((point, index) => {
      const next = band[(index + 1) % band.length] ?? point;
      if (point.x === next.x || (point.x - x) * (next.x - x) > 0) return [];
      return [point.y + ((next.y - point.y) * (x - point.x)) / (next.x - point.x)];
    });
    return [Math.min(...crossings), Math.max(...crossings)] as const;
  };
  for (const [from, to] of plan.posts) {
    const [low1, high1] = heights(from);
    const [low2, high2] = heights(to);
    if (![low1, high1, low2, high2].every(Number.isFinite)) continue;
    const post = new THREE.Shape([
      new THREE.Vector2(from, low1 - 0.04),
      new THREE.Vector2(to, low2 - 0.04),
      new THREE.Vector2(to, high2 + 0.03),
      new THREE.Vector2(from, high1 + 0.03),
    ]);
    car.add(lean(solid(post, width - 0.012, 0.012, second), plan.belt, plan.lean));
  }

  // Under it: the floor between the wheels.
  const xs = plan.body.map(([x]) => x);
  const [back, front] = [Math.min(...xs), Math.max(...xs)];
  const floor = box(front - back - 0.3, radius * 0.95, width - 0.5, dark(), 0.05);
  car.add(place(floor, (front + back) / 2, radius * 1.05, 0));
  for (const x of wheels) {
    const well = tube(radius * 1.1, radius * 1.1, width - 0.14, dark(), 30);
    car.add(place(well, x, radius * 1.02, 0, [Math.PI / 2, 0, 0]));
    for (const side of [1, -1]) {
      const one = wheel(radius, 0.21, '#e9e4da');
      car.add(place(one, x, radius, side * (width / 2 - 0.095), [(side * Math.PI) / 2, 0, 0]));
    }
  }

  // Lamps and plates, at the height the plan says.
  const bodyEnd = (y: number, way: 1 | -1) => {
    const points = outline(plan.body, 0.1).getPoints(10);
    const crossings = points.flatMap((point, index) => {
      const next = points[(index + 1) % points.length] ?? point;
      if (point.y === next.y || (point.y - y) * (next.y - y) > 0) return [];
      return [point.x + ((next.x - point.x) * (y - point.y)) / (next.y - point.y)];
    });
    return way > 0 ? Math.max(...crossings) : Math.min(...crossings);
  };
  const light = paint('headlight', '#fff6dc', { rough: 0.15, glow: 0.45 });
  const stop = paint('taillight', '#d3222a', { rough: 0.2, glow: 0.35 });
  const turn = paint('indicator', '#ff9d2e', { rough: 0.2, glow: 0.35 });
  const { y, z, round } = plan.lamps;
  for (const side of [1, -1]) {
    const nose = bodyEnd(y, 1);
    const tail = bodyEnd(y, -1);
    if (round) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 12, 40), chrome());
      car.add(place(ring, nose + 0.004, y, side * z, [0, Math.PI / 2, 0]));
      car.add(place(ball(0.108, light, [0.42, 1, 1]), nose - 0.004, y, side * z));
    } else {
      car.add(place(box(0.06, 0.085, 0.36, light, 0.025), nose - 0.016, y, side * z));
    }
    car.add(place(box(0.05, 0.05, 0.14, turn, 0.018), nose + (round ? -0.012 : -0.014), y - 0.17, side * z));
    car.add(place(box(0.05, round ? 0.2 : 0.08, round ? 0.1 : 0.38, stop, 0.02), tail + 0.012, y, side * z));
  }
  const plate = paint('number_plate', '#ffffff', {
    rough: 0.5,
    map: textureOf('number_plate_diffuse', 256, 128, (context, w, h) => {
      context.fillStyle = '#f4f1ea';
      context.fillRect(0, 0, w, h);
      context.strokeStyle = '#1b0f26';
      context.lineWidth = 6;
      context.strokeRect(7, 7, w - 14, h - 14);
      context.fillStyle = '#1b0f26';
      context.font = '600 66px Rubik, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('PLNK 26', w / 2, h / 2 + 4);
    }),
  });
  const low = radius + 0.1;
  for (const way of [1, -1] as const) {
    const bumper = box(0.12, 0.13, width * 0.98, chrome(), 0.055);
    car.add(place(bumper, bodyEnd(low, way) + way * 0.035, low - 0.04, 0));
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), plate);
    car.add(place(tag, bodyEnd(low + 0.1, way) + way * 0.012, low + 0.1, 0, [0, (way * Math.PI) / 2, 0]));
  }
  plan.extra?.(car, plan);

  // The app looks at vehicles with their front towards +Z.
  car.rotation.y = -Math.PI / 2;
  const turned = new THREE.Group();
  turned.add(car);
  return turned;
}

function board(colour: string, stripe: string, length = 2.1): THREE.Group {
  const shape = new THREE.Shape();
  const half = length / 2;
  shape.moveTo(-half, 0);
  shape.bezierCurveTo(-half * 0.95, 0.2, -half * 0.45, 0.27, 0, 0.27);
  shape.bezierCurveTo(half * 0.5, 0.27, half * 0.85, 0.16, half, 0);
  shape.bezierCurveTo(half * 0.85, -0.16, half * 0.5, -0.27, 0, -0.27);
  shape.bezierCurveTo(-half * 0.45, -0.27, -half * 0.95, -0.2, -half, 0);
  const deck = solid(shape, 0.07, 0.03, paint('surfboard', colour, { rough: 0.25 }));
  const line = box(length * 0.97, 0.05, 0.006, paint('surfboard_stripe', stripe, { rough: 0.3 }), 0.002);
  line.position.z = 0.034;
  const band = box(0.16, 0.5, 0.006, paint('surfboard_band', stripe, { rough: 0.3 }), 0.002);
  band.position.set(half * 0.32, 0, 0.033);
  const group = new THREE.Group();
  group.add(deck, line, band);
  return group;
}

export function surfboard(colour = '#ff8a5c', stripe = '#fff4df'): THREE.Group {
  const group = new THREE.Group();
  group.add(place(board(colour, stripe), 0, 1.05, 0, [0, 0, Math.PI / 2]));
  return group;
}

/** Lines of doors, as thin dark strips a hair proud of the sides. */
function seams(car: THREE.Group, width: number, lines: [number, number, number][]) {
  const gap = paint('door_gap', '#101014', { rough: 1 });
  for (const [x, low, high] of lines) {
    car.add(place(box(0.011, high - low, width + 0.005, gap, 0.002), x, (low + high) / 2, 0));
  }
}

function handles(car: THREE.Group, width: number, at: [number, number][]) {
  for (const [x, y] of at) {
    for (const side of [1, -1]) {
      car.add(place(box(0.15, 0.028, 0.03, chrome(), 0.012), x, y, side * (width / 2 + 0.013)));
    }
  }
}

function mirrors(car: THREE.Group, x: number, y: number, z: number, colour: THREE.Material) {
  for (const side of [1, -1]) {
    car.add(place(box(0.08, 0.17, 0.13, colour, 0.035), x, y, side * (z + 0.1)));
    car.add(place(box(0.03, 0.03, 0.1, dark(), 0.01), x, y - 0.03, side * (z + 0.02)));
  }
}

const van = (main: string, second: string, boards: boolean): Plan => ({
  width: 1.82,
  body: [
    [-2.18, 0.34, 0.14],
    [2.14, 0.34, 0.16],
    [2.24, 0.78, 0.16],
    [2.12, 1.2, 0.06],
    [-2.16, 1.2, 0.06],
    [-2.22, 0.8, 0.14],
  ],
  glass: [
    [2.1, 1.16, 0.02],
    [1.79, 1.76, 0.1],
    [-2.04, 1.76, 0.1],
    [-2.13, 1.16, 0.02],
  ],
  roof: [
    [1.84, 1.69, 0.04],
    [1.62, 1.92, 0.16],
    [-1.88, 1.94, 0.18],
    [-2.08, 1.69, 0.04],
  ],
  posts: [
    [1.36, 1.46],
    [0.45, 0.57],
    [-0.42, -0.3],
    [-1.3, -1.18],
    [-2.12, -1.94],
  ],
  wheels: [1.36, -1.33],
  wheel: 0.335,
  belt: 1.14,
  lean: 0.14,
  colours: [main, second],
  lamps: { y: 0.83, z: 0.63, round: true },
  extra(car, { width }) {
    seams(car, width, [
      [0.5, 0.44, 1.18],
      [1.4, 0.7, 1.18],
      [-0.36, 0.44, 1.18],
    ]);
    handles(car, width, [
      [0.64, 1.02],
      [-0.22, 1.02],
    ]);
    const white = paint('trim_stripe', second, { rough: 0.3 });
    car.add(place(box(4.31, 0.055, width + 0.008, white, 0.02), 0, 1.115, 0));
    // The face: a band of the second colour with a badge.
    car.add(place(box(0.03, 0.26, 0.74, white, 0.012), 2.225, 0.84, 0));
    const badge = tube(0.115, 0.115, 0.02, chrome(), 36);
    car.add(place(badge, 2.246, 0.86, 0, [0, 0, Math.PI / 2]));
    car.add(
      place(box(0.02, 0.1, 0.1, paint('badge', main, { rough: 0.3 }), 0.02), 2.253, 0.86, 0, [Math.PI / 4, 0, 0]),
    );
    mirrors(car, 1.6, 1.32, width / 2 - 0.02, chrome());
    // Wipers.
    for (const z of [0.35, -0.35]) {
      car.add(place(box(0.012, 0.34, 0.018, dark(), 0.004), 2.045, 1.3, z, [0.6, 0, 0.48]));
    }
    // The rack, and what is on it.
    const rail = paint('roof_rack', '#8d6b45', { rough: 0.7 });
    for (const z of [0.6, -0.6]) car.add(place(box(2.9, 0.04, 0.06, rail, 0.015), -0.15, 2.04, z));
    for (const x of [1.1, 0.3, -0.5, -1.3]) {
      car.add(place(box(0.06, 0.04, 1.34, rail, 0.015), x, 2.03, 0));
      for (const z of [0.6, -0.6]) car.add(place(box(0.035, 0.11, 0.035, chrome(), 0.01), x, 1.97, z));
    }
    if (!boards) return;
    const flat: [number, number, number] = [Math.PI / 2, 0, 0];
    car.add(place(board('#ff8a5c', '#fff4df', 2.45), 0, 2.1, 0.33, flat));
    car.add(place(board('#fff1d0', '#2a9d8f', 2.3), -0.1, 2.1, -0.31, flat));
    car.add(place(board('#c9b3ff', '#fff4df', 2.05), 0.1, 2.19, 0.02, flat));
  },
});

const pickup = (main: string, second: string): Plan => ({
  width: 1.92,
  body: [
    [-2.55, 0.48, 0.08],
    [2.5, 0.48, 0.1],
    [2.56, 0.95, 0.14],
    [2.42, 1.17, 0.14],
    [0.98, 1.24, 0.08],
    [-2.56, 1.22, 0.06],
    [-2.6, 0.8, 0.1],
  ],
  glass: [
    [1.16, 1.2, 0.02],
    [0.5, 1.75, 0.1],
    [-0.72, 1.77, 0.1],
    [-0.86, 1.2, 0.02],
  ],
  roof: [
    [0.6, 1.68, 0.04],
    [0.36, 1.86, 0.14],
    [-0.6, 1.88, 0.14],
    [-0.82, 1.68, 0.04],
  ],
  posts: [
    [0.14, 0.24],
    [-0.86, -0.64],
    [0.86, 0.94],
  ],
  wheels: [1.62, -1.62],
  wheel: 0.41,
  belt: 1.2,
  lean: 0.2,
  colours: [main, second],
  lamps: { y: 0.98, z: 0.73, round: false },
  extra(car, { width }) {
    seams(car, width, [
      [0.98, 0.6, 1.22],
      [-0.84, 0.56, 1.22],
    ]);
    handles(car, width, [[-0.62, 1.08]]);
    car.add(place(box(1.5, 0.04, width - 0.34, dark(), 0.01), -1.72, 1.222, 0));
    car.add(place(box(0.03, 0.2, 0.86, dark(), 0.01), 2.54, 0.94, 0));
    for (const y of [0.88, 0.94, 1]) car.add(place(box(0.035, 0.018, 0.86, chrome(), 0.006), 2.55, y, 0));
    mirrors(car, 0.86, 1.34, width / 2 - 0.04, paint('mirror', main, { rough: 0.3 }));
    const bars = chrome();
    for (const side of [1, -1]) car.add(place(box(0.05, 0.62, 0.05, bars, 0.02), -1.02, 1.5, side * 0.78));
    car.add(place(box(0.05, 0.05, 1.6, bars, 0.02), -1.02, 1.82, 0));
    const lamp = paint('roof_lamp', '#fff6dc', { rough: 0.15, glow: 0.3 });
    for (const z of [-0.48, -0.16, 0.16, 0.48]) car.add(place(ball(0.085, lamp, [0.5, 1, 1]), -0.96, 1.9, z));
  },
});

const coupe = (main: string, second: string): Plan => ({
  width: 1.9,
  body: [
    [-2.16, 0.26, 0.1],
    [2.2, 0.22, 0.1],
    [2.32, 0.46, 0.12],
    [2.06, 0.68, 0.24],
    [0.98, 0.82, 0.3],
    [-1.4, 0.9, 0.3],
    [-2.22, 0.88, 0.1],
    [-2.28, 0.56, 0.12],
  ],
  glass: [
    [1.1, 0.78, 0.02],
    [0.24, 1.15, 0.2],
    [-0.72, 1.16, 0.2],
    [-1.72, 0.86, 0.02],
  ],
  roof: [
    [0.3, 1.1, 0.06],
    [0.04, 1.21, 0.2],
    [-0.62, 1.2, 0.2],
    [-1.1, 1.06, 0.06],
  ],
  posts: [
    [-0.46, -0.3],
    [-1.62, -1.16],
    [0.72, 0.8],
  ],
  wheels: [1.4, -1.36],
  wheel: 0.335,
  belt: 0.78,
  lean: 0.42,
  colours: [main, second],
  lamps: { y: 0.6, z: 0.7, round: false },
  extra(car, { width }) {
    seams(car, width, [
      [0.82, 0.34, 0.8],
      [-0.5, 0.34, 0.86],
    ]);
    handles(car, width, [[-0.3, 0.76]]);
    mirrors(car, 0.66, 0.94, width / 2 - 0.1, paint('mirror', main, { rough: 0.3 }));
    for (const side of [1, -1])
      car.add(place(box(0.34, 0.12, 0.03, dark(), 0.012), -0.82, 0.62, side * (width / 2 - 0.004)));
    car.add(place(box(0.3, 0.03, 1.62, paint('wing', second, { rough: 0.3 }), 0.014), -2.06, 1.06, 0));
    for (const z of [0.55, -0.55]) car.add(place(box(0.14, 0.18, 0.03, dark(), 0.01), -2.04, 0.97, z));
    car.add(place(box(0.04, 0.1, 1.1, dark(), 0.02), 2.27, 0.36, 0));
  },
});

const wagon = (main: string, second: string): Plan => ({
  width: 1.9,
  body: [
    [-2.28, 0.42, 0.1],
    [2.22, 0.42, 0.1],
    [2.3, 0.84, 0.14],
    [2.16, 1.06, 0.14],
    [1.02, 1.13, 0.1],
    [-2.28, 1.14, 0.06],
    [-2.34, 0.76, 0.12],
  ],
  glass: [
    [1.2, 1.1, 0.02],
    [0.6, 1.64, 0.12],
    [-2.0, 1.68, 0.1],
    [-2.26, 1.1, 0.02],
  ],
  roof: [
    [0.68, 1.58, 0.04],
    [0.42, 1.76, 0.16],
    [-1.92, 1.79, 0.14],
    [-2.12, 1.58, 0.04],
  ],
  posts: [
    [0.06, 0.16],
    [-0.94, -0.84],
    [-2.26, -1.92],
  ],
  wheels: [1.42, -1.42],
  wheel: 0.37,
  belt: 1.1,
  lean: 0.2,
  colours: [main, second],
  lamps: { y: 0.86, z: 0.72, round: false },
  extra(car, { width }) {
    seams(car, width, [
      [1.0, 0.5, 1.1],
      [0.1, 0.5, 1.12],
      [-0.9, 0.6, 1.12],
    ]);
    handles(car, width, [
      [0.28, 1.0],
      [-0.72, 1.0],
    ]);
    mirrors(car, 0.92, 1.24, width / 2 - 0.04, paint('mirror', main, { rough: 0.3 }));
    car.add(place(box(0.03, 0.16, 0.9, dark(), 0.01), 2.28, 0.84, 0));
    for (const z of [0.66, -0.66]) car.add(place(box(1.9, 0.035, 0.035, chrome(), 0.012), -0.85, 1.83, z));
  },
});

/** A small open boat. */
function boat(main: string, second: string): THREE.Group {
  const group = new THREE.Group();
  const hull = new THREE.Shape();
  hull.moveTo(-2.9, -1.05);
  hull.lineTo(0.8, -1.05);
  hull.quadraticCurveTo(2.6, -0.9, 3.3, 0);
  hull.quadraticCurveTo(2.6, 0.9, 0.8, 1.05);
  hull.lineTo(-2.9, 1.05);
  hull.closePath();
  const side = solid(hull, 0.9, 0.08, paint('hull_paint', main, { rough: 0.25 }));
  // Narrower towards the keel.
  const position = side.geometry.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    const down = (0.45 - position.getZ(index)) / 0.9;
    position.setY(index, position.getY(index) * (1 - down * 0.55));
    position.setX(index, position.getX(index) - Math.max(position.getX(index), 0) * down * 0.18);
  }
  side.geometry.computeVertexNormals();
  side.rotation.x = -Math.PI / 2;
  side.position.y = 0.45;
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(hull, 24), paint('deck', second, { rough: 0.6 }));
  deck.scale.setScalar(0.94);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.91;
  const glass = paint('window_glass', '#1b2a33', { rough: 0.08, metal: 0.3 });
  group.add(side, deck);
  group.add(place(box(0.9, 0.55, 1.2, paint('console', main, { rough: 0.3 }), 0.12), 0.1, 1.1, 0));
  group.add(place(box(0.05, 0.42, 1.24, glass, 0.02), 0.46, 1.52, 0, [0, 0, 0.35]));
  group.add(place(box(1.5, 0.05, 1.7, paint('canopy', second, { rough: 0.7 }), 0.02), -0.3, 2.3, 0));
  for (const x of [0.3, -0.95]) {
    for (const z of [0.7, -0.7]) group.add(place(tube(0.02, 0.02, 1.45, chrome(), 10), x, 1.58, z));
  }
  const seat = paint('seat', '#f2e6cf', { rough: 0.8 });
  group.add(
    place(box(0.55, 0.28, 1.2, seat, 0.08), -0.85, 1.03, 0),
    place(box(0.5, 0.26, 1.7, seat, 0.08), -2.3, 1.02, 0),
  );
  for (const z of [0.42, -0.42]) {
    group.add(
      place(box(0.42, 0.62, 0.34, dark(), 0.1), -3.08, 1.12, z),
      place(box(0.14, 0.8, 0.12, dark(), 0.04), -3.12, 0.5, z),
    );
  }
  const turned = new THREE.Group();
  group.rotation.y = -Math.PI / 2;
  turned.add(group);
  return turned;
}

/** A little scooter. */
function scooter(main: string, second: string): THREE.Group {
  const group = new THREE.Group();
  const coat = paint('body_paint', main, { rough: 0.28 });
  const seat = paint('seat', second, { rough: 0.7 });
  for (const x of [0.62, -0.6]) group.add(place(wheel(0.24, 0.12, '#e9e4da'), x, 0.24, 0, [Math.PI / 2, 0, 0]));
  group.add(place(ball(0.36, coat, [1.15, 0.8, 0.5]), -0.5, 0.52, 0));
  group.add(place(box(0.62, 0.06, 0.34, coat, 0.03), 0.06, 0.32, 0));
  group.add(place(box(0.07, 0.78, 0.36, coat, 0.03), 0.44, 0.62, 0, [0, 0, 0.24]));
  group.add(place(ball(0.2, coat, [1.5, 0.7, 0.55]), 0.64, 0.44, 0));
  group.add(place(box(0.74, 0.12, 0.28, seat, 0.055), -0.42, 0.82, 0));
  group.add(place(tube(0.022, 0.022, 0.62, chrome(), 12), 0.36, 1.05, 0, [Math.PI / 2, 0, 0]));
  group.add(place(ball(0.085, paint('headlight', '#fff6dc', { glow: 0.5, rough: 0.2 }), [0.6, 1, 1]), 0.46, 0.96, 0));
  for (const z of [0.2, -0.2]) group.add(place(ball(0.06, chrome(), [0.3, 1, 1]), 0.3, 1.2, z * 1.3));
  const turned = new THREE.Group();
  group.rotation.y = -Math.PI / 2;
  turned.add(group);
  return turned;
}

const bodies: Record<string, (main: string, second: string) => THREE.Group> = {
  van: (main, second) => build(van(main, second, false)),
  surfvan: (main, second) => build(van(main, second, true)),
  pickup: (main, second) => build(pickup(main, second)),
  coupe: (main, second) => build(coupe(main, second)),
  wagon: (main, second) => build(wagon(main, second)),
  boat,
  scooter,
};

export function vehicle(body: string, main: string, second: string): THREE.Group {
  return (bodies[body] ?? bodies['wagon'] ?? boat)(main, second);
}
