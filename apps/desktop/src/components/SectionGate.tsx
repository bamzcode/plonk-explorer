import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { CatalogProgress } from '../lib/catalog';
import { ErrorPanel } from './ErrorPanel';
import { LoadingPanel } from './LoadingPanel';
import type { SectionLoad } from './useSection';

/** A page of the library once its data is there; until then, what is being read, or why it could not be. */
export function SectionGate<T>({
  section: { loaded, progress, retry },
  icon,
  title,
  note,
  failed,
  children,
}: {
  section: { loaded: SectionLoad<T>; progress: CatalogProgress | null; retry: () => void };
  icon: LucideIcon;
  title: string;
  /** Why the first time takes a while. */
  note: string;
  failed: string;
  children: (value: T) => ReactNode;
}) {
  if (loaded.state === 'loading') return <LoadingPanel icon={icon} title={title} note={note} step={progress} />;
  if (loaded.state === 'failed') return <ErrorPanel title={failed} error={loaded.error} onRetry={retry} />;
  return children(loaded.value);
}
