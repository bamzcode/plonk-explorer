// Edits wait here until they are saved: nothing is written before that, and the game's own files never are.
import { invoke } from '@tauri-apps/api/core';

import type { Entry } from './fs';
import { archiveOf } from './index';
import { modFileName } from './modName';

export type Change = {
  entry: Entry;
  /** The name the edit gets in the mods folder. */
  fileName: string;
  content: { kind: 'text'; text: string } | { kind: 'file'; source: string };
};

type Edits = {
  root: string | null;
  /** What is changed and not saved yet, by path. */
  changes: ReadonlyMap<string, Change>;
  /** The files of the mods folder, from it, in lower case and without extension: what marks an entry as edited. */
  saved: ReadonlySet<string>;
  /** The text of the saved edits that were opened or written, by the path of the original; null for one without. */
  texts: ReadonlyMap<string, string | null>;
};

let edits: Edits = { root: null, changes: new Map(), saved: new Set(), texts: new Map() };
const listeners = new Set<() => void>();

function publish(next: Partial<Edits>) {
  edits = { ...edits, ...next };
  for (const listener of listeners) listener();
}

export function currentEdits(): Edits {
  return edits;
}

export function onEdits(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const withoutExtension = (path: string) => path.replace(/\.[^./]+$/, '').toLowerCase();

/** Reads which files the mods folder of `root` holds; unsaved changes of another folder are dropped. */
export async function refreshMods(root: string): Promise<void> {
  if (edits.root !== root) publish({ root, changes: new Map(), saved: new Set(), texts: new Map() });
  const files = await invoke<string[]>('list_mods', { root });
  if (edits.root === root) publish({ saved: new Set(files.map(withoutExtension)) });
}

/** The path of an entry in the mods folder, the way {@link Edits.saved} writes it. */
export function modKey(root: string, entry: Entry): string {
  const file = entry.kind === 'resource' ? archiveOf(entry.path) : entry.path;
  const relative = file.slice(root.length).split(/[\\/]/).filter(Boolean).join('/');
  if (entry.kind === 'resource') return `${relative}/${entry.name}`.toLowerCase();
  return withoutExtension(relative.replace(/^mods\//i, ''));
}

/** Whether an entry has an edit, saved or not. */
export function isEdited({ root, changes, saved }: Edits, entry: Entry): boolean {
  if (changes.has(entry.path)) return true;
  return root !== null && saved.size > 0 && entry.kind !== 'folder' && saved.has(modKey(root, entry));
}

/** Reads the saved edit of a text once, for {@link Edits.texts}. */
export async function readEdit(entry: Entry): Promise<void> {
  const { root, texts } = edits;
  if (!root || texts.has(entry.path)) return;
  const name = await modFileName(root, entry);
  const text = await invoke<string | null>('read_mod', { root, path: entry.path, name });
  // Saved, or another folder opened, while it was read: what is known is newer.
  if (edits.root === root && !edits.texts.has(entry.path))
    publish({ texts: new Map(edits.texts).set(entry.path, text) });
}

/** Keeps what was typed until it is saved; `original` is what was there before. */
export function changeText(entry: Entry, fileName: string, text: string, original: string): void {
  const changes = new Map(edits.changes);
  // Typed back to what it was: no change any more.
  if (text === original) changes.delete(entry.path);
  else changes.set(entry.path, { entry, fileName, content: { kind: 'text', text } });
  publish({ changes });
}

export function changeFile(entry: Entry, fileName: string, source: string): void {
  const changes = new Map(edits.changes);
  changes.set(entry.path, { entry, fileName, content: { kind: 'file', source } });
  publish({ changes });
}

export function undoChange(path: string): void {
  const changes = new Map(edits.changes);
  changes.delete(path);
  publish({ changes });
}

/** Writes every change to the mods folder. What fails stays unsaved; the first problem is thrown once all are tried. */
export async function saveChanges(): Promise<{ written: string[] }> {
  const { root } = edits;
  if (!root) return { written: [] };
  const written: string[] = [];
  let problem: unknown = null;
  for (const change of edits.changes.values()) {
    const { entry, fileName, content } = change;
    const body = content.kind === 'text' ? { text: content.text } : { file: content.source };
    try {
      written.push(await invoke<string>('save_mod', { root, path: entry.path, name: fileName, content: body }));
      const changes = new Map(edits.changes);
      // Typed on while it was written: what came after is still to be saved.
      if (changes.get(entry.path) === change) changes.delete(entry.path);
      publish({ changes, texts: new Map(edits.texts).set(entry.path, content.kind === 'text' ? content.text : null) });
    } catch (error) {
      problem ??= `${entry.name}: ${String(error)}`;
    }
  }
  await refreshMods(root);
  if (problem !== null) throw new Error(String(problem));
  return { written };
}
