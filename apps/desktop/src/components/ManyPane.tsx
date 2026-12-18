import { Download } from 'lucide-react';
import { useMemo } from 'react';

import { kindOf } from '../lib/describe';
import { formatSize } from '../lib/format';
import type { Entry } from '../lib/fs';
import { iconOf } from './EntryIcon';
import { IconStage, PreviewPane, Properties } from './preview';

/** Several files picked at once: how many of each, and one export for all. */
export function ManyPane({ entries, onExport }: { entries: Entry[]; onExport: () => void }) {
  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) counts.set(kindOf(entry).label, (counts.get(kindOf(entry).label) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [entries]);
  const first = entries[0];
  const size = entries.reduce((sum, entry) => sum + entry.size, 0);
  const resources = entries.filter((entry) => entry.kind === 'resource').length;
  const { icon, tone } = first ? iconOf(first) : { icon: Download, tone: 'text-muted' };
  return (
    <PreviewPane
      title={`${entries.length.toLocaleString('en-US')} files picked`}
      note={formatSize(size)}
      stage={<IconStage icon={icon} tone={tone} />}
      action={{
        label: resources === entries.length ? 'Export them' : `Export ${resources.toLocaleString('en-US')} of them`,
        icon: Download,
        run: onExport,
        disabled: resources === 0,
      }}
    >
      <Properties rows={types.slice(0, 8).map(([label, count]) => [label, count.toLocaleString('en-US')])} />
      {resources < entries.length && (
        <p className="pt-3 text-small text-muted">
          Folders and loose files are on your disk already, so they stay out.
        </p>
      )}
    </PreviewPane>
  );
}
