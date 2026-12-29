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
  assert.deepEqual(words[0].filter(text => text && words[1].includes(text)), []);
});

test('a new run shows the answers in another order, and no place on the screen is right at more than two forks', () => {
  talks.forEach(({ forks, items }, variant) => {
    const orders = [0, 1, 2].map(attempt => Course.dialogOrder(forks, shuffle(items, `ch08/${variant}/${attempt}/0`)));
    assert.equal(new Set(orders.map(lists => lists.map(list => list.map(({ id }) => id).join()).join('|'))).size, 3);
    for (const lists of orders) {
      lists.forEach((list, index) => assert.deepEqual(new Set(list), new Set(forks[index].options)));
      const places = lists.map(list => list.findIndex(({ correct }) => correct));
      for (const place of [0, 1, 2]) assert.ok(places.filter(at => at === place).length <= 2, places.join());
    }
  });
});

// ---------- What an early choice changes later ----------

const resolve = (value, answers) => (typeof value === 'function' ? value(answers) : value);
const textOf = value => (typeof value === 'string' ? value : value.text);
const linesOf = value => (value.code ? value.code.lines : []);

// Every way through a conversation: [{ answers, turns: [{ fork, note, agent, option, result }] }]
function pathsOf({ forks }) {
  return forks.reduce((paths, fork) => paths.flatMap(({ answers, turns }) => fork.options.map(option => {
    const after = { ...answers, [fork.id]: option.id };
    return { answers: after, turns: [...turns, { fork: fork.id, note: resolve(fork.note, answers), agent: resolve(fork.agent, answers), option, result: resolve(option.result, after) }] };
  })), [{ answers: {}, turns: [] }]);
}
const said = ({ note = '', agent, result }) => [note, textOf(agent), textOf(result)].map(plain).join(' ');

test('ch08: all ways through both conversations can be told', () => {
  const terms = Course.glossary.map(({ id }) => id);
  for (const talk of talks) {
    const paths = pathsOf(talk);
    assert.equal(paths.length, 81);
    for (const { answers, turns } of paths) {
      for (const turn of turns) {
        for (const value of [turn.agent, turn.result]) assert.ok(textOf(value).trim() || linesOf(value).length, JSON.stringify(answers));
        assert.doesNotMatch(said(turn), /undefined|null|\[object|=>/, JSON.stringify(answers));
        for (const [, id] of JSON.stringify([turn.note, turn.agent, turn.result]).matchAll(/data-term=\\"(.*?)\\"/g)) assert.ok(terms.includes(id), id);
      }
    }
  }
});

test('ch08: what a wrong plan let through stays in every output until the new session', () => {
  const [first, second] = talks.map(pathsOf);
  for (const { answers, turns } of first) {
    const isRight = answers.plan === 'missing';
    for (const { option, agent, result } of turns) {
      for (const value of [agent, result].filter(item => linesOf(item).length)) {
        const isFixed = value === result && option.id === 'fresh';
        assert.equal(linesOf(value).includes('PC-014'), !isFixed, JSON.stringify(answers));
        assert.equal(linesOf(value).includes('PC-019'), !isRight && !isFixed, JSON.stringify(answers));
        assert.ok(linesOf(value).includes('PC-023'), 'the step about records without a version was in the plan');
      }
    }
    assert.equal(/PC-019/.test(said(turns[3])), !isRight, JSON.stringify(answers));
    if (answers.circle === 'patch') assert.equal(/совпадает с ожидаемым результатом/.test(textOf(turns[3].result)), isRight);
  }
  for (const { answers, turns } of second) {
    for (const { option, agent, result } of turns) {
      for (const value of [agent, result].filter(item => linesOf(item).length)) assert.equal(linesOf(value).includes('PC-058'), value === result && option.id === 'fresh', JSON.stringify(answers));
    }
    assert.equal(/план велел/.test(turns[3].note), answers.plan !== 'missing', JSON.stringify(answers));
  }
});

test('ch08: records that were given away are not forgotten', () => {
  for (const talk of talks) {
    for (const { answers, turns } of pathsOf(talk)) assert.equal(/^Ваши записи я прочитал\./.test(plain(textOf(turns[2].agent))), answers.data !== 'invented', JSON.stringify(answers));
  }
});

test('ch08: the right answer at the last fork brings the file back and starts anew', () => {
  for (const { forks } of talks) {
    const { text } = forks.at(-1).options.find(({ correct }) => correct);
    assert.match(text, /Верну файл из коммита/);
    assert.match(text, /нов(ую|ом) (сессию|запросе)/);
  }
});
