// The sample's people, clothes, vehicles, sounds and words. All invented.
import type { Vehicle } from '../lib/catalog';
import type { Character } from '../lib/characters';
import type { Garment } from '../lib/clothes';
import type { Cutscene } from '../lib/cutscenes';
import { formatHash, joaat } from '../lib/hash';
import type { Interior } from '../lib/map';
import type { Dressed } from '../lib/outfitState';
import type { Effect } from '../lib/shaders';
import type { TextLine } from '../lib/text';
import type { WeatherKey } from '../lib/weather';
import type { Build, Hairdo, Pattern, Wear } from './people';
import { seeded, seedOf } from './shapes';

type Car = [
  body: string,
  name: string,
  make: string,
  main: string,
  second: string,
  speed: number,
  mass: number,
  gears: number,
  force: number,
];

export const cars: Record<string, Car> = {
  surfvan: ['surfvan', 'Surfvan', 'Brisa', '#46b5ae', '#fff3dc', 128, 1480, 4, 0.142],
  vesper: ['van', 'Vesper', 'Brisa', '#f2a541', '#fff8ea', 134, 1420, 4, 0.151],
  drover: ['pickup', 'Drover', 'Calder', '#b8452f', '#b8452f', 182, 2260, 6, 0.224],
  corso: ['coupe', 'Corso', 'Vettura', '#e6dccb', '#1d1b22', 268, 1390, 6, 0.338],
  paloma: ['wagon', 'Paloma', 'Calder', '#7fb7d4', '#f4efe4', 176, 1710, 5, 0.192],
  tidewater: ['boat', 'Tidewater', 'Keel & Co', '#f4efe4', '#d9ad77', 92, 1850, 1, 0.16],
  pepita: ['scooter', 'Pepita', 'Brisa', '#ff8a6b', '#4a2f22', 84, 118, 1, 0.11],
  marlin: ['coupe', 'Marlin', 'Vettura', '#2f5fa8', '#f4efe4', 251, 1460, 6, 0.306],
  cayo_gt: ['coupe', 'Cayo GT', 'Solano', '#ffc247', '#1d1b22', 296, 1310, 7, 0.371],
  sandpiper: ['wagon', 'Sandpiper', 'Calder', '#d8b98a', '#6b4a33', 168, 1890, 5, 0.187],
  boneyard: ['pickup', 'Boneyard', 'Calder', '#56705c', '#2a2b2d', 171, 2410, 5, 0.236],
};

export const vehicles: Vehicle[] = Object.entries(cars).map(
  ([model, [, name, make, main, , speed, mass, gears, force]]) => ({
    model,
    nameGuess: null,
    modelHash: formatHash(joaat(model)),
    displayName: name,
    make,
    handlingId: model.toUpperCase(),
    handlingName: model.toUpperCase(),
    configurations: model === 'tidewater' ? 3 : 4 + (seedOf(model) % 5),
    palettes: 2 + (seedOf(model) % 3),
    colour: main,
    rim: '#e9e4da',
    tyre: model === 'tidewater' ? null : '#1b1b1e',
    steeringLock: 0.52 + (seedOf(model) % 20) / 100,
    mass,
    maxSpeed: speed,
    gears,
    driveForce: force,
  }),
);

export const paints = [
  '#46b5ae',
  '#ff8a6b',
  '#ffc247',
  '#7fb7d4',
  '#e6dccb',
  '#b8452f',
  '#5f8f63',
  '#8a72c4',
  '#2c2a33',
];

// ---- Clothes ----

