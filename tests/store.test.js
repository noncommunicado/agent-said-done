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
  const { began, ...loaded } = b.get();
  assert.ok(Number.isInteger(began));
  assert.deepEqual(loaded, a.get());
  assert.deepEqual(C.createStore(m).get(), b.get());
});

test('bad import leaves progress untouched', () => {
  const s = C.createStore(memory());
  s.update(x => { x.chapters.ch02 = { done: true }; });
  const bad = [
    '', '{oops', '[]', 'null', '{"version":99}', '{"version":1}', '{"version":1,"chapters":5}',
    '{"version":1,"chapters":[]}', '{"version":1,"chapters":{"ch01":null}}',
    '{"version":1,"chapters":{"ch01":{"done":"yes"}}}', '{"version":1,"chapters":{"ch01":{"best":"2"}}}', '{"version":1,"chapters":{"ch01":{"step":-1}}}',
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

// ---------- Tabs with a late copy of the storage ----------

// A shared storage as two tabs see it: news from the other tab comes only with deliver(), as in a browser that is busy.
// deliver() first lets the news in and then calls the listener, like the event `storage`. Its own writes a tab sees at once,
// and news older than its own write does not change its copy.
function tabs(count, initial = {}) {
  const disk = new Map(Object.entries(initial));
  let writes = 0;
  const list = [];
  while (list.length < count) {
    const own = new Map(disk);
    const news = [];
    const newest = {};
    const put = (key, value, number) => {
      if (number < (newest[key] || 0)) return;
      newest[key] = number;
      if (value === null) own.delete(key); else own.set(key, value);
    };
    const write = (key, value) => {
      writes += 1;
      put(key, value, writes);
      if (value === null) disk.delete(key); else disk.set(key, value);
      for (const tab of list) if (tab.own !== own) tab.news.push([key, value, writes]);
    };
    const storage = { getItem: key => (own.has(key) ? own.get(key) : null), setItem: (key, value) => write(key, String(value)), removeItem: key => write(key, null) };
    list.push({ own, news, put, store: C.createStore(storage) });
  }
  const deliver = () => {
    for (let round = 0; list.some(({ news }) => news.length); round += 1) {
      assert.ok(round < 10, 'the tabs do not answer each other for ever');
      for (const { news, put, store } of list) {
        const batch = news.splice(0);
        for (const item of batch) put(...item);
        if (batch.length) store.reload();
      }
    }
  };
  deliver();
  return { stores: list.map(({ store }) => store), deliver, last: () => C.createStore(memory(Object.fromEntries(disk))).get() };
}

test('a tab with an old copy does not erase the credit of another tab', () => {
  const { stores: [first, second], deliver, last } = tabs(2);
  first.update(s => { s.chapters.ch01 = { step: 8, draft: ['a'] }; });
  deliver();
  second.update(s => { s.chapters.ch01 = { ...s.chapters.ch01, done: true }; s.chapters.ch02 = { done: true }; });
  first.update(s => { s.chapters.ch01 = { ...s.chapters.ch01, draft: ['b'] }; }); // does not know the credits yet
  assert.equal(last().chapters.ch02, undefined, 'the old copy has won for a moment');
  deliver();
  const expected = { ch01: { step: 8, draft: ['b'], done: true }, ch02: { done: true } };
  for (const state of [first.get(), second.get(), last()]) assert.deepEqual(state.chapters, expected);
});

test('a note is not erased by an old copy either', () => {
  const { stores: [first, second], deliver, last } = tabs(2);
  second.update(s => { s.notes = { ch06: { text: 'Цель', checks: [] } }; });
  first.update(s => { s.theme = 'light'; });
  deliver();
  assert.deepEqual([last().notes.ch06.text, last().theme], ['Цель', 'light']);
});

test('a reset and a loaded file win over a tab with an old copy', () => {
  for (const begin of [store => store.reset(), store => store.import('{"version":1,"chapters":{"ch05":{"done":true}}}')]) {
    const { stores: [first, second], deliver, last } = tabs(2, { [KEY]: '{"version":1,"chapters":{"ch01":{"done":true}}}' });
    begin(second);
    const { chapters } = second.get();
    first.update(s => { s.chapters.ch03 = { step: 2 }; }); // still sees the old progress and writes it
    deliver();
    for (const state of [first.get(), second.get(), last()]) assert.deepEqual(state.chapters, chapters);
    first.update(s => { s.chapters.ch04 = { done: true }; });
    deliver();
    assert.deepEqual(last().chapters, { ...chapters, ch04: { done: true } });
  }
});

test('a second reset wins over the first one, also when the clock stands still or goes back', () => {
  const { now } = Date;
  try {
    const s = C.createStore(memory());
    Date.now = () => 1000;
    s.reset();
    s.reset();
    Date.now = () => 5;
    assert.equal(s.import('{"version":1,"chapters":{},"began":99999}').ok, true);
    assert.equal(s.get().began, 1002);
  } finally {
    Date.now = now;
  }
});

test('progress and files saved before the tabs knew their beginning lose nothing', () => {
  const chapters = { ch01: { step: 3, done: true, attempts: 0, variant: 1, best: 2, lastAnswer: [['a']] }, ch02: { step: 4, draft: [['b']] } };
  const old = { version: 1, agent: 'claude', theme: 'light', os: 'macos', prepared: ['tools'], last: { chapter: 'ch02', step: 4 }, chapters, notes: { ch06: { text: 'Цель', checks: ['goal'] } } };
  const m = memory({ [KEY]: JSON.stringify(old) });
  const s = C.createStore(m);
  assert.deepEqual(s.get(), old);
  s.update(x => { x.chapters.ch03 = { done: true }; });
  assert.deepEqual(C.createStore(m).get(), { ...old, chapters: { ...chapters, ch03: { done: true } } });
  const other = C.createStore(memory({ [KEY]: '{"version":1,"chapters":{"ch09":{"done":true}}}' }));
  assert.equal(other.import(JSON.stringify(old)).ok, true);
  const { began, ...loaded } = other.get();
  assert.deepEqual(loaded, old);
  for (const junk of ['x', -1, 1.5, null, {}]) {
    const damaged = C.createStore(memory({ [KEY]: JSON.stringify({ ...old, began: junk }) }));
    assert.deepEqual(damaged.get(), old, JSON.stringify(junk));
  }
});

test('a reset on a full storage does not bring the old progress back', () => {
  const m = quota({ [KEY]: '{"version":1,"chapters":{"ch01":{"done":true}}}' });
  const s = C.createStore(m);
  m.full = true;
  s.reset();
  assert.deepEqual([s.get().chapters, m.getItem(KEY)], [{}, null]);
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
    x => { x.chapters.ch02 = { done: 'yes' }; }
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

test('an unknown agent or theme is replaced alone and does not cost the progress', () => {
  const text = JSON.stringify({ version: 1, agent: 'other', theme: 1, os: 'macos', chapters: { ch01: { done: true } } });
  const m = memory({ [KEY]: text });
  const s = C.createStore(m), b = C.createStore(memory());
  assert.equal(b.import(text).ok, true);
  for (const { agent, theme, os, chapters } of [s.get(), b.get()]) assert.deepEqual([agent, theme, os, chapters.ch01.done], ['codex', 'dark', 'macos', true]);
  assert.deepEqual([m.getItem(BROKEN), s.damaged], [null, false]);
});

test('the store says that the saved progress was damaged until the reader begins anew', () => {
  assert.equal(C.createStore(memory()).damaged, false);
  for (const begin of [s => s.reset(), s => s.import('{"version":1,"chapters":{}}')]) {
    const s = C.createStore(memory({ [KEY]: '{oops' }));
    s.update(x => { x.chapters.ch01 = { step: 2 }; });
    assert.equal(s.damaged, true);
    assert.equal(s.import('no').ok, false);
    assert.equal(s.damaged, true);
    begin(s);
    assert.equal(s.damaged, false);
  }
});

test('junk in the computer and in the ticks is replaced and does not cost the progress', () => {
  for (const [os, prepared, clean] of [['linux', 'tools', []], [null, { 0: 'tools' }, []], [{}, [1, null, 'tools', 'tools', ['run']], ['tools']]]) {
    const m = memory({ [KEY]: JSON.stringify({ version: 1, os, prepared, chapters: { ch01: { done: true } } }) });
    const state = C.createStore(m).get();
    assert.deepEqual([state.os, state.prepared, state.chapters.ch01.done], ['windows', clean, true]);
    assert.equal(m.getItem(BROKEN), null);
  }
});
