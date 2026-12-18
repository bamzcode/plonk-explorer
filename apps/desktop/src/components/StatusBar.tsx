import { Lock, Pencil } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { type Change, undoChange } from '../lib/edits';
import { EntryIcon } from './EntryIcon';
import { Spinner } from './skeleton';
import { Button, EditedDot } from './ui';
import { UpdateButton } from './UpdateButton';

/** The bottom of the window: what is on show, work going on behind, and whether anything can change. */
export function StatusBar({
  shown,
  work,
  editing,
  changes,
  onSave,
}: {
  shown: ReactNode;
  /** The whole game being read, and how to stop it. */
  work: { text: string; onStop: () => void } | null;
  editing: boolean;
  changes: ReadonlyMap<string, Change>;
  onSave: () => void;
}) {
  const [open, setOpen] = useState(false);
  const count = changes.size;
  return (
    <footer className="pk-foot relative">
      <span className="min-w-0 flex-1 truncate numbers">{shown}</span>
      {work && (
        <span role="status" className="flex min-w-0 items-center gap-2">
          <Spinner size={13} />
          <span className="truncate numbers">{work.text}</span>
          <button
            type="button"
            onClick={work.onStop}
            className="h-6 rounded-tick px-1.5 hover:bg-hover hover:text-text"
          >
            Stop
          </button>
        </span>
      )}
      <UpdateButton />
      {count > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-6 items-center gap-2 rounded-tick px-1.5 text-text hover:bg-hover"
        >
          <EditedDot label="Unsaved" />
          {count} unsaved {count === 1 ? 'change' : 'changes'}
        </button>
      )}
      <span className="flex shrink-0 items-center gap-2">
        {editing ? <Pencil size={13} aria-hidden /> : <Lock size={13} aria-hidden />}
        {editing ? 'Edit mode on. Changes save to your mods folder' : 'Read only. Nothing in the game changes'}
      </span>
      {open && count > 0 && (
        <Changes
          changes={[...changes.values()]}
          onClose={() => setOpen(false)}
          onSave={() => {
            setOpen(false);
            onSave();
          }}
        />
      )}
    </footer>
  );
}

function Changes({ changes, onClose, onSave }: { changes: Change[]; onClose: () => void; onSave: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (event: Event) => {
      const inside = event.target instanceof Node && host.current?.contains(event.target);
      const toggle = event.target instanceof Element && event.target.closest('footer [aria-expanded]');
      if (!inside && !toggle) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', escape);
    };
  }, [onClose]);
  return (
    <div
      ref={host}
      role="dialog"
      aria-label="Unsaved changes"
      className="pk-pop pk-changes absolute right-3 bottom-10 z-40 text-body text-text"
    >
      <h3>Unsaved changes</h3>
      <div className="max-h-64 overflow-y-auto">
        {changes.map(({ entry, content }) => (
          <div key={entry.path} className="ln">
            <EntryIcon entry={entry} />
            <span className="truncate" title={content.kind === 'file' ? `Replaced with ${content.source}` : entry.path}>
              {entry.name}
            </span>
            <Button size="small" className="text-muted" onClick={() => undoChange(entry.path)}>
              Undo
            </Button>
          </div>
        ))}
      </div>
      <Button look="main" onClick={onSave} className="h-10!">
        Save to mods folder
      </Button>
    </div>
  );
}
