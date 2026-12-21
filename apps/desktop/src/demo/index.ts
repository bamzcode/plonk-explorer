/* oxlint-disable no-nested-ternary -- tables of sample shapes read best as choices on one line */
// The app on sample data, in a browser and without the game: `pnpm dev:web`, then http://localhost:1420/?demo.
// It answers every call the Rust side would. Only development builds can reach it, and nothing in it is from the game.
import { emit } from '@tauri-apps/api/event';
import { mockIPC } from '@tauri-apps/api/mocks';
import * as THREE from 'three';

import type { Entry } from '../lib/fs';
import { formatHash, joaat } from '../lib/hash';
import type { Finish } from '../lib/outfitState';
import { currentTheme, restoreTheme } from '../lib/theme';
import { paintWindow } from '../lib/window';
import {
  banks,
  cars,
  characters,
  clothes,
  effects,
  extras,
  hairColours,
  hairStyles,
  interiors,
  outfitsOf,
  paints,
  palettes,
  people,
  scenes,
  colourSettings,
  settings,
  sound,
  vehicles,
  words,
  wornAt,
  wornOf,
} from './data';
import { counts, entryNamed, inside, listing, overview, ROOT, rowAt, search, texts } from './game';
import { type Build, clipOf, type Hairdo, moves, person, type Wear } from './people';
import { facade, prop } from './props';
import {
  ball,
  bar,
  box,
  canvasOf,
  type Draw,
  grain,
  keep,
  paint,
  place,
  seeded,
  seedOf,
  urlOf,
  writeGlb,
} from './shapes';
import {
  BOUNDS,
  groundImage,
  lightsBuffer,
  pointsBuffer,
  roadsBuffer,
  town,
  worldModelsBuffer,
  worldTexturesBuffer,
  worldTreeBuffer,
} from './town';
import { vehicle } from './vehicles';

import './demo.css';

const EXPORTS = 'D:\\Games\\Exports';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const carOf = (name: string) => cars[name.replace(/_hi$/, '')];
const objectOf = (name: string): THREE.Object3D => {
  const car = carOf(name);
  return car ? vehicle(car[0], car[3], car[4]) : prop(name);
};
const modelPath = (name: string) => writeGlb(`/cache/${name}.glb`, () => objectOf(name));

function flamingo(): THREE.Object3D {
  const pink = paint('feathers', '#f59a9a', { rough: 0.8 });
  const leg = paint('leg', '#e0847f', { rough: 0.7 });
  const group = new THREE.Group();
  group.add(place(ball(0.2, pink, [0.8, 0.85, 1.4]), 0, 0.85, 0));
  const neck = new THREE.CatmullRomCurve3(
    [
      [0, 0.92, 0.2],
      [0, 1.12, 0.34],
      [0, 1.3, 0.22],
      [0, 1.46, 0.2],
      [0, 1.5, 0.3],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 40, 0.036, 14), pink));
  group.add(place(ball(0.058, pink, [0.85, 0.9, 1.2]), 0, 1.5, 0.32));
  group.add(bar([0, 1.49, 0.37], [0, 1.43, 0.46], 0.026, paint('beak', '#2b2833', { rough: 0.4 }), 0.008));
  for (const x of [-0.07, 0.07]) {
    group.add(bar([x, 0.72, 0], [x, 0.36, -0.03], 0.013, leg), bar([x, 0.36, -0.03], [x, 0.02, 0.02], 0.011, leg));
    group.add(place(box(0.09, 0.012, 0.11, leg, 0.005), x, 0.012, 0.04));
  }
  return group;
}

type Dress = {
  name: string;
  pieces: { offset: number; finish?: Finish }[];
  hair: Hairdo[];
  body?: [string, number][];
  clip?: string | null;
  bones?: boolean;
};

/** Someone in the clothes asked for, kept by what they wear. */
function dressed({ name, pieces, hair, body = [], clip = null, bones = false }: Dress): Promise<string> {
  const who = people[name];
  const sum = body.reduce(
    (all, [control, value]) => all + (control.startsWith('gcweight') ? value * 0.045 : value * 0.02),
    who?.weight ?? 0,
  );
  const id = seedOf(JSON.stringify([name, pieces, hair, sum, clip, bones]));
  return writeGlb(`/cache/${name}_${id.toString(16)}.glb`, () => {
    if (!who) return flamingo();
    const wear = pieces.flatMap(({ offset, finish }): Wear[] => {
      const found = wornAt(offset)?.wear;
      if (!found) return [];
      const tint = finish?.tint;
      const rows = palettes.find(({ hash }) => hash === tint?.palette)?.rows;
      const colour = rows?.[tint?.rows[0] ?? 0] ?? found.colour;
      const second = rows?.[tint?.rows[1] ?? 0];
      return ['second' in found ? { ...found, colour, second: second ?? found.second } : { ...found, colour }];
    });
    const scene = bones
      ? person({ build: who.build, skin: who.skin, wear: [], hair: [] })
      : person({ ...who, wear, hair, weight: sum });
    return { scene, animations: clip ? [clipOf(clip, who.build)] : [] };
  });
}