type Item = {
  word: string;
  label: string;
  slot: Garment['slot'];
  wear: (main: string, second: string, pattern: Pattern) => Wear;
};
const items: Item[] = [
  {
    word: 'tee',
    label: 'tee',
    slot: 'top',
    wear: (colour, second, pattern) => ({ slot: 'top', cut: 'tee', colour, second, pattern }),
  },
  {
    word: 'palmshirt',
    label: 'palm shirt',
    slot: 'top',
    wear: (colour, second, pattern) => ({ slot: 'top', cut: 'shirt', colour, second, pattern }),
  },
  {
    word: 'tanktop',
    label: 'tank top',
    slot: 'top',
    wear: (colour, second, pattern) => ({ slot: 'top', cut: 'tank', colour, second, pattern }),
  },
  {
    word: 'jacket',
    label: 'jacket',
    slot: 'outer',
    wear: (colour, second, pattern) => ({ slot: 'outer', colour, second, pattern }),
  },
  {
    word: 'shorts',
    label: 'shorts',
    slot: 'bottom',
    wear: (colour, second, pattern) => ({ slot: 'bottom', cut: 'shorts', colour, second, pattern }),
  },
  {
    word: 'jeans',
    label: 'jeans',
    slot: 'bottom',
    wear: (colour, second, pattern) => ({ slot: 'bottom', cut: 'jeans', colour, second, pattern }),
  },
  {
    word: 'skirt',
    label: 'skirt',
    slot: 'bottom',
    wear: (colour, second, pattern) => ({ slot: 'bottom', cut: 'skirt', colour, second, pattern }),
  },
  { word: 'sneakers', label: 'sneakers', slot: 'feet', wear: (colour, second) => ({ slot: 'feet', colour, second }) },
];
const finishes: [string, string, Pattern][] = [
  ['#f4efe4', '#ff8a6b', 'print'],
  ['#2a9d8f', '#f4efe4', 'palms'],
  ['#e76f51', '#fff3dc', 'plain'],
  ['#34506b', '#f4efe4', 'stripes'],
  ['#f2c14e', '#34506b', 'plain'],
  ['#2b2833', '#e9c46a', 'print'],
];
const ownFinish: Record<string, [string, string, Pattern][]> = {
  jeans: [
    ['#49688c', '#2c3e57', 'denim'],
    ['#2b2f3a', '#16181e', 'denim'],
    ['#a8bdd1', '#6b8096', 'denim'],
  ],
  shorts: [
    ['#e9c9a0', '#8d6b45', 'plain'],
    ['#49688c', '#2c3e57', 'denim'],
    ['#e76f51', '#fff3dc', 'palms'],
    ['#34506b', '#f4efe4', 'stripes'],
  ],
  skirt: [
    ['#49688c', '#2c3e57', 'denim'],
    ['#f2c14e', '#fff3dc', 'palms'],
  ],
  jacket: [
    ['#49688c', '#2c3e57', 'denim'],
    ['#e9dcc3', '#8d6b45', 'plain'],
    ['#b04a3a', '#f4efe4', 'plain'],
  ],
  palmshirt: [
    ['#e76f51', '#fff3dc', 'palms'],
    ['#2a9d8f', '#f4efe4', 'palms'],
    ['#34506b', '#9ad1cb', 'palms'],
    ['#f2c14e', '#2a9d8f', 'palms'],
  ],
  sneakers: [
    ['#f4efe4', '#ffffff', 'plain'],
    ['#e76f51', '#fff8ea', 'plain'],
    ['#2b2833', '#f4efe4', 'plain'],
  ],
};

export type Made = Garment & { wear: Wear };
export const clothes: Made[] = (['fr1', 'mr1'] as const).flatMap((fit, fitAt) =>
  items.flatMap(({ word, label, slot, wear }, itemAt) =>
    (word === 'skirt' && fit === 'mr1' ? [] : (ownFinish[word] ?? finishes)).map(([main, second, pattern], index) => {
      const variant = String(index + 1).padStart(3, '0');
      return {
        name: `${word}_${fit}_${variant}`,
        offset: 0x4000000 + fitAt * 0x800000 + itemAt * 0x80000 + index * 0x8000,
        item: word,
        label,
        slot,
        fit,
        sex: fit === 'mr1' ? ('male' as const) : ('female' as const),
        variant,
        wear: wear(main, second, pattern),
      };
    }),
  ),
);

/** Worn on the head: in the list of pieces, not in the one of clothes. */
export const extras: { name: string; offset: number; slot: string; label: string; wear: Wear }[] = [
  {
    name: 'cap_curved_001',
    offset: 0x6000000,
    slot: 'hat',
    label: 'cap',
    wear: { slot: 'head', cut: 'cap', colour: '#e76f51' },
  },
  {
    name: 'bucket_hat_001',
    offset: 0x6008000,
    slot: 'hat',
    label: 'bucket hat',
    wear: { slot: 'head', cut: 'bucket', colour: '#e9dcc3' },
  },
  {
    name: 'sunglasses_001',
    offset: 0x6010000,
    slot: 'glasses',
    label: 'sunglasses',
    wear: { slot: 'eyes', colour: '#2b2230' },
  },
  {
    name: 'sunglasses_002',
    offset: 0x6018000,
    slot: 'glasses',
    label: 'amber sunglasses',
    wear: { slot: 'eyes', colour: '#b5622a' },
  },
];

