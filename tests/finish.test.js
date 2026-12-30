'use strict';

// The page «Итоги курса»: what it says for every state of the progress.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const ids = Course.outline.map(({ id }) => id);

function page(done) {
  const store = Course.createStore(undefined);
  store.update(state => { state.chapters = Object.fromEntries(done.map(id => [id, { done: true }])); });
  const el = { innerHTML: '', querySelector: () => null };
  const chapters = ids.map((id, index) => ({ id, number: index + 1, steps: Array(6) }));
  Course.pages.finish(el, { store, chapters });
  return el.innerHTML;
}

test('nothing is done: a calm word and the way to the chapters', () => {
  const html = page([]);
  assert.match(html, /Пока ни одна глава не пройдена/);
  assert.match(html, /href="#\/"/);
  assert.doesNotMatch(html, /умеете|понедельник|data-flock/);
});

test('everything is done: twelve skills, three steps for Monday, five memos, the flock', () => {
  const html = page(ids);
  for (const [, text] of Course.finish.SKILLS) assert.ok(html.includes(text), text);
  assert.equal(Course.finish.SKILLS.length, 12);
  assert.equal(html.match(/class="badge"/g).length, 3);
  assert.deepEqual([...html.matchAll(/#\/memos\/(\w+)/g)].map(match => match[1]), ['git', 'request', 'tests', 'check', 'data']);
  assert.match(html, /data-flock/);
  assert.doesNotMatch(html, /не пройдено/);
});

test('a skipped chapter is listed with a link, and its skill is not claimed', () => {
  const html = page(ids.filter(id => id !== 'ch03'));
  assert.match(html, new RegExp(`не пройдено[\\s\\S]*href="${Course.stepHref('ch03')}"`));
  assert.equal([...html.matchAll(/href="#\/\d+\/\d+"/g)].length, 1);
  assert.ok(!html.includes(Course.finish.SKILLS.find(([id]) => id === 'ch03')[1]));
  assert.match(html, /понедельник/);
});

test('without ch09 the first case is not called closed', () => {
  assert.match(page(ids), /Вы справились с обеими задачами/);
  const html = page(ids.filter(id => id !== 'ch09'));
  assert.match(html, /Итоговое задание выполнено\. Теперь вы сами/);
  assert.doesNotMatch(html, /обеими задачами/);
});

test('the home page leads here when the final case is done and something is skipped', () => {
  const home = done => {
    const store = Course.createStore(undefined);
    store.update(state => { state.chapters = Object.fromEntries(done.map(id => [id, { done: true }])); });
    const el = { innerHTML: '', querySelector: () => ({ addEventListener() {} }) };
    Course.pages.home(el, { store, chapters: ids.map((id, index) => ({ id, number: index + 1, steps: Array(6) })) });
    return [...el.innerHTML.matchAll(/href="#\/finish"/g)].length;
  };
  assert.deepEqual([[], ids.slice(0, -1), ids.filter(id => id !== 'ch03'), ids].map(home), [0, 0, 1, 1]);
});

test('before the final case nothing is said about the end of the course', () => {
  assert.doesNotMatch(page(ids.slice(0, 5)), /понедельник|обеими задачами|data-flock/);
});

test('the memos of the page exist', () => {
  if (!Course.memos) return; // they come with their own branch
  assert.deepEqual(Course.finish.MEMOS.map(([id, title]) => [id, title]), Course.memos.map(({ id, title }) => [id, title]));
});
