import { ArrowLeft, X } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';

import { animationClips, animationDictionaries } from '../lib/animations';
import { type Character, type CharacterPart, characterList, type LinkedParts } from '../lib/characters';
import { namedLike, setsFor } from '../lib/moves';
import { useSettled } from './preview';
import { SkeletonLines, Spinner } from './skeleton';
import { GroupTitle, IconButton, SearchField, Select, Switch } from './ui';

/** A panel over the right of the 3D view: a title, a line under it, and what it holds. */
export function ViewerPanel({
  title,
  note,
  onClose,
  onBack,
  children,
}: {
  title: string;
  note: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={title}
      className="pk-pop absolute top-3 right-3 bottom-16 z-20 flex w-[300px] flex-col overflow-hidden"
    >
      <header className="flex items-center gap-1 border-b border-line py-2 pr-2 pl-2">
        {onBack ? <IconButton icon={ArrowLeft} label="Back" onClick={onBack} /> : <span className="w-2" />}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" title={title}>
            {title}
          </h3>
          <p className="truncate text-small text-muted">{note}</p>
        </div>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </header>
      {children}
    </aside>
  );
}

/** One line of a panel's list: what it is, and a quieter note on its right. */
function Row({
  label,
  note,
  on = false,
  busy = false,
  onClick,
}: {
  label: string;
  note?: string;
  on?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        onClick={onClick}
        title={label}
        className={`flex w-full items-center gap-3 rounded-control px-2.5 py-1.5 text-left ${
          on ? 'bg-selected font-medium' : 'hover:bg-hover'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {busy ? <Spinner size={14} /> : note && <span className="shrink-0 text-status text-muted">{note}</span>}
      </button>
    </li>
  );
}

const SHOWN = 200;

/**
 * The game's moves to play on a model's bones: the clip sets named like it first, any other by search. Picking a
 * clip calls `onPlay` with it; `playing` is the one on.
 */
/** A character as a choice: the name the game shows, and its own. */
const characterLabel = ({ display, name }: Character) =>
  display && display.toLowerCase() !== name.toLowerCase() ? `${display} (${name})` : (display ?? name);

/**
 * Who a move is shown on: the model's own bones, or a character or an animal, the one its parts make up and those
 * named like it first.
 */
function ShownOn({
  root,
  name,
  owner,
  wearer,
  onWearer,
}: {
  root: string;
  name: string;
  owner: string | null;
  wearer: string | null;
  onWearer: (character: string | null) => void;
}) {
  const people = useSettled(root, () => characterList(root), 0);
  const options = useMemo(() => {
    const all = people.state === 'ready' ? people.value : [];
    const first = [
      ...all.filter((character) => character.name === owner),
      ...namedLike(name, all).filter((character) => character.name !== owner),
    ];
    const rest = all.filter((character) => !first.includes(character));
    return [
      { id: '', label: 'Its own bones' },
      ...first.map((character) => ({ id: character.name, label: characterLabel(character) })),
      ...rest.map((character) => ({ id: character.name, label: characterLabel(character) })),
    ];
  }, [people, name, owner]);
  return (
    <div className="border-b border-line px-3 pt-3 pb-3.5">
      <GroupTitle>Shown on</GroupTitle>
      <Select
        label="Shown on"
        value={wearer ?? ''}
        disabled={people.state !== 'ready'}
        options={people.state === 'ready' ? options : [{ id: wearer ?? '', label: 'Finding the characters…' }]}
        onChange={(next) => onWearer(next || null)}
        className="mt-1.5 w-full"
      />
      {people.state === 'failed' && <p className="pt-2 text-small text-danger select-text">{people.error}</p>}
    </div>
  );
}

export function MovesPanel({
  root,
  name,
  playing,
  loading,
  owner,
  wearer,
  onWearer,
  onPlay,
  onClose,
}: {
  root: string;
  name: string;
  playing: { dictionary: string; clip: string } | null;
  /** The clip being put on the bones. */
  loading: boolean;
  /** The character or animal the model is a part of, when it is one. */
  owner: string | null;
  /** The character the moves are shown on; null: the model's own bones. */
  wearer: string | null;
  onWearer: (character: string | null) => void;
  onPlay: (dictionary: string, clip: string) => void;
  onClose: () => void;
}) {
  const shownOn = wearer ? `Played on ${wearer}` : 'Played on its bones';
  const sets = useSettled(root, () => animationDictionaries(root), 0);
  const [query, setQuery] = useState('');
  const [set, setSet] = useState<string | null>(playing?.dictionary ?? null);
  const clips = useSettled(set ?? '', set ? () => animationClips(root, set) : null, 0);

  const all = sets.state === 'ready' ? sets.value : [];
  const suggested = useMemo(() => setsFor(name, all), [name, all]);
  const needle = query.trim().toLowerCase();
  let found = suggested;
  if (needle) found = all.filter((item) => item.name.toLowerCase().includes(needle));
  else if (suggested.length === 0) found = all;

  if (set) {
    return (
      <ViewerPanel title={set} note={`Pick one. ${shownOn}`} onBack={() => setSet(null)} onClose={onClose}>
        <div className="min-h-0 flex-1 scroll-y px-2 py-2">
          {clips.state === 'loading' && <SkeletonLines count={6} className="px-2 pt-2" />}
          {clips.state === 'failed' && <p className="px-2 pt-2 text-small text-danger select-text">{clips.error}</p>}
          {clips.state === 'ready' && clips.value.length === 0 && (
            <p className="px-2 pt-2 text-small text-muted">This set has no moves that can be read.</p>
          )}
          {clips.state === 'ready' && (
            <ul className="flex flex-col gap-0.5">
              {clips.value.map((clip) => {
                const on = playing?.dictionary === set && playing.clip === clip.name;
                return (
                  <Row
                    key={clip.name}
                    label={clip.name}
                    note={`${clip.duration.toFixed(1)} s`}
                    on={on}
                    busy={on && loading}
                    onClick={() => onPlay(set, clip.name)}
                  />
                );
              })}
            </ul>
          )}
        </div>
      </ViewerPanel>
    );
  }

  return (
    <ViewerPanel title="Moves" note={shownOn} onClose={onClose}>
      <ShownOn root={root} name={name} owner={owner} wearer={wearer} onWearer={onWearer} />
      <div className="px-3 pt-3">
        <SearchField value={query} onChange={setQuery} placeholder="Search every set" className="w-full" />
      </div>
      <div className="min-h-0 flex-1 scroll-y px-2 py-2">
        {sets.state === 'loading' && (
          <p className="flex items-center gap-2 px-2 pt-2 text-small text-muted">
            <Spinner size={14} />
            Reading the animations (about a minute the first time)…
          </p>
        )}
        {sets.state === 'failed' && <p className="px-2 pt-2 text-small text-danger select-text">{sets.error}</p>}
        {sets.state === 'ready' && !needle && (
          <p className="px-2 pt-1 pb-1.5 text-status text-muted">
            {suggested.length > 0 ? 'Named like it' : 'None is named like it, so here is every set'}
          </p>
        )}
        {sets.state === 'ready' && needle && found.length === 0 && (
          <p className="px-2 pt-2 text-small text-muted">No set matches.</p>
        )}
        <ul className="flex flex-col gap-0.5">
          {found.slice(0, SHOWN).map((item) => (
            <Row
              key={item.id}
              label={item.name}
              on={playing?.dictionary === item.name}
              onClick={() => setSet(item.name)}
            />
          ))}
        </ul>
        {found.length > SHOWN && (
          <p className="px-2 pt-2 text-status text-muted">
            {found.length - SHOWN} more: type more of the name to find them.
          </p>
        )}
      </div>
    </ViewerPanel>
  );
}

/** A group's name as a heading: `head`, `eyes` → `Head`, `Eyes`. */
const titled = (group: string) => group.charAt(0).toUpperCase() + group.slice(1);

/** The linked parts by group, in the order they come. */
export function groupsOf(parts: CharacterPart[]): [string, CharacterPart[]][] {
  const groups = new Map<string, CharacterPart[]>();
  for (const part of parts) groups.set(part.group, [...(groups.get(part.group) ?? []), part]);
  return [...groups];
}

/**
 * The parts linked to a model (a head's eyes, hair and teeth), each group turned on or off; a group with several
 * parts offers them in a list. `chosen` maps a group that is on to the part shown.
 */
export function LinkedPartsPanel({
  linked,
  chosen,
  onChange,
  onClose,
}: {
  linked: LinkedParts;
  chosen: Record<string, number>;
  onChange: (chosen: Record<string, number>) => void;
  onClose: () => void;
}) {
  const groups = groupsOf(linked.parts);
  const on = Object.keys(chosen).length;

  function toggle(group: string, parts: CharacterPart[], next: boolean) {
    const rest = Object.fromEntries(Object.entries(chosen).filter(([key]) => key !== group));
    const first = parts.find((part) => part.default) ?? parts[0];
    onChange(next && first ? { ...rest, [group]: first.offset } : rest);
  }

  return (
    <ViewerPanel title="Linked parts" note={`Named after ${linked.character}`} onClose={onClose}>
      <ul className="min-h-0 flex-1 scroll-y px-4 py-2">
        {groups.map(([group, parts]) => {
          const picked = chosen[group];
          return (
            <li key={group} className="flex flex-col gap-2 border-b border-line py-2.5 last:border-b-0">
              <div className="-ml-2.5 flex items-center gap-3">
                <Switch
                  label={titled(group)}
                  on={picked !== undefined}
                  onChange={(next) => toggle(group, parts, next)}
                />
                {parts.length > 1 && <span className="ml-auto text-status text-muted">{parts.length} choices</span>}
              </div>
              {picked !== undefined && parts.length > 1 && (
                <Select
                  label={`Which ${group}`}
                  value={String(picked)}
                  options={parts.map((part) => ({ id: String(part.offset), label: part.label || part.name }))}
                  onChange={(value) => onChange({ ...chosen, [group]: Number(value) })}
                  className="w-full"
                />
              )}
            </li>
          );
        })}
      </ul>
      <footer className="flex items-center gap-2 border-t border-line px-4 py-2.5">
        <span className="min-w-0 flex-1 text-status text-muted">
          {on === 0 ? 'Only this part is shown' : `${on} of ${groups.length} shown with it`}
        </span>
        <button
          type="button"
          className="rounded-control px-2.5 py-1 text-small hover:bg-hover"
          onClick={() =>
            onChange(
              on === groups.length
                ? {}
                : Object.fromEntries(
                    groups.flatMap(([group, parts]) => {
                      const first = parts.find((part) => part.default) ?? parts[0];
                      return first ? [[group, chosen[group] ?? first.offset]] : [];
                    }),
                  ),
            )
          }
        >
          {on === groups.length ? 'Hide all' : 'Show all'}
        </button>
      </footer>
    </ViewerPanel>
  );
}
