// The sample game folder: its archives have the names real ones have, everything inside them is invented.
import type { Entry, Listing } from '../lib/fs';
import { seeded, seedOf } from './shapes';
import { HOTELS, HOUSES, TOWERS } from './town';

export const ROOT = 'D:\\Games\\Grand Theft Auto VI';

/** A path inside it, as Windows writes it. */
export const inside = (path: string) => `${ROOT}\\${path.replaceAll('/', '\\')}`;

type Row = { name: string; type: string; archive: string; offset: number; size: number };

const MB = 1024 * 1024;

/** What an archive holds: names, the type they share, and how big they usually are. */
const contents: Record<string, [type: string, kilobytes: number, names: string[]][]> = {
  'levels.rpf': [
    [
      'Fragment',
      9400,
      [
        'surfvan',
        'surfvan_hi',
        'vesper',
        'vesper_hi',
        'drover',
        'drover_hi',
        'corso',
        'corso_hi',
        'paloma',
        'paloma_hi',
        'tidewater',
        'pepita',
        'marlin',
        'marlin_hi',
        'cayo_gt',
        'cayo_gt_hi',
        'sandpiper',
        'boneyard',
        'boneyard_hi',
        'vb_vending_a',
        'vb_vending_b',
        'vb_trashcan_a',
        'vb_dumpster_a',
        'vb_streetlight_a',
        'vb_streetlight_b',
        'vb_trafficcone_a',
        'vb_barrel_a',
        'vb_barrel_b',
        'vb_parasol_a',
        'vb_parasol_b',
      ],
    ],
    [
      'Drawable',
      1250,
      [
        'vb_lifeguard_hut',
        'vb_lifeguard_hut_lod',
        'vb_lifeguard_hut_slod',
        'vb_coolerbox',
        'vb_coolerbox_open',
        'vb_icebox_b',
        'vb_palm_tall',
        'vb_palm_tall_lod',
        'vb_palm_mid',
        'vb_palm_mid_lod',
        'vb_bush_a',
        'vb_bush_b',
        'vb_hedge_a',
        'vb_bench_wood',
        'vb_bench_promenade',
        'vb_picnic_table',
        'vb_sunlounger_a',
        'vb_sunlounger_b',
        'vb_deckchair_a',
        'vb_surfboard_a',
        'vb_surfboard_b',
        'vb_surfboard_c',
        'vb_crate_fish',
        'vb_crate_fruit',
        'vb_pallet_a',
        'vb_neon_sign_motel',
        'vb_neon_sign_bar',
        'vb_buoy_red',
        'vb_rock_a',
        'vb_rock_b',
        'vb_rock_c',
        'vb_fence_white',
        'vb_fence_pier',
        'vb_counter_bar',
        'vb_shelf_surfshop',
        'vb_shelf_market',
        'vb_shop_surf',
        'vb_motel_sign_tall',
        ...TOWERS,
        ...HOTELS,
        ...HOUSES,
      ],
    ],
    ['Drawable Dictionary', 5200, ['vb_props_beach', 'vb_props_pier', 'vb_veg_coast', 'vb_furniture_motel']],
    [
      'Metadata',
      88,
      [
        'vb_01_strm_0',
        'vb_01_strm_1',
        'vb_01_strm_2',
        'vb_02_strm_0',
        'vb_beach_props',
        'vb_pier_long_0',
        'int_surfshop',
        'int_motel_room',
      ],
    ],
  ],
  'textures.rpf': [
    [
      'Texture Dictionary',
      11800,
      [
        'vb_buildings_01',
        'vb_buildings_02',
        'vb_beach_props',
        'vb_veg_coast',
        'vb_roads_wet',
        'vb_neon_signs',
        'vb_sand_detail',
        'surfvan',
        'surfvan_hi',
        'drover',
        'corso',
        'vehshare',
        'surfshop_interior',
        'motel_interior',
        'people_fabric',
      ],
    ],
    [
      'DDS Texture',
      2750,
      [
        'water_foam_mask',
        'sky_clouds_low',
        'sand_dry_diffuse',
        'asphalt_patched_diffuse',
        'wood_deck_diffuse',
        'stucco_peach_diffuse',
      ],
    ],
  ],
  'data.rpf': [
    [
      'PSO Metadata',
      240,
      [
        'handling',
        'vehicles',
        'weapons',
        'ped_outfits',
        'shop_surf_stock',
        'traffic_mix_coast',
        'weather_cycle',
        'camera_presets',
      ],
    ],
    ['XML Document', 36, ['vehicle_colours', 'ui_palette', 'sound_zones_coast', 'boat_spawns']],
    ['Binary XML', 64, ['gameconfig', 'visualsettings', 'timecycle_mods']],
    ['Text', 120, ['credits_fonts', 'build_notes']],
  ],
  'common.rpf': [
    ['XML Document', 22, ['weather_clear', 'weather_storm', 'water_tides', 'radio_stations', 'population_groups']],
    ['PNG Image', 900, ['loading_screen_placeholder', 'map_legend']],
    ['Scaleform Movie', 540, ['hud_main', 'pause_menu', 'phone_home', 'mini_map_frame']],
  ],
  'packs.rpf': [
    [
      'Drawable',
      3600,
      [
        'mara_head_000',
        'mara_hair_bob',
        'dex_head_000',
        'dex_beard_short',
        'tee_fr1_001',
        'tee_mr1_001',
        'palmshirt_mr1_002',
        'shorts_mr1_001',
        'shorts_fr1_002',
        'jeans_mr1_003',
        'jacket_fr1_001',
        'sneakers_mr1_001',
        'sandals_fr1_001',
      ],
    ],
    ['Fragment', 40, ['mara_skeleton']],
    ['Texture Dictionary', 6400, ['mara_diff_000', 'dex_diff_000', 'fabric_palms', 'fabric_denim']],
    ['Metadata', 52, ['surfvan_configs', 'drover_configs', 'corso_configs']],
  ],
  'anim.rpf': [
    [
      'RAGE Object',
      310,
      ['move_m_relaxed', 'move_f_relaxed', 'amb_beach_towel', 'amb_bar_lean', 'gestures_casual', 'surf_paddle'],
    ],
  ],
  'script.rpf': [['RAGE Object', 190, ['main_flow', 'shop_surf', 'ambient_beach', 'boat_race', 'taxi_service']]],
  'shaders.rpf': [
    [
      'RAGE Object',
      420,
      ['vehicle_paint', 'water_ocean', 'sky_system', 'terrain_blend', 'glass_tinted', 'skin_layered'],
    ],
  ],
  'navmeshes.rpf': [['RAGE Object', 75, ['navmesh_60_72', 'navmesh_60_75', 'navmesh_63_72', 'navmesh_63_75']]],
  'movies.rpf': [['Bink Video', 48000, ['intro_coastline', 'tv_weather_report', 'tv_surf_contest', 'arcade_loop']]],
  'audio.rpf': [
    [
      'RAGE Object',
      5100,
      ['ambience_beach_day', 'ambience_beach_night', 'vehicles_shared', 'ui_sounds', 'radio_sunset_fm', 'voices_mara'],
    ],
  ],
  'appdata0.rpf': [['XML Document', 8, ['platform_settings', 'title_info']]],
};

