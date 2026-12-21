import type { Heard } from './listen';

/** How long the sounds shown are. */
export type LengthChoice = 'any' | 'blip' | 'short' | 'medium' | 'long';

export const lengths: { id: LengthChoice; label: string; from: number; to: number }[] = [
  { id: 'any', label: 'Any length', from: 0, to: Infinity },
  { id: 'blip', label: 'Under 10 seconds', from: 0, to: 10 },
  { id: 'short', label: '10 seconds to 1 minute', from: 10, to: 60 },
  { id: 'medium', label: '1 to 5 minutes', from: 60, to: 300 },
  { id: 'long', label: 'Over 5 minutes', from: 300, to: Infinity },
];

export type AudioFilter = {
  length: LengthChoice;
  channels: 'any' | 'mono' | 'stereo';
  /** What the sound was heard to be. */
  heard: 'any' | Heard;
};

export const noFilter: AudioFilter = { length: 'any', channels: 'any', heard: 'any' };

/** How many of the filters are on. */
export function filtersOn(filter: AudioFilter): number {
  return Number(filter.length !== 'any') + Number(filter.channels !== 'any') + Number(filter.heard !== 'any');
}

const rangeOf = (choice: LengthChoice) => lengths.find((length) => length.id === choice) ?? { from: 0, to: Infinity };

/** Whether a bank may hold sounds the filter lets through: some of its sounds are that long, in those channels. */
export function bankPasses(
  bank: { shortest: number; longest: number; mono: number; stereo: number },
  filter: AudioFilter,
): boolean {
  const { from, to } = rangeOf(filter.length);
  if (bank.longest < from || bank.shortest >= to) return false;
  if (filter.channels === 'mono' && bank.mono === 0) return false;
  return !(filter.channels === 'stereo' && bank.stereo === 0);
}

/** Whether a sound passes the filter; `heard` is what it was heard to be, undefined when not listened to yet. */
export function soundPasses(
  sound: { seconds: number; channels: number },
  filter: AudioFilter,
  heard: Heard | undefined,
): boolean {
  const { from, to } = rangeOf(filter.length);
  if (sound.seconds < from || sound.seconds >= to) return false;
  if (filter.channels === 'mono' && sound.channels > 1) return false;
  if (filter.channels === 'stereo' && sound.channels < 2) return false;
  return filter.heard === 'any' || heard === filter.heard;
}

/** How the banks are put in order. */
export type BankOrder = 'name' | 'longest' | 'total' | 'count';

export const bankOrders: { id: BankOrder; label: string }[] = [
  { id: 'name', label: 'By name' },
  { id: 'longest', label: 'Longest sound first' },
  { id: 'total', label: 'Most sound first' },
  { id: 'count', label: 'Most sounds first' },
];

/** `banks` in `order`; by name, named ones come first. */
export function sortBanks<
  T extends { id: string; name: string | null; longest: number; seconds: number; streams: number },
>(banks: T[], order: BankOrder): T[] {
  const byName = (a: T, b: T) =>
    Number(a.name === null) - Number(b.name === null) || (a.name ?? a.id).localeCompare(b.name ?? b.id);
  const sorted = [...banks];
  if (order === 'name') return sorted.sort(byName);
  const value = (bank: T) => {
    if (order === 'longest') return bank.longest;
    return order === 'total' ? bank.seconds : bank.streams;
  };
  return sorted.sort((a, b) => value(b) - value(a) || byName(a, b));
}
