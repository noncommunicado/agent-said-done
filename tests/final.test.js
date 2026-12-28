'use strict';

// The task of chapter 11: the pasted output, the checklist, the hints.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadCourse } = require('./helpers/load.js');
const out = require('./fixtures/control-outputs.json');

const Course = loadCourse();
const { grading } = Course;
const chapter = Course.chapters.find(({ id }) => id === 'ch11');
const { task } = chapter.steps.find(step => step.task);
const [variant] = task.variants;
const [part] = variant.parts;
const ALL = part.checklist.map(({ id }) => id);
const submit = (output, checklist = ALL, before = {}) => grading.submit(before, variant, [{ output, checklist }]);
const textOf = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test('the credit needs both the right output and the whole checklist', () => {
  assert.equal(submit(out.solution).state.done, true);
  for (const id of ALL) assert.equal(submit(out.solution, ALL.filter(item => item !== id)).state.done, false, id);
  for (const name of ['substring', 'case', 'domain', 'blank']) assert.equal(submit(out[name]).state.done, false, name);
  assert.equal(submit('').state.done, false);
});

test('an unfinished checklist is not an error, and it is said what is left', () => {
  const { state, results: [result] } = submit(out.solution, ALL.slice(0, 4));
  assert.equal(state.attempts, 0);
  assert.deepEqual(result.left, ALL.slice(4));
});

test('only a wrong output is an error, a text that is no output is not', () => {
  assert.equal(submit(out.case).state.attempts, 1);
  assert.equal(submit(out.blank).state.attempts, 1);
  for (const text of ['PC-101', 'Cannot read x: No such file', 'Traceback (most recent call last):']) assert.equal(submit(text).state.attempts, 0, text);
});

test('pressing the button again without a change does nothing', () => {
  const first = submit(out.case).state;
  assert.deepEqual(submit(out.case, ALL, first).state, first);
});

test('a run without the list and a run on the training logs are recognised', () => {
  const lines = ({ report, manual }) => ['REPORT', ...report, 'CHECK MANUALLY', ...manual].join('\n');
  assert.equal(submit(lines(Course.controlWithoutList)).results[0].problem, 'without-list');
  const readme = fs.readFileSync(path.join(__dirname, '..', 'practice', 'README.md'), 'utf8');
  const training = readme.match(/^REPORT\n[\s\S]*?(?=\n```)/m)[0];
  assert.equal(submit(training).results[0].problem, 'training-logs');
  for (const name of Object.keys(out)) assert.equal(submit(out[name]).results[0].problem, null, name);
  // A script that compares names letter by letter leaves out one spelling only: the list works, though badly.
  const exact = { ...Course.controlWithoutList, report: Course.controlWithoutList.report.filter(host => host !== 'ADM-01') };
  const { state, results: [result] } = submit(lines(exact));
  assert.deepEqual([result.problem, state.attempts], [null, 1]);
});

test('a later message wins over an earlier wrong output, but not over the right one', () => {
  const failed = '\nPS C:\\practice> python find_software.py --input ../control-logs.jsonl\nCannot read ../control-logs.jsonl: No such file or directory';
  for (const text of ['REPORT\nPC-011\nPC-017\nCHECK MANUALLY\nPC-023', out.substring]) {
    const { state, results: [result] } = submit(text + failed);
    assert.deepEqual([result.problem, state.attempts], ['cannot-read', 0]);
  }
  assert.equal(submit(out.solution + failed).state.done, true);
});

test('hints are over when only ticks are left', () => {
  assert.equal(submit(out.solution, []).results[0].needsHints, false);
  assert.equal(submit(out.case, []).results[0].needsHints, true);
  assert.equal(submit('PC-101').results[0].needsHints, true);
});

test('a full stop after a link to a step stays on its line', () => {
  const { summary } = Course.tasks.view('final');
  const texts = [out.case, 'PC-101', 'REPORT', 'Cannot read x', 'Traceback (most recent call last)', 'unrecognized arguments', "can't open file", 'REPORT\nPC-1 5.1\nCHECK MANUALLY',
    'REPORT\nPC-011\nPC-017\nCHECK MANUALLY', ['REPORT', ...Course.controlWithoutList.report, 'CHECK MANUALLY', ...Course.controlWithoutList.manual].join('\n')]
    .map(text => summary(submit(text).results[0], part));
  for (const text of texts) assert.match(text, /<span class="keep"><a [^>]*>[^<]*<\/a>\.<\/span>/, text);
  for (const text of texts) assert.doesNotMatch(text, /<\/a>\.(?!<\/span>)/, text);
});

test('the way back to the agent removes the control file first', () => {
  const step = id => JSON.stringify(chapter.steps.find(item => item.id === id));
  assert.match(step('report'), /удалите файл и закройте окно с выводом/);
  assert.match(step('talk'), /удалите <code>control-logs\.jsonl<\/code>/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'practice', 'README.md'), 'utf8'), /удалите `control-logs\.jsonl`/);
});

test('the only variant stays open however many errors there are', () => {
  let state = {};
  for (let i = 0; i < 6; i += 1) state = submit(`${out.case}PC-${900 + i}`, ALL, state).state;
  assert.equal(state.attempts, 6);
  assert.equal(grading.isClosed(state.attempts, task.variants.length), false);
});

test('a damaged saved answer becomes a valid one', () => {
  for (const junk of [undefined, null, 1, 'x', [], { output: 5, checklist: 'all' }, { checklist: [1, null, 'nothing'] }]) {
    assert.deepEqual(grading.clean(part, junk), { output: '', checklist: [] }, JSON.stringify(junk));
  }
  assert.deepEqual(grading.clean(part, { output: 'REPORT', checklist: [ALL[1], 'x', ALL[0], ALL[0]] }), { output: 'REPORT', checklist: [ALL[0], ALL[1]] });
});

test('no text of the task names a computer of the answer', () => {
  const { report, manual } = Course.controlAnswer;
  const answers = Object.values(out).concat('PC-1', 'Cannot read x', 'Traceback (most recent call last)', 'REPORT', 'unrecognized arguments', "can't open file", 'not found')
    .flatMap(text => [submit(text), submit(text, [])]);
  const feedback = answers.map(({ results: [result] }) => JSON.stringify(Course.tasks.view('final').summary(result, part)));
  const all = JSON.stringify([chapter, feedback]);
  for (const name of [...report, ...manual].filter(host => host !== 'ADM-011')) assert.doesNotMatch(all, new RegExp(`${name}\\b`, 'i'), name);
});

test('three hints, one by one, and nothing of them earlier in the chapter', () => {
  assert.equal(task.hint.length, 3);
  assert.match(task.hint[0], /<svg[\s\S]*sheep/);
  const before = textOf(JSON.stringify([chapter.steps.map(({ task: own, ...step }) => [step, own && own.prompt]), chapter.takeaway]));
  assert.doesNotMatch(before, /ADM-0?11|№\s?11?\b|пуст\S+ строк|регистр|домен|runo\.example|похож\S* начал/i);
  assert.doesNotMatch(JSON.stringify(chapter.steps.map(({ scene }) => scene || null)), /sheep|овц/i);
});
