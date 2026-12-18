import { Crosshair, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';

import { type Weapon, weaponList, weaponPreview } from '../lib/weapons';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { ModelPreview, PreviewPane, Properties, useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { PageHead, Select } from './ui';
import { useSection } from './useSection';

const columns: Column<Weapon>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(170px,1.2fr)',
    sort: (weapon) => weapon.name,
    cell: (weapon) => (
      <NameCell lead={<Crosshair size={18} className="text-model" aria-hidden />}>{weapon.name}</NameCell>
    ),
  },
  { id: 'class', label: 'Kind', width: 'minmax(120px,0.8fr)', sort: (w) => w.className, cell: (w) => w.className },
  { id: 'make', label: 'Make', width: '100px', sort: (w) => w.make, cell: (w) => w.make },
  {
    id: 'parts',
    label: 'Parts',
    width: '84px',
    align: 'right',
    sort: (w) => w.parts || null,
    cell: (w) => w.parts || '',
  },
  {
    id: 'slots',
    label: 'Places',
    width: '84px',
    align: 'right',
    sort: (w) => w.slots || null,
    cell: (w) => w.slots || '',
  },
  {
    id: 'model',
    label: 'Model',
    width: '150px',
    extra: true,
    sort: (w) => w.model,
    cell: (w) => <Mono>{w.model}</Mono>,
  },
];

type Props = { root: string; filter: string; onFilter: (text: string) => void; onOpen: (weapon: Weapon) => void };

/** Every weapon; opened, its parts can be changed. */
export function WeaponsView(props: Props) {
  const section = useSection(props.root, () => weaponList(props.root));
  return (
    <SectionGate
      section={section}
      icon={Crosshair}
      title="Finding the weapons"
      note="The first time, data.rpf and packs.rpf are read from end to end. After that this page opens at once."
      failed="The weapons could not be read"
    >
      {(all) => <Weapons {...props} all={all} />}
    </SectionGate>
  );
}

function Weapons({ root, filter, onFilter, onOpen, all }: Props & { all: Weapon[] }) {
  const [kind, setKind] = useState('all');
  const [selected, setSelected] = useState<Weapon | null>(null);
  const kinds = useMemo(() => [...new Set(all.map((weapon) => weapon.className))].sort(), [all]);
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return all.filter(
      (weapon) =>
        (kind === 'all' || weapon.className === kind) &&
        [weapon.name, weapon.className, weapon.make].some((text) => text.toLowerCase().includes(needle)),
    );
  }, [all, filter, kind]);
  const glb = useSettled(
    selected?.name ?? '',
    selected ? () => weaponPreview(root, selected.name, null).then(({ manifest }) => manifest) : null,
    400,
  );
  return (
    <>
      <main aria-label="Weapons" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Weapons"
          note={`${all.length.toLocaleString('en-US')} weapons, built from their parts`}
          filter={filter}
          onFilter={onFilter}
        >
          <Select
            label="Kind"
            value={kind}
            onChange={setKind}
            options={[{ id: 'all', label: 'All kinds' }, ...kinds.map((name) => ({ id: name, label: name }))]}
          />
        </PageHead>
        <DataTable
          id="weapons"
          label="Weapons"
          rows={rows}
          columns={columns}
          rowKey={(weapon) => weapon.name}
          name={(weapon) => weapon.name}
          selected={selected?.name ?? null}
          onPick={setSelected}
          onOpen={onOpen}
          empty="Nothing here matches that."
          resetKey={kind}
        />
      </main>
      {selected && (
        <PreviewPane
          title={selected.name}
          note={selected.className}
          onOpen={() => onOpen(selected)}
          stage={<ModelPreview loaded={glb} waiting="Building it from its parts…" />}
          action={{ label: 'Change its parts', icon: Wrench, run: () => onOpen(selected) }}
        >
          <Properties
            rows={[
              ['Kind', selected.className],
              ['Make', selected.make],
              ['Parts', selected.parts || null],
              ['Places for parts', selected.slots || null],
              ['Model', selected.model, true],
              ['Inside', selected.archive],
            ]}
          />
        </PreviewPane>
      )}
    </>
  );
}
