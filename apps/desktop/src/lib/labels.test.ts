import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  cleanLabel,
  fileKey,
  matchesLabel,
  mergeLabels,
  parseShared,
  parseTags,
  shareText,
  soundKey,
  tagCounts,
} from './labels.ts';

test('tags are kept in lower case, without # or extra spaces, once each', () => {
  assert.deepEqual(parseTags(' Radio ,#song,  radio, Rock   Station ,'), ['radio', 'song', 'rock station']);
  assert.equal(cleanLabel({ nickname: '  ', tags: [' '] }), null);
  assert.deepEqual(cleanLabel({ nickname: ' Kyle   head ', tags: [] }), { nickname: 'Kyle head', tags: [] });
});

test('a file is known by where it is from the game folder, not by the folder or its offset', () => {
  const resource = { name: 'HC_Kyle_Head', kind: 'resource', typeName: 'Drawable' };
  const windows = fileKey('D:\\Games\\GTA VI', { ...resource, path: 'D:\\Games\\GTA VI\\x64\\packs.rpf#1a2b' });
  const mac = fileKey('/Volumes/Game/', { ...resource, path: '/Volumes/Game/x64/packs.rpf#99ff' });
  assert.equal(windows, 'x64/packs.rpf|hc_kyle_head|drawable');
  assert.equal(mac, windows);
  assert.equal(fileKey('/g', { name: 'a.rpf', kind: 'archive', path: '/g/Data/A.rpf' }), 'data/a.rpf');
  assert.equal(soundKey({ id: '1f00', name: 'RADIO_01' }, 'AB12CD34'), 'radio_01|ab12cd34');
  assert.equal(soundKey({ id: '1f00', name: null }, 'ab12cd34'), '1f00|ab12cd34');
});

test('the filter finds names, nicknames and tags, and #tag finds only tags', () => {
  const label = { nickname: 'Beach song', tags: ['radio', 'song'] };
  assert.ok(matchesLabel('beach', 'd577c962', label));
  assert.ok(matchesLabel('radio', 'd577c962', label));
  assert.ok(matchesLabel('#rad', 'd577c962', label));
  assert.ok(!matchesLabel('#beach', 'd577c962', label));
  assert.ok(!matchesLabel('#radio', 'radio_station', null));
  assert.ok(matchesLabel('radio', 'radio_station', null));
});

test('shared tags join yours and fill in nicknames you did not give', () => {
  const mine = { files: {}, sounds: { a: { nickname: 'Mine', tags: ['radio'] } } };
  const theirs = parseShared(
    shareText({
      files: { 'packs.rpf|x|drawable': { tags: ['Car'] } },
      sounds: { a: { nickname: 'Theirs', tags: ['song', 'radio'] }, b: { nickname: 'Ocean', tags: [] } },
    }),
  );
  const { labels, changed } = mergeLabels(mine, theirs);
  assert.equal(changed, 3);
  assert.deepEqual(labels.sounds.a, { nickname: 'Mine', tags: ['radio', 'song'] });
  assert.deepEqual(labels.sounds.b, { nickname: 'Ocean', tags: [] });
  assert.deepEqual(labels.files['packs.rpf|x|drawable'], { tags: ['car'] });
  assert.equal(mergeLabels(labels, theirs).changed, 0);
  assert.deepEqual(tagCounts(labels), [
    ['car', 1],
    ['radio', 1],
    ['song', 1],
  ]);
});

test('a file that is not a tags file is refused', () => {
  assert.throws(() => parseShared('{"files":{}}'), /not a Plonk Explorer tags file/);
  assert.throws(() => parseShared('not json'), /not a Plonk Explorer tags file/);
  assert.deepEqual(parseShared('{"plonk":"labels","sounds":{"a":{"tags":[3,"ok"]},"b":"x"}}').sounds, {
    a: { tags: ['ok'] },
  });
});
