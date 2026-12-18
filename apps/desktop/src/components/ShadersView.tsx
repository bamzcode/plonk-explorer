import { ChevronRight, Copy, Palette } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';

import { copyText } from '../lib/actions';
import { formatSize } from '../lib/format';
import { type Declared, type Effect, shaderEffect, shaderList, type ShaderList } from '../lib/shaders';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { PreviewPane, Properties, useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { SkeletonLines } from './skeleton';
import { PageHead } from './ui';
import { useSection } from './useSection';

const counted = (
  id: string,
  label: string,
  of: (effect: Effect) => number,
  extra: Partial<Column<Effect>> = {},
): Column<Effect> => ({
  id,
  label,
  width: '106px',
  align: 'right',
  sort: (effect) => of(effect) || null,
  cell: (effect) => of(effect) || '',
  ...extra,
});

const columns: Column<Effect>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(180px,1.4fr)',
    sort: (effect) => effect.name,
    cell: (effect) => (
      <NameCell lead={<Palette size={18} className="text-texture" aria-hidden />}>{effect.name}</NameCell>
    ),
  },
  counted('textures', 'Textures', (effect) => effect.textures),
  counted('constants', 'Values', (effect) => effect.constants),
  counted('techniques', 'Techniques', (effect) => effect.techniques),
  counted('programs', 'Programs', (effect) => effect.programs, { from: 660 }),
  { id: 'hash', label: 'Hash', width: '108px', from: 760, sort: (e) => e.hash, cell: (e) => <Mono>{e.hash}</Mono> },
];

type Props = { root: string; filter: string; onFilter: (text: string) => void };

/** How surfaces are drawn: what each shader takes from a material, and the programs it runs. */
export function ShadersView(props: Props) {
  const section = useSection(props.root, () => shaderList(props.root));
  return (
    <SectionGate
      section={section}
      icon={Palette}
      title="Reading the shaders"
      note="The first time, the names in this copy of the game are read, which takes a few minutes. After that this page opens in seconds."
      failed="The shaders could not be read"
    >
      {(all) => <Shaders {...props} all={all} />}
    </SectionGate>
  );
}

function Shaders({ root, filter, onFilter, all }: Props & { all: ShaderList }) {
  const [selected, setSelected] = useState<Effect | null>(null);
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return all.effects.filter((effect) => effect.name.toLowerCase().includes(needle) || effect.hash === needle);
  }, [all, filter]);
  const programs = all.programs.reduce((sum, [, count]) => sum + count, 0);
  return (
    <>
      <main aria-label="Shaders" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Shaders"
          note={`${all.effects.length.toLocaleString('en-US')} ways to draw a surface, ${programs.toLocaleString('en-US')} programs`}
          filter={filter}
          onFilter={onFilter}
        />
        <DataTable
          id="shaders"
          label="Shaders"
          rows={rows}
          columns={columns}
          rowKey={(effect) => effect.name}
          name={(effect) => effect.name}
          selected={selected?.name ?? null}
          onPick={setSelected}
          empty="Nothing here matches that."
        />
      </main>
      {selected && <EffectPane root={root} effect={selected} />}
    </>
  );
}

function EffectPane({ root, effect }: { root: string; effect: Effect }) {
  const details = useSettled(effect.name, () => shaderEffect(root, effect.name), 150);
  const value = details.state === 'ready' ? details.value : null;
  const own = value?.resources.filter((resource) => resource.material) ?? [];
  const engine = value?.resources.filter((resource) => !resource.material) ?? [];
  return (
    <PreviewPane
      title={effect.name}
      note="Shader"
      action={{ label: 'Copy its name', icon: Copy, run: () => void copyText(effect.name) }}
    >
      <Properties
        rows={[
          ['Hash', effect.hash, true],
          ['Textures', effect.textures],
          ['Values', effect.constants],
        ]}
      />
      {details.state === 'failed' && <p className="pt-3 text-danger select-text">{details.error}</p>}
      {(details.state === 'loading' || details.state === 'idle') && <SkeletonLines count={10} className="pt-5" />}
      {value && (
        <div className="pt-2">
          <Block title="What a material gives it" count={own.length} open>
            <Resources list={own} />
          </Block>
          <Block title="Techniques" count={value.techniques.length} open>
            {value.techniques.map((technique) => (
              <div key={technique.name} className="pb-2">
                <p className="font-mono text-code select-text">{technique.name}</p>
                {technique.passes.map((pass, index) => (
                  <p
                    // oxlint-disable-next-line react/no-array-index-key -- passes run in order and may share a name
                    key={index}
                    className="truncate pl-3 font-mono text-status text-muted select-text"
                    title={pass.programs.map(([stage, name]) => `${stage}: ${name}`).join('\n')}
                  >
                    {pass.name}: {pass.programs.map(([, name]) => name).join(', ') || 'no program'}
                  </p>
                ))}
              </div>
            ))}
          </Block>
          <Block title="Programs" count={value.programs.length}>
            {value.programs.map((program) => (
              <Block
                key={`${program.stage}:${program.name}`}
                title={program.name}
                note={`${program.stage.toLowerCase()}, ${formatSize(program.code)}`}
              >
                <Resources list={program.resources} />
              </Block>
            ))}
          </Block>
          <Block title="What the engine gives it" count={engine.length}>
            <Resources list={engine} />
          </Block>
        </div>
      )}
    </PreviewPane>
  );
}

/** A part that folds, with how much is in it. */
function Block({
  title,
  count,
  note,
  open = false,
  children,
}: {
  title: string;
  count?: number;
  note?: string;
  open?: boolean;
  children: ReactNode;
}) {
  if (count === 0) return null;
  return (
    <details open={open} className="group/block">
      <summary className="-ml-2 flex min-h-8 list-none items-center gap-1.5 rounded-row px-2 text-small hover:bg-hover">
        <ChevronRight size={14} className="text-muted group-open/block:rotate-90" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium" title={title}>
          {title}
        </span>
        <span className="text-muted numbers">{note ?? count}</span>
      </summary>
      <div className="pb-2 pl-5">{children}</div>
    </details>
  );
}

function Resources({ list }: { list: Declared[] }) {
  return list.map((resource, index) => (
    // oxlint-disable-next-line react/no-array-index-key -- declared in order; hashes repeat
    <div key={index} className="py-0.5">
      <p className="flex gap-3">
        <span className="min-w-0 flex-1 truncate font-mono text-code select-text" title={resource.hash}>
          {resource.name}
        </span>
        <span className="shrink-0 text-small text-muted">
          {resource.kind}
          {resource.size === null ? '' : `, ${resource.size} bytes`}
        </span>
      </p>
      {resource.constants.map((constant) => (
        <p key={`${constant.hash}:${constant.offset}`} className="flex gap-3 pl-3 text-status text-muted">
          <span className="min-w-0 flex-1 truncate font-mono select-text" title={constant.hash}>
            {constant.parameter ?? constant.name}
          </span>
          <span className="shrink-0 font-mono">
            {constant.kind} @{constant.offset}
          </span>
        </p>
      ))}
    </div>
  ));
}
