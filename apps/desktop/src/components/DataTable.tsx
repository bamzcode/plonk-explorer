import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { MenuItem } from '../lib/entryMenu';
import { ContextMenu } from './ContextMenu';

/** One column of a {@link DataTable}. */
export type Column<T> = {
  id: string;
  label: string;
  /** A CSS grid track: `minmax(0,2fr)`, `110px`. */
  width: string;
  /** What the column is sorted by; no sorting without it. */
  sort?: (row: T) => string | number | null;
  cell: (row: T) => ReactNode;
  align?: 'right';
  /** Off until it is turned on from the columns menu. */
  extra?: boolean;
  /** The least width of the table it shows at: narrower, it makes room for the others. */
  from?: number;
  /** In the text colour rather than the quiet one. */
  strong?: boolean;
};

type Sort = { id: string; descending: boolean };

/** How a click picks: alone, added to what is picked (Ctrl, Cmd), or everything up to it (Shift). */
export type PickMode = 'one' | 'toggle' | 'range';

const ROW = 42;
/** Pixels rendered above and below the view, so fast scrolling does not show blanks. */
const OVERSCAN = 420;
/** How long a pause ends the name being typed to jump to. */
const TYPING_PAUSE = 800;

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function compare(a: string | number | null, b: string | number | null): number {
  // What has no value goes last, whichever way the column is sorted.
  if (a === null || a === '') return b === null || b === '' ? 0 : 1;
  if (b === null || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

function sorted<T>(rows: T[], column: Column<T> | undefined, descending: boolean): T[] {
  const by = column?.sort;
  if (!by) return rows;
  const keyed = rows.map((row) => ({ row, key: by(row) }));
  keyed.sort((a, b) => {
    const empty = a.key === null || a.key === '' || b.key === null || b.key === '';
    const order = compare(a.key, b.key);
    return descending && !empty ? -order : order;
  });
  return keyed.map(({ row }) => row);
}

/** What of the list is in view; `bar` is the room its scroll bar takes, which the titles leave free too. */
const viewOf = (element: HTMLElement) => ({
  top: element.scrollTop,
  height: element.clientHeight,
  width: element.clientWidth,
  bar: element.offsetWidth - element.clientWidth,
});

const hiddenKey = (id: string) => `plonk.columns.${id}`;

function readShown(id: string): Record<string, boolean> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(hiddenKey(id)) ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    return Object.fromEntries(Object.entries(stored).filter(([, value]) => typeof value === 'boolean'));
  } catch {
    return {};
  }
}

/**
 * The list of every page: rows of one height, of which only the ones in view are drawn (archives hold hundreds of
 * thousands), sorted by a click on a title, walked with the arrow keys. Click picks, a double click or Enter opens,
 * a right click or the menu key shows actions, letters jump to a name.
 */
