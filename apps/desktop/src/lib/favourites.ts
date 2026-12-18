import type { Entry, EntryKind } from './fs';

/** Something kept at hand: enough to show it and to open it, without reading its archive. */
export type Favourite = Pick<Entry, 'name' | 'path' | 'kind' | 'typeName'>;

const favouriteKey = (root: string) => `plonk.favourites.${root}`;
const recentKey = (root: string) => `plonk.recent.${root}`;
const gamesKey = 'plonk.games';
const RECENT = 12;

const kinds: ReadonlySet<EntryKind> = new Set<EntryKind>(['folder', 'archive', 'file', 'resource']);

function isFavourite(value: unknown): value is Favourite {
  if (typeof value !== 'object' || value === null) return false;
  const typeName: unknown = Reflect.get(value, 'typeName');
  return (
    typeof Reflect.get(value, 'name') === 'string' &&
    typeof Reflect.get(value, 'path') === 'string' &&
    kinds.has(Reflect.get(value, 'kind')) &&
    (typeName === undefined || typeof typeName === 'string')
  );
}

function read<T>(key: string, is: (value: unknown) => value is T): T[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(stored) ? stored.filter(is) : [];
  } catch {
    return [];
  }
}

const strip = ({ name, path, kind, typeName }: Favourite): Favourite => ({ name, path, kind, typeName });

export function favourites(root: string): Favourite[] {
  return read(favouriteKey(root), isFavourite);
}

/** Keeps `entry` at hand, or lets it go when it was. */
export function toggleFavourite(root: string, entry: Favourite): Favourite[] {
  const known = favourites(root);
  const without = known.filter((other) => other.path !== entry.path);
  const next = without.length < known.length ? without : [...known, strip(entry)];
  localStorage.setItem(favouriteKey(root), JSON.stringify(next));
  return next;
}

/** What was opened last, the latest first. */
export function recent(root: string): Favourite[] {
  return read(recentKey(root), isFavourite);
}

export function addRecent(root: string, entry: Favourite): Favourite[] {
  const next = [strip(entry), ...recent(root).filter((other) => other.path !== entry.path)].slice(0, RECENT);
  localStorage.setItem(recentKey(root), JSON.stringify(next));
  return next;
}

/** The game folders opened before, the latest first. */
export function knownGames(): string[] {
  return read(gamesKey, (value): value is string => typeof value === 'string');
}

export function rememberGame(root: string): void {
  localStorage.setItem(gamesKey, JSON.stringify([root, ...knownGames().filter((other) => other !== root)].slice(0, 6)));
}

/** A favourite as an entry of a list. */
export function asEntry(favourite: Favourite): Entry {
  return { ...favourite, size: 0, items: null };
}
