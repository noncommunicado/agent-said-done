'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const cases = require('./fixtures/netpult-cases.json');

const { sim } = loadCourse();
const rec = (version, more = {}) => ({ host: 'PC-900', name: 'NetPult', version, status: 0, ...more });

function outcome(variant, record) {
  const { report, manual } = sim.run(variant, [record]);
  if (report.length) return 'report';
  return manual.length ? 'manual' : 'silent';
}

const mistakes = variant => cases.filter(item => outcome(variant, item) !== item.expected).map(item => item.host);

test('the correct script gives all seven expected answers', () => {
  assert.equal(cases.length, 7);
  assert.deepEqual(mistakes('correct'), []);
  assert.deepEqual(sim.run('correct', cases), { report: ['PC-011', 'PC-017'], manual: ['PC-023'] });
});

test('every faulty script fails on its own case', () => {
  assert.deepEqual(mistakes('text-compare'), ['PC-014']);
  assert.deepEqual(mistakes('ignore-status'), ['PC-019']);
  assert.deepEqual(mistakes('include-boundary'), ['PC-012']);
  assert.deepEqual(mistakes('drop-unknown'), ['PC-023']);
  assert.equal(outcome('drop-unknown', rec(null)), 'silent');
});

test('the first script of the agent has both faults and no rule for a missing version', () => {
  assert.deepEqual(mistakes('agent-first'), ['PC-014', 'PC-019', 'PC-023']);
  assert.deepEqual(sim.run('agent-first', cases), { report: ['PC-011', 'PC-014', 'PC-017', 'PC-019'], manual: [] });
});

test('the original script reports every record of NetPult', () => {
  assert.deepEqual(sim.run('original', cases).report, cases.filter(item => item.name === 'NetPult').map(item => item.host));
  assert.deepEqual(sim.run('original', cases).manual, []);
});

test('versions are compared by parts', () => {
  const expected = { '5.2.0': 'silent', 5: 'report', '5.x': 'manual', '5.1.99': 'report', '5.2.1': 'silent', '10.0': 'silent', '05.1': 'report', ' 5.1 ': 'report', '': 'manual', '5.': 'manual', 'v5.1': 'manual' };
  for (const [version, answer] of Object.entries(expected)) assert.equal(outcome('correct', rec(version)), answer, `"${version}"`);
  assert.equal(outcome('correct', rec(undefined)), 'manual');
});

test('a failed installation without a version is not checked by hand', () => {
  assert.equal(outcome('correct', rec(null, { status: 1603 })), 'silent');
});

test('0 and its text form are a successful installation, everything else is not', () => {
  assert.equal(outcome('correct', rec('5.1', { status: '0' })), 'report');
  for (const status of [null, undefined, false, '', 1603, '1603']) assert.equal(outcome('correct', rec('5.1', { status })), 'silent', String(status));
  const { status, ...unfinished } = rec('5.1');
  assert.equal(outcome('correct', unfinished), 'silent');
  assert.equal(outcome('ignore-status', unfinished), 'report');
});

test('a computer is named once, and never in both sections', () => {
  const records = [rec(null), rec('5.1'), rec('4.0'), rec(null, { host: 'PC-901' }), rec('5.x', { host: 'PC-901' })];
  assert.deepEqual(sim.run('correct', records), { report: ['PC-900'], manual: ['PC-901'] });
});

test('records may carry other fields and are not changed; an unknown script is an error', () => {
  const record = Object.freeze(rec('5.1', { why: 'text' }));
  assert.deepEqual(sim.run('correct', [record]).report, ['PC-900']);
  assert.deepEqual(sim.run('correct', []), { report: [], manual: [] });
  assert.throws(() => sim.run('best', []), /unknown script: best/);
});
