'use strict';

// Opens the tasks of chapters 8 and 9 in headless Chrome with the layout audit. Without Chrome the test is skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const tool = path.join(__dirname, '..', 'tools', 'layout_audit.mjs');
const checks = path.join(__dirname, 'fixtures', 'kinds-behaviour.js');

test('a conversation opens where it was left, and the solutions can be compared line by line', t => {
  const run = spawnSync(process.execPath, [tool, '--inject', checks, '--routes', '#/8/8,#/9/8', '--widths', '375,1024,1280', '--themes', 'dark'], { encoding: 'utf8' });
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  // at every width: 2 pages, 2 variants with 8 states of dialog, 2 with 10 of verdict, 5 checks
  assert.match(run.stderr, /^0 violations, 129 views checked/);
});
