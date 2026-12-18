// What the app can do with a file, from the type the backend gives it.
import { describe } from './describe';
import { extensionOf } from './format';
import type { Entry } from './fs';

/** Resource types shown as text, and as 3D models. */
export const TEXT_TYPES: ReadonlySet<string> = new Set(['XML Document', 'Text']);
export const MODEL_TYPES: ReadonlySet<string> = new Set(['Drawable', 'Fragment', 'Drawable Dictionary']);
/** Types with a picture of their own for lists. */
export const TEXTURE_TYPES: ReadonlySet<string> = new Set(['Texture Dictionary', 'DDS Texture']);
/** Self-describing metadata, shown as JSON or XML: it reads, but cannot be written back. */
export const METADATA_TYPES: ReadonlySet<string> = new Set(['Metadata', 'PSO Metadata', 'Binary XML']);
/** Objects of the engine that may be a collision or a navigation mesh. */
export const OBJECT_TYPE = 'RAGE Object';

/** Whether an entry opens on its own, rather than as a list. */
export function isViewable(entry: Entry): boolean {
  return entry.kind === 'file' || entry.kind === 'resource';
}

export function isList(entry: Entry): boolean {
  return entry.kind === 'folder' || entry.kind === 'archive';
}

/** What a thumbnail of an entry shows; null when it has none. */
export function pictureOf(entry: Entry): 'model' | 'texture' | null {
  if (entry.kind !== 'resource') return null;
  if (MODEL_TYPES.has(entry.typeName ?? '')) return 'model';
  return TEXTURE_TYPES.has(entry.typeName ?? '') ? 'texture' : null;
}

/** Why the text of an entry cannot be edited here; null when it can. */
export function whyNotEditable(entry: Entry, text: string, truncated: boolean): string | null {
  const readable = entry.kind === 'file' || TEXT_TYPES.has(entry.typeName ?? '');
  if (!readable) return 'The game keeps this one in its own form. It reads here, but only another file can replace it.';
  if (truncated) return 'Only the start of this file is shown, so it cannot be edited here.';
  if (text.includes('�')) return 'Some of this file is not text, so editing it here would break it.';
  return null;
}

/** The line under the name of an entry: its description, and where it is for a search result. */
export function describeWhere(entry: Entry): string {
  return entry.location ? `${describe(entry)}, in ${entry.location}` : describe(entry);
}

export function isMovie(entry: Entry): boolean {
  return entry.typeName === 'Bink Video' || ['bk2', 'bik'].includes(extensionOf(entry.name) ?? '');
}