const archiveSizes: Record<string, number> = {
  'levels.rpf': 61_400,
  'textures.rpf': 38_200,
  'packs.rpf': 21_900,
  'audio.rpf': 17_300,
  'movies.rpf': 9_800,
  'anim.rpf': 6_100,
  'data.rpf': 1_240,
  'common.rpf': 860,
  'script.rpf': 410,
  'shaders.rpf': 690,
  'navmeshes.rpf': 1_900,
  'appdata0.rpf': 12,
};

const rows: Row[] = [];
for (const [archive, groups] of Object.entries(contents)) {
  let offset = 0x8000;
  for (const [type, kilobytes, names] of groups) {
    for (const name of names) {
      const random = seeded(seedOf(archive + name));
      const far = /_s?lod$/.test(name);
      const size = Math.round(kilobytes * 1024 * (0.35 + random() * 1.3) * (far ? 0.04 : 1));
      rows.push({ name, type, archive, offset, size });
      offset += Math.ceil(size / 0x4000) * 0x2000 + 0x2000;
    }
  }
  // Some keep only the number the game knows them by.
  for (let index = 0; index < 6; index++) {
    const random = seeded(seedOf(archive) + index);
    const name = `0x${Math.floor(random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0')}`;
    rows.push({ name, type: groups[0]?.[0] ?? 'Drawable', archive, offset, size: Math.round(MB * (0.1 + random())) });
    offset += 0x40000;
  }
}

