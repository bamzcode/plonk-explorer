import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

const ROW = 34;

/** A narrow list to pick one thing from, beside what it shows. Only the rows in view are drawn. */
export function PickList<T>({
  label,
  rows,
  rowKey,
  selected,
  onPick,
  children,
  hint,
  disabled,
  empty,
  className = 'w-[280px]',
}: {
  label: string;
  rows: T[];
  rowKey: (row: T) => string;
  selected: string | null;
  onPick: (row: T) => void;
  /** What a row says. */
  children: (row: T) => ReactNode;
  hint?: (row: T) => string;
  disabled?: (row: T) => boolean;
  empty: ReactNode;
  className?: string;
}) {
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
  // Another list, or a narrower one, starts at what is picked in it.
  useEffect(() => {
    if (host.current) host.current.scrollTop = 0;
    reveal(rows.findIndex((row) => rowKey(row) === selected));
  }, [rows]);

  function reveal(index: number) {
    const element = host.current;
    if (!element || index < 0) return;
    const top = index * ROW;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (top + ROW > element.scrollTop + element.clientHeight) element.scrollTop = top + ROW - element.clientHeight;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = rows.findIndex((row) => rowKey(row) === selected);
    const page = Math.max(Math.floor(view.height / ROW) - 1, 1);
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: page, PageUp: -page };
    let to = index + (steps[event.key] ?? 0);
    if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = rows.length - 1;
    else if (!(event.key in steps) || event.altKey) return;
    event.preventDefault();
    to = Math.min(Math.max(to, 0), rows.length - 1);
    const way = to >= index ? 1 : -1;
    while (rows[to] && disabled?.(rows[to] as T)) to += way;
    const next = rows[to];
    if (!next) return;
    onPick(next);
    reveal(to);
  }

  const first = Math.max(Math.floor(view.top / ROW) - 6, 0);
  const last = Math.min(Math.ceil((view.top + view.height) / ROW) + 6, rows.length);
  return (
    <div
      ref={host}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onScroll={(event) => setView({ top: event.currentTarget.scrollTop, height: event.currentTarget.clientHeight })}
      className={`shrink-0 scroll-y p-2 focus-visible:-outline-offset-2 ${className}`}
    >
      {rows.length === 0 && <p className="px-3 py-6 text-center text-muted">{empty}</p>}
      <div className="relative" style={{ height: rows.length * ROW }}>
        {rows.slice(first, last).map((row, offset) => {
          const key = rowKey(row);
          const on = key === selected;
          const off = disabled?.(row) ?? false;
          return (
            <div
              key={key}
              role="option"
              tabIndex={-1}
              aria-selected={on}
              aria-disabled={off}
              title={hint?.(row)}
              onClick={() => !off && onPick(row)}
              style={{ top: (first + offset) * ROW, height: ROW }}
              className={`absolute inset-x-0 flex items-center gap-3 rounded-row px-3 numbers ${off ? 'opacity-45' : ''} ${
                on ? 'bg-selected font-medium' : 'hover:bg-hover'
              }`}
            >
              {children(row)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
