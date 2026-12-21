import { type ReactNode, useDeferredValue, useEffect, useMemo, useState } from 'react';

import { describe, kindOf } from '../lib/describe';
import { isEdited } from '../lib/edits';
import { formatOffset, formatSize } from '../lib/format';
import type { Entry } from '../lib/fs';
import { fileKey, matchesLabel } from '../lib/labels';
import { type Column, DataTable, Mono, NameCell, type PickMode } from './DataTable';
import { EntryGrid } from './EntryGrid';
import { EntryLead } from './EntryIcon';
import { TagRun, TagsMenu } from './LabelDialog';
import type { ListLook } from './Toolbar';
import { EditedDot, PageHead, Select } from './ui';
import { useEdits } from './useEdits';
import { useLabels } from './useLabels';

/** The type each list was last narrowed to, to find it so again after a look at one of its files. */
const keptTypes = new Map<string, string>();

export type Picks = { current: string | null; picked: ReadonlySet<string> };

/** A folder, an archive or the results of a search: the same list, with the same gestures. */
export function FilesPage({
  root,
  title,
  note,
  listKey,
  entries,
  look,
  filter,
  onFilter,
  picks,
  onPicks,
  onOpen,
  onMenu,
  onUp,
  onShown,
  empty,
}: {
  root: string;
  title: string;
  note: ReactNode;
  /** Another value: another list. */
  listKey: string;
  entries: Entry[];
  look: ListLook;
  filter: string;
  onFilter: (text: string) => void;
  picks: Picks;
  onPicks: (picks: Picks) => void;
  onOpen: (entry: Entry) => void;
  onMenu: (entry: Entry, x: number, y: number) => void;
  onUp: () => void;
  /** Says how many are on show, for the status bar. */
  onShown: (shown: number) => void;
  empty: ReactNode;
}) {
  const edits = useEdits();
  const labels = useLabels();
  const labelOf = (entry: Entry) => labels.files[fileKey(root, entry)];
  const [type, setType] = useState(keptTypes.get(listKey) ?? 'all');
  useEffect(() => setType(keptTypes.get(listKey) ?? 'all'), [listKey]);
  // Typing stays quick over hundreds of thousands of files: the list follows when it can.
  const needle = useDeferredValue(filter).trim().toLowerCase();

  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      const { label } = kindOf(entry);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [entries]);
  const visible = useMemo(
    () =>
      entries.filter(
        (entry) =>
          (type === 'all' || kindOf(entry).label === type) &&
          matchesLabel(needle, entry.name, labels.files[fileKey(root, entry)]),
      ),
    [entries, type, needle, labels, root],
  );
  useEffect(() => onShown(visible.length), [visible.length, listKey]);

  const inArchive = entries.some((entry) => entry.kind === 'resource');
  const found = entries.some((entry) => entry.location !== undefined);
  const columns: Column<Entry>[] = [
    {
      id: 'name',
      label: 'Name',
      width: 'minmax(200px,1.25fr)',
      sort: (entry) => labelOf(entry)?.nickname ?? entry.name,
      cell: (entry) => {
        const label = labelOf(entry);
        return (
          <NameCell
            lead={<EntryLead root={root} entry={entry} />}
            after={
              <>
                {label && <TagRun tags={label.tags} />}
                {isEdited(edits, entry) && <EditedDot />}
              </>
            }
          >
            {label?.nickname ? (
              <span title={entry.name}>
                {label.nickname}
                <span className="ml-2 text-small text-muted">{entry.name}</span>
              </span>
            ) : (
              <span className={entry.kind === 'resource' && entry.name.startsWith('0x') ? 'text-muted' : ''}>
                {entry.name}
              </span>
            )}
          </NameCell>
        );
      },
    },
    {
      id: 'size',
      label: 'Size',
      width: '92px',
      sort: (entry) => (entry.kind === 'folder' ? null : entry.size),
      cell: (entry) => {
        if (entry.kind !== 'folder') return formatSize(entry.size);
        return entry.items === null ? '' : `${entry.items} item${entry.items === 1 ? '' : 's'}`;
      },
    },
    {
      id: 'type',
      label: 'Type',
      width: '118px',
      sort: (entry) => kindOf(entry).label,
      cell: (entry) => kindOf(entry).label,
    },
    {
      id: 'about',
      label: 'Description',
      width: 'minmax(120px,1.35fr)',
      from: 620,
      cell: (entry) => <span title={describe(entry)}>{describe(entry)}</span>,
    },
  ];
  if (found) {
    columns.push({
      id: 'where',
      label: 'Inside',
      width: 'minmax(100px,0.7fr)',
      sort: (entry) => entry.location ?? null,
      cell: (entry) => entry.location ?? '',
    });
  }
  if (inArchive) {
    columns.push(
      {
        id: 'exact',
        label: 'Exact type',
        width: '140px',
        extra: true,
        sort: (entry) => entry.typeName ?? null,
        cell: (entry) => entry.typeName ?? '',
      },
      {
        id: 'offset',
        label: 'Offset',
        width: '116px',
        extra: true,
        sort: (entry) => entry.offset ?? null,
        cell: (entry) => entry.offset !== undefined && <Mono>{formatOffset(entry.offset)}</Mono>,
      },
    );
  }

  function pick(entry: Entry, mode: PickMode, rows: Entry[]) {
    if (mode === 'toggle') {
      const picked = new Set(picks.picked);
      if (picked.has(entry.path)) picked.delete(entry.path);
      else picked.add(entry.path);
      onPicks({ current: entry.path, picked });
      return;
    }
    if (mode === 'range' && picks.current !== null) {
      // From where the run of picked rows starts to the row clicked: going back over it makes it shorter again.
      const at = rows.findIndex((row) => row.path === entry.path);
      const current = rows.findIndex((row) => row.path === picks.current);
      const isPicked = (index: number) => picks.picked.has(rows[index]?.path ?? '');
      let start = current;
      const step = at >= current ? -1 : 1;
      while (isPicked(start + step)) start += step;
      const other = at >= current ? 1 : -1;
      if (start === current && isPicked(current + other)) while (isPicked(start + other)) start += other;
      const [low, high] = start < at ? [start, at] : [at, start];
      const picked = new Set(rows.slice(Math.max(low, 0), high + 1).map((row) => row.path));
      onPicks({ current: entry.path, picked });
      return;
    }
    onPicks({ current: entry.path, picked: new Set([entry.path]) });
  }

  const shared = {
    selected: picks.current,
    picked: picks.picked,
    onPick: pick,
    onOpen,
    onMenu,
    onUp,
    onPickAll: (rows: Entry[]) =>
      onPicks({ current: picks.current ?? rows[0]?.path ?? null, picked: new Set(rows.map((row) => row.path)) }),
    empty: needle || type !== 'all' ? 'Nothing here matches that.' : empty,
    resetKey: listKey,
  };

  return (
    <main aria-label={title} className="flex min-w-0 flex-1 flex-col">
      <PageHead title={title} note={note} filter={filter} onFilter={onFilter} placeholder="Filter">
        <TagsMenu onFilter={onFilter} />
        {types.length > 1 && (
          <Select
            label="Type"
            value={type}
            onChange={(next) => {
              setType(next);
              keptTypes.set(listKey, next);
            }}
            options={[
              { id: 'all', label: 'All types' },
              ...types.map(([label, count]) => ({ id: label, label: `${label} (${count.toLocaleString('en-US')})` })),
            ]}
            className="max-w-[170px] shrink-0"
          />
        )}
      </PageHead>
      {look === 'grid' ? (
        <EntryGrid root={root} entries={visible} {...shared} />
      ) : (
        <DataTable
          id="files"
          label="Files"
          rows={visible}
          columns={columns}
          rowKey={(entry) => entry.path}
          name={(entry) => entry.name}
          {...shared}
        />
      )}
    </main>
  );
}
