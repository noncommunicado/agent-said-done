'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const { parse, href } = loadCourse().router;
const ch = [{ number: 7, steps: Array(8) }, { number: 9, steps: [] }];

test('an address opens a step', () => {
  assert.deepEqual(parse('#/7/3', ch), { view: 'step', chapter: 7, step: 3 });
  assert.deepEqual(parse('#/7', ch), { view: 'step', chapter: 7, step: 1 });
  assert.deepEqual(parse('#/7/3/', ch), { view: 'step', chapter: 7, step: 3 });
});

test('a wrong step opens the nearest existing one', () => {
  assert.deepEqual(parse('#/7/99', ch), { view: 'step', chapter: 7, step: 8 });
  assert.deepEqual(parse('#/7/0', ch), { view: 'step', chapter: 7, step: 1 });
  for (const step of ['abc', '-2', '3.5', '%zz', '']) {
    assert.deepEqual(parse('#/7/' + step, ch), { view: 'step', chapter: 7, step: 1 }, step);
  }
});

test('an unknown address opens the home page', () => {
  for (const hash of ['', '#', '#/', '#main', '#/99/1', '#/9/1', '#/nothing', '#/constructor', '#/step', '#/%zz']) {
    assert.deepEqual(parse(hash, ch), { view: 'home' }, hash);
  }
  assert.deepEqual(parse('#/7/1', []), { view: 'home' });
  assert.deepEqual(parse('#/7/1', undefined), { view: 'home' });
});

test('named pages open with and without an id', () => {
  for (const view of ['glossary', 'memos', 'links', 'prepare', 'finish']) {
    assert.deepEqual(parse('#/' + view, ch), { view });
  }
  assert.deepEqual(parse('#/glossary/diff', ch), { view: 'glossary', id: 'diff' });
  assert.deepEqual(parse('#/glossary/%zz', ch), { view: 'glossary' });
});

test('href and parse are inverse', () => {
  const routes = [
    { view: 'home' }, { view: 'step', chapter: 7, step: 3 }, { view: 'glossary' },
    { view: 'glossary', id: 'diff' }, { view: 'memos', id: 'git и агент' }
  ];
  for (const route of routes) assert.deepEqual(parse(href(route), ch), route);
  assert.equal(href({ view: 'home' }), '#/');
  assert.equal(href({ view: 'step', chapter: 7, step: 3 }), '#/7/3');
});
