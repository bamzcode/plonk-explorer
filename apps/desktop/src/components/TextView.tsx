import { Copy, FileDown, TextAlignStart } from 'lucide-react';
import { useEffect, useState } from 'react';

import { copyText, runExport } from '../lib/actions';
import { type CatalogProgress, onCatalogProgress } from '../lib/catalog';
import { saveTable } from '../lib/table';
import { gameText, type TextLine, type TextSearch } from '../lib/text';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { ErrorPanel } from './ErrorPanel';
import { LoadingPanel } from './LoadingPanel';
import { PreviewPane, PreviewSection, Properties } from './preview';
import { Spinner } from './skeleton';
import { Stage } from './Stage';
import { IconButton, PageHead } from './ui';

type Loaded = { state: 'loading' } | { state: 'ready'; result: TextSearch } | { state: 'failed'; error: string };

const keyOf = (line: TextLine) => `${line.label}:${line.text}`;

const columns: Column<TextLine>[] = [
  {
    id: 'text',
    label: 'Text',
    width: 'minmax(260px,1fr)',
    sort: (line) => line.text,
    cell: (line) => (
      <NameCell lead={<TextAlignStart size={18} className="text-document" aria-hidden />}>
        <span title={line.text}>{line.text}</span>
      </NameCell>
    ),
  },
  {
    id: 'copies',
    label: 'Repeated',
    width: '104px',
    align: 'right',
    sort: (line) => line.copies || null,
    cell: (line) => (line.copies > 0 ? `${line.copies} more` : ''),
  },
  {
    id: 'label',
    label: 'Label',
    width: '108px',
    sort: (line) => line.label,
    cell: (line) => <Mono>{line.label}</Mono>,
  },
  {
    id: 'table',
    label: 'Table',
    width: '190px',
    extra: true,
    sort: (line) => line.table,
    cell: (line) => <Mono>{line.table}</Mono>,
  },
];

/** Everything the game says in writing, searched as one types. */
export function TextView({
  root,
  filter,
  onFilter,
}: {
  root: string;
  filter: string;
  onFilter: (text: string) => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<TextLine | null>(null);
  /** A search is under way, the results of the one before still on show. */
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let current = true;
    const stop = onCatalogProgress((step) => current && setProgress(step));
    setSearching(true);
    const timer = window.setTimeout(() => {
      gameText(root, filter)
        .then(
          (result) => current && setLoaded({ state: 'ready', result }),
          (error: unknown) => current && setLoaded({ state: 'failed', error: String(error) }),
        )
        .finally(() => current && setSearching(false));
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
      void stop.then((unlisten) => unlisten());
    };
  }, [root, filter, attempt]);

  if (loaded.state === 'loading') {
    return (
      <LoadingPanel
        icon={TextAlignStart}
        title="Reading the game’s text"
        note="The first time, every text table in data.rpf is read, which takes about half a minute. After that this page opens at once."
        step={progress}
      />
    );
  }
  if (loaded.state === 'failed') {
    return (
      <ErrorPanel
        title="The text could not be read"
        error={loaded.error}
        onRetry={() => {
          setLoaded({ state: 'loading' });
          setAttempt((count) => count + 1);
        }}
      />
    );
  }

  const { result } = loaded;
  const query = filter.trim();
  let note = `${result.searched.toLocaleString('en-US')} lines in English`;
  if (query) {
    note = `${result.total.toLocaleString('en-US')} ${result.total === 1 ? 'line has' : 'lines have'} that in them`;
    if (result.total > result.lines.length)
      note += `, the first ${result.lines.length.toLocaleString('en-US')} are here`;
  }
  return (
    <>
      <main aria-label="Text" className="flex min-w-0 flex-1 flex-col">
        <PageHead title="Text" note={note} filter={filter} onFilter={onFilter} placeholder="Search the text">
          {searching && <Spinner className="mr-1" />}
          <IconButton
            icon={FileDown}
            label="Save these lines for a spreadsheet"
            disabled={result.lines.length === 0}
            onClick={() =>
              runExport(() =>
                saveTable(
                  'text',
                  ['label', 'text', 'raw', 'table'],
                  result.lines.map((line) => [line.label, line.text, line.raw, line.table]),
                ),
              )
            }
          />
        </PageHead>
        <DataTable
          id="text"
          label="Lines"
          rows={result.lines}
          columns={columns}
          rowKey={keyOf}
          name={(line) => line.text}
          selected={selected ? keyOf(selected) : null}
          onPick={setSelected}
          empty={
            query
              ? 'Nothing the game says has that in it.'
              : 'Type a few words at the top right: a subtitle, the name of something, a message on screen.'
          }
          resetKey={query}
        />
      </main>
      {selected && (
        <PreviewPane
          title={selected.text.length > 46 ? `${selected.text.slice(0, 44)}…` : selected.text}
          note="Line of text"
          stage={
            <Stage className="max-h-[304px] overflow-y-auto! p-4">
              <p className="text-path leading-relaxed whitespace-pre-wrap select-text">{selected.text}</p>
            </Stage>
          }
          action={{ label: 'Copy the text', icon: Copy, run: () => void copyText(selected.text) }}
        >
          <Properties
            rows={[
              ['Label', selected.label, true],
              ['Repeated', selected.copies > 0 ? `${selected.copies} more times` : null],
              ['Table', selected.table, true],
            ]}
          />
          {selected.raw !== selected.text && (
            <PreviewSection title="As the game stores it">
              <p className="font-mono text-code break-words text-muted select-text">{selected.raw}</p>
            </PreviewSection>
          )}
        </PreviewPane>
      )}
    </>
  );
}
