import type { Vehicle } from './catalog';
import type { Character } from './characters';
import type { Garment } from './clothes';
import type { Entry } from './fs';
import type { Interior } from './map';
import type { Weapon } from './weapons';

/** Where a tab starts: the library, what was opened last, the favourites. */
export type HomePlace = { kind: 'home' };

/** A folder or an archive listed in the explorer. */
export type ListPlace = { kind: 'list'; path: string };

/** Results of a search through the index, shown like a list. */
export type SearchPlace = { kind: 'search'; query: string; entries: Entry[]; truncated: boolean };

/** A file or resource open on its own, in place of the list it was opened from. */
export type ViewerPlace = { kind: 'viewer'; entry: Entry; from: ListPlace | SearchPlace };

/** A section of game data, or one of its items open on its own. */
export type SectionPlace =
  | { kind: 'section'; section: 'vehicles'; item: Vehicle | null }
  | { kind: 'section'; section: 'characters'; item: Character | null }
  | { kind: 'section'; section: 'clothes'; item: Garment | null }
  | { kind: 'section'; section: 'weapons'; item: Weapon | null }
  | {
      kind: 'section';
      section: 'animations' | 'cutscenes' | 'audio' | 'text' | 'shaders' | 'mining' | 'map';
      item: null;
    }
  | { kind: 'section'; section: 'interiors'; item: Interior | null };

/** Everywhere Back and Forward can lead. */
export type Place = HomePlace | ListPlace | SearchPlace | ViewerPlace | SectionPlace;

export type Section = 'home' | 'explorer' | SectionPlace['section'];

export function sectionOf(place: Place): Section {
  if (place.kind === 'home') return 'home';
  return place.kind === 'section' ? place.section : 'explorer';
}

/** The section's own page, without an item open. */
export function sectionRoot(section: SectionPlace['section']): SectionPlace {
  return { kind: 'section', section, item: null };
}

/** The list a place of the explorer rests on; null elsewhere. */
export function listOf(place: Place): ListPlace | SearchPlace | null {
  if (place.kind === 'section' || place.kind === 'home') return null;
  return place.kind === 'viewer' ? place.from : place;
}

/** How the item open in a section is called. */
export function itemName(place: SectionPlace): string | null {
  if (!place.item) return null;
  if (place.section === 'vehicles') return place.item.displayName ?? place.item.model ?? place.item.modelHash;
  if (place.section === 'characters') return place.item.display ?? place.item.name;
  if (place.section === 'clothes') return place.item.label;
  return place.item.name;
}

export type History = { stack: Place[]; index: number };

/** `place` visited from where the history stands; what was ahead is dropped. */
export function visit(history: History, place: Place): History {
  const stack = [...history.stack.slice(0, history.index + 1), place];
  return { stack, index: stack.length - 1 };
}

/** Where Up leads: out of the open item, then home from a section or the parent folder (null: nowhere). */
export function upFrom(place: Place, parent: string | null): Place | null {
  if (place.kind === 'viewer') return place.from;
  if (place.kind === 'section') return place.item ? sectionRoot(place.section) : { kind: 'home' };
  if (place.kind === 'search') return { kind: 'home' };
  return parent === null ? null : { kind: 'list', path: parent };
}

/** The folder or archive that holds `path` (`<archive>#<offset>` for a resource). */
export function holderOf(path: string): string {
  const hash = /\.rpf#[0-9a-f]+$/i.test(path) ? path.lastIndexOf('#') : -1;
  if (hash !== -1) return path.slice(0, hash);
  return path.replace(/[\\/][^\\/]+[\\/]?$/, '');
}

/** The folders from just under `root` down to what holds `path`, the outermost first. */
export function foldersTo(root: string, path: string): string[] {
  const folders: string[] = [];
  for (let at = holderOf(path); at.length > root.length && at.startsWith(root); at = holderOf(at)) folders.unshift(at);
  return folders;
}
