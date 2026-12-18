import { ArrowLeft, Download, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

import { runExport } from '../lib/actions';
import { saveModel } from '../lib/export';
import { isAssembly } from '../lib/scene';
import { Name } from './copy';
import { Button, GroupTitle, IconButton, Select } from './ui';

/** The details beside a model open in full view: what it is, what can be changed on it, and its export. */
export function ItemPane({
  title,
  note,
  onBack,
  glb,
  tools,
  children,
}: {
  title: string;
  note?: ReactNode;
  onBack: () => void;
  /** The model on show, to export; null while there is none, or when it is put together from several. */
  glb: string | null;
  tools?: ReactNode;
  children?: ReactNode;
}) {
  const single = glb !== null && !isAssembly(glb);
  return (
    <aside
      aria-label={`Details of ${title}`}
      className="flex w-[352px] shrink-0 flex-col border-l border-line max-[1279px]:w-[304px]"
    >
      <header className="flex items-start gap-1 px-3.5 pt-3.5">
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-title font-semibold break-words select-text">
            <Name>{title}</Name>
          </h2>
          {note && <p className="mt-0.5 text-muted">{note}</p>}
        </div>
        {tools}
        <IconButton icon={ArrowLeft} label="Back to the list (Esc)" size={17} onClick={onBack} />
      </header>
      <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-3.5 pt-3.5 pb-4">{children}</div>
      {(glb === null || single) && (
        <div className="p-3.5 pt-2">
          <Button
            look="main"
            size="big"
            icon={Download}
            disabled={!single}
            title="Saves it as glTF, textures included. Blender opens it"
            onClick={() => glb && runExport(() => saveModel(glb))}
            className="w-full"
          >
            Export
          </Button>
        </div>
      )}
    </aside>
  );
}

type Part = { offset: number; name: string; group: string; label: string; default: boolean };

/** The parts of one thing, by what they are: one of each group, or none. */
export function PartChoices({
  title,
  groups,
  worn,
  onWear,
  onReset,
  changed,
}: {
  title: string;
  groups: [string, Part[]][];
  worn: Record<string, number> | null;
  onWear: (group: string, offset: number | null) => void;
  onReset: () => void;
  /** Something is not as it came. */
  changed: boolean;
}) {
  return (
    <section>
      <div className="flex h-8 items-center">
        <GroupTitle className="flex-1">{title}</GroupTitle>
        {changed && (
          <Button size="small" icon={RotateCcw} onClick={onReset}>
            As it came
          </Button>
        )}
      </div>
      <div className="border-t border-line">
        {groups.map(([group, parts]) => (
          <div key={group} className="flex min-h-11 items-center gap-3 border-b border-line py-1">
            <span className="w-[92px] shrink-0 truncate text-muted first-letter:uppercase" title={group}>
              {group}
            </span>
            <Select
              label={group}
              value={String(worn?.[group] ?? '')}
              disabled={worn === null}
              onChange={(value) => onWear(group, value === '' ? null : Number(value))}
              options={[
                { id: '', label: 'None' },
                ...parts.map((part) => ({ id: String(part.offset), label: part.label })),
              ]}
              className="flex-1"
            />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Parts by their group, in the order they come. */
export function byGroup<T extends { group: string }>(parts: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const part of parts) groups.set(part.group, [...(groups.get(part.group) ?? []), part]);
  return [...groups];
}
