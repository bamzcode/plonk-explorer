import { RotateCw, TriangleAlert } from 'lucide-react';

import { explain } from '../lib/problem';
import { CopyButton } from './copy';
import { Button } from './ui';

/** A failure in place of what it stopped: what it means, the message as it came, and a way to try again. */
export function ErrorPanel({ title, error, onRetry }: { title: string; error: string; onRetry?: () => void }) {
  const cause = explain(error);
  return (
    <div className="grid min-h-0 min-w-0 flex-1 scroll-y place-items-center p-10">
      <div role="alert" className="flex w-[460px] max-w-full flex-col items-start">
        <TriangleAlert size={26} className="mb-3 text-danger" aria-hidden />
        <h2 className="text-title font-semibold">{title}</h2>
        {cause && <p className="mt-1.5">{cause}</p>}
        <div className="mt-4 flex w-full items-start gap-1 rounded-control bg-field p-3">
          <p className="max-h-32 min-w-0 flex-1 overflow-auto font-mono text-status break-words text-muted select-text">
            {error}
          </p>
          <CopyButton text={error} label="Copy the message" />
        </div>
        {onRetry && (
          <Button icon={RotateCw} look="field" onClick={onRetry} className="mt-4">
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