export const palettes = [
  {
    hash: '1c0f2a90',
    name: 'Coast',
    rows: ['#f4efe4', '#ff8a6b', '#2a9d8f', '#f2c14e', '#34506b', '#e76f51', '#9ad1cb', '#2b2833'],
  },
  {
    hash: '5d22b7e1',
    name: 'Washed',
    rows: ['#e9dcc3', '#c9b79a', '#a8bdd1', '#8fa889', '#c99b8f', '#7d7486', '#5f6b75', '#3d3a44'],
  },
  {
    hash: '91be40c6',
    name: 'Evening',
    rows: ['#2b2230', '#4b2e52', '#8a4b7d', '#c8647a', '#e58f65', '#f4c27a', '#34506b', '#1b1b24'],
  },
];
export const hairColours = [
  { hash: '0a11', name: 'Black', colours: ['#17131a', '#2a232c'] as [string, string] },
  { hash: '0a12', name: 'Dark brown', colours: ['#3a241a', '#5a3a28'] as [string, string] },
  { hash: '0a13', name: 'Auburn', colours: ['#6e3420', '#93502f'] as [string, string] },
  { hash: '0a14', name: 'Sandy', colours: ['#a67c4a', '#c9a26b'] as [string, string] },
  { hash: '0a15', name: 'Platinum', colours: ['#d9c7a3', '#efe3c8'] as [string, string] },
  { hash: '0a16', name: 'Teal', colours: ['#2a7f7a', '#4ab5ae'] as [string, string] },
];
export const hairStyles = [
  { name: 'hair_short_crop', part: 'hair', label: 'Short crop', confidence: 0.96, cut: 'short' },
  { name: 'hair_bob', part: 'hair', label: 'Bob', confidence: 0.94, cut: 'bob' },
  { name: 'hair_long_loose', part: 'hair', label: 'Long and loose', confidence: 0.91, cut: 'long' },
  { name: 'hair_top_bun', part: 'hair', label: 'Top bun', confidence: 0.88, cut: 'bun' },
  { name: 'beard_short', part: 'beard', label: 'Short beard', confidence: 0.83, cut: 'beard' },
] as const;

// ---- People ----

type Face = {
  build: Build;
  skin: string;
  hair: Hairdo[];
  looks: [label: string, pieces: string[]][];
  display: string;
  weight?: number;
};

export const people: Record<string, Face> = {
  mara: {
    display: 'Mara',
    build: 'woman',
    skin: '#b9794f',
    hair: [{ cut: 'bob', colour: '#3a241a' }],
    looks: [
      ['Boardwalk', ['tee_fr1_001', 'shorts_fr1_002', 'sneakers_fr1_001', 'sunglasses_001']],
      ['Night out', ['tanktop_fr1_006', 'jeans_fr1_002', 'jacket_fr1_001', 'sneakers_fr1_003']],
      ['Beach day', ['tanktop_fr1_005', 'skirt_fr1_001', 'sneakers_fr1_001', 'bucket_hat_001']],
    ],
  },
  dex: {
    display: 'Dex',
    build: 'man',
    skin: '#8a5636',
    hair: [
      { cut: 'short', colour: '#17131a' },
      { cut: 'beard', colour: '#17131a' },
    ],
    looks: [
      ['Boardwalk', ['palmshirt_mr1_002', 'shorts_mr1_001', 'sneakers_mr1_001', 'sunglasses_002']],
      ['Road trip', ['tee_mr1_004', 'jeans_mr1_001', 'sneakers_mr1_003', 'cap_curved_001']],
    ],
  },
  rosa: {
    display: 'Rosa',
    build: 'woman',
    skin: '#d9a47c',
    hair: [{ cut: 'long', colour: '#6e3420' }],
    looks: [['Café', ['palmshirt_fr1_001', 'jeans_fr1_003', 'sneakers_fr1_002']]],
  },
  teo: {
    display: 'Teo',
    build: 'man',
    skin: '#d8a27c',
    hair: [{ cut: 'short', colour: '#a67c4a' }],
    weight: 0.018,
    looks: [['Lifeguard', ['tanktop_mr1_003', 'shorts_mr1_004', 'sneakers_mr1_001', 'bucket_hat_001']]],
  },
  ines: {
    display: 'Ines',
    build: 'woman',
    skin: '#6f4329',
    hair: [{ cut: 'bun', colour: '#17131a' }],
    looks: [['Surf shop', ['tee_fr1_004', 'shorts_fr1_001', 'sneakers_fr1_003']]],
  },
  wade: {
    display: 'Wade',
    build: 'man',
    skin: '#c98d68',
    hair: [
      { cut: 'beard', colour: '#6e3420' },
      { cut: 'short', colour: '#6e3420' },
    ],
    weight: 0.03,
    looks: [['Mechanic', ['tee_mr1_006', 'jeans_mr1_002', 'sneakers_mr1_003', 'cap_curved_001']]],
  },
  kiki: {
    display: 'Kiki',
    build: 'woman',
    skin: '#e7bd9a',
    hair: [{ cut: 'bob', colour: '#2a7f7a' }],
    looks: [['Skater', ['tee_fr1_006', 'skirt_fr1_002', 'sneakers_fr1_002']]],
  },
  otto: {
    display: 'Otto',
    build: 'man',
    skin: '#e3b592',
    hair: [{ cut: 'short', colour: '#d9c7a3' }],
    weight: 0.022,
    looks: [['Tourist', ['palmshirt_mr1_004', 'shorts_mr1_003', 'sneakers_mr1_002', 'bucket_hat_001']]],
  },
};

