'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const C = loadCourse();
const { rows, primaryAction, neighbours } = C.shell;

const all = C.outline.map(({ id, number }) => ({ id, number, title: 'Глава', steps: Array(6) }));
const chapters = (...ids) => all.filter(({ id }) => ids.includes(id));

function state(done = [], extra = {}, last = null) {
  const saved = Object.fromEntries(done.map(id => [id, { done: true }]));
  return { version: 1, agent: 'codex', theme: 'dark', last, chapters: { ...saved, ...extra } };
}

test('every chapter of the outline has a title and a question', () => {
  for (const c of C.outline) assert.ok(c.title && c.question.endsWith('?'), c.id);
});

test('a chapter without content is announced and is not a link', () => {
  const list = rows(state(), chapters('ch01'));
  assert.equal(list.length, C.outline.length);
  assert.deepEqual([list[0].status, list[0].href], ['new', C.stepHref('ch01')]);
  assert.deepEqual([list[1].status, list[1].href], ['soon', null]);
});

test('skipped chapters are visible', () => {
  const list = rows(state(['ch01', 'ch04'], { ch03: { step: 2 } }), all);
  assert.deepEqual(list.slice(0, 6).map(r => r.status), ['done', 'skipped', 'started', 'done', 'new', 'new']);
});

test('a started chapter opens where it was left, a finished one from the start', () => {
  const list = rows(state([], { ch01: { step: 4 }, ch02: { step: 6, done: true }, ch03: { step: 0 } }), all);
  assert.deepEqual(list.slice(0, 3).map(r => r.href), [C.stepHref('ch01', 'flock'), C.stepHref('ch02'), C.stepHref('ch03')]);
});

test('the main button starts, continues and finishes', () => {
  assert.deepEqual(primaryAction(state(), all), { label: 'Начать', href: C.stepHref('ch01') });
  assert.deepEqual(primaryAction(state(['ch01'], { ch05: { step: 3 } }, { chapter: 'ch05', step: 3 }), all),
    { label: `Продолжить: глава ${C.chapterNumber('ch05')},`, title: '«Как устроен скрипт»', href: C.stepHref('ch05', 'condition') });
  assert.equal(primaryAction(state(['ch01', 'ch02', 'ch03']), all).title, '«Git: коммиты и откат»');
  assert.equal(primaryAction(state(all.map(c => c.id)), all).href, '#/finish');
});

test('the main button never leads to a chapter that is not ready', () => {
  assert.equal(primaryAction(state(), []), null);
  assert.equal(primaryAction(state(['ch01']), chapters('ch01')), null);
  assert.equal(primaryAction(state(['ch01']), chapters('ch01', 'ch03')).href, C.stepHref('ch03'));
});

test('back and next cross chapter borders', () => {
  const list = [1, 2, 4].map(number => ({ id: `n${number}`, number, steps: Array(6) }));
  const at = (chapter, step) => neighbours(list, { view: 'step', chapter, step });
  assert.deepEqual(at(1, 1).back, { view: 'home' });
  assert.deepEqual(at(1, 3), { back: { view: 'step', chapter: 1, step: 2 }, next: { view: 'step', chapter: 1, step: 4 } });
  assert.deepEqual(at(2, 1).back, { view: 'step', chapter: 1, step: 6 });
  assert.deepEqual(at(2, 6).next, { view: 'step', chapter: 4, step: 1 });
  assert.deepEqual(at(4, 6).next, { view: 'home' });
  assert.deepEqual(neighbours(all, { view: 'step', chapter: all.at(-1).number, step: 6 }).next, { view: 'finish' });
});

test('every view has a page', () => {
  for (const view of C.router.views) assert.equal(typeof C.pages[view], 'function', view);
});

test('text from data is escaped', () => {
  assert.equal(C.ui.esc('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
});