/**
 * A physics skeleton as the game stores some: the bones, and a flat 32-triangle square without a texture in place of
 * a body.
 */
const skeletonWithStandIn = (name: string) =>
  writeGlb(`/cache/${name}.glb`, () => {
    const whole = person({ build: 'woman', skin: '#b9794f', wear: [], hair: [] });
    const skinned = whole.children.find((child): child is THREE.SkinnedMesh => child instanceof THREE.SkinnedMesh);
    for (const child of whole.children.slice()) if (child instanceof THREE.Mesh) whole.remove(child);
    if (!skinned) return whole;
    const square = new THREE.PlaneGeometry(4, 4, 4, 4).rotateX(-Math.PI / 2);
    const count = square.getAttribute('position').count;
    square.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array<number>(count * 4).fill(0), 4));
    square.setAttribute(
      'skinWeight',
      new THREE.Float32BufferAttribute(
        Array.from({ length: count * 4 }, (_, index) => (index % 4 === 0 ? 1 : 0)),
        4,
      ),
    );
    const stand = new THREE.SkinnedMesh(square, new THREE.MeshStandardMaterial({ color: 0xffffff }));
    stand.name = 'placeholder';
    whole.add(stand);
    stand.bind(skinned.skeleton, new THREE.Matrix4());
    return whole;
  });

/** What a piece of clothing is shown on: nobody. */
const garment = (name: string) => {
  const found = wornOf(name);
  const build: Build = name.includes('_mr1_') ? 'man' : 'woman';
  return writeGlb(`/cache/${name}.glb`, () => {
    const whole = person({ build, skin: '#b9794f', wear: found ? [found.wear] : [], hair: [] });
    for (const child of whole.children.slice())
      if (child instanceof THREE.Mesh && child.name === 'body') whole.remove(child);
    return whole;
  });
};

/** Several models placed together, as the backend writes them. */
async function assembly(
  path: string,
  parts: [name: string, x: number, y: number, z: number, turn?: number, glb?: string][],
): Promise<string> {
  const models = await Promise.all(
    parts.map(async ([name, x, y, z, turn = 0, glb]) => ({
      name,
      glb: glb ?? (await modelPath(name)),
      matrix: new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z).toArray(),
    })),
  );
  return keep(path, JSON.stringify({ models }), 'application/json');
}

const weaponList = [
  ['w_ar_coral_01', 'ar', 'Assault rifle', 'coral'],
  ['w_ar_mesa_01', 'ar', 'Assault rifle', 'mesa'],
  ['w_sg_drift_01', 'sg', 'Shotgun', 'drift'],
  ['w_sm_gull_01', 'sm', 'Submachine gun', 'gull'],
  ['w_sr_reef_01', 'sr', 'Sniper rifle', 'reef'],
].map(([name = '', code = '', className = '', make = '']) => ({
  name,
  class: code,
  className,
  make,
  archive: 'data.rpf',
  model: `${name}_hi`,
  parts: 9,
  slots: 5,
}));

const weaponParts = [
  ['barrel', 'barrel_short', 'Short barrel'],
  ['barrel', 'barrel_long', 'Long barrel'],
  ['stock', 'stock_folding', 'Folding stock'],
  ['stock', 'stock_wood', 'Wooden stock'],
  ['magazine', 'mag_std', 'Standard magazine'],
  ['magazine', 'mag_ext', 'Extended magazine'],
  ['sight', 'sight_dot', 'Dot sight'],
  ['guard', 'guard_poly', 'Plain handguard'],
  ['guard', 'guard_wood', 'Wooden handguard'],
].map(([group = '', name = '', label = ''], index) => ({
  offset: 0x100 + index * 0x10,
  name: `wp_${name}`,
  group,
  label,
  default: [0, 2, 4, 6, 7].includes(index),
}));

const mounts: Record<string, [number, number, number]> = {
  barrel: [0, 0.012, 0.15],
  stock: [0, 0.008, -0.15],
  magazine: [0, -0.034, 0.05],
  sight: [0, 0.048, 0.01],
  guard: [0, 0.004, 0.15],
};

const brick: Draw = (context, w, h) => {
  grain('#e9c9a8', 12, 3)(context, w, h);
  context.fillStyle = 'rgba(90,50,30,0.25)';
  for (let row = 0; row < 16; row++) {
    context.fillRect(0, (row / 16) * h, w, 3);
    for (let column = 0; column < 8; column++)
      context.fillRect(((column + (row % 2) / 2) / 8) * w, (row / 16) * h, 3, h / 16);
  }
};