export function DataTable<T>({
  id,
  label,
  rows,
  columns,
  rowKey,
  name,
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
  /** Names the table, so the columns turned on are remembered. */
  id: string;
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** What letters typed jump to. */
  name: (row: T) => string;
  selected: string | null;
  /** Everything picked, when several rows can be; `selected` is the one the keyboard is on. */
  picked?: ReadonlySet<string>;
  onPick: (row: T, mode: PickMode, rows: T[]) => void;
  onOpen?: (row: T) => void;
  onMenu?: (row: T, x: number, y: number) => void;
  onUp?: () => void;
  onPickAll?: (rows: T[]) => void;
  empty: ReactNode;
  /** Another value: another list, which starts at the top (or at what is selected in it). */
  resetKey?: unknown;
}) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [shown, setShown] = useState(() => readShown(id));
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [view, setView] = useState({ top: 0, height: 0, width: 0, bar: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });

  const sortColumn = sort ? columns.find((column) => column.id === sort.id) : undefined;
  // The columns are made anew at every render of the page: only what the sort stands on counts.
  const ordered = useMemo(
    () => (sort ? sorted(rows, sortColumn, sort.descending) : rows),
    [rows, sort?.id, sort?.descending],
  );
  const isOn = (column: Column<T>) => shown[column.id] ?? !column.extra;
  const visible = columns.filter(
    (column) => isOn(column) && (!column.from || !view.width || view.width >= column.from),
  );
  const tracks = visible.map((column) => column.width).join(' ');
  const grid = { gridTemplateColumns: tracks };

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => setView(viewOf(element));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  // Another list starts at the top, or at the row picked in it.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const index = selected === null ? -1 : ordered.findIndex((row) => rowKey(row) === selected);
    const top = index * ROW;
    if (index === -1) element.scrollTop = 0;
    else if (top < element.scrollTop || top + ROW > element.scrollTop + element.clientHeight) {
      element.scrollTop = Math.max(top - element.clientHeight / 2, 0);
    }
  }, [resetKey]);

  function reveal(index: number) {
    const element = scroller.current;
    if (!element) return;
    const top = index * ROW;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (top + ROW > element.scrollTop + element.clientHeight) element.scrollTop = top + ROW - element.clientHeight;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const index = selected === null ? -1 : ordered.findIndex((row) => rowKey(row) === selected);
    const page = Math.max(Math.floor(view.height / ROW) - 1, 1);
    const targets: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      PageDown: index + page,
      PageUp: index - page,
      Home: 0,
      End: ordered.length - 1,
    };
    const command = event.ctrlKey || event.metaKey;
    const target = event.altKey || command ? undefined : targets[event.key];
    const row = ordered[index];
    if (target !== undefined) {
      event.preventDefault();
      const at = Math.min(Math.max(target, 0), ordered.length - 1);
      const next = ordered[at];
      if (!next) return;
      onPick(next, event.shiftKey && picked ? 'range' : 'one', ordered);
      reveal(at);
    } else if (command && event.key.toLowerCase() === 'a' && onPickAll) {
      event.preventDefault();
      onPickAll(ordered);
    } else if (event.key === 'Enter' && row) onOpen?.(row);
    else if (event.key === 'Backspace') onUp?.();
    else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      const box = event.currentTarget.querySelector('[data-current]')?.getBoundingClientRect();
      if (!row || !box || !onMenu) return;
      event.preventDefault();
      onMenu(row, box.left + 40, box.bottom);
    } else if (/^[\w.-]$/.test(event.key) && !command && !event.altKey) {
      const continues = event.timeStamp - typed.current.at < TYPING_PAUSE;
      const text = (continues ? typed.current.text : '') + event.key.toLowerCase();
      typed.current = { text, at: event.timeStamp };
      // A longer word may still match the row one is on; a first letter moves on from it.
      const from = text.length > 1 ? Math.max(index, 0) : index + 1;
      const starts = (candidate: T) => name(candidate).toLowerCase().startsWith(text);
      const after = ordered.findIndex((candidate, at) => at >= from && starts(candidate));
      const found = after === -1 ? ordered.findIndex(starts) : after;
      const next = ordered[found];
      if (!next) return;
      onPick(next, 'one', ordered);
      reveal(found);
    }
  }

  function toggleSort(column: Column<T>) {
    if (!column.sort) return;
    // Numbers sort down first: the biggest is what one looks for. A third click goes back to the order they came in.
    const first = column.align === 'right';
    if (sort?.id !== column.id) setSort({ id: column.id, descending: first });
    else setSort(sort.descending === first ? { id: column.id, descending: !first } : null);
  }

  const columnMenu: MenuItem[] = columns.slice(1).map((column) => ({
    label: column.label,
    checked: isOn(column),
    run: () => {
      const next = { ...shown, [column.id]: !isOn(column) };
      setShown(next);
      localStorage.setItem(hiddenKey(id), JSON.stringify(next));
    },
  }));

  const first = Math.max(Math.floor((view.top - OVERSCAN) / ROW), 0);
  const last = Math.min(Math.ceil((view.top + view.height + OVERSCAN) / ROW), ordered.length);

  return (
    <div
      tabIndex={0}
      role="grid"
      aria-label={label}
      aria-rowcount={rows.length}
      aria-multiselectable={picked !== undefined}
      aria-activedescendant={selected === null ? undefined : `${id}:${selected}`}
      onKeyDown={onKeyDown}
      className="flex min-h-0 min-w-0 flex-1 flex-col focus-visible:-outline-offset-2"
    >
      <div
        role="row"
        tabIndex={-1}
        onContextMenu={(event) => {
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY });
        }}
        style={{ marginRight: view.bar + 10 }}
        className="relative ml-5 flex h-[34px] shrink-0 items-center border-b border-line pr-8 font-medium text-muted"
      >
        <div className="grid min-w-0 flex-1 items-center" style={grid}>
          {visible.map((column) => {
            const active = sort?.id === column.id;
            let direction: 'ascending' | 'descending' | 'none' = 'none';
            if (active) direction = sort.descending ? 'descending' : 'ascending';
            return (
              <span
                key={column.id}
                role="columnheader"
                tabIndex={-1}
                aria-sort={direction}
                className={`flex min-w-0 px-2.5 ${column.align === 'right' ? 'justify-end' : ''}`}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={!column.sort}
                  onClick={() => toggleSort(column)}
                  className={`inline-flex h-7 min-w-0 items-center gap-1.5 ${active ? 'text-text' : 'enabled:hover:text-text'}`}
                >
                  <span className="truncate">{column.label}</span>
                  {active && (sort.descending ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
                </button>
              </span>
            );
          })}
        </div>
        <button
          type="button"
          aria-label="Choose columns"
          title="Choose columns"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setMenu({ x: box.right - 218, y: box.bottom + 4 });
          }}
          className="absolute right-0 grid size-7 place-items-center rounded-mini hover:bg-hover"
        >
          <Columns3 size={15} aria-hidden />
        </button>
      </div>
      <div
        ref={scroller}
        onScroll={(event) => setView(viewOf(event.currentTarget))}
        className="min-h-0 flex-1 scroll-y pt-1 pr-0 pl-2.5"
      >
        {ordered.length === 0 && <div className="px-5 py-14 text-center text-muted">{empty}</div>}
        <div className="relative mx-2.5" style={{ height: ordered.length * ROW + (ordered.length ? 12 : 0) }}>
          {ordered.slice(first, last).map((row, offset) => {
            const key = rowKey(row);
            const current = key === selected;
            const on = picked ? picked.has(key) : current;
            return (
              <div
                key={key}
                id={`${id}:${key}`}
                role="row"
                tabIndex={-1}
                aria-rowindex={first + offset + 1}
                aria-selected={on}
                data-current={current || undefined}
                onMouseDown={(event) => {
                  // Shift picks a range: it must not select the text between.
                  if (event.shiftKey) event.preventDefault();
                }}
                onClick={(event: MouseEvent) => {
                  let mode: PickMode = 'one';
                  if (picked && event.shiftKey) mode = 'range';
                  else if (picked && (event.ctrlKey || event.metaKey)) mode = 'toggle';
                  onPick(row, mode, ordered);
                }}
                onDoubleClick={() => onOpen?.(row)}
                onContextMenu={(event) => {
                  if (!onMenu) return;
                  event.preventDefault();
                  if (!on) onPick(row, 'one', ordered);
                  onMenu(row, event.clientX, event.clientY);
                }}
                style={{ top: (first + offset) * ROW, height: ROW }}
                className={`absolute inset-x-[-10px] flex items-center rounded-control px-2.5 pr-[42px] outline-none ${
                  on ? 'bg-selected' : 'hover:bg-hover'
                }`}
              >
                <div className="grid min-w-0 flex-1 items-center" style={grid}>
                  {visible.map((column, index) => (
                    <span
                      key={column.id}
                      role="gridcell"
                      tabIndex={-1}
                      className={`min-w-0 truncate px-2.5 numbers ${column.align === 'right' ? 'text-right' : ''} ${
                        index === 0 || column.strong ? '' : 'text-muted'
                      } ${index === 0 && on ? 'font-medium' : ''}`}
                    >
                      {column.cell(row)}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {menu && <ContextMenu menu={{ ...menu, items: columnMenu }} onClose={() => setMenu(null)} />}
    </div>
  );
}

/** A name with what goes before it: an icon or a picture. */
export function NameCell({ lead, children, after }: { lead?: ReactNode; children: ReactNode; after?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {lead}
      <span className="truncate">{children}</span>
      {after}
    </span>
  );
}

/** An exact name, hash or number of the game's own, in the code face. */
export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-code">{children}</span>;
}
