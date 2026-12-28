'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const { check, clean, submit, afterSolution, shuffle, register, firstWrong, isClosed } = loadCourse().grading;

const part = { kind: 'select', items: [
  { id: 'a', correct: true, why: 'A' }, { id: 'b', correct: false, why: 'B' }] };
const sort = { kind: 'assign', buckets: ['да', 'нет'], items: [
  { id: 'x', bucket: 'да', why: 'X' }, { id: 'y', bucket: 'нет', why: 'Y' }] };
const v = { parts: [part] };

test('select: the exact set passes, everything marked and nothing marked do not', () => {
  assert.equal(check(part, ['a']).ok, true);
  assert.deepEqual(check(part, ['a', 'b']).wrong, [{ id: 'b', why: 'B' }]);
  assert.equal(check(part, ['a', 'b']).ok, false);
  assert.equal(check(part, []).ok, false);
});

test('select: a missed item is counted but not named', () => {
  assert.deepEqual(check(part, ['b']), { ok: false, wrong: [{ id: 'b', why: 'B' }], missed: 1 });
  assert.deepEqual(check(part, []), { ok: false, wrong: [], missed: 1 });
});

test('assign: every item has to lie in its own bucket', () => {
  assert.equal(check(sort, { x: 'да', y: 'нет' }).ok, true);
  assert.deepEqual(check(sort, { x: 'нет', y: 'нет' }), { ok: false, wrong: [{ id: 'x', why: 'X' }], missed: 0 });
  assert.deepEqual(check(sort, { x: 'да' }), { ok: false, wrong: [], missed: 1 });
});

test('any JSON value is accepted as an answer; what does not fit is dropped', () => {
  for (const junk of [undefined, null, 0, 'a', true, {}, [null], [{ a: 1 }], { x: 5 }, { __proto__: null, constructor: 'да' }]) {
    assert.deepEqual(clean(part, junk), []);
    assert.deepEqual(clean(sort, junk), {});
    assert.equal(check(part, junk).ok, false);
    assert.equal(check(sort, junk).ok, false);
  }
  assert.deepEqual(clean(part, ['zzz', 'b', 'a', 'a']), ['a', 'b']);
  assert.deepEqual(clean(sort, { y: 'нет', x: 'другое', z: 'да' }), { y: 'нет' });
});

test('three different errors open the hint and then the solution', () => {
  let s = {};
  s = submit(s, v, [['b']]).state;
  assert.equal(submit(s, v, [['b']]).state.attempts, 1); // the same answer does not count
  assert.equal(submit(s, v, [['b']]).help, 'none');
  const second = submit(s, v, [[]]);
  assert.equal(second.help, 'hint');
  const third = submit(second.state, v, [['a', 'b']]);
  assert.equal(third.help, 'solution');
  assert.equal(submit(third.state, v, [['b', 'a']]).state.attempts, 3); // the order of marks does not matter
  const next = afterSolution(third.state, 2);
  assert.equal(next.attempts, 0);
  assert.equal(next.variant, 1);
  assert.ok(!('lastAnswer' in next) && !('draft' in next));
  assert.equal(afterSolution(next, 2).variant, 0);
});

test('credit is given once and never lost', () => {
  assert.equal(submit({}, v, [['b']]).state.done, false);
  assert.equal(submit({}, v, [['a']]).state.done, true);
  assert.equal(submit({ done: true }, v, [['b']]).state.done, true);
  assert.equal(afterSolution({ done: true, attempts: 3 }, 2).done, true);
});

test('submit keeps the other fields, does not change its argument and names the part', () => {
  const before = { step: 4, attempts: 1, variant: 0, lastAnswer: 'junk' };
  const frozen = Object.freeze({ ...before });
  const result = submit(frozen, { parts: [part, sort] }, [['a'], { x: 'нет', y: 'нет' }]);
  assert.equal(result.ok, false);
  assert.equal(result.state.step, 4);
  assert.equal(result.state.attempts, 2);
  assert.deepEqual(result.wrong, [{ part: 1, id: 'x', why: 'X' }]);
  assert.deepEqual(result.results.map(item => item.ok), [true, false]);
  assert.deepEqual(result.state.lastAnswer, [['a'], { x: 'нет', y: 'нет' }]);
});

test('every part has to be right, and junk instead of the list of answers is an error, not a crash', () => {
  const two = { parts: [part, sort] };
  assert.equal(submit({}, two, [['a'], { x: 'да', y: 'нет' }]).ok, true);
  assert.equal(submit({}, two, [['a']]).ok, false);
  assert.equal(submit({}, two, [[], { x: 'да', y: 'нет' }]).ok, false);
  assert.equal(submit({}, two, null).ok, false);
});