/** The pictures a set of textures holds: name, width, height and how each is drawn. */
function picturesOf(name: string): [string, number, number, Draw][] {
  const random = seeded(seedOf(name));
  if (/building|shop|motel|stucco/.test(name)) {
    const walls = [
      ['#ffc9b5', '#fff6e8'],
      ['#a9dcd5', '#ffffff'],
      ['#f7e3a8', '#ffffff'],
      ['#d9c8f2', '#fffaf0'],
    ];
    return [
      ...walls.map(([wall = '', trim = ''], index): [string, number, number, Draw] => [
        `${name}_facade_0${index + 1}`,
        1024,
        1024,
        (context, w, h) => context.drawImage(facade(wall, trim, 4, 5, index + 3), 0, 0, w, h),
      ]),
      [`${name}_brick`, 512, 512, brick],
    ];
  }
  const sheet: Draw = (context, w, h) => {
    const tones = ['#46b5ae', '#fff3dc', '#ff8a6b', '#ffc247', '#34506b', '#e9dcc3', '#8d6b45', '#7fb7d4'];
    grain('#d8cbb4', 10, 2)(context, w, h);
    for (let cell = 0; cell < 16; cell++) {
      const [x, y] = [((cell % 4) / 4) * w, (Math.floor(cell / 4) / 4) * h];
      context.fillStyle = tones[Math.floor(random() * tones.length)] ?? '#fff';
      context.beginPath();
      context.roundRect(x + w * 0.012, y + h * 0.012, w / 4 - w * 0.024, h / 4 - h * 0.024, w * 0.02);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.22)';
      context.fillRect(x + w * 0.02, y + h * 0.02, w / 4 - w * 0.04, h * 0.02);
    }
  };
  const normal: Draw = (context, w, h) => {
    context.fillStyle = '#8080ff';
    context.fillRect(0, 0, w, h);
    for (let line = 0; line < 40; line++) {
      context.fillStyle = line % 2 ? 'rgba(160,128,255,0.35)' : 'rgba(96,128,255,0.35)';
      context.fillRect(0, (line / 40) * h, w, h / 90);
    }
  };
  return [
    [`${name}_diffuse`, 1024, 1024, /sand/.test(name) ? grain('#ecd6a6', 26, 8) : sheet],
    [`${name}_normal`, 1024, 1024, normal],
    [`${name}_detail`, 512, 512, grain('#9c958a', 60, 12)],
  ];
}

async function pictureOf(name: string, index: number, mip: number): Promise<ArrayBuffer> {
  const [, width, height, draw] = picturesOf(name)[index] ?? ['', 64, 64, grain('#888', 8)];
  const whole = canvasOf(width, height, draw);
  const small =
    mip > 0 ? canvasOf(width >> mip, height >> mip, (context, w, h) => context.drawImage(whole, 0, 0, w, h)) : whole;
  const blob = await new Promise<Blob | null>((done) => small.toBlob(done, 'image/png'));
  return blob ? blob.arrayBuffer() : new ArrayBuffer(0);
}

function listText(name: string): string {
  const random = seeded(seedOf(name));
  const rows = vehicles
    .slice(0, 8)
    .map(
      ({ model, mass, maxSpeed, gears }) =>
        `    - name: ${model}\n      mass: ${mass}\n      top_speed: ${maxSpeed}\n      gears: ${gears}\n      grip: ${(1.8 + random()).toFixed(3)}\n`,
    );
  return `${name}:\n  version: 14\n  entries:\n${rows.join('')}`;
}

const numberOf = (value: unknown) => (typeof value === 'number' ? value : 0);
/** Music and the sea are in stereo; talking and effects in mono. */
const channelsOf = (sound: string) => (/song|bed|jingle|waves|crickets/.test(sound) ? 2 : 1);

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

const textAt = (path: string) => texts[path.slice(ROOT.length + 1).replaceAll('\\', '/')];

function bytesOf(path: string): Uint8Array {
  const text = textAt(path);
  if (text !== undefined) return new TextEncoder().encode(text);
  const random = seeded(seedOf(path));
  const bytes = Uint8Array.from({ length: 65536 }, () => (random() < 0.35 ? 0 : Math.floor(random() * 256)));
  bytes.set(new TextEncoder().encode(`RSC8....${rowAt(path)?.name ?? ''}`));
  return bytes;
}

