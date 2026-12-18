import { useEffect, useSyncExternalStore } from 'react';

import { currentEdits, isEdited, onEdits, readEdit } from '../lib/edits';
import type { Entry } from '../lib/fs';

/** The unsaved changes and the files of the mods folder, as they change. */
export function useEdits() {
  return useSyncExternalStore(onEdits, currentEdits);
}

/** The text of `entry` as the user changed it, saved or not; null when it is as the game has it. */
export function useOwnText(entry: Entry): string | null {
  const edits = useEdits();
  const edited = isEdited(edits, entry);
  useEffect(() => {
    // One that cannot be read shows the game's own text: opening it says what is wrong.
    if (edited) void readEdit(entry).catch(() => undefined);
  }, [edited, entry]);
  const change = edits.changes.get(entry.path)?.content;
  if (change) return change.kind === 'text' ? change.text : null;
  return edited ? (edits.texts.get(entry.path) ?? null) : null;
}
