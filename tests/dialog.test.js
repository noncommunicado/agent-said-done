'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer } = require('./helpers/answers.js');

const Course = loadCourse();
const { check, clean, submit, shuffle } = Course.grading;
const { variants } = Course.chapters.find(({ id }) => id === 'ch08').steps.find(step => step.task).task;
const talks = variants.map(({ parts: [part] }) => part);
const plain = html => html.replace(/<[^>]*>/g, '');

const option = (id, correct = false) => ({ id, text: id, result: `result of ${id}`, why: `why ${id}`, correct });
const small = { kind: 'dialog', forks: ['one', 'two', 'three', 'four'].map(id => ({ id, title: id, agent: id, options: [option('a', true), option('b'), option('c')] })) };
const good = { one: 'a', two: 'a', three: 'a', four: 'a' };

test('only a conversation without mistakes earns the credit', () => {
  assert.equal(check(small, good).ok, true);
  for (const id of Object.keys(good)) {
    const result = check(small, { ...good, [id]: 'c' });
    assert.deepEqual([result.ok, result.wrong, result.missed], [false, [{ id, why: 'why c' }], 0]);
  }
  for (const { parts } of variants) {
    for (const fork of parts[0].forks) {
      for (const { id } of fork.options.filter(({ correct }) => !correct)) {
        assert.equal(submit({}, { parts }, [{ ...rightAnswer(parts[0]), [fork.id]: id }]).state.done, false, `${fork.id}: ${id}`);
      }
    }
  }
});

test('a conversation that is not finished is not an answer', () => {
  assert.deepEqual(check(small, { one: 'a', two: 'a' }), { ok: false, wrong: [], missed: 2 });
});

test('damaged answers: known options stay up to the first gap', () => {
  assert.deepEqual(clean(small, { one: 'a', two: 'x', three: 'a' }), { one: 'a' });
  assert.deepEqual(clean(small, { two: 'a' }), {});
  assert.deepEqual(clean(small, { ...good, five: 'a' }), good);
  for (const junk of [undefined, null, 7, 'a', [], ['a'], { one: null }, { one: { id: 'a' } }]) assert.deepEqual(clean(small, junk), {}, JSON.stringify(junk));
});

test('ch08: four forks, one right answer of three at each', () => {
  assert.equal(talks.length, 2);
  for (const { forks } of talks) {
    assert.equal(forks.length, 4);
    for (const { id, options } of forks) {
      assert.equal(options.length, 3, id);
      assert.equal(options.filter(({ correct }) => correct).length, 1, id);
      for (const { text, result, why } of options) assert.ok(text && result && why, id);
    }
  }
});

test('ch08: the length of an answer does not give it away', () => {
  let longest = 0;
  let shortest = 0;
  for (const { forks } of talks) {
    for (const { id, options } of forks) {
      const sizes = options.map(({ text }) => plain(text).length);
      const right = plain(options.find(({ correct }) => correct).text).length;
      assert.ok(Math.max(...sizes) / Math.min(...sizes) < 1.25, `${id}: ${sizes}`);
      longest += right === Math.max(...sizes);
      shortest += right === Math.min(...sizes);
    }
  }
  assert.ok(longest <= 4 && shortest <= 4, `longest: ${longest}, shortest: ${shortest}`);
});

test('ch08: the second conversation repeats neither the situations nor the answers of the first', () => {
  const words = talks.map(({ forks }) => forks.flatMap(({ title, agent, options }) => [title, JSON.stringify(agent), ...options.flatMap(({ text, result, why }) => [text, JSON.stringify(result), why])]));
  assert.deepEqual(words[0].filter(text => words[1].includes(text)), []);
});

test('a new run shows the answers in another order', () => {
  for (const { forks, items } of talks) {
    const orders = [0, 1, 2].map(attempt => {
      const list = shuffle(items, `ch08/0/${attempt}/0`).map(({ id }) => id);
      return forks.map(fork => list.filter(id => id.startsWith(`${fork.id}.`)).join()).join('|');
    });
    assert.equal(new Set(orders).size, 3);
  }
});

test('ch08: the outputs show the mistake the reader is asked to notice', () => {
  const linesOf = ({ code }) => code.lines;
  const [first, second] = talks.map(({ forks }) => forks.at(-1));
  const last = fork => linesOf(fork.options.find(({ correct }) => correct).result);
  assert.ok(linesOf(first.agent).includes('PC-014') && !last(first).includes('PC-014'));
  assert.ok(!linesOf(second.agent).includes('PC-058') && last(second).includes('PC-058'));
});
