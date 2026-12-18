import { ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { isEdited } from '../lib/edits';
import type { Entry } from '../lib/fs';
import { isList } from '../lib/types';
import { EntryIcon } from './EntryIcon';
import { EditedDot } from './ui';
import { useEdits } from './useEdits';

type FolderTreeProps = {
  /** What the game folder holds. */
  top: Entry[];
  /** The entries of a folder or an archive, once it has been read. */
  childrenOf: (path: string) => Entry[] | null;
  open: ReadonlySet<string>;
  /** The folder or archive on show. */
  current: string | null;
  /** The file picked in it. */
  selected: string | null;
  onToggle: (entry: Entry) => void;
  onNavigate: (entry: Entry) => void;
  /** A click on a file: shows it in the list that holds it. */
  onPick: (entry: Entry) => void;
  onActivate: (entry: Entry) => void;
  onMenu: (entry: Entry, x: number, y: number) => void;
};

type Node =
  | { kind: 'entry'; key: string; entry: Entry; depth: number; isOpen: boolean }
  | { kind: 'rest'; key: string; parent: Entry; depth: number; count: number };

const ROW = 30;
/** Files of an archive the tree shows: past that, its list (with its filter) is the place to look. */
const SHOWN = 400;

function flatten(
  entries: Entry[],
  parent: Entry | null,
  depth: number,
  props: Pick<FolderTreeProps, 'childrenOf' | 'open'>,
  into: Node[],
) {
  for (const entry of parent?.kind === 'archive' ? entries.slice(0, SHOWN) : entries) {
    const isOpen = isList(entry) && props.open.has(entry.path);
    into.push({ kind: 'entry', key: entry.path, entry, depth, isOpen });
    if (isOpen) flatten(props.childrenOf(entry.path) ?? [], entry, depth + 1, props, into);
  }
  if (parent?.kind === 'archive' && entries.length > SHOWN) {
    into.push({ kind: 'rest', key: `${parent.path}:rest`, parent, depth, count: entries.length - SHOWN });
  }
}

/** The files of the game as a tree; only the rows in view are drawn. */
export function FolderTree(props: FolderTreeProps) {
  const { top, childrenOf, open, current, selected } = props;
  const edits = useEdits();
  const nodes = useMemo(() => {
    const list: Node[] = [];
    flatten(top, null, 0, { childrenOf, open }, list);
    return list;
  }, [top, childrenOf, open]);
  const inTree = selected !== null && nodes.some((node) => node.key === selected);
  const target = inTree ? selected : current;
  /** The row the keyboard is on; follows what is on show. */
  const [cursor, setCursor] = useState<string | null>(target);
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 0 });

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => setView({ top: element.scrollTop, height: element.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  function reveal(index: number) {
    const element = host.current;
    if (!element || index < 0) return;
    const at = index * ROW;
    if (at < element.scrollTop) element.scrollTop = at;
    else if (at + ROW > element.scrollTop + element.clientHeight) {
      element.scrollTop = at + ROW - element.clientHeight;
    }
  }

  useEffect(() => {
    setCursor(target);
    reveal(nodes.findIndex((node) => node.key === target));
  }, [target]);

  const at = Math.max(
    nodes.findIndex((node) => node.key === cursor),
    0,
  );

  function move(index: number) {
    const to = Math.min(Math.max(index, 0), nodes.length - 1);
    const next = nodes[to];
    if (!next) return;
    setCursor(next.key);
    reveal(to);
  }

  function pick(node: Node) {
    setCursor(node.key);
    if (node.kind === 'rest') props.onNavigate(node.parent);
    else if (isList(node.entry)) props.onNavigate(node.entry);
    else props.onPick(node.entry);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const node = nodes[at];
    if (!node) return;
    const entry = node.kind === 'entry' ? node.entry : null;
    const isOpen = node.kind === 'entry' && node.isOpen;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowDown') move(at + 1);
    else if (event.key === 'ArrowUp') move(at - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(nodes.length - 1);
    else if (event.key === 'ArrowRight') {
      if (entry && isList(entry) && !isOpen) props.onToggle(entry);
      else if (isOpen) move(at + 1);
    } else if (event.key === 'ArrowLeft') {
      if (entry && isOpen) props.onToggle(entry);
      else {
        let parent = at - 1;
        while (parent > 0 && (nodes[parent]?.depth ?? 0) >= node.depth) parent -= 1;
        move(parent);
      }
    } else if (event.key === 'Enter' && entry) props.onActivate(entry);
    else if (event.key === ' ' || event.key === 'Enter') pick(node);
    else if (entry && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey))) {
      const row = host.current?.querySelector('[data-cursor]')?.getBoundingClientRect();
      if (row) props.onMenu(entry, row.left + 40, row.bottom);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  const first = Math.max(Math.floor(view.top / ROW) - 8, 0);
  const last = Math.min(Math.ceil((view.top + view.height) / ROW) + 8, nodes.length);
  const cursorKey = nodes[at]?.key;

  return (
    <div
      ref={host}
      role="tree"
      aria-label="Files of the game"
      tabIndex={0}
      aria-activedescendant={cursorKey ? `tree:${cursorKey}` : undefined}
      onKeyDown={onKeyDown}
      onScroll={(event) => setView({ top: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}
      className="group/tree min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-2 outline-none"
    >
      <div className="relative" style={{ height: nodes.length * ROW }}>
        {nodes.slice(first, last).map((node, offset) => {
          const entry = node.kind === 'entry' ? node.entry : null;
          const expandable = entry !== null && isList(entry);
          const isOpen = node.kind === 'entry' && node.isOpen;
          let look = '';
          if (node.key === selected) look = 'on';
          else if (node.key === current) look = inTree ? 'open' : 'on';
          const onCursor = node.key === cursorKey;
          return (
            <div
              key={node.key}
              id={`tree:${node.key}`}
              role="treeitem"
              tabIndex={-1}
              data-cursor={onCursor || undefined}
              aria-level={node.depth + 1}
              aria-expanded={expandable ? isOpen : undefined}
              aria-selected={look === 'on'}
              onClick={() => pick(node)}
              onDoubleClick={() => {
                if (entry && !isList(entry)) props.onActivate(entry);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                if (entry) props.onMenu(entry, event.clientX, event.clientY);
              }}
              style={{ top: (first + offset) * ROW, ['--d' as string]: node.depth }}
              className={`pk-node absolute inset-x-0 outline-none ${look} ${
                onCursor
                  ? 'group-focus-visible/tree:outline-2! group-focus-visible/tree:-outline-offset-2 group-focus-visible/tree:outline-accent!'
                  : ''
              }`}
            >
              <button
                type="button"
                tabIndex={-1}
                aria-label={isOpen ? 'Fold' : 'Unfold'}
                onClick={(event) => {
                  event.stopPropagation();
                  if (entry) props.onToggle(entry);
                }}
                className={`-m-1.5 grid size-6 shrink-0 place-items-center text-muted ${expandable ? '' : 'invisible'}`}
              >
                <ChevronRight size={13} className={isOpen ? 'rotate-90' : ''} aria-hidden />
              </button>
              {entry ? (
                <>
                  <EntryIcon entry={entry} open={isOpen} />
                  <span
                    className={`truncate ${entry.kind === 'resource' && entry.name.startsWith('0x') ? 'text-muted' : ''}`}
                  >
                    {entry.name}
                  </span>
                  {isEdited(edits, entry) && <EditedDot />}
                </>
              ) : (
                <span className="truncate text-muted">
                  {node.kind === 'rest' && `${node.count.toLocaleString('en-US')} more in the list`}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
