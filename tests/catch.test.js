'use strict';

// The task «catch»: a set of invented records with answers written in advance has to give away every faulty script.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer, carelessAnswers } = require('./helpers/answers.js');

const Course = loadCourse();
const { check, clean, submit, shuffle } = Course.grading;
const rec = (version, status, expected, name = 'NetPult') => ({ name, version, status, expected });

const FIRST = { kind: 'catch', mutants: ['text-compare', 'ignore-status', 'include-boundary'] };
const SECOND = { kind: 'catch', mutants: ['drop-unknown', 'text-compare', 'ignore-status'] };
const GOOD = [rec('5.10', 0, 'silent'), rec('4.9', 1603, 'silent'), rec('5.2', 0, 'silent')];
const idsOf = ({ wrong }) => wrong.map(({ id }) => id);

test('a set passes when the expectations are right and every script is caught', () => {
  assert.equal(check(FIRST, GOOD).ok, true);
  assert.equal(check(FIRST, GOOD.slice(0, 2)).ok, false);
  assert.equal(check(FIRST, [rec('5.1', 0, 'report')]).ok, false);
  assert.equal(check(FIRST, [rec('5.10', 0, 'report'), ...GOOD.slice(1)]).ok, false);
  assert.equal(check(SECOND, GOOD).ok, false);
  assert.equal(check(SECOND, [...GOOD, rec(null, 0, 'manual')]).ok, true);
});

test('wrong expectations are named before the scripts, and the scripts wait for them', () => {
  const result = check(FIRST, [rec('5.1', 0, 'report'), rec('5.10', 0, 'report')]);
  assert.equal(idsOf(result)[0], 'record-1');
  assert.match(result.wrong[0].why, /десять больше двух/);
  assert.equal(result.expectations, 1);
  assert.deepEqual(idsOf(check(FIRST, GOOD.slice(0, 2))), ['script-2']);
});

test('the reason of a wrong expectation does not name the right answer', () => {
  for (const name of Course.catchTask.NAMES) {
    for (const version of Course.catchTask.VERSIONS) {
      for (const status of [0, 1603]) {
        const wrong = ['report', 'silent', 'manual'].map(expected => check(FIRST, [rec(version, status, expected, name)]).wrong.find(({ id }) => id === 'record-0')).filter(Boolean);
        assert.equal(wrong.length, 2, 'one of three answers is right');
        for (const { why } of wrong) assert.doesNotMatch(why, /сообщить|молчать|вручную/i);
      }
    }
  }
});

test('a script that is not caught: the reason names the kind of case and notices a near miss', () => {
  const whyOf = (part, answer) => check(part, answer).wrong[0].why;
  for (const part of [FIRST, SECOND]) {
    for (const { why } of check(part, [rec('5.1', 0, 'report')]).wrong) assert.doesNotMatch(why, /\d/, 'no version, no code');
  }
  // A failed installation of a safe version is silent anyway.
  const safe = whyOf(FIRST, [rec('5.10', 0, 'silent'), rec('6.0', 1603, 'silent'), rec('5.2', 0, 'silent')]);
  const none = whyOf(FIRST, [rec('5.10', 0, 'silent'), rec('5.2', 0, 'silent')]);
  assert.notEqual(safe, none);
  assert.match(safe, /NetPult\u00a06\.0, ошибка/, 'which record it is');
});

test('damaged answers become valid ones', () => {
  const blank = { name: '', version: '', status: '', expected: '' };
  for (const junk of [null, 5, 'x', {}, undefined]) assert.deepEqual(clean(FIRST, junk), []);
  assert.deepEqual(clean(FIRST, [null, 7, []]), []);
  assert.deepEqual(clean(FIRST, [{}, { name: 'x', version: '9', status: '0', expected: 'constructor' }]), [blank, blank]);
  assert.deepEqual(clean(FIRST, [{ ...GOOD[0], more: 1 }]), [GOOD[0]]);
  assert.equal(clean(FIRST, Array(20).fill(GOOD[0])).length, 8);
  assert.equal(check(FIRST, [...GOOD, {}]).ok, false, 'a record that is not filled in');
});

test('the same set sent twice is one error', () => {
  const variant = { parts: [FIRST] };
  const ordinary = [rec('5.1', 0, 'report')];
  const first = submit({}, variant, [ordinary]);
  assert.equal(first.state.attempts, 1);
  assert.equal(submit(first.state, variant, [ordinary]).state.attempts, 1);
  assert.equal(submit(first.state, variant, [GOOD]).ok, true);
});

