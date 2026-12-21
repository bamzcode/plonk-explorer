import type { LucideIcon } from 'lucide-react';

import { copyText, reveal } from './actions';
import { formatOffset } from './format';
import type { Entry } from './fs';
import { formatHash, joaat } from './hash';
import { archiveOf } from './index';
import { fileManager } from './platform';

export type MenuItem =
  | {
      label: string;
      hint?: string;
      icon?: LucideIcon;
      /** A choice that is on or off, ticked when on. */
      checked?: boolean;
      disabled?: boolean;
      run: () => void;
    }
  | { separator: string };

/** Where a menu opens, and what it offers. */
export type MenuAt = { x: number; y: number; items: MenuItem[] };

/** What can be done with an entry here; what cannot is left out of its menu. */
export type EntryActions = {
  open: (() => void) | null;
  openInTab: (() => void) | null;
  favourite: { on: boolean; toggle: () => void } | null;
  exportIt: (() => void) | null;
  replace: (() => void) | null;
  /** Gives it a nickname and tags. */
  label: () => void;
  search: (query: string) => void;
};

/** What a right click on an entry offers: the everyday first, what copies its details after. */
export function entryMenu(entry: Entry, actions: EntryActions): MenuItem[] {
  // An unnamed resource goes by its offset: it has no name to hash or search.
  const named = !(entry.kind === 'resource' && entry.name.startsWith('0x'));
  const items: MenuItem[] = [];
  if (actions.open) items.push({ label: 'Open', hint: 'Enter', run: actions.open });
  if (actions.openInTab) items.push({ label: 'Open in a new tab', run: actions.openInTab });
  if (actions.favourite) {
    const { on, toggle } = actions.favourite;
    items.push({ label: on ? 'Remove from favourites' : 'Add to favourites', run: toggle });
  }
  items.push({ label: 'Nickname and tags…', run: actions.label });
  if (actions.exportIt) items.push({ label: 'Export…', run: actions.exportIt });
  if (actions.replace) items.push({ label: 'Replace with a file…', run: actions.replace });
  items.push({ separator: 'open' });
  if (entry.kind === 'resource' && named) {
    items.push({ label: 'Find this name everywhere', run: () => actions.search(entry.name) });
  }
  if (named) items.push({ label: 'Copy name', run: () => void copyText(entry.name) });
  if (entry.kind === 'resource' && named) {
    const hash = formatHash(joaat(entry.name));
    items.push({ label: 'Copy hash', hint: hash, run: () => void copyText(hash) });
  }
  if (entry.offset !== undefined) {
    const offset = formatOffset(entry.offset);
    items.push({ label: 'Copy offset', hint: offset, run: () => void copyText(offset) });
  }
  items.push(
    { label: 'Copy path', run: () => void copyText(entry.path) },
    { separator: 'copy' },
    {
      label: entry.kind === 'resource' ? `Show its archive in ${fileManager}` : `Show in ${fileManager}`,
      run: () => void reveal(entry.kind === 'resource' ? archiveOf(entry.path) : entry.path),
    },
  );
  return items;
}
