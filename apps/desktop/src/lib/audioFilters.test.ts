import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bankPasses, filtersOn, noFilter, sortBanks, soundPasses } from './audioFilters.ts';

const radio = { id: 'a', name: 'radio_fm', shortest: 8, longest: 214, mono: 1, stereo: 4, seconds: 600, streams: 5 };
const ui = { id: 'b', name: 'ui', shortest: 0.3, longest: 0.6, mono: 3, stereo: 0, seconds: 1.4, streams: 3 };
const unnamed = { id: 'c', name: null, shortest: 30, longest: 400, mono: 0, stereo: 2, seconds: 430, streams: 2 };

test('a bank passes when some of its sounds are that long and in those channels', () => {
  assert.ok(bankPasses(radio, { ...noFilter, length: 'medium' }));
  assert.ok(!bankPasses(ui, { ...noFilter, length: 'medium' }));
  assert.ok(bankPasses(ui, { ...noFilter, length: 'blip' }));
  assert.ok(!bankPasses(unnamed, { ...noFilter, length: 'blip' }));
  assert.ok(!bankPasses(ui, { ...noFilter, channels: 'stereo' }));
  assert.ok(bankPasses(radio, { ...noFilter, channels: 'mono' }));
});

test('a sound passes on its length, its channels and what it was heard to be', () => {
  const song = { seconds: 214, channels: 2 };
  assert.ok(soundPasses(song, { length: 'medium', channels: 'stereo', heard: 'any' }, undefined));
  assert.ok(!soundPasses(song, { ...noFilter, channels: 'mono' }, undefined));
  assert.ok(!soundPasses(song, { ...noFilter, length: 'long' }, undefined));
  assert.ok(soundPasses(song, { ...noFilter, heard: 'music' }, 'music'));
  // Not listened to yet: it waits until it has been.
  assert.ok(!soundPasses(song, { ...noFilter, heard: 'music' }, undefined));
  assert.equal(filtersOn({ length: 'blip', channels: 'any', heard: 'speech' }), 2);
});

test('banks sort by name, unnamed last, or by how long and how many', () => {
  const ids = (order: Parameters<typeof sortBanks>[1]) => sortBanks([unnamed, ui, radio], order).map((bank) => bank.id);
  assert.deepEqual(ids('name'), ['a', 'b', 'c']);
  assert.deepEqual(ids('longest'), ['c', 'a', 'b']);
  assert.deepEqual(ids('total'), ['a', 'c', 'b']);
  assert.deepEqual(ids('count'), ['a', 'b', 'c']);
});
