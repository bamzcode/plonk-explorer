import type { Entry } from './fs';
import { resourceInfo } from './resource';

const names = new Map<string, string>();

/** The name an edit of `entry` gets in the mods folder: its own, with its extension when an archive left it out. */
export async function modFileName(root: string, entry: Entry): Promise<string> {
  if (entry.kind !== 'resource') return entry.name;
  let name = names.get(entry.path);
  if (name === undefined) {
    const { extension } = await resourceInfo(root, entry.path);
    name = extension ? `${entry.name}.${extension}` : entry.name;
    names.set(entry.path, name);
  }
  return name;
}