const asEntry = ({ name, type, archive, offset, size }: Row): Entry => ({
  name,
  path: inside(`${archive}#${offset.toString(16)}`),
  kind: 'resource',
  size,
  items: null,
  offset,
  typeName: type,
});

export function rowAt(path: string): Row | null {
  const [archive = '', offset = ''] = path.slice(ROOT.length + 1).split('#');
  const at = Number.parseInt(offset, 16);
  return rows.find((row) => row.archive === archive && row.offset === at) ?? null;
}

export function entryNamed(name: string): Row | undefined {
  return rows.find((row) => row.name === name);
}

export const texts: Record<string, string> = {
  'data/readme.txt': 'Settings read when the game starts.\nOne file for each part of the game.\n',
  'data/graphics.xml':
    '<?xml version="1.0" encoding="UTF-8"?>\n<graphics version="3">\n  <display width="2560" height="1440" refresh="120" hdr="true" />\n  <quality preset="high">\n    <shadows resolution="2048" distance="1.25" />\n    <reflections water="high" vehicles="medium" />\n    <crowds density="0.85" />\n  </quality>\n</graphics>\n',
  'data/controls.ini':
    '[OnFoot]\nMove=LeftStick\nJump=Square\nSprint=Cross\n\n[Vehicle]\nAccelerate=R2\nBrake=L2\nHandbrake=R1\n',
  'title.json': '{\n  "title": "Sample game folder",\n  "build": "1.0.14",\n  "region": "EU"\n}\n',
};

const folders: Record<string, Entry[]> = {};
const file = (path: string, size: number): Entry => ({
  name: path.split('/').at(-1) ?? path,
  path: inside(path),
  kind: 'file',
  size,
  items: null,
});
folders['data'] = ['data/controls.ini', 'data/graphics.xml', 'data/readme.txt'].map((path) =>
  file(path, texts[path]?.length ?? 0),
);
folders['pack'] = [
  file('pack/0f3a91c2.ttpf', 1840 * MB),
  file('pack/27bd04e8.ttpf', 2110 * MB),
  file('pack/5c11f7a0.ttpf', 1990 * MB),
];
folders[''] = [
  ...['data', 'pack'].map((name): Entry => ({ name, path: inside(name), kind: 'folder', size: 0, items: 3 })),
  ...Object.keys(contents)
    .sort()
    .map((name): Entry => ({
      name,
      path: inside(name),
      kind: 'archive',
      size: (archiveSizes[name] ?? 1) * MB,
      items: null,
    })),
  file('title.json', texts['title.json']?.length ?? 0),
];

export function listing(path: string): Listing {
  const own = path.slice(ROOT.length + 1);
  const home = { name: 'Grand Theft Auto VI', path: ROOT };
  const crumbs = own ? [home, { name: own, path }] : [home];
  const entries = contents[own]
    ? rows
        .filter((row) => row.archive === own)
        .map(asEntry)
        .sort((a, b) => (a.typeName ?? '').localeCompare(b.typeName ?? '') || a.name.localeCompare(b.name))
    : folders[own];
  if (!entries) throw new Error(`${path}: No such file or directory (os error 2)`);
  return { path, crumbs, entries };
}

export function search(query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows
    .filter((row) => words.every((word) => row.name.includes(word)))
    .map((row) => ({ ...asEntry(row), location: row.archive }))
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name));
}

export const counts = {
  archives: Object.keys(contents).length,
  total: Object.keys(contents).length,
  resources: rows.length,
  named: rows.filter(({ name }) => !name.startsWith('0x')).length,
};

export function overview() {
  return Object.keys(contents).map((archive) => {
    const own = rows.filter((row) => row.archive === archive);
    const types = [...new Set(own.map(({ type }) => type))].map((typeName) => {
      const some = own.filter(({ type }) => type === typeName);
      return {
        typeName,
        count: some.length,
        named: some.filter(({ name }) => !name.startsWith('0x')).length,
        size: some.reduce((sum, { size }) => sum + size, 0),
      };
    });
    return { archive, size: (archiveSizes[archive] ?? 1) * MB, coverage: 0.93 + (seedOf(archive) % 68) / 1000, types };
  });
}
