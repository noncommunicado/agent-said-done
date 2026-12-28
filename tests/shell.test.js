'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const C = loadCourse();
const { rows, primaryAction, neighbours } = C.shell;

function chapters(...numbers) {
  return numbers.map(number => ({ id: 'ch' + String(number).padStart(2, '0'), number, title: 'Глава', steps: Array(6) }));
}
const all = chapters(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);

function state(done = [], extra = {}, last = null) {
  const saved = Object.fromEntries(done.map(id => [id, { done: true }]));
  return { version: 1, agent: 'codex', theme: 'dark', last, chapters: { ...saved, ...extra } };
}

test('the outline lists 11 chapters in order', () => {
  assert.deepEqual(C.outline.map(c => c.number), all.map(c => c.number));
  assert.deepEqual(C.outline.map(c => c.id), all.map(c => c.id));
  for (const c of C.outline) assert.ok(c.title && c.question.endsWith('?'), c.id);
});

test('a chapter without content is announced and is not a link', () => {
  const list = rows(state(), chapters(1));
  assert.equal(list.length, 11);
  assert.deepEqual([list[0].status, list[0].href], ['new', '#/1/1']);
  assert.deepEqual([list[1].status, list[1].href], ['soon', null]);
});

test('skipped chapters are visible', () => {
  const list = rows(state(['ch01', 'ch04'], { ch03: { step: 2 } }), all);
  assert.deepEqual(list.slice(0, 6).map(r => r.status), ['done', 'skipped', 'started', 'done', 'new', 'new']);
});

test('a started chapter opens where it was left, a finished one from the start', () => {
  const list = rows(state([], { ch01: { step: 4 }, ch02: { step: 6, done: true }, ch03: { step: 0 } }), all);
  assert.deepEqual(list.slice(0, 3).map(r => r.href), ['#/1/4', '#/2/1', '#/3/1']);
});

test('the main button starts, continues and finishes', () => {
  assert.deepEqual(primaryAction(state(), all), { label: 'Начать', href: '#/1/1' });
  assert.deepEqual(primaryAction(state(['ch01'], { ch05: { step: 3 } }, { chapter: 'ch05', step: 3 }), all),
    { label: 'Продолжить: глава 5,', title: '«Скрипт без страха»', href: '#/5/3' });
  assert.equal(primaryAction(state(['ch01', 'ch02', 'ch03']), all).title, '«Git как кнопка „Назад“»');
  assert.equal(primaryAction(state(all.map(c => c.id)), all).href, '#/finish');
});

test('the main button never leads to a chapter that is not ready', () => {
  assert.equal(primaryAction(state(), []), null);
  assert.equal(primaryAction(state(['ch01']), chapters(1)), null);
  assert.equal(primaryAction(state(['ch01']), chapters(1, 3)).href, '#/3/1');
});

test('back and next cross chapter borders', () => {
  const list = chapters(1, 2, 4);
  const at = (chapter, step) => neighbours(list, { view: 'step', chapter, step });
  assert.deepEqual(at(1, 1).back, { view: 'home' });
  assert.deepEqual(at(1, 3), { back: { view: 'step', chapter: 1, step: 2 }, next: { view: 'step', chapter: 1, step: 4 } });
  assert.deepEqual(at(2, 1).back, { view: 'step', chapter: 1, step: 6 });
  assert.deepEqual(at(2, 6).next, { view: 'step', chapter: 4, step: 1 });
  assert.deepEqual(at(4, 6).next, { view: 'home' });
  assert.deepEqual(neighbours(all, { view: 'step', chapter: 11, step: 6 }).next, { view: 'finish' });
});

test('every view has a page', () => {
  for (const view of C.router.views) assert.equal(typeof C.pages[view], 'function', view);
});

test('text from data is escaped', () => {
  assert.equal(C.ui.esc('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
});
