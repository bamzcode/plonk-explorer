import { ArrowUp, ChevronLeft, ChevronRight, Hash, LayoutGrid, Menu, Search } from 'lucide-react';
import { Fragment } from 'react';

import { shortcut } from '../lib/platform';
import { IconButton, Segmented, Switch } from './ui';

/** One step of the path bar; a null `onSelect` is where one already is. */
export type PathStep = { key: string; name: string; title: string; onSelect: (() => void) | null };

export type ListLook = 'list' | 'grid';

/** The browser's bar: where one is and how to move, the search of the whole game, and the modes of the page. */
export function Toolbar({
  steps,
  canBack,
  canForward,
  canUp,
  onBack,
  onForward,
  onUp,
  onSearch,
  look,
  onLook,
  onHash,
  editing,
  onEditing,
}: {
  steps: PathStep[];
  canBack: boolean;
  canForward: boolean;
  canUp: boolean;
  onBack: () => void;
  onForward: () => void;
  onUp: () => void;
  onSearch: () => void;
  /** Null where there is no list of files. */
  look: ListLook | null;
  onLook: (look: ListLook) => void;
  onHash: () => void;
  editing: boolean;
  onEditing: (on: boolean) => void;
}) {
  return (
    <div className="pk-tool shrink-0">
      <IconButton icon={ChevronLeft} label={`Back (${shortcut('Alt+←')})`} disabled={!canBack} onClick={onBack} />
      <IconButton
        icon={ChevronRight}
        label={`Forward (${shortcut('Alt+→')})`}
        disabled={!canForward}
        onClick={onForward}
      />
      <IconButton icon={ArrowUp} label={`Up (${shortcut('Alt+↑')})`} disabled={!canUp} onClick={onUp} />
      <nav aria-label="Path" className="flex min-w-0 flex-1 items-center pl-2 text-path">
        {steps.map((step, index) => (
          <Fragment key={step.key}>
            {index > 0 && <ChevronRight size={14} className="mx-1 text-muted" aria-hidden />}
            <button
              type="button"
              title={step.title}
              disabled={step.onSelect === null}
              aria-current={step.onSelect === null ? 'page' : undefined}
              onClick={step.onSelect ?? undefined}
              className={`h-7 min-w-0 truncate rounded-mini px-1.5 ${
                step.onSelect === null ? 'shrink font-medium' : 'shrink-[3] text-muted hover:bg-hover'
              }`}
            >
              {step.name}
            </button>
          </Fragment>
        ))}
      </nav>
      <button
        type="button"
        onClick={onSearch}
        className="pk-field mr-2 w-[252px] shrink-0 hover:bg-pressed max-[1279px]:w-[200px]"
      >
        <Search size={16} aria-hidden />
        <span className="flex-1 truncate text-left">Search the whole game</span>
        <span className="text-status max-[1279px]:hidden">{shortcut('Ctrl+K')}</span>
      </button>
      {look && (
        <Segmented
          label="Show as"
          value={look}
          onChange={onLook}
          options={[
            { id: 'list', label: 'List', icon: Menu },
            { id: 'grid', label: 'Pictures', icon: LayoutGrid },
          ]}
          className="mr-1"
        />
      )}
      <IconButton icon={Hash} label="Names and hashes" onClick={onHash} />
      <Switch
        label="Edit mode"
        on={editing}
        onChange={onEditing}
        title="Change files. The game's own stay as they are"
      />
    </div>
  );
}
