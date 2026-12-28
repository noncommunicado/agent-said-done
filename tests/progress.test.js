'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const C = loadCourse();
const ids = Array.from({ length: 11 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));

function state(chapters = {}, last = null) {
  return { version: 1, agent: 'codex', theme: 'dark', last, chapters };
}

function done(count) {
  return Object.fromEntries(ids.slice(0, count).map(id => [id, { done: true }]));
}

test('status is new, started or done', () => {
  const s = state({ ch01: { done: true }, ch02: { step: 2 } });
  assert.equal(C.progress.status(s, 'ch01'), 'done');
  assert.equal(C.progress.status(s, 'ch02'), 'started');
  assert.equal(C.progress.status(s, 'ch03'), 'new');
});

test('a finished chapter stays done when replayed', () => {
  const s = state({ ch01: { done: true, step: 1, attempts: 0 } }, { chapter: 'ch01', step: 1 });
  assert.equal(C.progress.status(s, 'ch01'), 'done');
});

test('summary counts finished chapters', () => {
  assert.deepEqual(C.progress.summary(state(done(4)), ids), { done: 4, total: 11, percent: 36 });
  assert.deepEqual(C.progress.summary(state(), ids), { done: 0, total: 11, percent: 0 });
  assert.deepEqual(C.progress.summary(state(), []), { done: 0, total: 0, percent: 0 });
});

test('summary ignores chapters that are not in the list', () => {
  assert.equal(C.progress.summary(state({ old: { done: true } }), ids).done, 0);
});

test('next returns to the last unfinished chapter', () => {
  const s = state({ ch02: { step: 1 }, ch05: { step: 4 } }, { chapter: 'ch05', step: 4 });
  assert.equal(C.progress.next(s, ids), 'ch05');
});

test('next falls back to the first unfinished chapter', () => {
  assert.equal(C.progress.next(state(), ids), 'ch01');
  assert.equal(C.progress.next(state(done(4), { chapter: 'ch02', step: 1 }), ids), 'ch05');
  assert.equal(C.progress.next(state(done(1), { chapter: 'gone', step: 1 }), ids), 'ch02');
});

test('next is null when everything is done', () => {
  assert.equal(C.progress.next(state(done(11), { chapter: 'ch11', step: 1 }), ids), null);
});
