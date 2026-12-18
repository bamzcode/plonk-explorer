import { Search } from 'lucide-react';

import { describe } from '../lib/describe';
import { asEntry, type Favourite } from '../lib/favourites';
import type { IndexStatus } from '../lib/index';
import type { Section } from '../lib/places';
import { shortcut } from '../lib/platform';
import { sectionGroups } from '../lib/sections';
import { sectionIcons } from './sectionIcons';
import { Thumb } from './Thumb';
import { Button, GroupTitle } from './ui';

/** Where every tab starts: find something by its name, go to a page of the library, or pick up where one left. */
export function HomePage({
  root,
  name,
  status,
  indexing,
  recent,
  onSearch,
  onSection,
  onOpen,
  onIndex,
}: {
  root: string;
  name: string;
  status: IndexStatus | null;
  indexing: boolean;
  recent: Favourite[];
  onSearch: () => void;
  onSection: (section: Section) => void;
  onOpen: (favourite: Favourite) => void;
  onIndex: () => void;
}) {
  const known = status?.resources ?? 0;
  const partly = known > 0 && status !== null && status.archives < status.total;
  return (
    <main aria-label="Home" className="min-w-0 flex-1 scroll-y">
      <div className="mx-auto max-w-[920px] px-8 pt-9 pb-12">
        <h1 className="text-[26px] leading-tight font-semibold">{name}</h1>
        <p className="mt-1 text-muted">
          {known > 0
            ? `${known.toLocaleString('en-US')} files found in ${partly ? `${status.archives} of ${status.total}` : status?.archives} archives`
            : 'Look through everything the game is made of'}
        </p>
        <button
          type="button"
          onClick={onSearch}
          className="mt-5 flex h-[52px] w-full items-center gap-3.5 rounded-sheet bg-field px-4 text-path text-muted hover:bg-hover"
        >
          <Search size={20} aria-hidden />
          <span className="flex-1">Search the whole game</span>
          <span className="text-small">{shortcut('Ctrl+K')}</span>
        </button>
        {status && (known === 0 || partly) && !indexing && (
          <div className="mt-5 flex items-center gap-5 border-b border-line pb-5">
            <p className="min-w-0 flex-1">
              <span className="block font-medium">
                {partly ? 'Read the rest of the game to search all of it' : 'Read the whole game once to search it'}
              </span>
              <span className="text-muted">
                It takes a while on a full install. You can keep looking around, and stop it at any time.
              </span>
            </p>
            <Button look="main" size="big" onClick={onIndex}>
              {partly ? 'Read the rest' : 'Read the game'}
            </Button>
          </div>
        )}
        {recent.length > 0 && (
          <section className="pt-7">
            <GroupTitle className="pb-2.5">Opened last</GroupTitle>
            <div className="grid grid-cols-5 gap-3">
              {recent.slice(0, 5).map((item) => (
                <button
                  key={item.path}
                  type="button"
                  title={item.path}
                  onClick={() => onOpen(item)}
                  className="-mx-1.5 min-w-0 rounded-button p-1.5 text-left hover:bg-hover"
                >
                  <Thumb root={root} entry={asEntry(item)} className="h-[108px] w-full rounded-row bg-stage" />
                  <span className="mt-1.5 block truncate px-1 font-medium">{item.name}</span>
                  <span className="block truncate px-1 text-small text-muted">{describe(asEntry(item))}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {sectionGroups.map((group) => (
          <section key={group.label} className="pt-7">
            <GroupTitle className="pb-1.5">{group.label}</GroupTitle>
            <div className="-mx-3 grid grid-cols-2 gap-1">
              {group.sections.map((section) => {
                const Icon = sectionIcons[section.id];
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => onSection(section.id)}
                    className="flex items-start gap-3.5 rounded-button p-3 hover:bg-hover"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-control bg-field">
                      <Icon size={20} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">{section.label}</span>
                      <span className="block pt-0.5 text-small text-muted">{section.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
