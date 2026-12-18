import { AudioLines } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { runExport } from '../lib/actions';
import {
  type AudioBank,
  audioBanks,
  type AudioStream,
  audioStreams,
  audioUrl,
  formatSeconds,
  saveAudio,
} from '../lib/audio';
import { formatSize } from '../lib/format';
import { StageHint } from './AnimationsView';
import { type Column, DataTable, NameCell } from './DataTable';
import { PickList } from './PickList';
import { useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { ListSkeleton } from './skeleton';
import { SoundPlayer } from './SoundPlayer';
import { PageHead } from './ui';
import { useSection } from './useSection';

/** How a sound is kept, in words. */
function kept(stream: AudioStream): string {
  if (!stream.playable) return 'Cannot be played yet';
  if (stream.layout === 'music') return `Music in ${stream.channels} layers`;
  if (stream.channels === 1) return 'Mono';
  return stream.channels === 2 ? 'Stereo' : `${stream.channels} channels`;
}

const problemOf = (stream: AudioStream, error: string | null) =>
  stream.playable ? error : 'This kind cannot be played yet.';

const columns: Column<AudioStream>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(160px,1.6fr)',
    sort: (stream) => stream.name ?? stream.id,
    cell: (stream) => (
      <NameCell lead={<AudioLines size={18} className="text-audio" aria-hidden />}>
        <span className={stream.playable ? '' : 'text-muted'}>{stream.name ?? stream.id}</span>
      </NameCell>
    ),
  },
  { id: 'kind', label: 'Kind', width: 'minmax(130px,0.8fr)', sort: kept, cell: kept },
  {
    id: 'length',
    label: 'Length',
    width: '96px',
    align: 'right',
    sort: (stream) => stream.seconds,
    cell: (stream) => formatSeconds(stream.seconds),
  },
];

type Props = { root: string; filter: string; onFilter: (text: string) => void };

/** The sounds of the game by bank, and the one picked played. */
export function AudioView(props: Props) {
  const section = useSection(props.root, () => audioBanks(props.root));
  return (
    <SectionGate
      section={section}
      icon={AudioLines}
      title="Finding the sounds"
      note="The first time, audio.rpf is read from end to end, which takes a few minutes. After that this page opens at once."
      failed="The sounds could not be read"
    >
      {(all) => <Banks {...props} all={all} />}
    </SectionGate>
  );
}

function Banks({ root, filter, onFilter, all }: Props & { all: AudioBank[] }) {
  const [bank, setBank] = useState<AudioBank | null>(null);
  const [stream, setStream] = useState<AudioStream | null>(null);
  const streams = useSettled(bank?.id ?? '', bank ? () => audioStreams(root, bank.id) : null, 120);
  const sound = useSettled(
    `${bank?.id ?? ''}:${stream?.id ?? ''}`,
    bank && stream?.playable ? () => audioUrl(root, bank.id, stream) : null,
    150,
  );
  const url = sound.state === 'ready' ? sound.value : null;
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((item) => `${item.id} ${item.name ?? ''}`.toLowerCase().includes(needle));
  }, [all, filter]);
  const hours = all.reduce((sum, item) => sum + item.seconds, 0) / 3600;

  return (
    <main aria-label="Audio" className="flex min-w-0 flex-1 flex-col">
      <PageHead
        title="Audio"
        note={`${all.length.toLocaleString('en-US')} banks, ${hours < 1 ? 'under an hour' : `about ${Math.round(hours)} hours`} of sound`}
        filter={filter}
        onFilter={onFilter}
      />
      <div className="flex min-h-0 flex-1 border-t border-line">
        <PickList
          label="Banks"
          rows={rows}
          rowKey={(item) => item.id}
          selected={bank?.id ?? null}
          onPick={(item) => {
            setBank(item);
            setStream(null);
          }}
          hint={(item) => `${item.name ?? item.id}, ${formatSize(item.size)}`}
          empty="Nothing here matches that."
          className="w-[300px] border-r border-line"
        >
          {(item) => (
            <>
              <span className="min-w-0 flex-1 truncate">{item.name ?? item.id}</span>
              <span className="text-small text-muted">{formatSeconds(item.seconds)}</span>
            </>
          )}
        </PickList>
        {!bank && <StageHint icon={AudioLines}>Pick a bank to hear what is in it.</StageHint>}
        {bank && (
          <div className="flex min-w-0 flex-1 flex-col pt-1.5">
            {streams.state === 'failed' && <p className="p-5 text-danger select-text">{streams.error}</p>}
            {(streams.state === 'loading' || streams.state === 'idle') && <ListSkeleton />}
            {streams.state === 'ready' && (
              <DataTable
                id="sounds"
                label="Sounds"
                rows={streams.value}
                columns={columns}
                rowKey={(item) => item.id}
                name={(item) => item.name ?? item.id}
                selected={stream?.id ?? null}
                onPick={setStream}
                empty="This bank is empty."
                resetKey={bank.id}
              />
            )}
            {stream && (
              <SoundPlayer
                name={stream.name ?? stream.id}
                note={`${kept(stream)}${stream.layout === 'music' ? ', the first one plays' : ''}`}
                url={url}
                error={problemOf(stream, sound.state === 'failed' ? sound.error : null)}
                onSave={() => runExport(() => saveAudio(root, bank.id, stream))}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
