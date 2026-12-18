import { FileDown, GitCompareArrows, RotateCw } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { runExport } from '../lib/actions';
import { type CatalogProgress, onCatalogProgress, type Vehicle, vehicleList } from '../lib/catalog';
import { describe, typeLabel } from '../lib/describe';
import { formatSize } from '../lib/format';
import type { Entry } from '../lib/fs';
import {
  type ArchiveStats,
  type Change,
  type Changed,
  compareIndex,
  type Comparison,
  miningOverview,
  type Overview,
  type TypeStats,
  unplacedModels,
} from '../lib/mining';
import { saveTable } from '../lib/table';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { EntryLead } from './EntryIcon';
import { ErrorPanel } from './ErrorPanel';
import { StepProgress } from './LoadingPanel';
import { SectionGate } from './SectionGate';
import { IconButton, PageHead, Segmented, Select } from './ui';
import { useSection } from './useSection';

type Tool = 'changes' | 'archives' | 'unplaced' | 'vehicles';

const tools: { id: Tool; label: string; hint: string }[] = [
  { id: 'changes', label: 'Changes', hint: 'What an update added, removed or resized' },
  { id: 'archives', label: 'Archives', hint: 'What each archive holds, by type' },
  { id: 'unplaced', label: 'Never placed', hint: 'Models nothing on the map uses' },
  { id: 'vehicles', label: 'Never spawned', hint: 'Vehicles the game is not set up to put on the road' },
];

const count = (value: number) => value.toLocaleString('en-US');

type Actions = {
  root: string;
  filter: string;
  /** Opens a file where it is. */
  onOpen: (entry: Entry) => void;
  /** Lists the files with that in their name. */
  onSearch: (query: string) => void;
};

/** What each tool puts in the head of the page. */
type Head = (head: { note: string; save: (() => Promise<string | null>) | null; controls?: ReactNode }) => ReactNode;

/** What changed between two versions, what the archives hold, and what nothing uses. */
export function MiningView({ onFilter, ...actions }: Actions & { onFilter: (text: string) => void }) {
  const { root, filter } = actions;
  const section = useSection(root, () => miningOverview(root));
  const [tool, setTool] = useState<Tool>('changes');

  const head: Head = ({ note, save, controls }) => (
    <>
      <PageHead title="What changed" note={note} filter={filter} onFilter={onFilter}>
        {controls}
        <IconButton
          icon={FileDown}
          label="Save this table for a spreadsheet"
          disabled={!save}
          onClick={() => save && runExport(save)}
        />
        <IconButton icon={RotateCw} size={17} label="Read again" onClick={section.retry} />
      </PageHead>
      <div className="px-5 pb-2">
        <Segmented label="Show" options={tools} value={tool} onChange={setTool} />
      </div>
    </>
  );

  return (
    <SectionGate
      section={section}
      icon={GitCompareArrows}
      title="Reading what is known"
      note="This only takes a moment."
      failed="What is known of this game could not be read"
    >
      {(overview) => (
        <main aria-label="What changed" className="flex min-w-0 flex-1 flex-col">
          {tool === 'changes' && <Changes {...actions} head={head} overview={overview} />}
          {tool === 'archives' && <Archives {...actions} head={head} archives={overview.archives} />}
          {tool === 'unplaced' && <Unplaced {...actions} head={head} />}
          {tool === 'vehicles' && <Unspawned {...actions} head={head} />}
        </main>
      )}
    </SectionGate>
  );
}

/** Something read on demand, with its progress; read again when `key` changes. */
function useLoad<T>(key: string, load: (() => Promise<T>) | null) {
  const [state, setState] = useState<{ value: T | null; error: string | null; busy: boolean }>({
    value: null,
    error: null,
    busy: load !== null,
  });
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  useEffect(() => {
    if (!load) {
      setState({ value: null, error: null, busy: false });
      return;
    }
    let current = true;
    const stop = onCatalogProgress((step) => current && setProgress(step));
    setState({ value: null, error: null, busy: true });
    load().then(
      (value) => current && setState({ value, error: null, busy: false }),
      (error: unknown) => current && setState({ value: null, error: String(error), busy: false }),
    );
    return () => {
      current = false;
      void stop.then((unlisten) => unlisten());
    };
    // `load` is made anew at every render: `key` says when to read again.
  }, [key]);
  return { ...state, progress };
}

