/**
 * Nicknames and tags people give files and sounds, kept on this computer and shared as a file. A label is keyed by
 * what stays the same from one copy of the game to another: a file's path from the game folder (a resource's archive,
 * name and type), a sound's bank and id.
 */

/** A nickname, tags, or both. */
export type Label = { nickname?: string; tags: string[] };

export type Labels = { files: Record<string, Label>; sounds: Record<string, Label> };

export type LabelKind = keyof Labels;

const STORE = 'plonk.labels';
const NICKNAME = 80;
const TAG = 32;
const TAGS = 24;

const empty = (): Labels => ({ files: {}, sounds: {} });

/** A tag as it is kept: lower case, single spaces, no `#`. */
export function cleanTag(text: string): string {
  return text.replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, TAG);
}

/** The tags in `text`, split at commas. */
export function parseTags(text: string): string[] {
  return [...new Set(text.split(',').map(cleanTag).filter(Boolean))];
}

/** `label` as it is kept, or null when nothing is left of it. */
export function cleanLabel(label: Label): Label | null {
  const nickname = label.nickname?.trim().replace(/\s+/g, ' ').slice(0, NICKNAME);
  const tags = [...new Set(label.tags.map(cleanTag).filter(Boolean))].slice(0, TAGS);
  if (!nickname && tags.length === 0) return null;
  return nickname ? { nickname, tags } : { tags };
}

/** A label read from a file someone else made, or null when it is not one. */
function labelFrom(value: unknown): Label | null {
  if (typeof value !== 'object' || value === null) return null;
  const nickname: unknown = Reflect.get(value, 'nickname');
  const tags: unknown = Reflect.get(value, 'tags');
  return cleanLabel({
    nickname: typeof nickname === 'string' ? nickname : undefined,
    tags: Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : [],
  });
}

function recordFrom(value: unknown): Record<string, Label> {
  const record: Record<string, Label> = {};
  if (typeof value !== 'object' || value === null) return record;
  for (const [key, item] of Object.entries(value)) {
    const label = labelFrom(item);
    if (label && key.length <= 512) record[key] = label;
  }
  return record;
}

/** The labels in `text` (what {@link shareText} writes); throws when it is not such a file. */
export function parseShared(text: string): Labels {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Plonk Explorer tags file.');
  }
  if (typeof value !== 'object' || value === null || Reflect.get(value, 'plonk') !== 'labels') {
    throw new Error('This file is not a Plonk Explorer tags file.');
  }
  return { files: recordFrom(Reflect.get(value, 'files')), sounds: recordFrom(Reflect.get(value, 'sounds')) };
}

/** `labels` as a file to share. */
export function shareText(labels: Labels): string {
  return `${JSON.stringify({ plonk: 'labels', version: 1, ...labels }, null, 2)}\n`;
}

/**
 * Someone else's labels added to `mine`: their tags join yours, and their nickname is used where you gave none.
 * Returns the labels and how many changed.
 */
export function mergeLabels(mine: Labels, theirs: Labels): { labels: Labels; changed: number } {
  let changed = 0;
  const merged: Labels = { files: { ...mine.files }, sounds: { ...mine.sounds } };
  for (const kind of ['files', 'sounds'] as const) {
    for (const [key, label] of Object.entries(theirs[kind])) {
      const own = merged[kind][key];
      const next = cleanLabel({
        nickname: own?.nickname ?? label.nickname,
        tags: [...(own?.tags ?? []), ...label.tags],
      });
      if (!next || JSON.stringify(next) === JSON.stringify(own ?? null)) continue;
      merged[kind][key] = next;
      changed += 1;
    }
  }
  return { labels: merged, changed };
}

/** Every tag in use, the most used first. */
export function tagCounts(labels: Labels): [string, number][] {
  const counts = new Map<string, number>();
  for (const label of [...Object.values(labels.files), ...Object.values(labels.sounds)]) {
    for (const tag of label.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * Whether a row named `name` with `label` matches what was typed: `#radio` the rows tagged with a tag starting so,
 * other text the name, the nickname or a tag. `needle` is already lower case and trimmed.
 */
export function matchesLabel(needle: string, name: string, label: Label | null | undefined): boolean {
  if (!needle) return true;
  if (needle.startsWith('#')) {
    const tag = cleanTag(needle);
    return tag ? (label?.tags.some((own) => own.startsWith(tag)) ?? false) : true;
  }
  if (name.toLowerCase().includes(needle)) return true;
  if (!label) return false;
  return (label.nickname?.toLowerCase().includes(needle) ?? false) || label.tags.some((tag) => tag.includes(needle));
}

/** `path` from the game folder `root`, with forward slashes, in lower case. */
function fromRoot(root: string, path: string): string {
  const slashed = (text: string) => text.replaceAll('\\', '/').replace(/\/+$/, '');
  const base = slashed(root).toLowerCase();
  const full = slashed(path).toLowerCase();
  return (full.startsWith(`${base}/`) ? full.slice(base.length + 1) : full).replace(/^\/+/, '');
}

/** What a file is known by in a label: its path from the game folder; a resource, its archive, name and type. */
export function fileKey(root: string, entry: { path: string; name: string; kind: string; typeName?: string }): string {
  if (entry.kind !== 'resource') return fromRoot(root, entry.path);
  const archive = entry.path.slice(0, Math.max(entry.path.lastIndexOf('#'), 0)) || entry.path;
  return `${fromRoot(root, archive)}|${entry.name.toLowerCase()}|${(entry.typeName ?? '').toLowerCase()}`;
}

/** What a bank is known by in its sounds' labels: its name where it has one, else its id. */
export function bankKey(bank: { id: string; name: string | null }): string {
  return (bank.name ?? bank.id).toLowerCase();
}

/** What a sound is known by in a label: its bank and its id. */
export function soundKey(bank: { id: string; name: string | null }, stream: string): string {
  return `${bankKey(bank)}|${stream.toLowerCase()}`;
}

// What is kept on this computer, and who is told when it changes.

let kept: Labels | null = null;
const listeners = new Set<() => void>();

/** The labels kept on this computer. */
export function labels(): Labels {
  if (kept) return kept;
  try {
    const text = localStorage.getItem(STORE);
    kept = text ? parseShared(text) : empty();
  } catch {
    kept = empty();
  }
  return kept;
}

function keep(next: Labels) {
  kept = next;
  localStorage.setItem(STORE, shareText(next));
  for (const listener of listeners) listener();
}

/** Calls `listener` when the labels change; returns what stops it. */
export function onLabels(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Gives `key` the label `label`, or takes its label away when nothing is left of it. */
export function setLabel(kind: LabelKind, key: string, label: Label): void {
  const current = labels();
  const record = { ...current[kind] };
  const clean = cleanLabel(label);
  if (clean) record[key] = clean;
  else delete record[key];
  keep({ ...current, [kind]: record });
}

/** Adds the labels of a shared file; returns how many changed. */
export function addShared(text: string): number {
  const { labels: next, changed } = mergeLabels(labels(), parseShared(text));
  if (changed > 0) keep(next);
  return changed;
}