test('a set that catches more scripts than before is not an error, a wrong expectation always is', () => {
  const variant = { parts: [FIRST] };
  let state = {};
  const send = answer => { state = submit(state, variant, [answer]).state; return state.attempts; };
  assert.deepEqual([GOOD.slice(0, 1), GOOD.slice(0, 2), [rec('5.10', 0, 'report')], GOOD.slice(1, 2), GOOD].map(send), [0, 0, 1, 2, 2]);
  assert.equal(state.done, true);
});

test('a step forward counts only for a set without much ballast', () => {
  const idle = ['5.1', '4.9', '5.1.3', '4.10'].map(version => rec(version, 0, 'report'));
  assert.equal(check(FIRST, [GOOD[0], ...idle]).progress, 1, 'four idle records');
  assert.equal(check(FIRST, [GOOD[0], ...idle, rec('6.0', 0, 'silent')]).progress, 0, 'five idle records');
  assert.equal(check(FIRST, [...GOOD, ...idle, rec('6.0', 0, 'silent')]).ok, true, 'the credit does not depend on it');
});

test('following the feedback without thinking rarely pays', () => {
  // Random records, «silent» for all of them. A marked record gets the next answer; when the expectations are right,
  // one record for every caught script stays and the others are drawn anew. Until the variant closes.
  const { NAMES, VERSIONS } = Course.catchTask;
  const all = NAMES.flatMap(name => VERSIONS.flatMap(version => [0, 1603].map(status => rec(version, status, 'silent', name))));
  const answers = ['silent', 'report', 'manual'];
  const tries = 1000;
  const catches = (script, record) => check({ kind: 'catch', mutants: [script] }, [record]).missed === 0;

  function play(part, seed, size) {
    let state = {};
    let records = shuffle(all, `${seed} 0`).slice(0, size);
    for (let round = 1; !state.done && (state.attempts || 0) < 3; round += 1) {
      const result = submit(state, { parts: [part] }, [records]);
      state = result.state;
      const id = result.wrong.length ? result.wrong[0].id : '';
      if (id.startsWith('record')) {
        records = records.map((record, index) => (id === `record-${index}` ? { ...record, expected: answers[(answers.indexOf(record.expected) + 1) % 3] } : record));
      } else {
        const kept = new Set(part.mutants.map(script => records.find(record => catches(script, record))).filter(Boolean));
        records = [...kept, ...shuffle(all, `${seed} ${round}`)].slice(0, size);
      }
    }
    return state.done;
  }

  for (const part of [FIRST, SECOND]) {
    for (const size of [4, 8]) {
      const passed = Array.from({ length: tries }, (_, i) => play(part, i, size)).filter(Boolean).length;
      assert.ok(passed <= tries * 0.12, `${size} records: ${passed} of ${tries}`);
    }
  }
});

test('careless sets do not pass', () => {
  for (const part of [FIRST, SECOND]) {
    assert.equal(check(part, rightAnswer(part)).ok, true);
    for (const answer of carelessAnswers(part)) assert.equal(check(part, answer).ok, false, JSON.stringify(answer));
  }
});

test('eight records filled in at random almost never pass', () => {
  const { NAMES, VERSIONS } = Course.catchTask;
  const all = NAMES.flatMap(name => VERSIONS.flatMap(version => [0, 1603].flatMap(status => ['report', 'silent', 'manual'].map(expected => rec(version, status, expected, name)))));
  let passed = 0;
  for (let i = 0; i < 3000; i += 1) for (const part of [FIRST, SECOND]) if (check(part, shuffle(all, `set ${i}`).slice(0, 8)).ok) passed += 1;
  assert.ok(passed <= 3, `${passed} of 6000`);
});

test('the choice of versions is wide enough not to point at the answer', () => {
  const { VERSIONS } = Course.catchTask;
  for (const version of ['4.9', '5.1', '5.1.3', '5.2', '5.2.1', '5.3', '5.10', '6.0', null]) assert.ok(VERSIONS.includes(version), String(version));
});

test('the builder of records and the draft of a request work in a browser', t => {
  const routes = [['ch06', 'own'], ['ch07', 'task']].map(([id, step]) => {
    const { number, steps } = Course.chapters.find(chapter => chapter.id === id);
    return `#/${number}/${steps.findIndex(item => item.id === step) + 1}`;
  });
  const run = spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'layout_audit.mjs'), '--inject', path.join(__dirname, 'fixtures', 'catch-behaviour.js'),
    '--routes', routes.join(), '--widths', '375,1280', '--themes', 'dark'], { encoding: 'utf8' });
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  // 2 pages, 2 variants with 8 states each, 11 checks; at two widths
  assert.match(run.stderr, /^0 violations, 58 views checked/);
});
