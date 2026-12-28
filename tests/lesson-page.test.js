'use strict';

// Opens the demo chapter in headless Chrome with the layout audit. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const tool = path.join(__dirname, '..', 'tools', 'layout_audit.mjs');
const fixture = name => path.join(__dirname, 'fixtures', name);

function audit(...args) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
}

test('the task, the scene and the keys behave as described', t => {
  const run = audit('--inject', fixture('demo-chapter.js'), '--inject', fixture('demo-behaviour.js'), '--routes', '#/99/8', '--widths', '1280', '--themes', 'dark');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  // 1 page, 3 variants with 7 states each, 17 checks
  assert.match(run.stderr, /^0 violations, 39 views checked/);
});

test('fades appear only where there is more, on a phone and on a desktop', t => {
  const run = audit('--inject', fixture('demo-chapter.js'), '--inject', fixture('demo-behaviour.js'), '--routes', '#/99/1', '--widths', '320,375,1280', '--themes', 'dark');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stderr, /^0 violations, 6 views checked/);
});

test('the current chapter stays clear of the fades in the tree and in the drawer', t => {
  const run = audit('--inject', fixture('demo-chapter.js'), '--inject', fixture('demo-course.js'), '--routes', '#/99/1', '--widths', '320,1280', '--themes', 'dark');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stderr, /^0 violations, 4 views checked/);
});

test('the demo chapter has a clean layout on a phone and on a desktop', t => {
  const steps = Array.from({ length: 9 }, (_, i) => `#/99/${i + 1}`).join(',');
  const run = audit('--inject', fixture('demo-chapter.js'), '--routes', steps, '--widths', '320,1024', '--themes', 'light');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
});

test('a script that cannot be injected stops the audit', t => {
  const common = ['--routes', '#/', '--widths', '1280', '--themes', 'dark'];
  const run = audit(...common, '--inject', fixture('demo-behaviour.js'), '--url', fixture('layout-bad.html'));
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 3, 'a page without app.js');
  assert.equal(audit(...common, '--inject', fixture('no-such-file.js')).status, 3, 'a missing file');
  assert.equal(audit(...common, '--inject', fixture('layout-bad.html')).status, 3, 'not a script');
});
