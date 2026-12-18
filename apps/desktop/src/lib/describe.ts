// What a file is, in plain words. Everything here comes from the archive a file is in, its type and the words of its
// name: when those say nothing, the description says the type and no more. The exact name and type stay on show.
import { extensionOf } from './format.ts';
import type { Entry } from './fs.ts';

/** The families files are coloured and drawn by. */
export type Family = 'folder' | 'archive' | 'model' | 'texture' | 'audio' | 'video' | 'text' | 'code' | 'data';

type Kind = { label: string; family: Family; about: string };

/** The game's own types (`ArchiveEntry::type_name` in plonk-formats). */
const resourceKinds: Record<string, Kind> = {
  Drawable: { label: 'Model', family: 'model', about: '3D model' },
  Fragment: { label: 'Moving model', family: 'model', about: 'Model with moving parts' },
  'Drawable Dictionary': { label: 'Model set', family: 'model', about: 'Several 3D models kept together' },
  'Texture Dictionary': { label: 'Textures', family: 'texture', about: 'Pictures wrapped around models' },
  'DDS Texture': { label: 'Texture', family: 'texture', about: 'Picture wrapped around a model' },
  'PNG Image': { label: 'Picture', family: 'texture', about: 'Picture' },
  'XML Document': { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  'Binary XML': { label: 'Settings', family: 'code', about: 'Settings, shown as readable text' },
  'PSO Metadata': { label: 'Game data', family: 'code', about: 'Values the game reads, shown as a list' },
  Metadata: { label: 'Game data', family: 'code', about: 'Values the game reads, shown as a list' },
  Text: { label: 'Text', family: 'text', about: 'Plain text' },
  'RAGE Object': { label: 'Engine object', family: 'data', about: 'Used by the engine: collision, paths and more' },
  'Scaleform Movie': { label: 'Screen', family: 'video', about: 'A menu or a screen of the interface' },
  'Bink Video': { label: 'Video', family: 'video', about: 'Video' },
};

const fileKinds: Record<string, Kind> = {
  ttpf: { label: 'Texture store', family: 'texture', about: 'Full-size pictures, loaded when one gets close' },
  bk2: { label: 'Video', family: 'video', about: 'Video' },
  bik: { label: 'Video', family: 'video', about: 'Video' },
  xml: { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  meta: { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  json: { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  ini: { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  config: { label: 'Settings', family: 'code', about: 'Settings as readable text' },
  txt: { label: 'Text', family: 'text', about: 'Plain text' },
  png: { label: 'Picture', family: 'texture', about: 'Picture' },
  jpg: { label: 'Picture', family: 'texture', about: 'Picture' },
  dds: { label: 'Texture', family: 'texture', about: 'Picture wrapped around a model' },
  wav: { label: 'Sound', family: 'audio', about: 'Sound' },
  exe: { label: 'Program', family: 'data', about: 'The program that runs' },
  dll: { label: 'Program part', family: 'data', about: 'A part of the program' },
  bin: { label: 'Raw data', family: 'data', about: 'Data only the game reads' },
};

/** What the archives are known to hold (docs/ARCHITECTURE.md). */
const archives: Record<string, string> = {
  anim: 'How people, animals and objects move',
  audio: 'Voices, music and sound effects',
  common: 'Settings the whole game shares, the weather among them',
  data: 'Game text, vehicle handling and weapons',
  levels: 'The map: buildings, props, interiors and vehicles',
  movies: 'Videos the game plays',
  navmeshes: 'Where characters can walk',
  packs: 'Characters, clothes and vehicle set-ups',
  script: 'Missions and game logic',
  shaders: 'How surfaces and light are drawn',
  textures: 'Pictures shared by many models',
};

/** One of the game's own types in the words of the app. */
export const typeLabel = (typeName: string) => resourceKinds[typeName]?.label ?? typeName;

export function kindOf(entry: Entry): Kind {
  if (entry.kind === 'folder') return { label: 'Folder', family: 'folder', about: 'Folder' };
  if (entry.kind === 'archive') return { label: 'Archive', family: 'archive', about: 'Holds many files in one' };
  if (entry.kind === 'resource') {
    return (
      resourceKinds[entry.typeName ?? ''] ?? { label: 'Raw data', family: 'data', about: 'Data only the game reads' }
    );
  }
  const extension = extensionOf(entry.name);
  const known = extension === null ? undefined : fileKinds[extension];
  if (known) return known;
  return { label: extension ? `${extension.toUpperCase()} file` : 'File', family: 'data', about: 'File' };
}

/** The words names are made of, and what they stand for. The first that matches says what the thing is. */
const things: [RegExp, string][] = [
  [/surf_?van/, 'van with a surfboard'],
  [/surf_?board/, 'surfboard'],
  [/airboat/, 'airboat'],
  [/lifeguard/, 'lifeguard hut'],
  [/workbench/, 'workbench'],
  [/bench/, 'bench'],
  [/palms?(?![a-z])/, 'palm tree'],
  [/tree|oak|cypress|mangrove/, 'tree'],
  [/bush|shrub|hedge/, 'bush'],
  [/grass|reed/, 'grass'],
  [/parasol|umbrella/, 'parasol'],
  [/deck_?chair|sun_?lounger/, 'sun lounger'],
  [/chair|seat|stool/, 'seat'],
  [/sofa|couch/, 'sofa'],
  [/table|desk/, 'table'],
  [/shelf|shelv/, 'shelves'],
  [/cooler|icebox/, 'cool box'],
  [/fridge|freezer/, 'fridge'],
  [/vending/, 'vending machine'],
  [/street_?light|lamp_?post|lamp/, 'lamp'],
  [/neon/, 'neon sign'],
  [/billboard/, 'billboard'],
  [/sign/, 'sign'],
  [/cone/, 'traffic cone'],
  [/barrier|bollard/, 'barrier'],
  [/fence|railing/, 'fence'],
  [/dumpster|trash|garbage|bin\b/, 'rubbish bin'],
  [/buoy/, 'buoy'],
  [/counter/, 'counter'],
  [/crate|pallet/, 'crate'],
  [/barrel|drum/, 'barrel'],
  [/boat|yacht|jetski/, 'boat'],
  [/bike|bicycle|bmx|moped/, 'bike'],
  [/heli/, 'helicopter'],
  [/plane|jet/, 'plane'],
  [/truck|pickup/, 'truck'],
  [/van/, 'van'],
  [/wheel|rim/, 'wheel'],
  [/tyre|tire/, 'tyre'],
  [/car/, 'car'],
  [/door/, 'door'],
  [/window/, 'window'],
  [/stair|step/, 'stairs'],
  [/roof/, 'roof'],
  [/pier|dock|jetty/, 'pier'],
  [/bridge/, 'bridge'],
  [/road|street|kerb|curb/, 'road'],
  [/house|motel|hotel|shop|store|diner/, 'building'],
  [/pool/, 'pool'],
  [/rock|stone|boulder/, 'rock'],
  [/gator|alligator/, 'alligator'],
  [/flamingo|pelican|gull/, 'bird'],
  [/dog/, 'dog'],
  [/shark|fish/, 'fish'],
  [/jacket|coat/, 'jacket'],
  [/shirt|tee|top/, 'shirt'],
  [/shorts|jeans|pants|trouser/, 'trousers'],
  [/shoe|sneaker|boot|sandal/, 'shoes'],
  [/hat|cap/, 'hat'],
  [/glasses|shades/, 'glasses'],
  [/hair|beard|brow/, 'hair'],
  [/pistol|revolver|rifle|shotgun|smg/, 'weapon'],
  [/handling/, 'how vehicles drive'],
  [/weather/, 'weather'],
];

// A word has to start one of the name's parts: "car" is not in "scarf".
const starts = things.map(([pattern, thing]) => ({
  pattern: new RegExp(`(?:^|[_\\W\\d])(?:${pattern.source})`),
  thing,
}));

/** The thing a name speaks of, when one of its words is known; null otherwise. */
function thingIn(name: string): string | null {
  const words = name.toLowerCase();
  return starts.find(({ pattern }) => pattern.test(words))?.thing ?? null;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line about `entry`, in words anyone can read. */
export function describe(entry: Entry): string {
  const kind = kindOf(entry);
  if (entry.kind === 'archive') {
    return archives[entry.name.toLowerCase().replace(/\d*\.rpf$/, '')] ?? kind.about;
  }
  if (entry.kind === 'folder') return 'Folder';
  if (entry.kind === 'resource' && entry.name.startsWith('0x')) return `${kind.label}, name not known`;
  const thing = thingIn(entry.name);
  // `_slod`, `_lod` and `_batchlod` copies stand in for the real thing from a distance.
  const far = /(?:^|_)(?:batch_?|s)?lod\d*(?:$|_)/i.test(entry.name);
  if (kind.family === 'model') {
    const what = thing ? capital(thing) : kind.about;
    return far ? `${what}, simple version for far away` : what;
  }
  if (!thing) return kind.about;
  if (kind.family === 'texture') return `Pictures for: ${thing}`;
  if (kind.family === 'code' || kind.family === 'data') return `${kind.about.split(',')[0]}, for: ${thing}`;
  return kind.about;
}
