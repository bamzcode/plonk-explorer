import { useCallback, useEffect, useRef, useState } from 'react';

import { isArchivePath, type Listing, listPath, onArchiveProgress, type ScanProgress } from '../lib/fs';

/** What is known of the folder or archive at a path. */
export type ListingState =
  | { state: 'loading'; progress: ScanProgress | null }
  | { state: 'ready'; listing: Listing }
  | { state: 'failed'; error: string };

/** Archives kept in memory at once: some hold hundreds of thousands of files. */
const KEPT = 8;

/**
 * The folders and archives read so far, by path. Reading one never cancels another: the tree and every tab can wait
 * for their own.
 */
export function useListings(root: string | null, onArchive: () => void) {
  const [states, setStates] = useState<Readonly<Record<string, ListingState>>>({});
  const latest = useRef(states);
  latest.current = states;
  const busy = useRef(new Set<string>());
  const order = useRef<string[]>([]);
  /** The folder the lists belong to: an answer for another one comes too late. */
  const owner = useRef(root);
  const announce = useRef(onArchive);
  announce.current = onArchive;

  const put = useCallback((path: string, state: ListingState) => {
    setStates((previous) => ({ ...previous, [path]: state }));
  }, []);

  /** Reads `path` again, whatever is known of it; what is on show stays until the answer comes. */
  const read = useCallback(
    async (path: string, from: string | null = owner.current): Promise<Listing | null> => {
      if (!from || busy.current.has(path)) return null;
      busy.current.add(path);
      if (latest.current[path]?.state !== 'ready') put(path, { state: 'loading', progress: null });
      try {
        const listing = await listPath(from, path);
        if (owner.current !== from) return null;
        if (isArchivePath(path)) {
          order.current = [...order.current.filter((other) => other !== path), path];
          const gone = order.current.splice(0, Math.max(order.current.length - KEPT, 0));
          if (gone.length > 0) {
            setStates((previous) =>
              Object.fromEntries(Object.entries(previous).filter(([key]) => !gone.includes(key))),
            );
          }
          announce.current();
        }
        put(path, { state: 'ready', listing });
        return listing;
      } catch (error) {
        if (owner.current === from) put(path, { state: 'failed', error: String(error) });
        return null;
      } finally {
        busy.current.delete(path);
      }
    },
    [put],
  );

  /** Reads `path` unless it is known or on its way. */
  const need = useCallback(
    (path: string) => {
      const state = latest.current[path]?.state;
      if (state !== 'ready' && state !== 'failed') void read(path);
    },
    [read],
  );

  /** Starts over with the lists of another game folder. */
  const restart = useCallback((next: string | null, first: Listing | null) => {
    owner.current = next;
    order.current = [];
    busy.current.clear();
    setStates(first ? { [first.path]: { state: 'ready', listing: first } } : {});
  }, []);

  useEffect(() => {
    const stop = onArchiveProgress((progress) => {
      setStates((previous) =>
        previous[progress.archive]?.state === 'loading'
          ? { ...previous, [progress.archive]: { state: 'loading', progress } }
          : previous,
      );
    });
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  return { states, read, need, restart };
}
