import { Check, FolderSearch, TriangleAlert, X } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { reveal } from '../lib/actions';
import { fileManager } from '../lib/platform';
import { currentToasts, dismissToast, onToasts } from '../lib/toast';

/** The messages at the bottom of the window, the newest below. */
export function Toasts() {
  const toasts = useSyncExternalStore(onToasts, currentToasts);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-11 z-[60] flex flex-col items-center gap-2"
    >
      {toasts.map(({ id, text, tone, path }) => {
        const Icon = tone === 'done' ? Check : TriangleAlert;
        return (
          <div
            key={id}
            role={tone === 'done' ? 'status' : 'alert'}
            className="pk-pop pk-toast pointer-events-auto max-w-[640px] py-2! pr-2!"
          >
            <Icon size={17} className={tone === 'done' ? 'text-accent' : 'text-danger'} aria-hidden />
            <span className="min-w-0 truncate select-text" title={text}>
              {text}
            </span>
            {path && (
              <button type="button" onClick={() => void reveal(path)} className="pk-btn h-8 gap-2 px-2.5">
                <FolderSearch size={16} aria-hidden />
                Show in {fileManager === 'Finder' ? 'Finder' : 'folder'}
              </button>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => dismissToast(id)} className="pk-ib size-8">
              <X size={15} aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
