'use strict';

// What the design promises about the saved progress, typed addresses and pasted texts, in headless Chrome.
// Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { withChrome } = require('./helpers/chrome.js');
const { loadCourse } = require('./helpers/load.js');

const { chapters } = loadCourse();
const read = (...parts) => fs.readFileSync(path.join(__dirname, ...parts), 'utf8');
const scripts = [read('..', 'tools', 'audit_wait.js'), read('..', 'tools', 'audit_states.js'), read('fixtures', 'walk.js')];
const NO_CHROME = 'Google Chrome not found';
const KEY = 'agent-said-done:v1';
const taskOf = number => `#/${number}/${chapters[number - 1].steps.findIndex(step => step.task) + 1}`;
const until = (page, condition, what) => page.evaluate(`auditWait.until(() => ${condition}, ${JSON.stringify(what)}).then(() => true)`);
const has = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}) !== null`);
const text = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\s+/g, ' ').trim()`);
const press = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const stored = state => `localStorage.getItem('${KEY}') || localStorage.setItem('${KEY}', ${JSON.stringify(typeof state === 'string' ? state : JSON.stringify(state))});`;

const QUESTION = 'dialog:modal .dialog__body';
const MINE = { version: 1, agent: 'claude', theme: 'light', os: 'macos', prepared: ['tools'], last: { chapter: 'ch02', step: 3 }, chapters: { ch01: { done: true }, ch02: { step: 3 } } };

test('a file: a wrong one changes nothing, a good one replaces the progress only after a question; a reset keeps the settings', async t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'progress-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const file = (name, content) => { fs.writeFileSync(path.join(folder, name), content); return path.join(folder, name); };
  const wrong = file('wrong.json', '{"version":1,"chapters":{"ch03":{"done":"yes"}}}');
  const good = file('good.json', JSON.stringify({ version: 1, chapters: { ch03: { done: true }, ch04: { done: true } } }));
  const done = await withChrome(async open => {
    const page = await open('#/', { scripts, before: stored(MINE) });
    const saved = () => page.evaluate('walk.state()');
    const total = () => text(page, '.home__progress .split');

    await page.choose('[data-file]', wrong);
    await until(page, `document.querySelector('[data-message].message--bad')`, 'words about the wrong file');
    assert.match(await text(page, '[data-message]'), /Текущий прогресс не изменён/);
    assert.equal(await has(page, 'dialog[open]:not([data-drawer])'), false, 'no question about a wrong file');
    assert.deepEqual(await saved(), MINE);

    await page.choose('[data-file]', good);
    await until(page, `document.querySelector('${QUESTION}')`, 'the question');
    assert.match(await text(page, QUESTION), /В файле: 2 главы\. Сейчас: 1 глава/);
    await press(page, `${QUESTION} button[value=cancel]`);
    await until(page, `!document.querySelector('${QUESTION}')`, 'no question any more');
    assert.deepEqual(await saved(), MINE);
    assert.match(await total(), /^1 из/);

    await page.choose('[data-file]', good);
    await until(page, `document.querySelector('${QUESTION}')`, 'the question again');
    await press(page, `${QUESTION} button[value=confirm]`);
    await until(page, `document.querySelector('[data-message].message--ok')`, 'words about the loaded file');
    assert.match(await text(page, '[data-message]'), /Прогресс загружен\. Выполнено: 2 главы/);
    assert.deepEqual((await saved()).chapters, { ch03: { done: true }, ch04: { done: true } });
    assert.match(await total(), /^2 из/);

    return true;
  });
  if (!done) return t.skip(NO_CHROME);
  await withChrome(async open => {
    const other = await open('#/', { scripts, before: stored(MINE) });
    await press(other, '[data-reset]');
    await press(other, `${QUESTION} button[value=confirm]`);
    await until(other, `document.querySelector('[data-message]').textContent.startsWith('Прогресс удалён')`, 'words about the reset');
    const { began, ...state } = await other.evaluate('walk.state()');
    assert.ok(began > 0);
    assert.deepEqual(state, { ...MINE, last: null, chapters: {} });
    assert.deepEqual(await other.evaluate('[document.documentElement.dataset.theme, document.documentElement.dataset.agent]'), ['light', 'claude']);
  });
});

