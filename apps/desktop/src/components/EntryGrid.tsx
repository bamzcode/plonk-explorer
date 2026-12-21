import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { formatSize } from '../lib/format';
import type { Entry } from '../lib/fs';
import { fileKey } from '../lib/labels';
import type { PickMode } from './DataTable';
import { Thumb } from './Thumb';
import { useLabels } from './useLabels';

const GAP = 12;
const WORDS = 58;
const LEAST = 150;

/** The files as pictures. Only the rows in view are drawn, so a picture is made for what one looks at. */
export function EntryGrid({
  root,
  entries,
  selected,
  picked,
  onPick,
  onOpen,
  onMenu,
  onUp,
  onPickAll,
  empty,
  resetKey,
}: {
  root: string;
  entries: Entry[];
  selected: string | null;
  picked: ReadonlySet<string>;
  onPick: (entry: Entry, mode: PickMode, entries: Entry[]) => void;
  onOpen: (entry: Entry) => void;
  onMenu: (entry: Entry, x: number, y: number) => void;
  onUp: () => void;
  onPickAll: (entries: Entry[]) => void;
  empty: ReactNode;
  resetKey: string;
}) {
  const labels = useLabels();
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 0, width: 0 });
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () =>
      setView({ top: element.scrollTop, height: element.clientHeight, width: element.clientWidth - 40 });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  const columns = Math.max(Math.floor((view.width + GAP) / (LEAST + GAP)), 1);
  const width = Math.max((view.width - GAP * (columns - 1)) / columns, 0);
  const picture = Math.round(width * 0.78);
  const row = picture + WORDS + GAP;
  const first = Math.max(Math.floor(view.top / row) - 1, 0);
  const last = Math.min(Math.ceil((view.top + view.height) / row) + 1, Math.ceil(entries.length / columns));

  function reveal(index: number) {
    const element = host.current;
    if (!element || index < 0) return;
    const top = Math.floor(index / columns) * row;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (top + row > element.scrollTop + element.clientHeight) element.scrollTop = top + row - element.clientHeight;
  }

  useEffect(() => {
    if (host.current) host.current.scrollTop = 0;
    reveal(entries.findIndex((entry) => entry.path === selected));
  }, [resetKey, width > 0]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = entries.findIndex((entry) => entry.path === selected);
    const entry = entries[index];
    const command = event.ctrlKey || event.metaKey;
    const page = Math.max(Math.floor(view.height / row), 1) * columns;
    const targets: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index + columns,
      ArrowUp: index - columns,
      PageDown: index + page,
      PageUp: index - page,
      Home: 0,
      End: entries.length - 1,
    };
    const target = event.altKey || command ? undefined : targets[event.key];
    if (target !== undefined) {
      const at = Math.min(Math.max(target, 0), entries.length - 1);
      const next = entries[at];
      if (next) onPick(next, event.shiftKey ? 'range' : 'one', entries);
      reveal(at);
    } else if (command && event.key.toLowerCase() === 'a') onPickAll(entries);
    else if (event.key === 'Enter' && entry) onOpen(entry);
    else if (event.key === 'Backspace') onUp();
    else if (entry && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey))) {
      const box = event.currentTarget.querySelector('[data-current]')?.getBoundingClientRect();
      if (box) onMenu(entry, box.left + 20, box.bottom - 20);
    } else return;
    event.preventDefault();
  }

  return (
    <div
      ref={host}
      role="listbox"
      aria-label="Files"
      aria-multiselectable
      tabIndex={0}
      onKeyDown={onKeyDown}
      onScroll={(event) => {
        const { scrollTop: top, clientHeight: height, clientWidth } = event.currentTarget;
        setView({ top, height, width: clientWidth - 40 });
      }}
      className="min-h-0 flex-1 scroll-y px-5 pt-1 focus-visible:-outline-offset-2"
    >
      {entries.length === 0 && <div className="px-5 py-14 text-center text-muted">{empty}</div>}
      <div className="relative" style={{ height: Math.ceil(entries.length / columns) * row }}>
        {entries.slice(first * columns, last * columns).map((entry, offset) => {
          const index = first * columns + offset;
          const on = picked.has(entry.path);
          const nickname = labels.files[fileKey(root, entry)]?.nickname;
          return (
            <div
              key={entry.path}
              role="option"
              tabIndex={-1}
              aria-selected={on}
              data-current={entry.path === selected || undefined}
              title={nickname ? `${nickname} (${entry.name})` : entry.name}
              onMouseDown={(event) => event.shiftKey && event.preventDefault()}
              onClick={(event) => {
                let mode: PickMode = 'one';
                if (event.shiftKey) mode = 'range';
                else if (event.ctrlKey || event.metaKey) mode = 'toggle';
                onPick(entry, mode, entries);
              }}
              onDoubleClick={() => onOpen(entry)}
              onContextMenu={(event) => {
                event.preventDefault();
                if (!on) onPick(entry, 'one', entries);
                onMenu(entry, event.clientX, event.clientY);
              }}
              style={{
                left: (index % columns) * (width + GAP),
                top: Math.floor(index / columns) * row,
                width,
                height: picture + WORDS,
              }}
              className={`absolute rounded-button p-1.5 text-center outline-none ${on ? 'bg-selected' : 'hover:bg-hover'}`}
            >
              <div style={{ height: picture - 8 }}>
                <Thumb root={root} entry={entry} className="size-full rounded-row bg-stage" />
              </div>
              <p className="truncate px-1 pt-2">{nickname ?? entry.name}</p>
              <p className="truncate text-small text-muted numbers">
                {entry.kind === 'folder' ? `${entry.items ?? 0} items` : formatSize(entry.size)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