const wornAs: Record<string, string> = { hat: 'hat', glasses: 'glasses' };
export const wornOf = (name: string) =>
  clothes.find((one) => one.name === name) ?? extras.find((one) => one.name === name);
export const wornAt = (offset: number) =>
  clothes.find((one) => one.offset === offset) ?? extras.find((one) => one.offset === offset);

export const characters: Character[] = [
  ...Object.entries(people).map(([name, { display, looks }], index): Character => ({
    name,
    kind: index < 2 ? 'character' : 'model',
    parts: 34 + (seedOf(name) % 30),
    defaultParts: 6,
    display,
    outfits: looks.length,
    uncertain: false,
  })),
  { name: 'flamingo', kind: 'animal', parts: 3, defaultParts: 3, display: null, outfits: 0, uncertain: false },
];

export function outfitsOf(name: string): Dressed[] {
  const who = people[name];
  if (!who) return [];
  const plain = { tint: null, colours: [], skins: [], remap: [] };
  return who.looks.map(([label, pieces], index) => ({
    id: `${name}_${index}`,
    label,
    bodyShape: null,
    pieces: pieces.flatMap((piece) => {
      const found = wornOf(piece);
      return found
        ? [
            {
              slot: wornAs[found.slot] ?? found.slot,
              offset: found.offset,
              name: found.name,
              label: found.label,
              finish: plain,
              colour: null,
            },
          ]
        : [];
    }),
    hair: who.hair.map(({ cut }) => {
      const style = hairStyles.find((one) => one.cut === cut) ?? hairStyles[0];
      return { slot: style.part, name: style.name, preset: null, confidence: style.confidence };
    }),
    strands: 0,
    unresolved: 0,
  }));
}

export const scenes: Cutscene[] = [
  ['beach_meet', 14, ['mara', 'dex'], ['vb_coolerbox', 'vb_surfboard_a'], 6],
  ['motel_morning', 22, ['mara', 'rosa'], ['vb_crate_fruit'], 8],
  ['garage_deal', 18, ['dex', 'wade', 'teo'], ['vb_barrel_a'], 7],
  ['surfshop_intro', 9, ['ines', 'kiki', 'dex'], ['vb_surfboard_b', 'vb_counter_bar'], 4],
  ['pier_goodbye', 27, ['mara', 'dex', 'otto'], [], 11],
].map(([name, sections, cast, props, cameras]) => ({
  name: name as string,
  variantOf: null,
  sections: sections as number,
  cast: (cast as string[]).map((who) => ({
    handle: who,
    kind: 'character',
    model: who,
    clips: [`${name as string}_${who}`],
  })),
  props: (props as string[]).map((model) => ({ handle: model, kind: 'prop', model, clips: [] })),
  cameras: cameras as number,
  setModels: [],
  missing: 0,
}));

export const interiors: Interior[] = (
  [
    ['int_surfshop', [2085, 620, 4.4], 3, 148, 2],
    ['int_motel_room', [2040, -260, 4.1], 2, 64, 1],
    ['int_bar_tiki', [2120, 1180, 4.3], 4, 212, 3],
    ['int_garage_wade', [420, -820, 6.2], 2, 96, 1],
    ['int_penthouse', [1180, 760, 88], 7, 385, 2],
    ['int_boathouse', [2260, 2050, 2.2], 2, 71, 0],
  ] as [string, [number, number, number], number, number, number][]
).map(([name, position, rooms, entities, sets]) => ({
  name,
  position,
  archetype: joaat(name),
  definition: 0x9000 + (seedOf(name) % 0xffff),
  rooms,
  entities,
  sets,
  defined: true,
}));

