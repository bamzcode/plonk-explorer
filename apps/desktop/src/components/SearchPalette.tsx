import { ArrowRight, Database, type LucideIcon, Search, TextAlignStart } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { asEntry, type Favourite } from '../lib/favourites';
import type { Entry } from '../lib/fs';
import { type IndexStatus, type SearchView, searchIndex } from '../lib/index';
import type { Section } from '../lib/places';
import { sectionInfo, sections } from '../lib/sections';
import { describeWhere } from '../lib/types';
import { EntryIcon } from './EntryIcon';
import { useSettled } from './preview';
import { sectionIcons } from './sectionIcons';
import { Spinner } from './skeleton';
import { Dialog, Key } from './ui';

const SHOWN = 40;

type Row = { key: string; lead: ReactNode; name: string; about: string; run: () => void };

/** The filters a search understands, for those who type them. */
const hints: [string, string][] = [
  ['type:drawable', 'a type'],
  ['in:levels', 'an archive'],
  ['size:>1mb', 'a size'],
];

/** Finds anything by its name, from anywhere: files of the whole game, pages, and what was opened last. */
export function SearchPalette({
  root,
  status,
  indexing,
  recent,
  initial,
  onClose,
  onOpen,
  onSection,
  onAll,
  onText,
  onIndex,
}: {
  root: string;
  status: IndexStatus | null;
  indexing: boolean;
  recent: Favourite[];
  initial: string;
  onClose: () => void;
  onOpen: (entry: Entry | Favourite) => void;
  onSection: (section: Section) => void;
  /** Every result, as a list in the tab. */
  onAll: (query: string) => void;
  /** The same words, in what the game says. */
  onText: (query: string) => void;
  onIndex: () => void;
}) {
  const [query, setQuery] = useState(initial);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const text = query.trim();
  const ready = (status?.resources ?? 0) > 0;
  const found = useSettled(text, text && ready ? () => searchIndex(root, text) : null, 140);
  // The last results stay while the next ones are looked for: the list does not blink at every letter.
  const [view, setView] = useState<SearchView | null>(null);
  useEffect(() => {
    if (found.state === 'ready') setView(found.value);
    if (found.state === 'idle') setView(null);
  }, [found]);

  const groups = useMemo(() => {
    const icon = (Icon: LucideIcon) => <Icon size={18} className="text-muted" aria-hidden />;
    const run = (action: () => void) => () => {
      onClose();
      action();
    };
    const entryRow = (entry: Entry | Favourite): Row => {
      const full = 'size' in entry ? entry : asEntry(entry);
      return {
        key: full.path,
        lead: <EntryIcon entry={full} size={18} />,
        name: full.name,
        about: describeWhere(full),
        run: run(() => onOpen(entry)),
      };
    };
    const needle = text.toLowerCase();
    const pages: Row[] = [sectionInfo('home'), ...sections]
      .filter((section) => !needle || `${section.label} ${section.hint}`.toLowerCase().includes(needle))
      .map((section) => ({
        key: `page:${section.id}`,
        lead: icon(sectionIcons[section.id]),
        name: section.label,
        about: section.hint,
        run: run(() => onSection(section.id)),
      }));
    if (!text) {
      return [
        { title: 'Opened last', rows: recent.slice(0, 6).map(entryRow) },
        { title: 'Pages', rows: pages },
      ].filter((group) => group.rows.length > 0);
    }
    const more: Row[] = [];
    if (view && view.entries.length > 0) {
      const count = `${view.entries.length.toLocaleString('en-US')}${view.truncated ? '+' : ''}`;
      more.push({
        key: 'all',
        lead: icon(ArrowRight),
        name: `See all ${count} files`,
        about: 'As a list, to sort and export',
        run: run(() => onAll(text)),
      });
    }
    more.push({
      key: 'text',
      lead: icon(TextAlignStart),
      name: `Find “${text}” in the game’s text`,
      about: 'Subtitles, menus and messages',
      run: run(() => onText(text)),
    });
    if (!ready && !indexing) {
      more.unshift({
        key: 'index',
        lead: icon(Database),
        name: 'Read the whole game to search its files',
        about: 'Once, in the background',
        run: run(onIndex),
      });
    }
    return [
      { title: 'Files', rows: (view?.entries ?? []).slice(0, SHOWN).map(entryRow) },
      { title: 'Pages', rows: pages.slice(0, 4) },
      { title: 'More', rows: more },
    ].filter((group) => group.rows.length > 0);
  }, [text, view, recent, ready, indexing]);

  const rows = groups.flatMap((group) => group.rows);
  useEffect(() => setAt(0), [text]);
  const current = rows[Math.min(at, rows.length - 1)];

  function move(step: number) {
    const next = (at + step + rows.length) % Math.max(rows.length, 1);
    setAt(next);
    requestAnimationFrame(() => list.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest' }));
  }

  return (
    <Dialog label="Search the whole game" onClose={onClose} className="mt-[92px]! w-[660px]">
      <div className="flex h-[62px] items-center gap-3.5 border-b border-line px-5 text-muted">
        {found.state === 'loading' ? <Spinner size={20} /> : <Search size={20} aria-hidden />}
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette"
          aria-activedescendant={current ? `palette:${current.key}` : undefined}
          aria-label="Search the whole game"
          placeholder="Search the whole game"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') move(1);
            else if (event.key === 'ArrowUp') move(-1);
            else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && text) {
              onClose();
              onAll(text);
            } else if (event.key === 'Enter') current?.run();
            else return;
            event.preventDefault();
          }}
          className="min-w-0 flex-1 text-search text-text outline-none!"
        />
        <Key>Esc</Key>
      </div>
      <div
        ref={list}
        id="palette"
        role="listbox"
        aria-label="Results"
        className="max-h-[min(440px,56vh)] overflow-y-auto p-2"
      >
        {indexing && text && (
          <p className="px-3 py-2 text-small text-muted">The game is still being read: more files will show up.</p>
        )}
        {found.state === 'failed' && <p className="px-3 py-2 text-danger select-text">{found.error}</p>}
        {text && ready && found.state === 'ready' && found.value.entries.length === 0 && (
          <p className="px-3 py-3 text-muted">No file has that in its name.</p>
        )}
        {groups.map((group) => (
          <div key={group.title} role="group" aria-label={group.title}>
            <h3 className="px-3 pt-2.5 pb-1 text-small font-medium text-muted">{group.title}</h3>
            {group.rows.map((row) => {
              const on = row === current;
              return (
                <div
                  key={row.key}
                  id={`palette:${row.key}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={on}
                  data-on={on || undefined}
                  onMouseMove={() => {
                    if (!on) setAt(rows.indexOf(row));
                  }}
                  onClick={row.run}
                  className={`flex h-11 items-center gap-3.5 rounded-control px-3 outline-none ${on ? 'bg-selected' : ''}`}
                >
                  {row.lead}
                  <span className="max-w-[58%] shrink-0 truncate font-medium">{row.name}</span>
                  <span className="min-w-0 truncate text-muted">{row.about}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <footer className="flex h-11 items-center gap-4 border-t border-line px-5 text-status whitespace-nowrap text-muted">
        {hints.map(([code, what]) => (
          <button
            key={code}
            type="button"
            onClick={() => setQuery(`${query.trim()} ${code}`.trim())}
            title="Add it to the search"
          >
            <span className="font-mono text-text">{code}</span> {what}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-1.5">
          <Key>↑</Key>
          <Key>↓</Key> move <Key>Enter</Key> open
        </span>
      </footer>
    </Dialog>
  );
}
