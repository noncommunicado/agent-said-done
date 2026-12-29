'use strict';

// CHROME_TIMEOUT, in seconds, is how long the tools wait for one answer of Chrome. Slow machines raise it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const posix = { skip: process.platform === 'win32' && 'the stand-in for Chrome is a shell script' };

// Runs node with a browser that never answers.
function withSilentBrowser(args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-timeout-test-'));
  try {
    const browser = path.join(dir, 'browser');
    fs.writeFileSync(browser, '#!/bin/sh\nexec sleep 20\n', { mode: 0o755 });
    const started = Date.now();
    const run = spawnSync(process.execPath, args, {
      encoding: 'utf8', timeout: 15_000, env: { ...process.env, CHROME_PATH: browser, CHROME_TIMEOUT: '1' }
    });
    return { ...run, seconds: (Date.now() - started) / 1000 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('the layout audit gives up on a browser that does not answer', posix, () => {
  const run = withSilentBrowser([path.join(__dirname, '..', 'tools', 'layout_audit.mjs')]);
  assert.equal(run.status, 3, run.stderr);
  assert.match(run.stderr, /Chrome start: no answer in 1 s/);
});

test('the browser tests give up on a browser that does not answer', posix, () => {
  const helper = JSON.stringify(path.join(__dirname, 'helpers', 'chrome.js'));
  const run = withSilentBrowser(['-e', `require(${helper}).withChrome(() => true).catch(error => { console.error(error.message); process.exitCode = 3; });`]);
  assert.equal(run.status, 3, `after ${run.seconds} s: ${run.stderr}`);
  assert.match(run.stderr, /no answer in 1 s/);
});