function Waiting({ progress, idle }: { progress: CatalogProgress | null; idle: string }) {
  return (
    <div className="grid flex-1 place-items-center">
      <div className="w-[440px] max-w-full">
        <StepProgress step={progress} idle={idle} />
      </div>
    </div>
  );
}

const changeLabel: Record<Change, string> = { added: 'New', removed: 'Gone', resized: 'Resized' };

const changeColumns: Column<Changed>[] = [
  { id: 'name', label: 'Name', width: 'minmax(180px,1.4fr)', sort: (row) => row.name, cell: (row) => row.name },
  {
    id: 'change',
    label: 'Change',
    width: '118px',
    strong: true,
    sort: (row) => changeLabel[row.change],
    cell: (row) => changeLabel[row.change],
  },
  {
    id: 'type',
    label: 'Type',
    width: '150px',
    sort: (row) => typeLabel(row.typeName),
    cell: (row) => <span title={row.typeName}>{typeLabel(row.typeName)}</span>,
  },
  {
    id: 'archive',
    label: 'Inside',
    width: 'minmax(110px,0.7fr)',
    sort: (row) => row.archive,
    cell: (row) => row.archive,
  },
  {
    id: 'before',
    label: 'Before',
    width: '96px',
    align: 'right',
    from: 760,
    sort: (row) => row.before,
    cell: (row) => row.before !== null && formatSize(row.before),
  },
  {
    id: 'after',
    label: 'After',
    width: '96px',
    align: 'right',
    sort: (row) => row.after,
    cell: (row) => row.after !== null && formatSize(row.after),
  },
];

function Changes({ root, filter, onSearch, overview, head }: Actions & { overview: Overview; head: Head }) {
  const { others } = overview;
  const [other, setOther] = useState(() => (others.find((item) => item.previous) ?? others[0])?.id ?? null);
  const [kind, setKind] = useState('all');
  const [selected, setSelected] = useState<string | null>(null);
  const { value, error, busy, progress } = useLoad<Comparison>(
    `${root}:${other ?? ''}`,
    other ? () => compareIndex(root, other) : null,
  );
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (value?.changes ?? []).filter(
      (change) =>
        (kind === 'all' || change.change === kind) && `${change.name} ${change.archive}`.toLowerCase().includes(needle),
    );
  }, [value, filter, kind]);
  const keyOf = (row: Changed) => `${row.change}:${row.archive}:${row.typeName}:${row.name}`;
  const note = value
    ? `${count(value.added)} new, ${count(value.removed)} gone, ${count(value.resized)} resized`
    : 'What an update added, removed or resized';

  return (
    <>
      {head({
        note,
        save: rows.length
          ? () =>
              saveTable(
                'changes',
                ['change', 'archive', 'name', 'type', 'before', 'after'],
                rows.map((row) => [row.change, row.archive, row.name, row.typeName, row.before, row.after]),
              )
          : null,
        controls: value && (
          <>
            <Select
              label="Compare with"
              value={other ?? ''}
              onChange={setOther}
              options={others.map((item) => ({
                id: item.id,
                label: `Since ${item.previous ? 'the version before' : item.folder}${item.version ? ` (${item.version})` : ''}`,
              }))}
              className="max-w-[270px]"
            />
            <Select
              label="Kind of change"
              value={kind}
              onChange={setKind}
              options={[
                { id: 'all', label: 'All changes' },
                { id: 'added', label: `New (${count(value.added)})` },
                { id: 'removed', label: `Gone (${count(value.removed)})` },
                { id: 'resized', label: `Resized (${count(value.resized)})` },
              ]}
            />
          </>
        ),
      })}
      {others.length === 0 && (
        <div className="grid flex-1 place-items-center p-10">
          <div className="w-[440px] max-w-full">
            <GitCompareArrows size={26} className="mb-3 text-muted" aria-hidden />
            <h2 className="text-title font-semibold">Nothing to compare with yet</h2>
            <p className="mt-1.5 text-muted">
              When the game is updated and read again, what it held before is kept, and the differences show here.
              Another copy of the game, opened and read once, can be compared too.
            </p>
          </div>
        </div>
      )}
      {busy && <Waiting progress={progress} idle="Comparing…" />}
      {error && <ErrorPanel title="The two versions could not be compared" error={error} />}
      {value && (
        <>
          <DataTable
            id="changes"
            label="Changes"
            rows={rows}
            columns={changeColumns}
            rowKey={keyOf}
            name={(row) => row.name}
            selected={selected}
            onPick={(row) => setSelected(keyOf(row))}
            onOpen={(row) => row.change !== 'removed' && onSearch(row.name)}
            empty="Nothing changed here."
            resetKey={`${other}:${kind}`}
          />
          <p className="px-5 py-2.5 text-small text-muted">
            Only files with a name are compared. One that changed without changing size is not seen.
          </p>
        </>
      )}
    </>
  );
}