// ---- Words ----

const lines = [
  'Welcome to the beach. Keep it clean.',
  'Surfboards for rent, by the hour or by the day',
  'No lifeguard on duty after 7 pm',
  'Press ~INPUT_CONTEXT~ to open the door',
  'Press ~INPUT_CONTEXT~ to pick up the surfboard',
  'Fresh fruit, cut while you wait',
  'Vacancy',
  'No vacancy',
  'Pool closed for cleaning',
  'Please shower before you swim',
  'Boat tours leave every hour',
  'Hold on tight, the tide is turning.',
  'You could have told me it was an island.',
  'That van has seen better days.',
  'It floats, does it not?',
  'Two coffees and the key to room nine.',
  'We open when the sun does.',
  'Last call, everyone.',
  'Parking for guests only',
  'Do not feed the alligators',
  'Wet paint',
  'Cash only. Yes, really.',
  'Back in ten minutes',
  'Race to the red buoy and back',
  'New record: ~1~ seconds',
  'Your boat is ready at the pier.',
  'The storm reaches the coast tonight',
  'Sunset FM, the sound of the shore',
  'Traffic is slow on the coast road',
  'Leave the area',
  'Take the van to the garage',
  'Find a way onto the roof',
  'Wait for the bridge to come down',
  'Bring the crate back to the boathouse',
];
export const words: TextLine[] = lines.map((raw, index) => ({
  label: formatHash(joaat(`sample_line_${index}`)),
  text: raw.replaceAll(/~[^~]*~/g, '').replace('  ', ' '),
  raw,
  table: `data.rpf@${(0x21000 + (index % 5) * 0x4800).toString(16)}`,
  copies: index % 7 === 0 ? 2 : 0,
}));

export const effects: Effect[] = [
  'vehicle_paint',
  'vehicle_glass',
  'vehicle_tire',
  'water_ocean',
  'water_pool',
  'sky_system',
  'cloud_layer',
  'terrain_blend',
  'glass_tinted',
  'skin_layered',
  'hair_strands',
  'cloth_default',
  'decal_dirt',
  'emissive_neon',
  'foliage_wind',
  'sand_wet',
  'post_bloom',
  'post_tonemap',
].map((name) => {
  const random = seeded(seedOf(name));
  return {
    name,
    hash: formatHash(joaat(name)),
    techniques: 2 + Math.floor(random() * 6),
    programs: 4 + Math.floor(random() * 24),
    textures: 1 + Math.floor(random() * 8),
    constants: 4 + Math.floor(random() * 30),
  };
});

// ---- Sound ----

type Bank = { id: string; name: string; streams: [name: string, seconds: number][] };
export const banks: Bank[] = [
  {
    id: '1a4000',
    name: 'ambience_beach_day',
    streams: [
      ['waves_small_loop', 14],
      ['waves_large_loop', 18],
      ['gulls_far', 9],
      ['wind_palms', 12],
    ],
  },
  {
    id: '2c8000',
    name: 'ambience_beach_night',
    streams: [
      ['waves_night_loop', 16],
      ['crickets_loop', 10],
    ],
  },
  {
    id: '3f1000',
    name: 'vehicles_shared',
    streams: [
      ['engine_van_idle', 6],
      ['engine_van_high', 5],
      ['horn_van', 2],
      ['door_slide', 1.4],
    ],
  },
  {
    id: '4b7000',
    name: 'radio_sunset_fm',
    streams: [
      ['sunset_fm_bed', 24],
      ['sunset_fm_jingle', 8],
      ['sunset_fm_song_01', 196],
      ['sunset_fm_song_02', 173],
      ['sunset_fm_host_line', 7],
    ],
  },
  {
    id: '6e3000',
    name: 'dlg_lifeguard',
    streams: [
      ['lifeguard_line_01', 4.5],
      ['lifeguard_line_02', 3.2],
      ['lifeguard_line_03', 5.6],
      ['whistle_short', 0.9],
    ],
  },
  {
    id: '5d2000',
    name: 'ui_sounds',
    streams: [
      ['menu_open', 0.6],
      ['menu_move', 0.3],
      ['map_pin', 0.5],
    ],
  },
];