type Args = Record<string, unknown>;
let saved = new Map<string, string>();
/** Where an edit goes from the mods folder. */
const modOf = (path: unknown, name: unknown) => {
  const [file = '', offset] = textOf(path)
    .slice(ROOT.length + 1)
    .replaceAll('\\', '/')
    .split('#');
  return offset === undefined ? file : `${file}/${textOf(name)}`;
};
const cancelled = { index: false };

const answers: Record<string, (args: Args) => unknown> = {
  // `?demo&slow=4000` takes that long to open the game, to see the loading screen wait.
  async list_dir({ path }) {
    const slow = Number(new URLSearchParams(location.search).get('slow') ?? 0);
    if (slow) await wait(slow);
    return listing(textOf(path));
  },
  async open_archive({ path }) {
    await wait(120);
    return listing(textOf(path));
  },
  index_status: () =>
    new URLSearchParams(location.search).has('fresh') ? { ...counts, archives: 0, resources: 0, named: 0 } : counts,
  async index_game() {
    cancelled.index = false;
    const archives = listing(ROOT).entries.filter(({ kind }) => kind === 'archive');
    for (const [position, { name }] of archives.entries()) {
      for (let done = 0; done <= 10 && !cancelled.index; done++) {
        await emit('index-progress', {
          archive: name,
          position: position + 1,
          count: archives.length,
          phase: 'carving',
          done: done * 10,
          total: 100,
        });
        await wait(60);
      }
    }
    return { archives: counts.archives, indexed: counts.archives, unchanged: 0, failed: [], stopped: cancelled.index };
  },
  stop_index() {
    cancelled.index = true;
  },
  async search_index({ query }) {
    await wait(30);
    const entries = search(textOf(query));
    return { entries: entries.slice(0, 500), truncated: entries.length > 500 };
  },
  resource_info({ path }) {
    const row = rowAt(textOf(path));
    if (!row) throw new Error('nothing at this offset');
    const pictured = /Texture|Picture/.test(row.type) || row.type === 'Fragment';
    return {
      offset: row.offset,
      compressedSize: Math.round(row.size * 0.43),
      size: row.size,
      kind: 'RSC8',
      subType: row.type,
      extension: /XML/.test(row.type) ? 'xml' : row.type === 'Text' ? 'txt' : 'bin',
      name: row.name.startsWith('0x') ? null : row.name,
      resourceType: row.type,
      typeName: row.type,
      streams: 1 + (row.size >> 23),
      textures: pictured
        ? picturesOf(row.name)
            .slice(0, row.type === 'DDS Texture' ? 1 : 5)
            .map(([name, width, height], index) => ({
              index,
              name,
              width,
              height,
              mips: Math.log2(width) + 1,
              readableMips: 6,
              format: index === 1 ? 'BC5_UNORM' : 'BC7_UNORM_SRGB',
            }))
        : [],
    };
  },
  texture_preview: ({ path, texture, mip }) =>
    pictureOf(rowAt(textOf(path))?.name ?? '', numberOf(texture), numberOf(mip)),
  resource_image: ({ path }) => pictureOf(rowAt(textOf(path))?.name ?? '', 0, 0),
  resource_text_preview: ({ path }) => {
    const row = rowAt(textOf(path));
    if (row?.name === 'vehicle_colours') return { text: colourSettings, truncated: false };
    return {
      text: /^weather|timecycle/.test(row?.name ?? '')
        ? settings
        : settings.replace('CLEAR_COAST', (row?.name ?? '').toUpperCase()),
      truncated: false,
    };
  },
  metadata_preview: ({ path }) => ({ text: listText(rowAt(textOf(path))?.name ?? ''), truncated: false }),
  file_preview({ path }) {
    const text = textAt(textOf(path));
    return text === undefined ? { kind: 'binary' } : { kind: 'text', text, truncated: false };
  },
  bytes_size: ({ path }) => bytesOf(textOf(path)).length,
  bytes_read: ({ path, offset, length }) =>
    bytesOf(textOf(path)).slice(numberOf(offset), numberOf(offset) + numberOf(length)).buffer,
  bytes_find: () => null,
  hash_names({ hash }) {
    const wanted = typeof hash === 'number' ? hash : Number.parseInt(textOf(hash), 16);
    return search('')
      .filter(({ name }) => joaat(name) === wanted)
      .map(({ name, location }) => ({ name, source: location ?? '' }));
  },
  movie_info({ path }) {
    const row = rowAt(textOf(path));
    return {
      offset: row?.offset ?? 0,
      size: row?.size ?? 0,
      signature: 'KB2n',
      width: 1920,
      height: 1080,
      frames: 1440,
      fps: 30,
      seconds: 48,
      keyframes: 48,
      audio: [{ id: 0, sampleRate: 48000, stereo: true }],
      intact: true,
    };
  },
  model_preview({ path }) {
    const { name = 'crate' } =
      rowAt(textOf(path)) ?? wornAt(Number.parseInt(textOf(path).split('#')[1] ?? '', 16)) ?? {};
    if (name.endsWith('_skeleton')) return skeletonWithStandIn(name);
    return wornOf(name) ? garment(name) : modelPath(name);
  },
  model_clip: ({ clip }) => dressed({ name: 'mara', pieces: [], hair: [], clip: textOf(clip) || 'idle', bones: true }),
  linked_part_list({ path }) {
    const name = rowAt(textOf(path))?.name ?? '';
    const who = Object.keys(people).find((person) => name.startsWith(`${person}_`));
    if (!who) return null;
    const sex = people[who]?.build === 'man' ? 'mr1' : 'fr1';
    const worn = outfitsOf(who)[0]?.pieces.map(({ offset }) => offset) ?? [];
    return {
      character: who,
      own: null,
      parts: clothes
        .filter(({ fit }) => fit === sex)
        .map(({ offset, name: part, slot, label }) => ({
          offset,
          name: part,
          group: slot,
          label: `${label} ${part.slice(-3)}`,
          default: worn.includes(offset),
        })),
    };
  },
  model_materials: () => [],
  object_preview: () => null,

  async vehicle_list() {
    await wait(150);
    return { vehicles, vehiclesJson: JSON.stringify(vehicles, null, 2), handlingJson: '{}' };
  },
  vehicle_preview({ name, config }) {
    const model = textOf(name);
    const car = cars[model] ?? cars['surfvan'];
    const look =
      typeof config === 'number' && config > 0 ? paints[(seedOf(model) + config) % paints.length] : undefined;
    const [body = 'van', , , main = '#46b5ae', second = '#fff3dc'] = car ?? [];
    return writeGlb(`/cache/${model}_${look ?? 'own'}.glb`, () => vehicle(body, look ?? main, second));
  },
  characters: () => characters,
  character_part_list({ name }) {
    const who = textOf(name);
    const own = outfitsOf(who);
    const sex = people[who]?.build === 'man' ? 'mr1' : 'fr1';
    const fitting = clothes.filter(({ fit }) => fit === sex);
    const worn = own[0]?.pieces.map(({ offset }) => offset) ?? [];
    return {
      parts: [...fitting, ...extras].map(({ offset, name: part, slot, label }) => ({
        offset,
        name: part,
        group: slot,
        label: `${label} ${part.slice(-3)}`,
        default: worn.includes(offset),
      })),
      outfits: own.map(({ label, pieces }) => ({ label, parts: pieces.map(({ offset }) => offset) })),
      outfitsNote: null,
    };
  },
  character_preview({ name, parts, clip, skeletonOnly }) {
    const who = textOf(name);
    const pieces = Array.isArray(parts)
      ? (parts as number[]).map((offset) => ({ offset }))
      : (outfitsOf(who)[0]?.pieces ?? []);
    return dressed({
      name: who,
      pieces: pieces.map(({ offset }) => ({ offset })),
      hair: people[who]?.hair ?? [],
      clip: textOf(clip) || null,
      bones: skeletonOnly === true,
    });
  },
  clothes: () => clothes.map((garment) => ({ ...garment, wear: undefined })),
  garment_preview: ({ name }) => garment(textOf(name)),
  weapons: () => weaponList,
  weapon_part_list: () => weaponParts,
  async weapon_preview({ name, parts }) {
    const picked = weaponParts.filter(({ offset, default: usual }) =>
      Array.isArray(parts) ? parts.includes(offset) : usual,
    );
    const manifest = await assembly(`/cache/${textOf(name)}_${picked.map(({ offset }) => offset).join('-')}.json`, [
      ['wp_receiver', 0, 0.14, 0],
      ...picked.map(({ name: part, group }): [string, number, number, number] => {
        const [x, y, z] = mounts[group] ?? [0, 0, 0];
        return [part, x, y + 0.14, z];
      }),
    ]);
    return { manifest, unmounted: [] };
  },
  outfit_wardrobe: ({ name }) => ({
    fit: people[textOf(name)]?.build === 'man' ? 'mr1' : 'fr1',
    outfits: outfitsOf(textOf(name)),
    note: null,
  }),
  outfit_candidates: ({ fit }) => [
    ...clothes
      .filter((one) => one.fit === fit)
      .map(({ slot, offset, name, label }) => ({ slot, offset, name, label, owner: null })),
    ...extras.map(({ slot, offset, name, label }) => ({ slot, offset, name, label, owner: null })),
  ],
  outfit_hair: () => hairStyles.map((style) => ({ ...style, cut: undefined })),
  outfit_tools: () => ({
    palettes,
    hairColours,
    body: [
      ['gcweight_overall', true],
      ['gcweight_waist', true],
      ['gcmuscle_arms', false],
      ['gcmuscle_chest', false],
    ],
    note: null,
  }),
  async outfit_preview({ name, pieces, body, hair }) {
    const who = textOf(name);
    const styles = (hair as { name: string; preset: string | null; colour: number[] | null }[]).flatMap(
      (style): Hairdo[] => {
        const cut = hairStyles.find((one) => one.name === style.name)?.cut;
        const own = people[who]?.hair.find((one) => (one.cut === 'beard') === (cut === 'beard'))?.colour ?? '#3a241a';
        const preset = hairColours.find(({ hash }) => hash === style.preset)?.colours[0];
        const mixed = style.colour
          ? `#${new THREE.Color(...(style.colour as [number, number, number])).getHexString()}`
          : null;
        return cut ? [{ cut, colour: mixed ?? preset ?? own }] : [];
      },
    );
    const glb = await dressed({
      name: who,
      pieces: pieces as Dress['pieces'],
      hair: styles,
      body: body as [string, number][],
    });
    return { model: glb, glb, hair: [], missing: [] };
  },
  animation_dictionaries: () =>
    ['move_m_relaxed', 'move_f_relaxed', 'gestures_casual'].map((name) => ({ name, id: formatHash(joaat(name)) })),
  animation_clips: ({ dictionary }) =>
    moves
      .filter(({ name }) => (textOf(dictionary) === formatHash(joaat('gestures_casual'))) === (name === 'wave_hello'))
      .map(({ name, seconds }) => ({ name, duration: seconds })),
  cutscenes: () => scenes,
  cutscene_preview: ({ handle }) =>
    dressed({
      name: textOf(handle),
      pieces: outfitsOf(textOf(handle))[0]?.pieces.map(({ offset }) => ({ offset })) ?? [],
      hair: people[textOf(handle)]?.hair ?? [],
      clip: 'idle',
    }),
  audio_bank_list: () =>
    banks.map(({ id, name, streams }) => {
      const mono = streams.filter(([sound]) => channelsOf(sound) === 1).length;
      return {
        id,
        name,
        streams: streams.length,
        seconds: streams.reduce((sum, [, seconds]) => sum + seconds, 0),
        size: Math.round(streams.reduce((sum, [, seconds]) => sum + seconds, 0) * 44100),
        shortest: Math.min(...streams.map(([, seconds]) => seconds)),
        longest: Math.max(...streams.map(([, seconds]) => seconds)),
        mono,
        stereo: streams.length - mono,
      };
    }),
  audio_stream_list: ({ bank }) =>
    (banks.find(({ id }) => id === bank)?.streams ?? []).map(([name, seconds]) => ({
      id: formatHash(joaat(name)),
      name,
      seconds,
      channels: channelsOf(name),
      layout: 'pcm16',
      playable: true,
    })),
  audio_stream({ bank, stream }) {
    const found = banks.find(({ id }) => id === bank)?.streams.find(([name]) => formatHash(joaat(name)) === stream);
    return sound(found?.[0] ?? '', found?.[1] ?? 1);
  },
  game_text({ query }) {
    const needle = textOf(query).toLowerCase();
    const lines = words.filter(({ text, label }) => text.toLowerCase().includes(needle) || label.includes(needle));
    return { total: lines.length, lines, searched: words.length };
  },
  shaders: () => ({
    effects,
    programs: [
      ['Vertex', 96],
      ['Pixel', 141],
      ['Compute', 22],
    ],
  }),
  shader({ name }) {
    const effect = effects.find((one) => one.name === name) ?? effects[0];
    const resource = (label: string, kind: string, register: number, material: boolean, constants: string[] = []) => ({
      name: label,
      hash: formatHash(joaat(label)),
      kind,
      material,
      register,
      size: constants.length ? constants.length * 16 : null,
      constants: constants.map((constant, index) => ({
        name: constant,
        hash: formatHash(joaat(constant)),
        parameter: null,
        kind: 'float4',
        offset: index * 16,
      })),
    });
    const resources = [
      resource('DiffuseTex', 'Texture2D', 0, true),
      resource('NormalTex', 'Texture2D', 1, true),
      resource('DirtTex', 'Texture2D', 2, true),
      resource('MaterialParams', 'cbuffer', 0, true, ['baseColour', 'flakeAmount', 'clearcoat', 'dirtLevel']),
      resource('SceneParams', 'cbuffer', 1, false, ['viewProjection', 'sunDirection', 'time']),
    ];
    const stem = textOf(name);
    return {
      ...effect,
      resources,
      techniques: ['draw', 'drawskinned', 'shadow'].map((technique) => ({
        name: technique,
        passes: [
          {
            name: 'p0',
            programs: [
              ['Vertex', `${stem}_${technique}_vs`],
              ['Pixel', `${stem}_${technique}_ps`],
            ],
          },
        ],
      })),
      programs: ['draw', 'drawskinned', 'shadow'].flatMap((technique) => [
        { name: `${stem}_${technique}_vs`, stage: 'Vertex', code: 4820, resources: resources.slice(3) },
        { name: `${stem}_${technique}_ps`, stage: 'Pixel', code: 9312, resources },
      ]),
    };
  },
  mining_overview: () => ({
    version: '1.0.14',
    archives: overview(),
    others: [
      {
        id: 'old',
        folder: ROOT,
        version: '1.0.12',
        archives: counts.archives,
        modified: Date.UTC(2026, 10, 24) / 1000,
        previous: true,
      },
    ],
  }),
  compare_index() {
    const change = (
      kind: string,
      archive: string,
      name: string,
      typeName: string,
      before: number | null,
      after: number | null,
    ) => ({ change: kind, archive, name, typeName, before, after });
    const changes = [
      change('added', 'levels.rpf', 'vb_neon_sign_bar', 'Drawable', null, 1_420_000),
      change('added', 'levels.rpf', 'cayo_gt', 'Fragment', null, 9_100_000),
      change('added', 'levels.rpf', 'cayo_gt_hi', 'Fragment', null, 14_200_000),
      change('added', 'packs.rpf', 'jacket_fr1_001', 'Drawable', null, 3_300_000),
      change('removed', 'levels.rpf', 'vb_testcube_a', 'Drawable', 48_000, null),
      change('removed', 'data.rpf', 'shop_surf_stock_old', 'PSO Metadata', 210_000, null),
      change('resized', 'data.rpf', 'handling', 'PSO Metadata', 238_000, 251_000),
      change('resized', 'levels.rpf', 'surfvan_hi', 'Fragment', 12_800_000, 13_950_000),
      change('resized', 'textures.rpf', 'vb_beach_props', 'Texture Dictionary', 10_100_000, 12_600_000),
    ];
    return {
      added: 4,
      removed: 2,
      resized: 3,
      changes,
      archives: ['levels.rpf', 'packs.rpf', 'data.rpf', 'textures.rpf'].map((archive) => ({
        archive,
        before: 100,
        after: 100 + changes.filter((one) => one.archive === archive).length,
      })),
    };
  },
  unplaced_models: () => search('vb_').filter(({ name }) => /icebox|crate|buoy|counter/.test(name)),

  async map_info() {
    await wait(100);
    const { things, models } = town();
    return {
      summary: { entities: things.length, models: models.length, files: 482, bounds: BOUNDS },
      models,
      interiors,
    };
  },
  map_points: pointsBuffer,
  map_roads: roadsBuffer,
  map_lights: lightsBuffer,
  map_ground: () => ({ bounds: BOUNDS, heights: [0, 90], width: 690, height: 740 }),
  map_ground_image: groundImage,
  map_grids: () => [
    {
      cell: 250,
      cells: Array.from({ length: 20 * 24 }, (_, index) => [(index % 20) - 8, Math.floor(index / 20) - 12]),
    },
  ],
  map_weathers: () => [],
  map_shapes: () => new ArrayBuffer(0),
  async map_area_preview({ x, y, radius }) {
    const [cx, cy, reach] = [numberOf(x), numberOf(y), numberOf(radius)];
    const near = town()
      .things.filter((thing) => Math.hypot(thing.x - cx, thing.y - cy) < reach)
      .slice(0, 400);
    const manifest = await assembly(
      `/cache/area_${cx.toFixed(0)}_${cy.toFixed(0)}_${reach}.json`,
      near.map((thing) => [thing.model, thing.x - cx, thing.z, cy - thing.y, thing.turn]),
    );
    return { manifest, entities: near.length, models: new Set(near.map(({ model }) => model)).size, missing: 0 };
  },
  map_cell_preview: () => ({ manifest: keep('/cache/empty.json', '{"models":[]}', 'application/json') }),
  world_tree: worldTreeBuffer,
  async world_models({ keys }) {
    await wait(0);
    return worldModelsBuffer(keys as number[], objectOf);
  },
  world_textures: ({ keys }) => worldTexturesBuffer(keys as string[]),
  async interior_preview() {
    const shell = await writeGlb('/cache/shop_shell.glb', () => {
      const room = new THREE.Group();
      const wall = paint('wall', '#bfe3de', { rough: 0.9 });
      room.add(place(box(10, 0.1, 8, paint('floor', '#c99a63', { rough: 0.7 }), 0.01), 0, -0.05, 0));
      room.add(place(box(10, 3, 0.12, wall, 0.01), 0, 1.5, -4), place(box(0.12, 3, 8, wall, 0.01), -5, 1.5, 0));
      room.add(place(box(10, 0.16, 0.16, paint('skirting', '#fff6e8'), 0.02), 0, 0.08, -3.9));
      return room;
    });
    const manifest = await assembly('/cache/surfshop.json', [
      ['shop_shell', 0, 0, 0, 0, shell],
      ['vb_counter_bar', 2.6, 0, 0.6, -Math.PI / 2],
      ['vb_shelf_surfshop', -3.2, 0, -3.6],
      ['vb_shelf_market', -1, 0, -3.6],
      ['vb_surfboard_a', 1.4, 0, -3.7],
      ['vb_surfboard_b', 2.2, 0, -3.7],
      ['vb_surfboard_c', 3, 0, -3.7],
      ['vb_bench_wood', -4.4, 0, 1, Math.PI / 2],
      ['vb_coolerbox', -0.6, 0, 1.6, 0.4],
      ['vb_bush_a', 4.2, 0, 3],
      ['vb_vending_a', -4.4, 0, -2, Math.PI / 2],
      ['vb_crate_fruit', 0.9, 0, 2.2, 0.3],
    ]);
    return {
      manifest,
      entities: 12,
      models: 11,
      missing: 0,
      rooms: [
        { name: 'shop_floor', entities: 9 },
        { name: 'stock_room', entities: 2 },
        { name: 'back_office', entities: 1 },
      ],
      sets: [
        { name: 'shop_open', entities: 18 },
        { name: 'shop_closed', entities: 6 },
      ],
    };
  },

  list_mods: () => [...saved.keys()],
  read_mod: ({ path, name }) => saved.get(modOf(path, name)) ?? null,
  async save_mod({ path, name, content }) {
    await wait(120);
    const text: unknown = typeof content === 'object' && content !== null ? Reflect.get(content, 'text') : null;
    saved = new Map(saved).set(modOf(path, name), textOf(text));
    return inside(`mods/${modOf(path, name)}`);
  },
  async export_batch({ items }) {
    await wait(350);
    return { written: Array.isArray(items) ? items.length : 1, skipped: 0, failed: [], stopped: false };
  },
  save_textures: () => [3, []],
  save_model: ({ dest }) => dest,
  save_outfit: ({ dest, name }) => `${textOf(dest)}\\${textOf(name)}.glb`,
  read_preset: () => '{}',
  'plugin:dialog|open': () => (new URLSearchParams(location.search).has('welcome') ? ROOT : EXPORTS),
  'plugin:dialog|save': ({ options }) => {
    const wanted: unknown =
      typeof options === 'object' && options !== null ? Reflect.get(options, 'defaultPath') : null;
    return `${EXPORTS}\\${textOf(wanted).split(/[\\/]/).at(-1) ?? 'file'}`;
  },
  'plugin:path|resolve_directory': () => EXPORTS,
  'plugin:app|version': () => import.meta.env.VITE_APP_VERSION,
};