type TypeRow = TypeStats & { archive: string; share: number };

const typeColumns: Column<TypeRow>[] = [
  {
    id: 'archive',
    label: 'Archive',
    width: 'minmax(150px,1fr)',
    sort: (row) => row.archive,
    cell: (row) => row.archive,
  },
  {
    id: 'type',
    label: 'Type',
    width: 'minmax(220px,1.2fr)',
    strong: true,
    sort: (r) => typeLabel(r.typeName),
    cell: (r) => (
      <>
        {typeLabel(r.typeName)}{' '}
        {typeLabel(r.typeName) !== r.typeName && <span className="font-normal text-muted">{r.typeName}</span>}
      </>
    ),
  },
  { id: 'count', label: 'Files', width: '96px', align: 'right', sort: (r) => r.count, cell: (r) => count(r.count) },
  {
    id: 'named',
    label: 'Named',
    width: '90px',
    align: 'right',
    sort: (row) => row.named / Math.max(row.count, 1),
    cell: (row) => `${Math.round((row.named * 100) / Math.max(row.count, 1))}%`,
  },
  { id: 'size', label: 'Size', width: '100px', align: 'right', sort: (r) => r.size, cell: (r) => formatSize(r.size) },
  {
    id: 'share',
    label: 'Share of the archive',
    width: 'minmax(120px,0.9fr)',
    from: 720,
    sort: (row) => row.share,
    cell: (row) => (
      <span className="flex h-4 items-center">
        <span className="h-2 min-w-0.5 rounded-[3px] bg-model" style={{ width: `${row.share * 100}%` }} />
      </span>
    ),
  },
];

function Archives({ filter, onSearch, archives, head }: Actions & { archives: ArchiveStats[]; head: Head }) {
  const [selected, setSelected] = useState<string | null>(null);
  const all = useMemo(
    () =>
      archives.flatMap((archive) => {
        const total = archive.types.reduce((sum, type) => sum + type.size, 0);
        return archive.types.map((type): TypeRow => ({
          ...type,
          archive: archive.archive,
          share: type.size / Math.max(total, 1),
        }));
      }),
    [archives],
  );
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return all.filter((row) =>
      `${row.archive} ${row.typeName} ${typeLabel(row.typeName)}`.toLowerCase().includes(needle),
    );
  }, [all, filter]);
  const keyOf = (row: TypeRow) => `${row.archive}:${row.typeName}`;
  return (
    <>
      {head({
        note: `${count(all.reduce((sum, row) => sum + row.count, 0))} files in ${count(archives.length)} archives`,
        save: rows.length
          ? () =>
              saveTable(
                'archives',
                ['archive', 'type', 'files', 'named', 'size'],
                rows.map((row) => [row.archive, row.typeName, row.count, row.named, row.size]),
              )
          : null,
      })}
      <DataTable
        id="archives"
        label="Archives"
        rows={rows}
        columns={typeColumns}
        rowKey={keyOf}
        name={(row) => row.archive}
        selected={selected}
        onPick={(row) => setSelected(keyOf(row))}
        onOpen={(row) => onSearch(`type:${row.typeName.toLowerCase().replaceAll(' ', '_')} in:${row.archive}`)}
        empty={
          archives.length === 0
            ? 'No archive has been read yet. Open one, or read the whole game.'
            : 'Nothing here matches that.'
        }
      />
    </>
  );
}

const modelColumns = (root: string): Column<Entry>[] => [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(200px,1.3fr)',
    sort: (entry) => entry.name,
    cell: (entry) => <NameCell lead={<EntryLead root={root} entry={entry} />}>{entry.name}</NameCell>,
  },
  { id: 'size', label: 'Size', width: '100px', sort: (entry) => entry.size, cell: (entry) => formatSize(entry.size) },
  { id: 'about', label: 'Description', width: 'minmax(140px,1fr)', cell: (entry) => describe(entry) },
];

