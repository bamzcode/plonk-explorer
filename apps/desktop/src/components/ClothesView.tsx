import { Download, Shirt } from 'lucide-react';
import { useMemo, useState } from 'react';

import { runExport } from '../lib/actions';
import { type Garment, garmentList, garmentPreview, slotLabel } from '../lib/clothes';
import { saveModel } from '../lib/export';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { ModelView } from './ModelView';
import { ItemPane } from './PartsPane';
import { ModelPreview, PreviewPane, Properties, useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { PageHead, Select } from './ui';
import { useBuilt } from './useBuilt';
import { useSection } from './useSection';

const slots: Garment['slot'][] = ['top', 'outer', 'bottom', 'full', 'feet'];
const cut = (garment: Garment) => (garment.sex === 'female' ? 'Women' : 'Men');
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const columns: Column<Garment>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(160px,1.1fr)',
    sort: (garment) => garment.label,
    cell: (garment) => (
      <NameCell lead={<Shirt size={18} className="text-model" aria-hidden />}>{capital(garment.label)}</NameCell>
    ),
  },
  { id: 'slot', label: 'Kind', width: '110px', sort: (g) => slotLabel[g.slot], cell: (g) => slotLabel[g.slot] },
  { id: 'cut', label: 'Cut for', width: '92px', sort: cut, cell: cut },
  {
    id: 'number',
    label: 'Number',
    width: '88px',
    align: 'right',
    sort: (g) => Number(g.variant),
    cell: (g) => g.variant,
  },
  {
    id: 'model',
    label: 'Model',
    width: 'minmax(140px,1.2fr)',
    from: 620,
    sort: (garment) => garment.name,
    cell: (garment) => <Mono>{garment.name}</Mono>,
  },
];

function GarmentRows({ garment }: { garment: Garment }) {
  return (
    <Properties
      rows={[
        ['Kind', slotLabel[garment.slot]],
        ['Cut for', cut(garment)],
        ['Fit', garment.fit, true],
        ['Number', garment.variant],
        ['Model', garment.name, true],
      ]}
    />
  );
}

type Props = { root: string; filter: string; onFilter: (text: string) => void; onOpen: (garment: Garment) => void };

/** Every garment anyone can wear, tried on a mannequin. */
export function ClothesView(props: Props) {
  const section = useSection(props.root, () => garmentList(props.root));
  return (
    <SectionGate
      section={section}
      icon={Shirt}
      title="Finding the clothes"
      note="The first time, packs.rpf is read from end to end. After that this page opens at once."
      failed="The clothes could not be read"
    >
      {(all) => <Clothes {...props} all={all} />}
    </SectionGate>
  );
}

function Clothes({ root, filter, onFilter, onOpen, all }: Props & { all: Garment[] }) {
  const [slot, setSlot] = useState('all');
  const [sex, setSex] = useState('all');
  const [selected, setSelected] = useState<Garment | null>(null);
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return all.filter(
      (garment) =>
        (slot === 'all' || garment.slot === slot) &&
        (sex === 'all' || garment.sex === sex) &&
        (garment.name.includes(needle) || garment.label.includes(needle)),
    );
  }, [all, filter, slot, sex]);
  const glb = useSettled(selected?.name ?? '', selected ? () => garmentPreview(root, selected.name) : null, 400);
  const path = glb.state === 'ready' ? glb.value : null;
  return (
    <>
      <main aria-label="Clothes" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Clothes"
          note={`${all.length.toLocaleString('en-US')} garments, worn by a mannequin`}
          filter={filter}
          onFilter={onFilter}
        >
          <Select
            label="Kind"
            value={slot}
            onChange={setSlot}
            options={[{ id: 'all', label: 'All kinds' }, ...slots.map((id) => ({ id, label: slotLabel[id] }))]}
          />
          <Select
            label="Cut for"
            value={sex}
            onChange={setSex}
            options={[
              { id: 'all', label: 'Women and men' },
              { id: 'female', label: 'Women' },
              { id: 'male', label: 'Men' },
            ]}
          />
        </PageHead>
        <DataTable
          id="clothes"
          label="Clothes"
          rows={rows}
          columns={columns}
          rowKey={(garment) => garment.name}
          name={(garment) => garment.label}
          selected={selected?.name ?? null}
          onPick={setSelected}
          onOpen={onOpen}
          empty="Nothing here matches that."
          resetKey={`${slot}:${sex}`}
        />
      </main>
      {selected && (
        <PreviewPane
          title={capital(selected.label)}
          note={`${slotLabel[selected.slot]}, ${cut(selected).toLowerCase()}`}
          onOpen={() => onOpen(selected)}
          stage={<ModelPreview loaded={glb} waiting="Dressing a mannequin…" />}
          action={{
            label: 'Export',
            icon: Download,
            disabled: !path,
            run: () => path && runExport(() => saveModel(path)),
          }}
        >
          <GarmentRows garment={selected} />
        </PreviewPane>
      )}
    </>
  );
}

/** One garment in full view, worn by a mannequin of its fit. */
export function GarmentPreview({ root, garment, onBack }: { root: string; garment: Garment; onBack: () => void }) {
  const built = useBuilt(garment.name, garment.name, () => garmentPreview(root, garment.name));
  return (
    <>
      <ModelView
        path={built.value}
        title={garment.label}
        person
        busy={built.busy ? 'Dressing a mannequin…' : null}
        error={built.error}
      />
      <ItemPane
        title={capital(garment.label)}
        note={`${slotLabel[garment.slot]}, ${cut(garment).toLowerCase()}`}
        onBack={onBack}
        glb={built.value}
      >
        <GarmentRows garment={garment} />
      </ItemPane>
    </>
  );
}
