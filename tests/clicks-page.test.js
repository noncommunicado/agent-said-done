'use strict';

// Double clicks and fast taps with a real mouse and a real finger, in headless Chrome. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { withChrome } = require('./helpers/chrome.js');
const { loadCourse, taskHref } = require('./helpers/load.js');

const Course = loadCourse();
const { chapters } = Course;
const read = (...parts) => fs.readFileSync(path.join(__dirname, ...parts), 'utf8');
const scripts = [read('..', 'tools', 'audit_wait.js'), read('..', 'tools', 'audit_states.js'), read('fixtures', 'walk.js')];
const NO_CHROME = 'Google Chrome not found';
const DESKTOP = { size: [1280, 800], scripts };
const PHONE = { size: [375, 812], touch: true, scripts };
const SEND = '.task button[type=submit]';
const MAIN = '[data-actions] button';

const has = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}) !== null`);
const count = (page, selector) => page.evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const label = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent.trim()`);
const attempts = (page, id) => page.evaluate(`walk.state().chapters.${id}.attempts || 0`);

test('the second click is a repeat only soon and near', () => {
  const { isRepeated } = Course.once;
  const click = (timeStamp, detail = 1, clientX = 0) => ({ timeStamp, detail, clientX, clientY: 0 });
  const first = { time: 0, x: 0, y: 0 };
  assert.deepEqual([click(100, 2), click(900, 2), click(300), click(300, 1, 30)].map(event => isRepeated(event, first)), [true, true, true, true]);
  assert.deepEqual([click(1100, 2), click(600), click(300, 1, 100)].map(event => isRepeated(event, first)), [false, false, false]);
});

for (const [name, options] of [['a double click', DESKTOP], ['a fast double tap', PHONE]]) {
  test(`${name} on «Проверить» leaves the result on the screen in every chapter`, async t => {
    const done = await withChrome(async open => {
      for (const { id } of chapters) {
        const page = await open(taskHref(id), options);
        await page.evaluate(`walk.fill('${id}')`);
        await page.click(SEND, { times: 2 });
        assert.equal(await has(page, '.result--ok'), true, `${id}: the words about the credit`);
        assert.equal(await label(page, MAIN), 'Решить ещё раз', id);
        assert.equal(await page.evaluate('window.location.hash'), taskHref(id));
        await page.click(MAIN); // one deliberate click later on works
        assert.equal(await has(page, SEND), true, `${id}: the task again`);
      }
      return true;
    });
    if (!done) t.skip(NO_CHROME);
  });

  test(`${name} on the way to the solution, in a conversation and on a record does one thing`, async t => {
    const done = await withChrome(async open => {
      const page = await open(taskHref('ch01'), options);
      for (const wrong of [0, 1, 0]) {
        await page.evaluate(`walk.fill('ch01', ${wrong})`);
        await page.click(SEND, { times: 2 });
      }
      assert.equal(await attempts(page, 'ch01'), 3);
      assert.equal(await has(page, '.review'), false, 'the solution is not opened yet');
      await page.click(`${MAIN}[data-solution]`, { times: 2 });
      assert.equal(await has(page, '.review'), true, 'the solution stays open');
      await page.click(MAIN, { times: 2 });
      assert.equal(await has(page, SEND), true, 'the next variant');

      const talk = await open(taskHref('ch08'), options);
      for (const place of [1, 2, 3]) {
        await talk.click(`.talk__options li:nth-child(${place}) [data-option]`, { times: 2 });
        assert.equal(await count(talk, '[data-choice]'), place, `one answer for click ${place}`);
      }

      const records = await open(taskHref('ch07'), options);
      await records.click('[data-key=add]');
      await records.click('[data-key=add]');
      await records.click('[data-key=add]');
      assert.equal(await count(records, '[data-record]'), 4);
      await records.click('[data-remove="1"]', { times: 2 });
      assert.equal(await count(records, '[data-record]'), 3, 'one record is removed');
      await records.click('[data-remove="1"]', { times: 2, pause: 1200 });
      assert.equal(await count(records, '[data-record]'), 1, 'two slow clicks remove two records');
      return true;
    });
    if (!done) t.skip(NO_CHROME);
  });
}

test('deliberate fast clicks and the keyboard are not held up', async t => {
  const done = await withChrome(async open => {
    const page = await open(taskHref('ch07'), DESKTOP);
    for (let i = 0; i < 3; i += 1) await page.click('[data-key=add]'); // from here on the button stays in its place
    await page.click('[data-key=add]', { times: 2 });
    assert.equal(await count(page, '[data-record]'), 6, 'two records are added');

    const steps = await open(Course.stepHref('ch01', 'rule'), DESKTOP);
    for (const step of ['done', 'flock', 'proof']) {
      await steps.click('[data-next]', { after: 200 });
      await steps.evaluate(`auditWait.until(() => window.location.hash === '${Course.stepHref('ch01', step)}', 'step ${step}')`);
    }

    // The keys come one after another without any pause.
    const keys = await open(taskHref('ch01'), DESKTOP);
    await keys.evaluate(`walk.fill('ch01')`);
    for (const selector of [SEND, MAIN]) {
      await keys.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
      await keys.key('Enter');
    }
    assert.equal(await has(keys, SEND), true, 'solved and begun again');
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('Enter on a mark or in a list does not send the answer, on the button it does', async t => {
  const done = await withChrome(async open => {
    for (const [id, field] of [['ch01', '.task [type=checkbox]'], ['ch02', '.task [type=radio]'], ['ch07', '.task select'], ['ch11', '.task [type=checkbox]']]) {
      const page = await open(taskHref(id), DESKTOP);
      await page.evaluate(`walk.fill('${id}'); document.querySelector(${JSON.stringify(field)}).focus()`);
      await page.key('Enter');
      assert.equal(await has(page, '.result'), false, id);
      await page.evaluate(`document.querySelector(${JSON.stringify(SEND)}).focus()`);
      await page.key('Enter');
      assert.equal(await has(page, '.result--ok'), true, id);
    }
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
