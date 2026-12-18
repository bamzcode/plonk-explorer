import { Download, PawPrint, User, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

import { runExport } from '../lib/actions';
import { type Character, characterList, characterPreview } from '../lib/characters';
import { saveModel } from '../lib/export';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { ModelPreview, PreviewPane, Properties, useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { PageHead, Select } from './ui';
import { useSection } from './useSection';

/** How a kind is called. */
export const kindLabel: Record<Character['kind'], string> = {
  character: 'Person',
  animal: 'Animal',
  model: 'Other person',
};

const columns: Column<Character>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(170px,1.2fr)',
    sort: (character) => character.display ?? character.name,
    cell: (character) => (
      <NameCell
        lead={
          character.kind === 'animal' ? (
            <PawPrint size={18} className="text-archive" aria-hidden />
          ) : (
            <User size={18} className="text-model" aria-hidden />
          )
        }
      >
        {character.display ?? character.name}
        {character.uncertain && (
          <span className="text-muted" title="This name may be a coincidence: only its hash is known">
            , not certain
          </span>
        )}
      </NameCell>
    ),
  },
  {
    id: 'model',
    label: 'Model',
    width: 'minmax(130px,1fr)',
    from: 620,
    sort: (character) => character.name,
    cell: (character) => <Mono>{character.name}</Mono>,
  },
  {
    id: 'kind',
    label: 'Kind',
    width: '108px',
    sort: (character) => kindLabel[character.kind],
    cell: (character) => kindLabel[character.kind],
  },
  {
    id: 'outfits',
    label: 'Outfits',
    width: '88px',
    align: 'right',
    sort: (character) => character.outfits || null,
    cell: (character) => character.outfits || '',
  },
  {
    id: 'parts',
    label: 'Parts',
    width: '80px',
    align: 'right',
    sort: (character) => character.parts || null,
    cell: (character) => character.parts || '',
  },
];

type Props = {
  root: string;
  filter: string;
  onFilter: (text: string) => void;
  onOpen: (character: Character) => void;
};

/** Everyone in the game, people and animals; opened, they can be dressed. */
export function CharactersView(props: Props) {
  const section = useSection(props.root, () => characterList(props.root));
  return (
    <SectionGate
      section={section}
      icon={Users}
      title="Finding the characters"
      note="The first time, packs.rpf and data.rpf are read from end to end. After that this page opens at once."
      failed="The characters could not be read"
    >
      {(all) => <Characters {...props} all={all} />}
    </SectionGate>
  );
}

function Characters({ root, filter, onFilter, onOpen, all }: Props & { all: Character[] }) {
  const [kind, setKind] = useState('all');
  const [selected, setSelected] = useState<Character | null>(null);
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return all.filter(
      (character) =>
        (kind === 'all' || character.kind === kind) &&
        (character.name.includes(needle) || (character.display?.toLowerCase().includes(needle) ?? false)),
    );
  }, [all, filter, kind]);
  const count = (of: Character['kind']) => all.filter((character) => character.kind === of).length;
  const glb = useSettled(
    selected?.name ?? '',
    selected ? () => characterPreview(root, selected.name, null) : null,
    400,
  );
  const path = glb.state === 'ready' ? glb.value : null;

  return (
    <>
      <main aria-label="Characters" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Characters"
          note={`${count('character') + count('model')} people and ${count('animal')} ${count('animal') === 1 ? 'animal' : 'animals'}`}
          filter={filter}
          onFilter={onFilter}
        >
          <Select
            label="Kind"
            value={kind}
            onChange={setKind}
            options={[
              { id: 'all', label: 'Everyone' },
              { id: 'character', label: 'People' },
              { id: 'model', label: 'Other people' },
              { id: 'animal', label: 'Animals' },
            ]}
          />
        </PageHead>
        <DataTable
          id="characters"
          label="Characters"
          rows={rows}
          columns={columns}
          rowKey={(character) => character.name}
          name={(character) => character.display ?? character.name}
          selected={selected?.name ?? null}
          onPick={setSelected}
          onOpen={onOpen}
          empty="Nothing here matches that."
          resetKey={kind}
        />
      </main>
      {selected && (
        <PreviewPane
          title={selected.display ?? selected.name}
          note={kindLabel[selected.kind]}
          onOpen={() => onOpen(selected)}
          stage={<ModelPreview loaded={glb} waiting="Getting dressed…" />}
          action={{
            label: 'Export',
            icon: Download,
            disabled: !path,
            run: () => path && runExport(() => saveModel(path)),
          }}
        >
          <Properties
            rows={[
              ['Model', selected.name, true],
              ['Outfits', selected.outfits || null],
              ['Parts', selected.parts || null],
              ['Parts worn', selected.defaultParts || null],
            ]}
          />
          <p className="pt-3 text-small text-muted">Open in full view to change clothes, hair and body.</p>
        </PreviewPane>
      )}
    </>
  );
}
