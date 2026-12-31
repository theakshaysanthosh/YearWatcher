import test from 'node:test';
import assert from 'node:assert/strict';
import { getYear, remaining, pad, countdownState } from '../src/countdown.js';

test('counts the final second before local midnight', () => {
  const date = new Date(2026, 11, 31, 23, 59, 59, 200);
  assert.equal(getYear(date), 2027);
  assert.deepEqual(remaining(date), [0, 0, 0, 1]);
});

test('advances to the following year at midnight', () => {
  const date = new Date(2027, 0, 1, 0, 0, 0);
  assert.equal(getYear(date), 2028);
  assert.ok(remaining(date)[0] >= 364);
});

test('pads single digits without truncating days', () => {
  assert.equal(pad(4), '04');
  assert.equal(pad(120), '120');
});

test('celebrates the new year for the first minute', () => {
  const state = countdownState(new Date(2027, 0, 1, 0, 0, 30));
  assert.deepEqual(state, { celebrating: true, year: 2027, values: [0, 0, 0, 0] });
});

test('starts the next countdown after the celebration', () => {
  const state = countdownState(new Date(2027, 0, 1, 0, 1, 0));
  assert.equal(state.celebrating, false);
  assert.equal(state.year, 2028);
});
