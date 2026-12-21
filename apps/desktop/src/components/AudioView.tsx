import { AudioLines, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { copyText, runExport } from '../lib/actions';
import {
  type AudioBank,
  audioBanks,
  audioBytes,
  type AudioStream,
  audioStreams,
  audioUrl,
  formatSeconds,
  saveAudio,
} from '../lib/audio';
import {
  type AudioFilter,
  bankOrders,
  type BankOrder,
  bankPasses,
  filtersOn,
  lengths,
  noFilter,
  sortBanks,
  soundPasses,
} from '../lib/audioFilters';
import type { MenuAt } from '../lib/entryMenu';
import { formatSize } from '../lib/format';
import { bankKey, type Label, matchesLabel, soundKey } from '../lib/labels';
import { type Heard, heardOf, listen, rememberHeard } from '../lib/listen';
import { StageHint } from './AnimationsView';
import { ContextMenu } from './ContextMenu';
import { type Column, DataTable, NameCell } from './DataTable';
import { LabelDialog, TagRun, TagsMenu } from './LabelDialog';
import { PickList } from './PickList';
import { Popover } from './Popover';
import { useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { ListSkeleton, Spinner } from './skeleton';
import { SoundPlayer } from './SoundPlayer';
import { Button, GroupTitle, PageHead, Segmented, Select } from './ui';
import { useLabels } from './useLabels';
import { useSection } from './useSection';

const heardWords: Record<Heard, string> = { speech: 'speech', music: 'music', other: 'not speech or music' };

/** How a sound is kept, in words, and what it was heard to be. */
function kept(stream: AudioStream, heard?: Heard): string {
  if (!stream.playable) return 'Cannot be played yet';
  let channels = `${stream.channels} channels`;
  if (stream.layout === 'music') channels = `Music in ${stream.channels} layers`;
  else if (stream.channels === 1) channels = 'Mono';
  else if (stream.channels === 2) channels = 'Stereo';
  return heard && heard !== 'other' ? `${channels}, ${heardWords[heard]}` : channels;
}

const problemOf = (stream: AudioStream, error: string | null) =>
  stream.playable ? error : 'This kind cannot be played yet.';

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

/** The filters of the page: how long, mono or stereo, speech or music. */
function AudioFilters({ value, onChange }: { value: AudioFilter; onChange: (filter: AudioFilter) => void }) {
  const on = filtersOn(value);
  return (
    <Popover icon={SlidersHorizontal} label={on ? `Filters · ${on}` : 'Filters'} className="w-[320px]">
      <GroupTitle>Length</GroupTitle>
      <Select
        label="Length"
        value={value.length}
        options={lengths}
        onChange={(length) => onChange({ ...value, length: lengths.find((one) => one.id === length)?.id ?? 'any' })}
        className="mt-1.5 w-full"
      />
      <GroupTitle className="mt-4">Channels</GroupTitle>
      <Segmented
        label="Channels"
        value={value.channels}
        options={[
          { id: 'any', label: 'Any' },
          { id: 'mono', label: 'Mono' },
          { id: 'stereo', label: 'Stereo', hint: 'Music is usually in stereo' },
        ]}
        onChange={(channels) => onChange({ ...value, channels })}
        className="mt-1.5 w-full"
      />
      <GroupTitle className="mt-4">Sounds like</GroupTitle>
      <Segmented
        label="Sounds like"
        value={value.heard}
        options={[
          { id: 'any', label: 'Any' },
          { id: 'speech', label: 'Speech' },
          { id: 'music', label: 'Music' },
          { id: 'other', label: 'Other', hint: 'Effects, the sea, engines' },
        ]}
        onChange={(heard) => onChange({ ...value, heard })}
        className="mt-1.5 w-full"
      />
      <p className="mt-2 text-status text-muted">
        A guess, made by listening to the sounds of the bank you open. The game&apos;s files do not say.
      </p>
      {on > 0 && (
        <div className="mt-3.5 border-t border-line pt-3">
          <Button size="small" onClick={() => onChange(noFilter)}>
            Clear filters
          </Button>
        </div>
      )}
    </Popover>
  );
}

/** Listens to the sounds of a bank not heard yet, one at a time, while `on`; how far it got. */
function useListening(
  root: string,
  bank: AudioBank | null,
  streams: AudioStream[] | null,
  on: boolean,
): { heard: Record<string, Heard>; left: number; total: number } {
  const [heard, setHeard] = useState<Record<string, Heard>>({});
  const keyOf = (stream: AudioStream) => (bank ? soundKey(bank, stream.id) : stream.id);
  // What was heard before, kept on this computer.
  useEffect(() => {
    const known: Record<string, Heard> = {};
    for (const stream of streams ?? []) {
      const found = heardOf(keyOf(stream));
      if (found) known[stream.id] = found;
    }
    setHeard(known);
  }, [bank?.id, streams]);
  useEffect(() => {
    if (!on || !bank || !streams) return;
    const run = { stopped: false };
    // Read after each wait: the bank may have changed while a sound was listened to.
    const stopped = () => run.stopped;
    void (async () => {
      for (const stream of streams) {
        if (stopped()) return;
        if (!stream.playable || heardOf(keyOf(stream))) continue;
        let result: Heard = 'other';
        try {
          result = await listen(await audioBytes(root, bank.id, stream));
        } catch {
          // What cannot be decoded here is neither: it is not listened to again.
        }
        if (stopped()) return;
        rememberHeard(keyOf(stream), result);
        setHeard((before) => ({ ...before, [stream.id]: result }));
      }
    })();
    return () => {
      run.stopped = true;
    };
  }, [on, bank?.id, streams]);
  const playable = (streams ?? []).filter((stream) => stream.playable);
  return { heard, left: playable.filter((stream) => !heard[stream.id]).length, total: playable.length };
}

function Banks({ root, filter, onFilter, all }: Props & { all: AudioBank[] }) {
  const labels = useLabels();
  const [bank, setBank] = useState<AudioBank | null>(null);
  const [stream, setStream] = useState<AudioStream | null>(null);
  const [filters, setFilters] = useState<AudioFilter>(noFilter);
  const [order, setOrder] = useState<BankOrder>('name');
  const [labelling, setLabelling] = useState<AudioStream | null>(null);
  const [menu, setMenu] = useState<MenuAt | null>(null);

  const streams = useSettled(bank?.id ?? '', bank ? () => audioStreams(root, bank.id) : null, 120);
  const list = streams.state === 'ready' ? streams.value : null;
  const listening = useListening(root, bank, list, filters.heard !== 'any');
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

  const needle = filter.trim().toLowerCase();
  /** The labels of each bank's sounds, by the bank's own key. */
  const labelled = useMemo(() => {
    const byBank = new Map<string, Label[]>();
    for (const [key, label] of Object.entries(labels.sounds)) {
      const bankKey = key.slice(0, key.lastIndexOf('|'));
      byBank.set(bankKey, [...(byBank.get(bankKey) ?? []), label]);
    }
    return byBank;
  }, [labels]);
  const bankNamed = (item: AudioBank) =>
    !needle || (!needle.startsWith('#') && `${item.id} ${item.name ?? ''}`.toLowerCase().includes(needle));
  const rows = useMemo(() => {
    const passing = all.filter((item) => {
      if (!bankPasses(item, filters)) return false;
      if (bankNamed(item)) return true;
      // A bank holding sounds whose nickname or tags match: how what the community named is found again.
      const own = labelled.get(bankKey(item)) ?? [];
      return own.some((label) => matchesLabel(needle, '', label));
    });
    return sortBanks(passing, order);
  }, [all, filters, needle, labelled, order]);
  const hours = all.reduce((sum, item) => sum + item.seconds, 0) / 3600;

  const labelOf = (item: AudioStream) => (bank ? labels.sounds[soundKey(bank, item.id)] : undefined);
  const shownName = (item: AudioStream) => labelOf(item)?.nickname ?? item.name ?? item.id;
  const sounds = useMemo(() => {
    if (!list || !bank) return [];
    // What was typed narrows the sounds too, unless it is what picked the bank.
    const byText = needle && !bankNamed(bank);
    return list.filter(
      (item) =>
        soundPasses(item, filters, listening.heard[item.id]) &&
        (!byText || matchesLabel(needle, item.name ?? item.id, labelOf(item))),
    );
  }, [list, bank, filters, listening.heard, needle, labels]);

  const columns: Column<AudioStream>[] = [
    {
      id: 'name',
      label: 'Name',
      width: 'minmax(160px,1.6fr)',
      sort: shownName,
      cell: (item) => {
        const label = labelOf(item);
        return (
          <NameCell
            lead={<AudioLines size={18} className="text-audio" aria-hidden />}
            after={label && <TagRun tags={label.tags} />}
          >
            <span className={item.playable ? '' : 'text-muted'} title={item.name ?? item.id}>
              {shownName(item)}
              {label?.nickname && <span className="ml-2 text-small text-muted">{item.name ?? item.id}</span>}
            </span>
          </NameCell>
        );
      },
    },
    {
      id: 'kind',
      label: 'Kind',
      width: 'minmax(130px,0.8fr)',
      sort: (item) => kept(item, listening.heard[item.id]),
      cell: (item) => kept(item, listening.heard[item.id]),
    },
    {
      id: 'length',
      label: 'Length',
      width: '96px',
      align: 'right',
      sort: (item) => item.seconds,
      cell: (item) => formatSeconds(item.seconds),
    },
  ];

  const listeningNow = filters.heard !== 'any' && listening.left > 0;
  let emptySounds = 'This bank is empty.';
  if (list && list.length > 0) emptySounds = listeningNow ? 'Listening…' : 'No sound here matches the filters.';

  return (
    <main aria-label="Audio" className="flex min-w-0 flex-1 flex-col">
      <PageHead
        title="Audio"
        note={`${all.length.toLocaleString('en-US')} banks, ${hours < 1 ? 'under an hour' : `about ${Math.round(hours)} hours`} of sound`}
        filter={filter}
        onFilter={onFilter}
      >
        <AudioFilters value={filters} onChange={setFilters} />
        <TagsMenu onFilter={onFilter} />
      </PageHead>
      <div className="flex min-h-0 flex-1 border-t border-line">
        <div className="flex w-[300px] shrink-0 flex-col border-r border-line">
          <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
            <span className="min-w-0 flex-1 truncate text-small text-muted">
              {rows.length === all.length
                ? `${all.length.toLocaleString('en-US')} banks`
                : `${rows.length.toLocaleString('en-US')} of ${all.length.toLocaleString('en-US')}`}
            </span>
            <Select
              label="Order"
              value={order}
              options={bankOrders}
              onChange={(next) => setOrder(bankOrders.find((one) => one.id === next)?.id ?? 'name')}
              className="w-[172px]"
            />
          </div>
          <PickList
            label="Banks"
            rows={rows}
            rowKey={(item) => item.id}
            selected={bank?.id ?? null}
            onPick={(item) => {
              setBank(item);
              setStream(null);
            }}
            hint={(item) =>
              `${item.name ?? item.id}, ${item.streams} sounds, the longest ${formatSeconds(item.longest)}, ${formatSize(item.size)}`
            }
            empty="Nothing here matches that."
            className="min-h-0 w-full flex-1"
          >
            {(item) => (
              <>
                <span className="min-w-0 flex-1 truncate">{item.name ?? item.id}</span>
                <span className="text-small text-muted numbers">
                  {formatSeconds(order === 'longest' ? item.longest : item.seconds)}
                </span>
              </>
            )}
          </PickList>
        </div>
        {!bank && <StageHint icon={AudioLines}>Pick a bank to hear what is in it.</StageHint>}
        {bank && (
          <div className="flex min-w-0 flex-1 flex-col pt-1.5">
            {streams.state === 'failed' && <p className="p-5 text-danger select-text">{streams.error}</p>}
            {(streams.state === 'loading' || streams.state === 'idle') && <ListSkeleton />}
            {listeningNow && (
              <p className="flex items-center gap-2 px-5 pt-1 pb-2 text-small text-muted" role="status">
                <Spinner size={14} />
                Listening for {heardWords[filters.heard === 'any' ? 'other' : filters.heard]}:{' '}
                {listening.total - listening.left} of {listening.total}
              </p>
            )}
            {streams.state === 'ready' && (
              <DataTable
                id="sounds"
                label="Sounds"
                rows={sounds}
                columns={columns}
                rowKey={(item) => item.id}
                name={shownName}
                selected={stream?.id ?? null}
                onPick={setStream}
                onMenu={(item, x, y) => {
                  setStream(item);
                  setMenu({
                    x,
                    y,
                    items: [
                      { label: 'Nickname and tags…', run: () => setLabelling(item) },
                      { separator: 'name' },
                      ...(item.name ? [{ label: 'Copy name', run: () => void copyText(item.name ?? '') }] : []),
                      { label: 'Copy id', hint: item.id, run: () => void copyText(item.id) },
                    ],
                  });
                }}
                empty={emptySounds}
                resetKey={bank.id}
              />
            )}
            {stream && (
              <SoundPlayer
                name={shownName(stream)}
                note={`${kept(stream, listening.heard[stream.id])}${stream.layout === 'music' ? ', the first one plays' : ''}`}
                url={url}
                error={problemOf(stream, sound.state === 'failed' ? sound.error : null)}
                onSave={() => runExport(() => saveAudio(root, bank.id, stream, labelOf(stream)?.nickname))}
                onLabel={() => setLabelling(stream)}
              />
            )}
          </div>
        )}
      </div>
      {labelling && bank && (
        <LabelDialog
          kind="sounds"
          labelKey={soundKey(bank, labelling.id)}
          name={labelling.name ?? `${bank.name ?? bank.id}, sound ${labelling.id}`}
          onClose={() => setLabelling(null)}
        />
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </main>
  );
}
