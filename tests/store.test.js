'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const C = loadCourse();
const KEY = 'agent-said-done:v1';
const BROKEN = 'agent-said-done:broken';

function memory(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

// Storage that can be read but refuses writes once `full` is set.
function quota(initial) {
  const inner = memory(initial);
  const storage = {
    full: false,
    getItem: inner.getItem,
    setItem(key, value) {
      if (storage.full) throw new Error('QuotaExceededError');
      inner.setItem(key, value);
    },
    removeItem: inner.removeItem
  };
  return storage;
}

test('fresh store has the default state', () => {
  const s = C.createStore(memory());
  assert.equal(s.persistent, true);
  assert.deepEqual(s.get(), { version: 1, agent: 'codex', theme: 'dark', os: 'windows', prepared: [], last: null, chapters: {} });
});

test('state survives reload', () => {
  const m = memory();
  C.createStore(m).update(s => { s.chapters.ch01 = { done: true }; });
  assert.equal(C.createStore(m).get().chapters.ch01.done, true);
});

test('storage that throws falls back to memory', () => {
  const s = C.createStore({ getItem() { throw Error(); }, setItem() { throw Error(); }, removeItem() {} });
  assert.equal(s.persistent, false);
  s.update(x => { x.agent = 'claude'; });
  assert.equal(s.get().agent, 'claude');
});

test('missing storage falls back to memory', () => {
  const s = C.createStore(undefined);
  assert.equal(s.persistent, false);
  s.update(x => { x.theme = 'light'; });
  assert.equal(s.get().theme, 'light');
});

test('quota error keeps working in memory', () => {
  const m = quota();
  const s = C.createStore(m);
  s.update(x => { x.chapters.ch01 = { done: true }; });
  m.full = true;
  s.update(x => { x.chapters.ch02 = { done: true }; });
  assert.equal(s.persistent, false);
  s.update(x => { x.chapters.ch03 = { done: true }; });
  assert.deepEqual(Object.keys(s.get().chapters).sort(), ['ch01', 'ch02', 'ch03']);
});

test('storage that is already full still shows saved progress', () => {
  const m = quota({ [KEY]: '{"version":1,"chapters":{"ch01":{"done":true}}}' });
  m.full = true;
  const s = C.createStore(m);
  assert.equal(s.persistent, false);
  assert.equal(s.get().chapters.ch01.done, true);
});

test('damaged saved state is kept aside', () => {
  const m = memory({ [KEY]: '{oops' });
  assert.deepEqual(C.createStore(m).get().chapters, {});
  assert.equal(m.getItem(BROKEN), '{oops');
});

test('damaged state written by another tab does not erase memory', () => {
  const m = memory();
  const s = C.createStore(m);
  s.update(x => { x.chapters.ch01 = { done: true }; });
  m.setItem(KEY, '{oops');
  s.update(x => { x.chapters.ch02 = { done: true }; });
  assert.deepEqual(Object.keys(s.get().chapters).sort(), ['ch01', 'ch02']);
  assert.equal(m.getItem(BROKEN), '{oops');
});

test('get returns a copy', () => {
  const s = C.createStore(memory());
  s.get().chapters.ch01 = { done: true };
  assert.deepEqual(s.get().chapters, {});
});

test('export and import round trip', () => {
  const a = C.createStore(memory());
  a.update(x => {
    x.agent = 'claude';
    x.last = { chapter: 'ch02', step: 3 };
    x.chapters.ch02 = { step: 3, done: false, attempts: 1, variant: 0, lastAnswer: [['b']], draft: 'текст' };
  });
  const m = memory();
  const b = C.createStore(m);
  assert.deepEqual(b.import(a.export()), { ok: true, error: null });
  assert.deepEqual(b.get(), a.get());
  assert.deepEqual(C.createStore(m).get(), a.get());
});

test('bad import leaves progress untouched', () => {
  const s = C.createStore(memory());
  s.update(x => { x.chapters.ch02 = { done: true }; });
  const bad = [
    '', '{oops', '[]', 'null', '{"version":99}', '{"version":1}', '{"version":1,"chapters":5}',
    '{"version":1,"chapters":[]}', '{"version":1,"chapters":{"ch01":null}}',
    '{"version":1,"chapters":{"ch01":{"done":"yes"}}}', '{"version":1,"chapters":{"ch01":{"best":"2"}}}', '{"version":1,"chapters":{"ch01":{"step":-1}}}',
    '{"version":1,"chapters":{},"agent":"other"}', '{"version":1,"chapters":{},"theme":1}',
    '{"version":1,"chapters":{},"last":{"chapter":"ch01"}}'
  ];
  for (const text of bad) {
    const result = s.import(text);
    assert.equal(result.ok, false, text);
    assert.equal(typeof result.error, 'string', text);
  }
  assert.deepEqual(s.get().chapters, { ch02: { done: true } });
});

test('two tabs do not erase each other', () => {
  const m = memory(), a = C.createStore(m), b = C.createStore(m);
  a.update(s => { s.chapters.ch01 = { done: true }; });
  b.update(s => { s.chapters.ch02 = { done: true }; });
  assert.deepEqual(Object.keys(C.createStore(m).get().chapters).sort(), ['ch01', 'ch02']);
});

test('reload picks up changes from another tab', () => {
  const m = memory(), a = C.createStore(m), b = C.createStore(m);
  a.update(s => { s.theme = 'light'; });
  assert.equal(b.get().theme, 'dark');
  b.reload();
  assert.equal(b.get().theme, 'light');
});

test('reset clears progress and another tab does not bring it back', () => {
  const m = memory(), a = C.createStore(m), b = C.createStore(m);
  a.update(s => { s.chapters.ch01 = { done: true }; });
  b.reload();
  a.reset();
  assert.deepEqual(a.get().chapters, {});
  b.update(s => { s.theme = 'light'; });
  assert.deepEqual(C.createStore(m).get().chapters, {});
});

test('a failing update changes nothing', () => {
  const s = C.createStore(memory());
  assert.throws(() => s.update(x => { x.agent = 'claude'; throw new Error('boom'); }), /boom/);
  assert.equal(s.get().agent, 'codex');
});

test('an update that would not load again is rejected', () => {
  const m = memory(), s = C.createStore(m);
  s.update(x => { x.chapters.ch01 = { done: true }; });
  const saved = m.getItem(KEY);
  const invalid = [
    x => { x.last = { chapter: 'ch02', step: NaN }; },
    x => { x.last = { chapter: 2, step: 1 }; },
    x => { x.chapters.ch02 = { done: 'yes' }; },
    x => { x.agent = 'other'; }
  ];
  for (const change of invalid) {
    assert.throws(() => s.update(change), /invalid state/);
  }
  assert.equal(m.getItem(KEY), saved);
  assert.deepEqual(s.get(), C.createStore(m).get());
  assert.deepEqual(C.createStore(m).get().chapters, { ch01: { done: true } });
  assert.equal(m.getItem(BROKEN), null);
});

// ---------- Notes: free text the reader writes for a chapter ----------

test('a note survives export, import and a new visit, and a fresh state has none', () => {
  const a = C.createStore(memory()), m = memory(), b = C.createStore(m);
  assert.equal('notes' in a.get(), false);
  a.update(s => { s.notes = { ch06: { text: 'Исправь скрипт', checks: ['goal'] } }; });
  assert.equal(b.import(a.export()).ok, true);
  assert.deepEqual(C.createStore(m).get().notes, { ch06: { text: 'Исправь скрипт', checks: ['goal'] } });
});

test('damaged notes are dropped and the progress stays', () => {
  const load = notes => {
    const s = C.createStore(memory());
    assert.deepEqual(s.import(JSON.stringify({ version: 1, chapters: { ch06: { done: true } }, notes })), { ok: true, error: null });
    assert.equal(s.get().chapters.ch06.done, true);
    return s.get().notes;
  };
  for (const junk of [null, 5, 'text', [], {}, { ch06: null }, { ch06: 'text' }, { ch06: { text: 7 } }, { ch06: { checks: ['goal'] } }]) {
    assert.equal(load(junk), undefined, JSON.stringify(junk));
  }
  assert.deepEqual(load({ ch06: { text: 'a', checks: [1, 'goal', null], more: 1 }, ch07: [] }), { ch06: { text: 'a', checks: ['goal'] } });
  assert.deepEqual(load({ ch06: { text: 'a', checks: 'goal' } }), { ch06: { text: 'a', checks: [] } });
  assert.equal(load({ ch06: { text: 'я'.repeat(100000), checks: [] } }).ch06.text.length, 5000);
});

test('the computer and the ticks of the preparation page are kept, and an old file without them opens', () => {
  const m = memory({ [KEY]: '{"version":1,"chapters":{"ch01":{"done":true}}}' });
  assert.deepEqual([C.createStore(m).get().os, C.createStore(m).get().prepared], ['windows', []]);
  C.createStore(m).update(state => { state.os = 'macos'; state.prepared.push('tools'); });
  assert.deepEqual([C.createStore(m).get().os, C.createStore(m).get().prepared], ['macos', ['tools']]);
  assert.equal(C.createStore(m).get().chapters.ch01.done, true);
});

test('junk in the computer and in the ticks is replaced and does not cost the progress', () => {
  for (const [os, prepared, clean] of [['linux', 'tools', []], [null, { 0: 'tools' }, []], [{}, [1, null, 'tools', 'tools', ['run']], ['tools']]]) {
    const m = memory({ [KEY]: JSON.stringify({ version: 1, os, prepared, chapters: { ch01: { done: true } } }) });
    const state = C.createStore(m).get();
    assert.deepEqual([state.os, state.prepared, state.chapters.ch01.done], ['windows', clean, true]);
    assert.equal(m.getItem(BROKEN), null);
  }
});