function Unplaced({ root, filter, onOpen, head }: Actions & { head: Head }) {
  const [selected, setSelected] = useState<string | null>(null);
  const { value, error, busy, progress } = useLoad(root, () => unplacedModels(root));
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (value ?? []).filter((entry) => entry.name.toLowerCase().includes(needle));
  }, [value, filter]);
  return (
    <>
      {head({
        note: value ? `${count(value.length)} models nothing on the map uses` : 'Models nothing on the map uses',
        save: rows.length
          ? () =>
              saveTable(
                'never-placed',
                ['name', 'type', 'size', 'offset'],
                rows.map((entry) => [entry.name, entry.typeName ?? '', entry.size, entry.offset ?? null]),
              )
          : null,
      })}
      {busy && <Waiting progress={progress} idle="Reading the map. The first time takes a few minutes…" />}
      {error && <ErrorPanel title="The map could not be read" error={error} />}
      {value && (
        <>
          <DataTable
            id="unplaced"
            label="Never placed"
            rows={rows}
            columns={modelColumns(root)}
            rowKey={(entry) => entry.path}
            name={(entry) => entry.name}
            selected={selected}
            onPick={(entry) => setSelected(entry.path)}
            onOpen={onOpen}
            empty="Nothing here matches that."
          />
          <p className="px-5 py-2.5 text-small text-muted">
            Missions can place models too, and those are not read: something here may still appear in the game.
          </p>
        </>
      )}
    </>
  );
}

const vehicleColumns: Column<Vehicle>[] = [
  {
    id: 'model',
    label: 'Model',
    width: 'minmax(160px,1fr)',
    sort: (vehicle) => vehicle.model ?? vehicle.modelHash,
    cell: (vehicle) => vehicle.model ?? vehicle.modelHash,
  },
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(140px,1fr)',
    sort: (vehicle) => vehicle.displayName,
    cell: (vehicle) => vehicle.displayName,
  },
  {
    id: 'handling',
    label: 'Handling',
    width: 'minmax(120px,1fr)',
    sort: (vehicle) => vehicle.handlingName ?? vehicle.handlingId,
    cell: (vehicle) => <Mono>{vehicle.handlingName ?? vehicle.handlingId}</Mono>,
  },
  {
    id: 'hash',
    label: 'Hash',
    width: '110px',
    sort: (vehicle) => vehicle.modelHash,
    cell: (vehicle) => <Mono>{vehicle.modelHash}</Mono>,
  },
];

function Unspawned({ root, filter, onSearch, head }: Actions & { head: Head }) {
  const [selected, setSelected] = useState<string | null>(null);
  const { value, error, busy, progress } = useLoad(root, () => vehicleList(root));
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (value?.vehicles ?? []).filter(
      (vehicle) =>
        vehicle.configurations === 0 &&
        `${vehicle.displayName ?? ''} ${vehicle.model ?? ''} ${vehicle.modelHash}`.toLowerCase().includes(needle),
    );
  }, [value, filter]);
  return (
    <>
      {head({
        note: 'Vehicles the game is not set up to put on the road',
        save: rows.length
          ? () =>
              saveTable(
                'never-spawned',
                ['model', 'hash', 'name', 'handling'],
                rows.map((v) => [v.model, v.modelHash, v.displayName, v.handlingName ?? v.handlingId]),
              )
          : null,
      })}
      {busy && <Waiting progress={progress} idle="Reading the vehicles…" />}
      {error && <ErrorPanel title="The vehicles could not be read" error={error} />}
      {value && (
        <DataTable
          id="unspawned"
          label="Never spawned"
          rows={rows}
          columns={vehicleColumns}
          rowKey={(vehicle) => vehicle.modelHash}
          name={(vehicle) => vehicle.model ?? vehicle.modelHash}
          selected={selected}
          onPick={(vehicle) => setSelected(vehicle.modelHash)}
          onOpen={(vehicle) => vehicle.model && onSearch(vehicle.model)}
          empty={filter.trim() ? 'Nothing here matches that.' : 'Every vehicle can appear in the game.'}
        />
      )}
    </>
  );
}