test('a credit does not come back after a reset in another tab', async t => {
  const done = await withChrome(async open => {
    const task = await open(taskOf(1), { scripts });
    await task.evaluate('walk.solve(1)');
    const home = await open('#/', { scripts });
    await press(home, '[data-reset]');
    await press(home, 'dialog:modal button[value=confirm]');
    await until(task, `walk.total().startsWith('0 из')`, 'the reset in the tab with the task');
    await press(task, '[data-actions] button'); // «Решить ещё раз»
    assert.match(await task.evaluate('walk.total()'), /^0 из/);
    assert.equal(await task.evaluate('walk.state().chapters.ch01.done'), false);
    await task.evaluate(`walk.fill(1); document.querySelector('.task button[type=submit]').click()`);
    assert.equal(await task.evaluate('walk.state().chapters.ch01.done'), true, 'a right answer earns it again');
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('damaged progress is set aside, and the home page says so', async t => {
  const done = await withChrome(async open => {
    const page = await open('#/', { scripts, before: stored('{"version":1,"chapters":') });
    assert.match(await text(page, '.home__progress'), /прогресс повреждён/);
    assert.equal(await page.evaluate(`localStorage.getItem('agent-said-done:broken')`), '{"version":1,"chapters":');
    const good = await open('#/', { scripts, before: `localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify({ ...MINE, theme: 'pink', agent: 7 }))})` });
    assert.doesNotMatch(await text(good, '.home__progress'), /повреждён/);
    assert.match(await text(good, '.home__progress'), /^1 из/);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('a browser that stores nothing: the course works and warns, otherwise there is no warning', async t => {
  const done = await withChrome(async open => {
    const notice = page => page.evaluate(`document.querySelector('[data-notice]').checkVisibility() ? document.querySelector('[data-notice]').textContent : ''`);
    assert.equal(await notice(await open(taskOf(1), { scripts })), '');
    for (const [name, before] of Object.entries({
      'no access': `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });`,
      'no room': `Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };`
    })) {
      const page = await open(taskOf(1), { scripts, before });
      assert.match(await notice(page), /Браузер не сохраняет прогресс/, name);
      await page.evaluate(`document.querySelector('.task input').click(); document.querySelector('.task button[type=submit]').click()`);
      assert.equal(await has(page, '.task .result'), true, `${name}: the task works`);
    }
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('a mistyped address is corrected without an extra entry in the history, so Back leads out', async t => {
  const done = await withChrome(async open => {
    const { length } = chapters[0].steps;
    for (const [typed, opened] of [['#/1/99', `#/1/${length}`], ['#/1/0', '#/1/1'], ['#/77/1', '#/'], ['#/nonsense', '#/']]) {
      const page = await open('#/links', { scripts });
      const before = await page.evaluate('history.length');
      await page.evaluate(`window.location.hash = ${JSON.stringify(typed)}`);
      await until(page, `window.location.hash === '${opened}'`, `${typed} to become ${opened}`);
      await page.evaluate('auditWait.frames()');
      assert.equal(await page.evaluate('history.length'), before + 1, typed);
      await page.evaluate('history.back()');
      await until(page, `window.location.hash === '#/links'`, `the way back from ${typed}`);
    }
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('chapter 11 never offers its solution', async t => {
  const done = await withChrome(async open => {
    const page = await open(taskOf(11), { scripts });
    for (let i = 0; i < 4; i += 1) {
      await page.evaluate(`walk.fill(11, ${i % 2}); document.querySelector('.task button[type=submit]').click()`);
      assert.equal(await has(page, '.task [data-solution], .task .review'), false, `after error ${i + 1}`);
    }
    assert.equal(await page.evaluate('walk.state().chapters.ch11.attempts'), 4);
    assert.doesNotMatch(await text(page, '.task'), /Показать разбор/);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('a pasted text and a query stay texts', async t => {
  const done = await withChrome(async open => {
    const evil = '</textarea><img src="x" onerror="window.isRun = true">';
    const page = await open(taskOf(11), { scripts });
    await page.evaluate(`(() => {
      const field = document.querySelector('.task textarea');
      field.value = ${JSON.stringify(evil)};
      field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    const kept = () => page.evaluate(`[document.querySelector('.task textarea').value, document.querySelectorAll('.task img').length, Boolean(window.isRun)]`);
    await page.reload();
    assert.deepEqual(await kept(), [evil, 0, false], 'the draft');
    await press(page, '.task button[type=submit]');
    assert.deepEqual(await kept(), [evil, 0, false], 'the answer');

    const words = await open('#/glossary', { scripts });
    await words.evaluate(`(() => {
      const field = document.querySelector('[data-filter]');
      field.value = '<img src=x onerror="isRun=1">';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    assert.match(await text(words, '.empty'), /<img src=x/);
    assert.equal(await has(words, '.empty img'), false);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