export async function startDemo() {
  const query = new URLSearchParams(location.search);
  // A clean start each time, set by the address.
  localStorage.clear();
  if (!query.has('welcome')) localStorage.setItem('plonk.lastGameFolder', ROOT);
  localStorage.setItem('plonk.theme', query.get('demo') === 'light' ? 'bright' : 'dark');
  restoreTheme();
  paintWindow(currentTheme());
  localStorage.setItem('plonk.exportFolder', EXPORTS);
  const pick = (name: string): Pick<Entry, 'name' | 'path' | 'kind' | 'typeName'>[] => {
    const row = entryNamed(name);
    return row
      ? [{ name, path: inside(`${row.archive}#${row.offset.toString(16)}`), kind: 'resource', typeName: row.type }]
      : [];
  };
  localStorage.setItem(
    `plonk.favourites.${ROOT}`,
    JSON.stringify(['surfvan', 'vb_lifeguard_hut', 'handling'].flatMap(pick)),
  );
  localStorage.setItem(
    `plonk.recent.${ROOT}`,
    JSON.stringify(
      [
        'surfvan',
        'vb_palm_tall',
        'vb_coolerbox',
        'drover',
        'vb_vending_a',
        'corso',
        'weather_clear',
        'vb_neon_sign_motel',
      ].flatMap(pick),
    ),
  );
  // The pictures the models are painted with write text in the app's own face.
  await document.fonts.load('600 60px Rubik');
  mockIPC(
    (command, args) => {
      const answer = answers[command];
      // Nothing to answer: opening a file manager, saving, asking the window something.
      return answer ? answer((args ?? {}) as Args) : null;
    },
    { shouldMockEvents: true },
  );
  Object.assign(Reflect.get(window, '__TAURI_INTERNALS__') as object, { convertFileSrc: urlOf });
}
