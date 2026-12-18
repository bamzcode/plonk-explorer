import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describe, kindOf } from './describe.ts';
import type { Entry } from './fs.ts';

const entry = (name: string, typeName?: string, kind: Entry['kind'] = 'resource'): Entry => ({
  name,
  path: name,
  kind,
  size: 1,
  items: null,
  typeName,
});

test('an archive is described by what it is known to hold', () => {
  assert.equal(
    describe(entry('levels.rpf', undefined, 'archive')),
    'The map: buildings, props, interiors and vehicles',
  );
  assert.equal(describe(entry('mystery.rpf', undefined, 'archive')), 'Holds many files in one');
});

test('a model is described by the words of its name', () => {
  assert.equal(describe(entry('prop_am_bench_01a', 'Drawable')), 'Bench');
  assert.equal(describe(entry('prop_am_bench_01a_batch_slod', 'Drawable')), 'Bench, simple version for far away');
  assert.equal(describe(entry('mint_workbench_jewel_03a', 'Drawable')), 'Workbench');
});

test('a word has to start a part of the name', () => {
  assert.equal(describe(entry('hm_scarf_01', 'Drawable')), '3D model');
});

test('nothing is made up when the name says nothing', () => {
  assert.equal(describe(entry('0x012524F010', 'Drawable')), 'Model, name not known');
  assert.equal(describe(entry('zz_qq_01', 'Metadata')), 'Values the game reads, shown as a list');
});

test('unknown types fall back to plain words', () => {
  assert.equal(kindOf(entry('a', 'Something new')).label, 'Raw data');
  assert.equal(kindOf(entry('a.xyz', undefined, 'file')).label, 'XYZ file');
});
