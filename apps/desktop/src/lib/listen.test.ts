import assert from 'node:assert/strict';
import { test } from 'node:test';

import { featuresOf, judge, mixDown } from './listen.ts';

const RATE = 22050;

/** A seeded noise source, so the tests do not change from run to run. */
function noiseSource(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 2147483648 - 1;
  };
}

function make(seconds: number, sample: (t: number) => number): Float32Array {
  return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, index) => sample(index / RATE));
}

/** A tune: chords that change twice a second and never stop. */
const music = (seconds: number) =>
  make(seconds, (t) => {
    const root = [220, 261.6, 196, 246.9][Math.floor(t * 2) % 4] ?? 220;
    return (
      0.2 *
      (Math.sin(2 * Math.PI * root * t) + Math.sin(2 * Math.PI * root * 1.5 * t) + 0.5 * Math.sin(Math.PI * root * t))
    );
  });

/** Speech-like: voiced syllables about five a second, with breaths and a pause between phrases. */
function speech(seconds: number) {
  const noise = noiseSource(7);
  return make(seconds, (t) => {
    const phrase = t % 2.2;
    if (phrase > 1.7) return noise() * 0.002;
    const syllable = Math.max(Math.sin(2 * Math.PI * 4.6 * t), 0) ** 1.5;
    const pitch = 120 + 25 * Math.sin(2 * Math.PI * 0.7 * t);
    const voice =
      Math.sin(2 * Math.PI * pitch * t) +
      0.6 * Math.sin(4 * Math.PI * pitch * t) +
      0.3 * Math.sin(6 * Math.PI * pitch * t);
    return 0.3 * syllable * voice;
  });
}

test('a tune is heard as music', () => {
  assert.equal(judge(featuresOf(music(12), RATE)), 'music');
});

test('talking is heard as speech', () => {
  const features = featuresOf(speech(10), RATE);
  assert.equal(judge(features), 'speech', JSON.stringify(features));
});

test('waves and wind are neither, and so is silence or a click', () => {
  const noise = noiseSource(3);
  const waves = make(12, (t) => noise() * (0.3 + 0.25 * Math.sin(2 * Math.PI * 0.15 * t)));
  assert.equal(judge(featuresOf(waves, RATE)), 'other');
  assert.equal(
    judge(
      featuresOf(
        make(5, () => 0),
        RATE,
      ),
    ),
    'other',
  );
  assert.equal(judge(featuresOf(music(0.4), RATE)), 'other');
});

test('stereo is mixed to one channel, and only the start is kept', () => {
  const left = Float32Array.from([1, 1, 1, 1]);
  const right = Float32Array.from([0, 0, 1, 1]);
  assert.deepEqual([...mixDown([left, right], 1, 3)], [0.5, 0.5, 1]);
});
