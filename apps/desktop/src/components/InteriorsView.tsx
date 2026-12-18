import { DoorOpen, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';

import { type Interior, mapInfo } from '../lib/map';
import { type Column, DataTable, NameCell } from './DataTable';
import { IconStage, PreviewPane, Properties } from './preview';
import { SectionGate } from './SectionGate';
import { PageHead } from './ui';
import { useSection } from './useSection';

/** An interior and its place in the list: the same one can stand several times at one spot. */
type Row = Interior & { id: string };

const unnamed = (interior: Interior) => /^[0-9a-f]{8}$/.test(interior.name);
const known = (interior: Interior, value: number) => (interior.defined ? value : null);

const columns: Column<Row>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(180px,1.4fr)',
    sort: (interior) => interior.name,
    cell: (interior) => (
      <NameCell lead={<DoorOpen size={18} className="text-archive" aria-hidden />}>
        <span className={unnamed(interior) ? 'text-muted' : ''}>{interior.name}</span>
      </NameCell>
    ),
  },
  {
    id: 'rooms',
    label: 'Rooms',
    width: '90px',
    align: 'right',
    sort: (i) => known(i, i.rooms),
    cell: (i) => known(i, i.rooms),
  },
  {
    id: 'objects',
    label: 'Objects',
    width: '100px',
    align: 'right',
    sort: (i) => known(i, i.entities),
    cell: (i) => known(i, i.entities)?.toLocaleString('en-US'),
  },
  {
    id: 'states',
    label: 'States',
    width: '90px',
    align: 'right',
    sort: (i) => known(i, i.sets),
    cell: (i) => known(i, i.sets),
  },
  {
    id: 'place',
    label: 'Place on the map',
    width: 'minmax(150px,0.9fr)',
    from: 640,
    cell: (interior) => interior.position.map((value) => value.toFixed(0)).join(', '),
  },
];

/** What is known of an interior. */
export function InteriorRows({ interior }: { interior: Interior }) {
  return (
    <>
      <Properties
        rows={[
          ['Rooms', known(interior, interior.rooms)],
          ['Objects', known(interior, interior.entities)],
          ['States', known(interior, interior.sets)],
          ['Place on the map', interior.position.map((value) => value.toFixed(1)).join(', ')],
        ]}
      />
      {!interior.defined && (
        <p className="pt-3 text-small text-muted">What is in it was not found in the map files that were read.</p>
      )}
    </>
  );
}

type Props = {
  root: string;
  filter: string;
  onFilter: (text: string) => void;
  onOpen: (interior: Interior) => void;
  onShow: (interior: Interior) => void;
};

/** Every interior the map places: shops, homes, garages. */
export function InteriorsView(props: Props) {
  const section = useSection(props.root, () => mapInfo(props.root).then((info) => info.interiors));
  return (
    <SectionGate
      section={section}
      icon={DoorOpen}
      title="Finding the interiors"
      note="The first time, every map file in levels.rpf is read, which takes a few minutes. After that this page opens at once."
      failed="The interiors could not be read"
    >
      {(all) => <Interiors {...props} all={all} />}
    </SectionGate>
  );
}

function Interiors({ filter, onFilter, onOpen, onShow, all }: Props & { all: Interior[] }) {
  const [selected, setSelected] = useState<Row | null>(null);
  // Those without a known name go by a hash: after the named ones.
  const ordered = useMemo(
    () =>
      all
        .map((interior, index): Row => ({ ...interior, id: String(index) }))
        .sort((a, b) => Number(unnamed(a)) - Number(unnamed(b)) || a.name.localeCompare(b.name)),
    [all],
  );
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return needle ? ordered.filter((interior) => interior.name.includes(needle)) : ordered;
  }, [ordered, filter]);
  return (
    <>
      <main aria-label="Interiors" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Interiors"
          note={`${all.length.toLocaleString('en-US')} places one can walk into`}
          filter={filter}
          onFilter={onFilter}
        />
        <DataTable
          id="interiors"
          label="Interiors"
          rows={rows}
          columns={columns}
          rowKey={(interior) => interior.id}
          name={(interior) => interior.name}
          selected={selected?.id ?? null}
          onPick={setSelected}
          onOpen={onOpen}
          empty="Nothing here matches that."
        />
      </main>
      {selected && (
        <PreviewPane
          title={selected.name}
          note="Interior"
          onOpen={() => onOpen(selected)}
          stage={<IconStage icon={DoorOpen} tone="text-archive" label="Open it to walk around in 3D" />}
          action={{ label: 'Show on the map', icon: MapPin, run: () => onShow(selected) }}
        >
          <InteriorRows interior={selected} />
        </PreviewPane>
      )}
    </>
  );
}