export function sound(name: string, seconds: number): ArrayBuffer {
  const rate = 22050;
  const count = Math.floor(seconds * rate);
  const view = new DataView(new ArrayBuffer(44 + count * 2));
  const ascii = (at: number, text: string) =>
    [...text].forEach((letter, index) => view.setUint8(at + index, letter.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + count * 2, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, count * 2, true);
  const random = seeded(seedOf(name));
  const notes = [220, 277.2, 329.6, 415.3, 329.6, 277.2];
  let low = 0;
  for (let index = 0; index < count; index++) {
    const t = index / rate;
    let value: number;
    if (/waves|wind/.test(name)) {
      low += (random() * 2 - 1 - low) * 0.14;
      value = low * (0.35 + 1.5 * Math.max(Math.sin((t / seconds) * Math.PI * 6 + Math.sin(t)), 0) ** 2.2);
    } else if (/line/.test(name)) {
      // Talking: syllables about five a second, a pause between phrases.
      const syllable = t % 2.1 > 1.6 ? 0 : Math.max(Math.sin(2 * Math.PI * 4.4 * t), 0) ** 1.5;
      const pitch = (/host/.test(name) ? 105 : 150) + 20 * Math.sin(2 * Math.PI * 0.6 * t);
      value = 0.5 * syllable * (Math.sin(2 * Math.PI * pitch * t) + 0.5 * Math.sin(4 * Math.PI * pitch * t));
    } else if (/song/.test(name)) {
      const chord = [220, 174.6, 261.6, 196][Math.floor(t / 2) % 4] ?? 220;
      const beat = Math.exp(-(t % 0.5) * 14);
      value =
        0.16 * (Math.sin(2 * Math.PI * chord * t) + Math.sin(2 * Math.PI * chord * 1.26 * t)) +
        0.12 * Math.sin(2 * Math.PI * chord * 1.5 * t) +
        0.2 * beat * Math.sin(2 * Math.PI * 55 * t);
    } else if (/engine/.test(name)) {
      value =
        0.3 * Math.sign(Math.sin(t * 2 * Math.PI * 46)) * (0.7 + 0.3 * Math.sin(t * 50)) + (random() - 0.5) * 0.15;
    } else {
      const step = Math.floor(t * 3);
      const since = t * 3 - step;
      const note = notes[step % notes.length] ?? 220;
      value =
        Math.sin(2 * Math.PI * note * t) * Math.exp(-since * 2.4) * 0.5 +
        Math.sin(Math.PI * note * t) * Math.exp(-since) * 0.22;
    }
    view.setInt16(
      44 + index * 2,
      Math.max(-1, Math.min(value, 1)) * 28000 * Math.min(1, t * 20, (seconds - t) * 20),
      true,
    );
  }
  return view.buffer;
}

const key = (
  hour: number,
  light: string,
  lightStrength: number,
  sky: string,
  ambient: string,
  ambientStrength: number,
  haze: number,
): WeatherKey => {
  const rgb = (hex: string) =>
    [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
  return {
    hour,
    eased: false,
    light: rgb(light),
    lightStrength,
    sun: rgb(light),
    sunStrength: lightStrength,
    sky: rgb(sky),
    ambient: rgb(ambient),
    ambientStrength,
    haze,
    fog: 0.00012 * haze,
  };
};
export { key as weatherKey };

export const colourSettings = `<?xml version="1.0" encoding="UTF-8"?>
<VehicleColours version="4">
${Object.entries(cars)
  .map(
    ([model, [, name, make, main, second, , , , force]]) => `  <Item type="VehicleColours">
    <modelName>${model}</modelName>
    <label>${make.replace('&', '&amp;')} ${name}</label>
    <primary value="${main}" gloss="0.82" />
    <secondary value="${second}" gloss="0.64" />
    <flakes amount="${force.toFixed(2)}" scale="1.4" />
  </Item>`,
  )
  .join('\n')}
</VehicleColours>
`;

export const settings = `<?xml version="1.0" encoding="UTF-8"?>
<WeatherPreset name="CLEAR_COAST">
  <Sky>
    <Clouds cover="0.18" height="2400" speed="0.6" />
    <Sun size="1.15" haze="0.22" colour="#FFD9A0" />
  </Sky>
  <Wind direction="112" speed="3.4" gusts="true" />
  <Water tide="0.35" waves="0.8" foam="0.45" />
  <Sounds>
    <Layer name="waves_small_loop" volume="0.7" />
    <Layer name="gulls_far" volume="0.25" from="06:00" to="19:30" />
    <Layer name="wind_palms" volume="0.4" />
  </Sounds>
</WeatherPreset>
`;
