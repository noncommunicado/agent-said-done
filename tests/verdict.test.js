'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer } = require('./helpers/answers.js');

const Course = loadCourse();
const { check, clean, submit } = Course.grading;
const { variants } = Course.chapters.find(({ id }) => id === 'ch09').steps.find(step => step.task).task;
const parts = variants.map(({ parts: [part] }) => part);

const line = (solution, id) => ({ id: `${solution}/${id}`, solution, why: `why ${solution}/${id}` });
const small = {
  kind: 'verdict',
  solutions: [
    { id: 'A', accept: false, evidence: 'A/2', why: 'a', doubt: 'look at A' },
    { id: 'B', accept: false, evidence: ['B/1', 'B/3'], why: 'b', doubt: 'look at B' },
    { id: 'C', accept: true, why: 'c' }
  ],
  evidence: ['A', 'B', 'C'].flatMap(id => [1, 2, 3].map(number => line(id, number)))
};
const good = { accepted: 'C', proof: { A: 'A/2', B: 'B/1' } };

test('the right solution with both proofs earns the credit, any true proof will do', () => {
  assert.equal(check(small, good).ok, true);
  assert.equal(check(small, { ...good, proof: { A: 'A/2', B: 'B/3' } }).ok, true);
});

test('the right solution with a wrong or a missing proof does not', () => {
  assert.deepEqual(check(small, { ...good, proof: { A: 'A/2', B: 'B/2' } }), { ok: false, wrong: [{ id: 'B/2', why: 'why B/2' }], missed: 0 });
  assert.deepEqual(check(small, { ...good, proof: { A: 'A/2' } }), { ok: false, wrong: [], missed: 1 });
});

test('a wrong solution is named first, without its proof', () => {
  const { ok, wrong } = check(small, { accepted: 'A', proof: { B: 'B/1', C: 'C/1' } });
  assert.equal(ok, false);
  assert.deepEqual(wrong, [{ id: 'accept/A', why: 'look at A' }, { id: 'C/1', why: 'why C/1' }]);
});

test('damaged answers', () => {
  const empty = { accepted: null, proof: {} };
  for (const junk of [undefined, null, 3, 'C', [], { accepted: 'X', proof: 'A/1' }, { accepted: ['C'], proof: { A: 'B/1', X: 'A/1' } }]) assert.deepEqual(clean(small, junk), empty, JSON.stringify(junk));
  assert.deepEqual(clean(small, { accepted: 'A', proof: { A: 'A/2', B: 'B/1' } }), { accepted: 'A', proof: { B: 'B/1' } });
  assert.equal(check(small, undefined).ok, false);
});

test('ch09: in both variants a wrong proof of either solution fails', () => {
  assert.equal(parts.length, 2);
  for (const part of parts) {
    const right = rightAnswer(part);
    for (const id of Object.keys(right.proof)) {
      const { evidence } = part.solutions.find(solution => solution.id === id);
      const lines = part.evidence.filter(({ solution }) => solution === id);
      assert.ok(lines.length >= 6);
      assert.ok(evidence.length <= lines.length / 3, `${id}: ${evidence.length} of ${lines.length}`);
      for (const { id: other } of lines) {
        const { ok } = submit({}, { parts: [part] }, [{ ...right, proof: { ...right.proof, [id]: other } }]);
        assert.equal(ok, evidence.includes(other), other);
      }
    }
  }
});

test('ch09: the accepted solutions differ between the variants', () => {
  assert.deepEqual(parts.map(part => rightAnswer(part).accepted), ['C', 'A']);
});

const rowsOf = (part, id) => part.evidence.filter(({ solution, code }) => solution === id && !code);
const mismatches = (part, id) => rowsOf(part, id).filter(({ expected, fact }) => expected !== fact).map(row => row.id);
const table = (part, id) => part.evidence.find(item => item.id === `${id}/table`);

test('ch09: a solution with a table that matches still hides a mistake', () => {
  const [first, second] = parts;
  assert.deepEqual(mismatches(first, 'A'), ['A/PC-112']);
  assert.deepEqual(mismatches(first, 'B'), []);
  assert.match(table(first, 'B').code, /^- PC-114 .*молчать\n\+ PC-114 .*сообщить$/);
  assert.deepEqual(mismatches(second, 'B'), []);
  assert.equal(rowsOf(second, 'B').length, 6);
  assert.match(table(second, 'B').code, /^- PC-152 .*1603 \| молчать$/);
  assert.deepEqual(mismatches(second, 'C'), ['C/PC-158']);
});

test('ch09: the right solution matches in all seven rows and changes one file', () => {
  for (const part of parts) {
    const { accepted } = rightAnswer(part);
    assert.equal(rowsOf(part, accepted).length, 7);
    assert.deepEqual(mismatches(part, accepted), []);
    const changes = part.evidence.filter(({ solution, code }) => solution === accepted && code);
    assert.deepEqual([...new Set(changes.map(({ list }) => list.match(/<code.*?>(.*)<\/code>/)[1]))], ['git status -u', 'find_software.py']);
    assert.deepEqual(changes.filter(({ list }) => list.includes('git status')).map(({ code }) => code), ['modified: find_software.py']);
  }
});

test('ch09: in variant 2 a new file is seen in `git status` only', () => {
  const file = parts[1].evidence.find(({ code }) => /^untracked: /.test(code));
  assert.equal(file.solution, 'C');
  const name = file.code.split(': ')[1];
  assert.equal(parts[1].evidence.filter(({ code = '' }) => code.includes(name)).length, 1);
});

test('ch09: a version is taken from the record before it is compared, as text only by the script that compares text', () => {
  for (const part of parts) {
    for (const { id } of part.solutions) {
      const code = part.evidence.filter(({ solution, list = '' }) => solution === id && list.includes('find_software.py')).map(item => item.code).join('\n');
      assert.ok(code.indexOf('+ version = ') >= 0 && code.indexOf('+ version = ') < code.indexOf('if version is None'), id);
      assert.equal(code.includes('parse_version('), !code.includes('SAFE_VERSION = "5.2"'), id);
    }
  }
});
