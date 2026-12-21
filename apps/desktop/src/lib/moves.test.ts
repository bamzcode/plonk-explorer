import assert from 'node:assert/strict';
import { test } from 'node:test';

import { setsFor } from './moves.ts';

const sets = [
  'creatures@whale@swim',
  'creatures@manta@glide',
  'move_f_relaxed',
  'monster@attacks',
  'move_m_relaxed',
].map((name) => ({ name, id: name }));
const names = (model: string) => setsFor(model, sets).map((set) => set.name);

test('the moves of a model are the sets that share a word of its name', () => {
  assert.deepEqual(names('crm_whale_humpback_m_02'), ['creatures@whale@swim']);
  // A word inside a longer one counts: `manta` in `mantaoceanicgiant`, `monster` in `kylemonster`.
  assert.deepEqual(names('crf_ray_mantaoceanicgiant_m_00'), ['creatures@manta@glide']);
  assert.deepEqual(names('char_bipedbounds_male_kylemonster_secmo_core'), ['monster@attacks']);
});

test('codes and common words find nothing', () => {
  assert.deepEqual(names('char_bipedbounds_male_core'), []);
  assert.deepEqual(names('0x1234abcd'), []);
});
