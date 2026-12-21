import type { ClipDictionary } from './animations';

/** Words of a name that say what something is (`whale`, `humpback`), without the codes around them. */
const QUIET = new Set([
  'char',
  'fchar',
  'male',
  'female',
  'core',
  'bounds',
  'bipedbounds',
  'secmo',
  'base',
  'main',
  'move',
  'idle',
  'walk',
  'gameplay',
  'misc',
  'generic',
]);

function wordsOf(name: string): string[] {
  return name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 4 && !QUIET.has(word));
}

/** What is named like `name`: shares a word with it (`whale`, or `manta` inside `mantaoceanicgiant`). */
export function namedLike<T extends { name: string }>(name: string, items: T[]): T[] {
  const own = wordsOf(name);
  if (own.length === 0) return [];
  return items.filter((item) =>
    wordsOf(item.name).some((word) => own.some((mine) => mine.includes(word) || word.includes(mine))),
  );
}

/** Clip sets named like the model. */
export function setsFor(name: string, sets: ClipDictionary[]): ClipDictionary[] {
  return namedLike(name, sets);
}
