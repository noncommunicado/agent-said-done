'use strict';

// Runs the real tool in headless Chrome. Without Chrome the browser tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const tool = path.join(__dirname, '..', 'tools', 'layout_audit.mjs');
const fixture = name => path.join(__dirname, 'fixtures', name);
const SAMPLES = {
  'h-scroll': 'div.wide',
  clipped: 'p.cut',
  outside: 'div.escapes',
  overlap: 'p.raised',
  'svg-text': 'section#svg-text > svg > text',
  'small-text': 'section#small-text > svg > text',
  'row-height': 'div.card.tall',
  target: 'button.low',
  console: 'layout-bad.html'
};

function audit(args, env = {}) {
  const run = spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  const found = run.stdout.split('\n').filter(Boolean).map(line => {
    const [route, width, theme, rule, selector, detail] = line.split(' | ');
    return { route, width, theme, rule, selector, detail };
  });
  return { ...run, found };
}

function withoutChrome(t, run) {
  if (run.status === 2) t.skip(run.stderr.trim());
  return run.status === 2;
}

test('every rule finds its sample, and only it', t => {
  const run = audit(['--url', fixture('layout-bad.html'), '--widths', '375', '--themes', 'dark']);
  if (withoutChrome(t, run)) return;
  assert.equal(run.status, 1, run.stderr);
  assert.equal(run.found.length, Object.keys(SAMPLES).length, run.stdout);
  assert.deepEqual(Object.fromEntries(run.found.map(item => [item.rule, item.selector])), SAMPLES);
  for (const { width, theme, detail } of run.found) assert.ok(width === '375' && theme === 'dark' && detail);
});

test('hard cases are found and normal layouts stay silent', t => {
  const html = fs.readFileSync(fixture('layout-cases.html'), 'utf8');
  const cases = [...html.matchAll(/<template id="([^"]+)" data-expect="([^"]*)"/g)];
  const expected = Object.fromEntries(cases.map(([, id, rules]) => [`#${id}`, rules]));
  expected['#with-state [collision]'] = 'overlap';

  const run = audit(['--url', fixture('layout-cases.html'), '--routes', cases.map(([, id]) => `#${id}`).join(','), '--widths', '375', '--themes', 'light']);
  if (withoutChrome(t, run)) return;
  const actual = Object.fromEntries(Object.keys(expected).map(route => [route, '']));
  for (const { route, rule } of run.found) {
    const rules = new Set((actual[route] || '').split(' ').filter(Boolean));
    actual[route] = [...rules.add(rule)].sort().join(' ');
  }
  assert.deepEqual(actual, expected, run.stdout + run.stderr);
  assert.equal(run.status, 1);
});

test('a page without violations gives 0, a wrong address and a wrong state do not', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-audit-test-'));
  try {
    const state = path.join(dir, 'state.json');
    fs.writeFileSync(state, '{"version": 99}');
    const common = ['--widths', '1280', '--themes', 'dark'];
    const clean = audit([...common, '--routes', '#/finish', '--shots', dir]);
    if (withoutChrome(t, clean)) return;
    assert.equal(clean.status, 0, clean.stdout + clean.stderr);
    assert.ok(fs.statSync(path.join(dir, 'finish-1280-dark.png')).size > 1000);
    assert.equal(audit([...common, '--routes', '#/99/1']).status, 3);
    assert.equal(audit([...common, '--routes', '#/finish', '--state', state]).status, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a missing Chrome gives 2 and an unknown option gives 3', () => {
  const missing = audit([], { CHROME_PATH: path.join(__dirname, 'no-such-browser') });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /Chrome/);
  assert.equal(audit(['--width', '375']).status, 3);
});
