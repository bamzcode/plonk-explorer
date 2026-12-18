import assert from 'node:assert/strict';
import { test } from 'node:test';

import { foldersTo, holderOf, listOf, type Place, sectionOf, sectionRoot, upFrom, visit } from './places.ts';

const folder: Place = { kind: 'list', path: '/game' };
const archive: Place = { kind: 'list', path: '/game/common.rpf' };
const entry = { name: 'a.xml', path: '/game/a.xml', kind: 'file' as const, size: 1, items: null };
const viewer: Place = { kind: 'viewer', entry, from: { kind: 'list', path: '/game' } };

test('visiting drops what was ahead', () => {
  let history = visit({ stack: [], index: -1 }, folder);
  history = visit(history, archive);
  history = visit({ ...history, index: 0 }, sectionRoot('map'));
  assert.deepEqual(history.stack, [folder, sectionRoot('map')]);
  assert.equal(history.index, 1);
});

test('up leaves the document, the item, the section, then the folder', () => {
  assert.deepEqual(upFrom(viewer, null), { kind: 'list', path: '/game' });
  const weapon = { name: 'w_1', className: '', make: '', parts: 0, slots: 0 };
  const open = { kind: 'section', section: 'weapons', item: weapon } as unknown as Place;
  assert.deepEqual(upFrom(open, null), sectionRoot('weapons'));
  assert.deepEqual(upFrom(sectionRoot('weapons'), null), { kind: 'home' });
  assert.deepEqual(upFrom(archive, '/game'), folder);
  assert.equal(upFrom(folder, null), null);
});

test('a place knows its section and the list it rests on', () => {
  assert.equal(sectionOf(viewer), 'explorer');
  assert.equal(sectionOf(sectionRoot('text')), 'text');
  assert.equal(sectionOf({ kind: 'home' }), 'home');
  assert.deepEqual(listOf(viewer), { kind: 'list', path: '/game' });
  assert.equal(listOf(sectionRoot('text')), null);
  assert.equal(listOf({ kind: 'home' }), null);
});

test('a file is held by its folder, a resource by its archive', () => {
  assert.equal(holderOf('/game/data/a.xml'), '/game/data');
  assert.equal(holderOf('/game/levels.rpf#1f00'), '/game/levels.rpf');
  assert.equal(holderOf('C:\\Games\\VI\\common.rpf#ab'), 'C:\\Games\\VI\\common.rpf');
  assert.equal(holderOf('C:\\Games\\VI\\common.rpf'), 'C:\\Games\\VI');
});

test('the folders down to a file start under the game folder', () => {
  assert.deepEqual(foldersTo('/game', '/game/pack/a/x.rpf#1'), ['/game/pack', '/game/pack/a', '/game/pack/a/x.rpf']);
  assert.deepEqual(foldersTo('/game', '/game/levels.rpf'), []);
});
