import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { toastProblem } from '../lib/toast';
import { Spinner } from './skeleton';

type State =
  | { state: 'idle' }
  | { state: 'available'; update: Update }
  | { state: 'installing'; update: Update; done: number; total: number | null };

/** Checked on start (a few seconds in) and then every six hours. */
const FIRST_CHECK = 5_000;
const EVERY = 6 * 60 * 60 * 1000;

/**
 * Whether Plonk Explorer's releases are signed for the updater. They are not yet (no `latest.json` in the feed of
 * tauri.conf.json), so nothing is looked for until they are.
 */
const OWN_RELEASES: boolean = false;

/**
 * The app's updates: a newer release shows as a button in the status bar that downloads it, checks its signature,
 * installs it and restarts. Nothing is shown otherwise. Development builds (`pnpm dev`) never check.
 */
export function UpdateButton() {
  const [status, setStatus] = useState<State>({ state: 'idle' });
  const busy = useRef(false);

  async function lookForUpdate() {
    if (busy.current) return;
    busy.current = true;
    try {
      const update = await check();
      if (update) setStatus({ state: 'available', update });
    } catch {
      // Offline: it is looked for again later.
    } finally {
      busy.current = false;
    }
  }

  useEffect(() => {
    if (import.meta.env.DEV || !OWN_RELEASES) return;
    const first = window.setTimeout(() => void lookForUpdate(), FIRST_CHECK);
    const every = window.setInterval(() => void lookForUpdate(), EVERY);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
    };
  }, []);

  async function install(update: Update) {
    let done = 0;
    let total: number | null = null;
    setStatus({ state: 'installing', update, done, total });
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') total = event.data.contentLength ?? null;
        if (event.event === 'Progress') done += event.data.chunkLength;
        setStatus({ state: 'installing', update, done, total });
      });
      await relaunch();
    } catch (error) {
      setStatus({ state: 'available', update });
      toastProblem(`The update did not install: ${String(error)}`);
    }
  }

  if (status.state === 'available') {
    const notes = status.update.body?.trim();
    return (
      <button
        type="button"
        onClick={() => void install(status.update)}
        title={`Install version ${status.update.version} and restart${notes ? `\n\n${notes}` : ''}`}
        className="flex h-6 items-center gap-1.5 rounded-tick px-1.5 font-medium text-text hover:bg-hover"
      >
        <Download size={13} aria-hidden />
        Update to {status.update.version}
      </button>
    );
  }
  if (status.state === 'installing') {
    const percent = status.total ? `, ${Math.min(100, Math.round((status.done / status.total) * 100))}%` : '';
    return (
      <span className="flex items-center gap-2 text-text numbers">
        <Spinner size={13} />
        Updating to {status.update.version}
        {percent}
      </span>
    );
  }
  return null;
}
