import { useSyncExternalStore } from 'react';

import { type Labels, labels, onLabels } from '../lib/labels';

/** The nicknames and tags kept on this computer, kept up to date. */
export function useLabels(): Labels {
  return useSyncExternalStore(onLabels, labels);
}
