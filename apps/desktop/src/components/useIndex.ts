import { useCallback, useEffect, useRef, useState } from 'react';

import { indexGame, type IndexProgress, type IndexStatus, indexStatus, onIndexProgress, stopIndex } from '../lib/index';
import { toast, toastProblem } from '../lib/toast';

const percent = (done: number, total: number) => `${Math.round((done * 100) / Math.max(total, 1))}%`;

function say(step: IndexProgress): string {
  if (step.count === 0) return 'Reading the game…';
  const where = `Reading ${step.archive}, ${step.position} of ${step.count}`;
  return step.phase ? `${where}, ${percent(step.done, step.total)}` : where;
}

/** What the search knows of the game, and reading the whole of it. */
export function useIndex(root: string | null) {
  const [status, setStatus] = useState<IndexStatus | null>(null);
  const [step, setStep] = useState<IndexProgress | null>(null);
  const owner = useRef(root);
  owner.current = root;

  const refresh = useCallback(async () => {
    const from = owner.current;
    if (!from) return;
    const next = await indexStatus(from).catch(() => null);
    if (owner.current === from) setStatus(next);
  }, []);

  useEffect(() => {
    setStatus(null);
    void refresh();
  }, [root]);

  useEffect(() => {
    const stop = onIndexProgress((progress) => setStep((previous) => (previous ? progress : null)));
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  async function run() {
    if (!root || step) return;
    setStep({ archive: '', position: 0, count: 0, phase: null, done: 0, total: 0 });
    try {
      const report = await indexGame(root);
      const { failed, stopped, indexed } = report;
      if (failed.length > 0) toastProblem(`${failed.length} archives could not be read: ${failed.join('; ')}`);
      else if (stopped) toast('Stopped. What was read so far can be searched');
      else toast(indexed === 0 ? 'Nothing changed since last time' : 'The whole game can be searched now');
    } catch (error) {
      toastProblem(error);
    } finally {
      setStep(null);
      void refresh();
    }
  }

  return {
    status,
    refresh,
    run: () => void run(),
    running: step !== null,
    work: step ? { text: say(step), onStop: () => void stopIndex() } : null,
  };
}