test('shuffle gives the same order for the same seed and another one for another attempt', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f'];
  assert.deepEqual(shuffle(list, 'ch01/0/0'), shuffle(list, 'ch01/0/0'));
  assert.deepEqual([...shuffle(list, 'ch01/0/0')].sort(), list);
  const orders = new Set([0, 1, 2, 3].map(attempt => shuffle(list, `ch01/0/${attempt}`).join('')));
  assert.ok(orders.size >= 3);
  assert.deepEqual(list, ['a', 'b', 'c', 'd', 'e', 'f']);
});

test('new kinds can be registered; an unknown one is an error of the author', () => {
  register('exact', (item, answer) => ({ ok: answer === item.value, wrong: [] }));
  assert.equal(submit({}, { parts: [{ kind: 'exact', value: 7 }] }, [7]).ok, true);
  assert.throws(() => check({ kind: 'no-such-kind' }, []), /no-such-kind/);
});

// ---------- A task cannot be passed by following the marks ----------

const many = { kind: 'select', items: ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, correct: i < 2, why: id })) };
const threeBuckets = { kind: 'assign', buckets: ['1', '2', '3'], items: ['1', '1', '2', '2', '3'].map((bucket, i) => ({ id: `i${i}`, bucket, why: bucket })) };

test('the feedback names one wrong item: the first one over all parts', () => {
  const { results } = submit({}, { parts: [many, threeBuckets] }, [['a', 'b'], { i0: '1', i1: '3', i2: '3', i3: '2', i4: '3' }]);
  assert.deepEqual(firstWrong(results), { part: 1, id: 'i1', why: '1' });
  assert.deepEqual(firstWrong(results), firstWrong(results));
  assert.equal(firstWrong([check(many, ['a'])]), null); // a missed item is never named
});

test('after three errors a variant is closed if there is another one', () => {
  assert.deepEqual([0, 2, 3, 4].map(attempts => isClosed(attempts, 2)), [false, false, true, true]);
  assert.equal(isClosed(9, 1), false);
});

// Changes only what the feedback names, until the variant closes.
function followMarks(variant, answers, repair) {
  let state = {};
  for (let press = 1; press <= 20 && !isClosed(state.attempts || 0, 2); press += 1) {
    const result = submit(state, variant, answers);
    state = result.state;
    if (result.ok) return `credit on press ${press}`;
    const named = firstWrong(result.results);
    if (named) repair(answers, named, press);
  }
  return `closed after ${state.attempts} errors`;
}

test('marking everything and unmarking what is named gives no credit', () => {
  const unmark = (answers, { part, id }) => { answers[part] = answers[part].filter(item => item !== id); };
  assert.equal(followMarks({ parts: [many] }, [many.items.map(item => item.id)], unmark), 'closed after 3 errors');
});

test('one bucket for everything and moving what is named gives no credit, even with perfect guesses', () => {
  for (const bucket of threeBuckets.buckets) {
    const everywhere = Object.fromEntries(threeBuckets.items.map(item => [item.id, bucket]));
    const move = (answers, { part, id }) => { answers[part][id] = threeBuckets.items.find(item => item.id === id).bucket; };
    assert.equal(followMarks({ parts: [threeBuckets] }, [everywhere], move), 'closed after 3 errors');
  }
});

// ---------- Kinds that show progress ----------

test('an attempt that gets further than any before is not an error', () => {
  Course.grading.register('steps-test', (part, answer) => ({ ok: answer === 3, wrong: answer === 3 ? [] : [{ id: 'x', why: 'y' }], progress: answer }));
  const variant = { parts: [{ kind: 'steps-test' }] };
  let state = {};
  const send = answer => {
    const result = Course.grading.submit(state, variant, [answer]);
    state = result.state;
    return result.state.attempts;
  };
  assert.deepEqual([0, 1, 1, 2, 1, 2].map(send), [1, 1, 1, 1, 2, 3], 'only a new best is free');
  assert.equal(state.best, 2);
  assert.equal(Course.grading.afterSolution(state, 2).best, undefined, 'the next variant starts anew');
  assert.equal(Course.grading.submit({ best: 'junk' }, variant, [1]).state.attempts, 0);
  assert.equal('best' in Course.grading.submit({}, { parts: [{ kind: 'select', items: [{ id: 'a', correct: true }, { id: 'b' }] }] }, [['b']]).state, false);
});
