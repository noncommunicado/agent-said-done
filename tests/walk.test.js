'use strict';

// The whole course in headless Chrome, from file:// and with a clean profile: a careful reader gets to 11 of 11
// and keeps it, a careless one gets nothing. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { withChrome } = require('./helpers/chrome.js');
const { loadCourse } = require('./helpers/load.js');

const { chapters, finish } = loadCourse();
const read = (...parts) => fs.readFileSync(path.join(__dirname, ...parts), 'utf8');
const scripts = [read('..', 'tools', 'audit_wait.js'), read('..', 'tools', 'audit_states.js'), read('fixtures', 'walk.js')];
const NO_CHROME = 'Google Chrome not found';
const TOTAL = chapters.length;
const until = (page, condition, what) => page.evaluate(`auditWait.until(() => ${condition}, ${JSON.stringify(what)}).then(() => true)`);
const text = (page, selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\s+/g, ' ').trim()`);

async function reset(page) {
  await page.evaluate(`document.querySelector('[data-reset]').click(); document.querySelector('dialog button[value=confirm]').click()`);
  await until(page, `document.querySelector('[data-message]').textContent.startsWith('Прогресс удалён')`, 'words about the reset');
}

test('a careful reader: every chapter, the results, a saved file and two tabs', async t => {
  const done = await withChrome(async (open, downloads) => {
    const page = await open('#/', { scripts });
    assert.equal(await text(page, '.home__intro .button--primary'), 'Начать');
    await page.evaluate(`walk.press('.home__intro .button--primary')`);

    const passed = ['#/1/1'];
    for (const { number } of chapters) {
      passed.push(...await page.evaluate('walk.read()'));
      // The page is loaded again in the middle of the answer.
      const draft = await page.evaluate(`walk.begin(${number})`);
      await page.reload();
      assert.equal(await page.evaluate(`walk.draft(${number})`), draft, `the draft of chapter ${number}`);
      assert.deepEqual(await page.evaluate(`walk.solve(${number})`), { done: true, attempts: 0 }, `chapter ${number}`);
      assert.match(await page.evaluate('walk.total()'), new RegExp(`^${number} из ${TOTAL} глав`));
    }
    passed.push(...await page.evaluate('walk.read()'));
    const steps = chapters.flatMap(({ number, steps: list }) => list.map((step, index) => `#/${number}/${index + 1}`));
    assert.deepEqual(passed, [...steps, '#/finish'], 'every step once, in order');

    assert.match(await text(page, '.finish'), /Вы справились с обеими задачами/);
    assert.equal(await page.evaluate(`document.querySelectorAll('.finish ul:not(.finish__links) > .finish__skill').length`), finish.SKILLS.length);
    assert.equal(await page.evaluate(`document.querySelector('#finish-left')`), null);

    // Saved to a file, reset, loaded again.
    await page.evaluate(`auditWait.go('#/')`);
    assert.equal(await text(page, '.home__intro .button--primary'), 'К итогам курса');
    const before = await page.evaluate('walk.state()');
    await page.evaluate(`document.querySelector('[data-save]').click()`);
    let file;
    for (const end = Date.now() + 10_000; !file; await new Promise(resolve => { setTimeout(resolve, 20); })) {
      assert.ok(Date.now() < end, 'a downloaded file');
      file = fs.existsSync(downloads) && fs.readdirSync(downloads).find(name => name.endsWith('.json'));
    }
    await reset(page);
    assert.match(await text(page, '.home__progress'), new RegExp(`^0 из ${TOTAL}`));
    await page.choose('[data-file]', path.join(downloads, file));
    await until(page, `document.querySelector('[data-message]').textContent.startsWith('Прогресс загружен')`, 'words about the loaded file');
    assert.match(await text(page, '.home__progress'), new RegExp(`^${TOTAL} из ${TOTAL}`));
    assert.deepEqual(await page.evaluate('walk.state().chapters'), before.chapters);

    // Two tabs: the credit of one reaches the other, and an answer that is not sent stays.
    await reset(page);
    const taskOf = number => `#/${number}/${chapters[number - 1].steps.findIndex(step => step.task) + 1}`;
    const first = await open(taskOf(1), { scripts });
    const second = await open(taskOf(2), { scripts });
    // Every tab has its own copy of the storage. The first one changes it only after the news about the second one has come.
    await until(first, `'${chapters[1].id}' in walk.state().chapters`, 'the first tab to know the chapter of the second one');
    const draft = await first.evaluate('walk.begin(1)');
    await second.evaluate('walk.solve(2)');
    await until(first, `walk.total().startsWith('1 из')`, 'the credit of the other tab');
    assert.equal(await first.evaluate('walk.draft(1)'), draft);
    await first.evaluate('walk.solve(1)');
    await until(second, `walk.total().startsWith('2 из')`, 'both credits');
    assert.deepEqual(await second.evaluate('Object.values(walk.state().chapters).filter(({ done }) => done).length'), 2);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('a careless reader who follows the feedback without thinking gets no credit in any variant', async t => {
  const done = await withChrome(async open => {
    const page = await open('#/', { scripts });
    for (const { number, steps } of chapters) {
      const { variants } = steps.find(step => step.task).task;
      for (const variant of variants.keys()) {
        for (const manner of ['nothing', 'everything', 'first', 'last']) {
          const result = await page.evaluate(`walk.careless(${number}, ${variant}, '${manner}')`);
          const where = `chapter ${number}, variant ${variant + 1}, ${manner}: ${JSON.stringify(result)}`;
          assert.equal(result.done, false, where);
          if (manner === 'nothing') assert.deepEqual([result.attempts, result.asksForMore], [0, true], where);
          else if (variants.length > 1) assert.ok(result.isClosed && result.attempts === 3, where);
          else assert.ok(result.attempts === 1 || result.sent === 1, where);
        }
      }
    }
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
