import { downloadDir } from '@tauri-apps/api/path';
import { open } from '@tauri-apps/plugin-dialog';
import { useEffect, useMemo, useRef, useState } from 'react';

import { type CatalogProgress, onCatalogProgress } from '../lib/catalog';
import { kindOf } from '../lib/describe';
import { type BatchReport, stopBatch } from '../lib/export';
import { exportEntries, type ExportForm, formsOf } from '../lib/exportEntries';
import type { Entry } from '../lib/fs';
import { splitPath, toast, toastProblem } from '../lib/toast';
import { StepProgress } from './LoadingPanel';
import { Button, Dialog, Select } from './ui';

const folderKey = 'plonk.exportFolder';

const count = (value: number, one: string, many = `${one}s`) =>
  `${value.toLocaleString('en-US')} ${value === 1 ? one : many}`;

/** Saves one file of the game, or many, in the form picked, into a folder that is remembered. */
export function ExportDialog({ root, entries, onClose }: { root: string; entries: Entry[]; onClose: () => void }) {
  const resources = useMemo(() => entries.filter((entry) => entry.kind === 'resource'), [entries]);
  const single = resources.length === 1 ? resources[0] : undefined;
  const types = useMemo(() => [...new Set(resources.map((entry) => kindOf(entry).label))].sort(), [resources]);
  const [type, setType] = useState('all');
  const chosen = useMemo(
    () => (type === 'all' ? resources : resources.filter((entry) => kindOf(entry).label === type)),
    [resources, type],
  );
  const choices = useMemo(() => formsOf(chosen), [chosen]);
  const [picked, setPicked] = useState<ExportForm | null>(null);
  const form = choices.find((choice) => choice.id === picked) ?? choices[0];
  const [folder, setFolder] = useState(() => localStorage.getItem(folderKey) ?? '');
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<BatchReport | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    if (!folder) {
      downloadDir().then(
        (path) => setFolder((previous) => previous || path),
        () => undefined,
      );
    }
    const stop = onCatalogProgress(setProgress);
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  async function chooseFolder() {
    const path = await open({ title: 'Save to folder', directory: true, defaultPath: folder || undefined });
    if (typeof path !== 'string') return;
    setFolder(path);
    localStorage.setItem(folderKey, path);
  }

  async function start() {
    if (!form || !folder) return;
    stopped.current = false;
    setRunning(true);
    setReport(null);
    setProgress(null);
    try {
      const done = await exportEntries(
        root,
        chosen,
        form.id,
        folder,
        () => stopped.current,
        (at, name) => setProgress({ label: `Exporting ${name}`, done: at, total: chosen.length, bytes: false }),
      );
      const { name } = splitPath(folder);
      if (done.written > 0) {
        toast(`Saved ${single ? single.name : count(done.written, 'file')} to ${name}`, { path: folder });
      }
      // All went well: nothing left to read here.
      if (done.written > 0 && done.failed.length === 0 && done.skipped === 0 && !done.stopped) onClose();
      else setReport(done);
    } catch (error) {
      toastProblem(error);
    } finally {
      setRunning(false);
    }
  }

  return (
    <Dialog label="Export" onClose={onClose} locked={running} className="w-[430px]">
      <div className="p-[26px]">
        <h2 className="truncate text-dialog font-semibold" title={single?.name}>
          Export {single ? single.name : count(resources.length, 'file')}
        </h2>
        {types.length > 1 && (
          <div className="pt-4">
            <Select
              label="Which files"
              value={type}
              disabled={running}
              onChange={setType}
              options={[
                { id: 'all', label: `All of them (${resources.length.toLocaleString('en-US')})` },
                ...types.map((name) => ({
                  id: name,
                  label: `${name} (${resources.filter((entry) => kindOf(entry).label === name).length.toLocaleString('en-US')})`,
                })),
              ]}
              className="w-full"
            />
          </div>
        )}
        <h3 className="pt-5 text-small font-medium text-muted">Save as</h3>
        <div role="radiogroup" aria-label="Save as" className="-mx-1">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={choice.id === form?.id}
              disabled={running}
              onClick={() => setPicked(choice.id)}
              className="pk-choice disabled:opacity-50"
            >
              <span>
                <b>{choice.label}</b>
                <span>{choice.about}</span>
              </span>
            </button>
          ))}
        </div>
        <h3 className="pt-5 pb-1.5 text-small font-medium text-muted">Save to</h3>
        <div className="flex items-center gap-2 rounded-control bg-field py-1 pr-1 pl-3">
          <span className="min-w-0 flex-1 truncate" title={folder}>
            {folder || 'No folder picked yet'}
          </span>
          <Button size="small" disabled={running} onClick={() => void chooseFolder()}>
            Change
          </Button>
        </div>
        {(form?.id === 'glb' || form?.id === 'obj') && chosen.length > 50 && !running && (
          <p className="pt-4 text-small text-muted">
            This many models can take a while, about a second each or more. It can be stopped at any time.
          </p>
        )}
        {running && (
          <div className="pt-5">
            <StepProgress step={progress} idle="Starting…" />
          </div>
        )}
        {report && (
          <div role="status" className="pt-4">
            <p>
              {count(report.written, 'file')} saved
              {report.skipped > 0 && `, ${report.skipped.toLocaleString('en-US')} with nothing to save in this form`}
              {report.failed.length > 0 && `, ${report.failed.length.toLocaleString('en-US')} failed`}
              {report.stopped && ', then stopped'}.
            </p>
            {report.failed.length > 0 && (
              <pre className="mt-2 max-h-32 overflow-auto rounded-control bg-field p-3 font-mono text-status whitespace-pre-wrap text-muted select-text">
                {report.failed.slice(0, 200).join('\n')}
              </pre>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-6">
          {running ? (
            <Button
              className="dialog"
              onClick={() => {
                stopped.current = true;
                void stopBatch();
              }}
            >
              Stop
            </Button>
          ) : (
            <>
              <Button className="dialog" onClick={onClose}>
                {report ? 'Close' : 'Cancel'}
              </Button>
              <Button
                look="main"
                className="dialog"
                disabled={chosen.length === 0 || !folder}
                onClick={() => void start()}
              >
                Export
              </Button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
