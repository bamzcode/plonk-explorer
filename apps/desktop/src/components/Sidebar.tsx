import { ChevronDown, FolderOpen, House } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import type { MenuItem } from '../lib/entryMenu';
import { asEntry, type Favourite } from '../lib/favourites';
import type { Section } from '../lib/places';
import { sectionGroups } from '../lib/sections';
import { ContextMenu } from './ContextMenu';
import { EntryIcon } from './EntryIcon';
import { sectionIcons } from './sectionIcons';
import { GroupTitle, Segmented } from './ui';

export type SidebarPage = 'files' | 'library';

/** Where things are: the game, its files or its library, and the favourites. */
export function Sidebar({
  name,
  path,
  games,
  page,
  onPage,
  section,
  onHome,
  onSection,
  favourites,
  selected,
  onFavourite,
  onFavouriteMenu,
  children,
}: {
  name: string;
  path: string;
  /** What the game's button offers: other folders, its place on disk, reading it again. */
  games: MenuItem[];
  page: SidebarPage;
  onPage: (page: SidebarPage) => void;
  /** The page on show, for its row. */
  section: Section;
  onHome: () => void;
  onSection: (section: Section) => void;
  favourites: Favourite[];
  selected: string | null;
  onFavourite: (favourite: Favourite) => void;
  onFavouriteMenu: (favourite: Favourite, x: number, y: number) => void;
  /** The tree of files. */
  children: ReactNode;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  return (
    <aside aria-label="Game" className="flex w-[var(--app-sidebar)] shrink-0 flex-col pt-2">
      <button
        type="button"
        aria-haspopup="menu"
        title={path}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setMenu({ x: box.left, y: box.bottom + 4 });
        }}
        className="mx-2 flex h-[50px] shrink-0 items-center gap-3 rounded-button bg-hover px-3 hover:bg-pressed"
      >
        <FolderOpen size={18} className="text-accent" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          {/* The end of a path says the most: it is the start that is cut. */}
          <span className="block truncate text-status text-muted [direction:rtl]">
            <bdi>{path}</bdi>
          </span>
        </span>
        <ChevronDown size={15} aria-hidden />
      </button>
      <div className="px-2 pt-2 pb-2">
        <Segmented
          label="Show"
          value={page}
          onChange={onPage}
          options={[
            { id: 'files', label: 'Files', hint: 'The folders and archives of the game' },
            { id: 'library', label: 'Library', hint: 'What the game holds, put together' },
          ]}
          className="flex!"
        />
      </div>
      {page === 'files' ? (
        children
      ) : (
        <nav aria-label="Library" className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-2 pb-3">
          <button type="button" onClick={onHome} className={`pk-node pl-3! ${section === 'home' ? 'on' : ''}`}>
            <House size={16} className="text-muted" aria-hidden />
            Home
          </button>
          {sectionGroups.map((group) => (
            <div key={group.label}>
              <GroupTitle className="px-3 pt-3.5 pb-1.5">{group.label}</GroupTitle>
              {group.sections.map((item) => {
                const Icon = sectionIcons[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.hint}
                    aria-current={section === item.id ? 'page' : undefined}
                    onClick={() => onSection(item.id)}
                    className={`pk-node pl-3! ${section === item.id ? 'on' : ''}`}
                  >
                    <Icon size={16} className="text-muted" aria-hidden />
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      )}
      <section aria-label="Favourites" className="mx-2 shrink-0 border-t border-line pt-3 pb-3">
        <GroupTitle className="px-2 pb-1">Favourites</GroupTitle>
        {favourites.length === 0 ? (
          <p className="px-2 py-1 text-small text-muted">Star a file to keep it here.</p>
        ) : (
          <div className="max-h-[154px] overflow-y-auto">
            {favourites.map((favourite) => (
              <button
                key={favourite.path}
                type="button"
                title={favourite.path}
                onClick={() => onFavourite(favourite)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  onFavouriteMenu(favourite, event.clientX, event.clientY);
                }}
                className={`pk-node ${selected === favourite.path ? 'bg-hover' : ''}`}
              >
                <EntryIcon entry={asEntry(favourite)} />
                <span className="truncate">{favourite.name}</span>
              </button>
            ))}
          </div>
        )}
      </section>
      {menu && <ContextMenu menu={{ ...menu, items: games }} onClose={() => setMenu(null)} />}
    </aside>
  );
}
