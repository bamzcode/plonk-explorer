import { Archive } from 'lucide-react';

import { formatSize } from '../lib/format';
import type { ScanProgress } from '../lib/fs';
import { ProgressBar } from './LoadingPanel';
import { Button } from './ui';

function say({ phase, done, total }: ScanProgress): string {
  if (phase === 'carving') return `Finding files, ${formatSize(done)} of ${formatSize(total)}`;
  return `Reading names, ${done.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`;
}

/** In place of the list while an archive is read for the first time. */
export function ScanPanel({
  name,
  progress,
  onLeave,
}: {
  name: string;
  progress: ScanProgress | null;
  /** Goes back; the reading goes on behind. */
  onLeave: () => void;
}) {
  const ratio = progress && progress.total > 0 ? Math.min(progress.done / progress.total, 1) : null;
  return (
    <div className="grid min-w-0 flex-1 place-items-center p-10" aria-busy="true">
      <div className="w-[440px] max-w-full">
        <Archive size={26} className="mb-3 text-archive" aria-hidden />
        <h2 className="text-title font-semibold">Opening {name}</h2>
        <p className="mt-1.5 mb-6 text-muted">
          The first time, the whole archive is read to find what is in it. After that it opens at once.
        </p>
        <ProgressBar ratio={ratio} />
        <div className="mt-2.5 flex items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-small text-muted numbers">
            {progress ? say(progress) : 'Starting…'}
            {ratio !== null && `, ${Math.round(ratio * 100)}%`}
          </p>
          <Button size="small" look="field" title="Goes back. The archive keeps being read behind" onClick={onLeave}>
            Go back
          </Button>
        </div>
      </div>
    </div>
  );
}
