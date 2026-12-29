'use strict';

// Runs the real tool in headless Chrome. Without Chrome the browser tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');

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
  fade: 'p.faded',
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

test('the sheet of things has no violations, with a wide font too', t => {
  for (const [route, width] of [['#wide', '1280'], ['#narrow', '320,375']]) {
    for (const font of [[], ['--font', 'Verdana']]) {
      const run = audit(['--url', fixture('props.html'), '--routes', route, '--widths', width, ...font]);
      if (withoutChrome(t, run)) return;
      if (font.length && run.status === 3 && /font/i.test(run.stderr)) continue; // no such font on this machine
      assert.equal(run.status, 0, run.stdout + run.stderr);
    }
  }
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

test('another font is measured, an unknown one stops the audit', t => {
  const common = ['--url', fixture('layout-font.html'), '--widths', '375', '--themes', 'dark'];
  const own = audit(common);
  if (withoutChrome(t, own)) return;
  assert.equal(own.status, 0, own.stdout + own.stderr);
  // The first name is not installed anywhere, the second one is a font that every browser has.
  const wide = audit([...common, '--font', 'No Such Font, monospace']);
  assert.equal(wide.status, 1, wide.stderr);
  assert.deepEqual(wide.found.map(({ rule, selector }) => [rule, selector]), [['clipped', 'p.text'], ['clipped', 'p.code']]);
  const code = audit([...common, '--code-font', 'monospace']);
  assert.deepEqual(code.found.map(({ selector }) => selector), ['p.code']);
  const unknown = audit([...common, '--font', 'No Such Font']);
  assert.equal(unknown.status, 3);
  assert.match(unknown.stderr, /Chrome has no font "No Such Font"/);
});

test('the parts of an audit are the whole of it', t => {
  const common = ['--url', fixture('layout-cases.html'), '--routes', '#ok-table,#spills,#button-spills,#ok-stuck-bar', '--widths', '375', '--themes', 'dark'];
  const whole = audit(common);
  if (withoutChrome(t, whole)) return;
  const parts = ['1/3', '2/3', '3/3'].map(shard => audit([...common, '--shard', shard]));
  const views = ({ stderr }) => Number(stderr.match(/(\d+) views checked/)[1]);
  assert.equal(parts.reduce((sum, part) => sum + views(part), 0), views(whole));
  assert.deepEqual(parts.flatMap(({ found }) => found.map(({ route }) => route)).sort(), whole.found.map(({ route }) => route).sort());
  assert.ok(whole.found.length > 0);
  for (const shard of ['0/3', '4/3', '3', 'x/y']) assert.equal(audit([...common, '--shard', shard]).status, 3, shard);
});

test('a state that never opened and a course without steps stop the audit', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-audit-test-'));
  const script = (name, code) => {
    fs.writeFileSync(path.join(dir, name), code);
    return ['--inject', path.join(dir, name), '--widths', '1280', '--themes', 'dark'];
  };
  try {
    const state = optional => `Course.auditStates = [{ route: '#/finish', name: 'lost', optional: ${optional}, run() { return false; } }];`;
    const lost = audit([...script('lost.js', state(false)), '--routes', '#/finish']);
    if (withoutChrome(t, lost)) return;
    assert.equal(lost.status, 3);
    assert.match(lost.stderr, /never opened: #\/finish \[lost\]/);
    assert.equal(audit([...script('optional.js', state(true)), '--routes', '#/finish']).status, 0);

    const none = 'Course.chapters = [];';
    const early = audit(script('none.js', none));
    assert.equal(early.status, 0, early.stdout + early.stderr);
    assert.match(early.stderr, /warning: .*no steps/);
    const broken = audit(script('broken.js', `${none} document.head.append(Object.assign(document.createElement('script'), { type: 'text/plain', src: 'assets/js/content/chapters/ch01.js' }));`));
    assert.equal(broken.status, 3);
    assert.match(broken.stderr, /no steps/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Starts a long audit whose temporary files go to an own folder, and disturbs it once `ready` returns a value.
async function disturb(ready, act, args = () => []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-audit-test-'));
  try {
    const child = spawn(process.execPath, [tool, ...args(dir)], { env: { ...process.env, TMPDIR: dir }, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', data => { stderr += data; });
    const ended = new Promise(resolve => { child.once('close', resolve); });
    let value;
    while (child.exitCode === null && !(value = ready(dir))) await new Promise(resolve => { setTimeout(resolve, 5); });
    const started = Date.now();
    if (value) act(child, value);
    const status = await ended;
    return { status, stderr, seconds: (Date.now() - started) / 1000, left: fs.readdirSync(dir).filter(name => name.startsWith('layout-audit-')) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const posix = { skip: process.platform === 'win32' && 'signals work differently on Windows' };
const profile = dir => fs.readdirSync(dir).find(name => name.startsWith('layout-audit-'));

// The lock of the profile is a link that ends with the process id of Chrome.
function chromeId(dir) {
  try {
    return Number(fs.readlinkSync(path.join(dir, profile(dir), 'SingletonLock')).split('-').pop());
  } catch {
    return 0;
  }
}

test('a signal while Chrome starts leaves nothing behind', posix, async t => {
  for (const [signal, code] of [['SIGHUP', 129], ['SIGINT', 130], ['SIGTERM', 143]]) {
    const run = await disturb(profile, child => child.kill(signal));
    if (withoutChrome(t, run)) return;
    assert.deepEqual([run.status, run.left], [code, []], `${signal}: ${run.stderr}`);
  }
});

test('a crash of Chrome ends the audit at once', posix, async t => {
  // The first picture on the disk means that the audit is at work, on a slow machine too.
  const shots = dir => path.join(dir, 'shots');
  const atWork = dir => fs.existsSync(shots(dir)) && fs.readdirSync(shots(dir)).length > 0;
  const run = await disturb(dir => atWork(dir) && chromeId(dir), (child, id) => process.kill(id, 'SIGKILL'), dir => ['--shots', shots(dir)]);
  if (withoutChrome(t, run)) return;
  assert.deepEqual([run.status, run.left], [3, []], run.stderr);
  assert.match(run.stderr, /\d+ views, because Chrome stopped|Chrome closed the connection/);
  assert.ok(run.seconds < 10, `${run.seconds} s`);
});

// Chrome can start its updater, which keeps the error stream open for minutes after Chrome itself is gone.
test('a process left by Chrome does not hold the audit', posix, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-audit-test-'));
  try {
    const browser = path.join(dir, 'browser');
    fs.writeFileSync(browser, '#!/bin/sh\nsleep 8 >/dev/null &\nexit 1\n', { mode: 0o755 });
    const started = Date.now();
    const run = spawnSync(process.execPath, [tool], { env: { ...process.env, CHROME_PATH: browser }, stdio: 'ignore' });
    assert.equal(run.status, 3);
    assert.ok(Date.now() - started < 5000, `${Date.now() - started} ms`);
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

test('--text and a width with a height are what the page sees', t => {
  const args = ['--inject', fixture('text-size.js'), '--routes', loadCourse().stepHref('ch01', 'rule'), '--themes', 'dark'];
  const run = audit([...args, '--widths', '1366x640', '--text', '200']);
  if (withoutChrome(t, run)) return;
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const usual = audit([...args, '--widths', '1366x640']);
  assert.deepEqual([usual.status, usual.found.map(({ width, rule }) => `${width} ${rule}`)], [1, ['1366x640 console']]);
  for (const wrong of [['--text', 'big'], ['--text', '1000'], ['--widths', '1366x'], ['--widths', '100x640']]) assert.equal(audit([...args, ...wrong]).status, 3, wrong.join(' '));
});
