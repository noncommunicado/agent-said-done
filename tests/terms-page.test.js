'use strict';

// Opens terms and the search in headless Chrome with the layout audit. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');

const tool = path.join(__dirname, '..', 'tools', 'layout_audit.mjs');
const fixture = name => path.join(__dirname, 'fixtures', name);
const audit = (...args) => spawnSync(process.execPath, [tool, '--themes', 'dark', ...args], { encoding: 'utf8' });

test('the popover works on terms drawn later, and the glossary keeps its filter', t => {
  const run = audit('--inject', fixture('demo-chapter.js'), '--inject', fixture('terms-behaviour.js'), '--routes', '#/99/9', '--widths', '320,1280');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stderr, /^0 violations, 18 views checked/); // 1 page and 8 checks at 2 widths
});

test('the popover stays in the window at every corner; the search and the glossary have a clean layout', t => {
  const run = audit('--routes', `#/finish,${loadCourse().stepHref('ch01', 'rule')},#/glossary,#/glossary/test`, '--widths', '320,1280');
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
