import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeness, leftToShow } from './splash.ts';

test('a quick start still shows the loading screen for its time', () => {
  assert.equal(leftToShow(100, 400), 1800);
});

test('loading counts in that time, and nothing is added once it took longer', () => {
  assert.equal(leftToShow(100, 2500), 0);
  assert.equal(leftToShow(100, 9000), 0);
});

test('the way out starts at the logo and ends past the edges of the window', () => {
  assert.equal(closeness(0, 50), 1);
  assert.equal(closeness(1, 50), 50);
  for (let part = 0.1; part <= 1; part += 0.1) assert.ok(closeness(part, 50) > closeness(part - 0.1, 50));
});
