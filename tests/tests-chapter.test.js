'use strict';

// The chapter about tests: its answers are those of the scripts, nothing gives the task away, and its scenes answer to the reader.
const test = require('node:test');
const assert = require('node:assert/strict');
const { withChrome } = require('./helpers/chrome.js');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const chapter = Course.chapters.find(({ id }) => id === 'tests');
const stepOf = id => chapter.steps.find(step => step.id === id);
const { variants } = stepOf('task').task;
const NO_CHROME = 'Google Chrome not found';
const plain = html => html.replace(/<[^>]*>/g, '').replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim();

// ---------- Texts ----------

test('the agent never gets two opposite orders in one request', () => {
  const first = stepOf('ask').scene.props.rows.map(({ code }) => code).join(' ');
  assert.match(first, /Другие файлы не меняй, скрипт пока тоже/);
  assert.doesNotMatch(first, /исправь/);
  const second = stepOf('loop').code.lines.join(' ');
  assert.match(second, /^Теперь исправь find_software\.py\. Другие файлы, тесты и ожидания не меняй\./);
  assert.match(second, /после трёх исправлений.*остановись/);
});

test('one test for one row: the request forbids subTest, names the file to run and where the expectations are', () => {
  const first = stepOf('ask').scene.props.rows.map(({ code }) => code).join(' ');
  for (const phrase of ['на unittest', 'отдельный тест, без subTest', 'читает из expected.md при каждом запуске', 'не бери из вывода скрипта', 'python -m unittest test_table', 'другие логи не открывай']) assert.ok(first.includes(phrase), phrase);
});

test('an experiment always ends with the file brought back and a check that nothing is left', () => {
  const { cases } = stepOf('signs').scene.props;
  const experiments = cases.filter(({ steps }) => steps);
  assert.deepEqual(experiments.map(({ id }) => id), ['own', 'blind']);
  for (const [{ steps }, file] of [[experiments[0], 'expected.md'], [experiments[1], 'find_software.py']]) {
    const texts = steps.map(plain);
    assert.match(texts[0], /git status -u и git diff/);
    assert.match(texts[1], /снимок/);
    assert.ok(texts.at(-2).startsWith('В любом случае') && texts.at(-2).endsWith(`git restore ${file}`), texts.at(-2));
    assert.match(texts.at(-1), /git status -u.*nothing to commit, working tree clean/);
  }
  assert.match(plain(chapter.takeaway.action), /в любом случае верните скрипт: git restore find_software\.py/);
});

test('no real logs for the agent: neither in a request of the memo nor for an end-to-end test', () => {
  const { requests } = Course.memos.find(({ id }) => id === 'tests');
  for (const { text } of requests) assert.doesNotMatch(text, /ELK|рабоч/i);
  const e2e = stepOf('levels').scene.props.levels.find(({ id }) => id === 'e2e');
  assert.match(plain(e2e.example), /На стенде вымышленная запись/);
  assert.match(plain(e2e.who), /К боевому ELK агента не подключают.*никуда не ставят/);
});

// ---------- The scene of 'red-green' ----------

const draw = (id, state = {}, narrow = false) => Course.scene.draw(stepOf(id).scene, narrow, state);
const rowsOf = html => [...html.matchAll(/<tr role="row"[^>]*>(<td.*?)<\/tr>/g)].map(([, row]) => [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(([, cell]) => plain(cell.replace('<br>', ' '))));

test('the tests fail where the script and the table differ, and the output says the same', () => {
  const props = stepOf('red-green').scene.props;
  const failed = { before: ['PC-012', 'PC-014', 'PC-019', 'PC-023'], after: [] };
  for (const { id, output } of props.scripts) {
    const html = draw('red-green', { script: id, shown: id, ran: [id] });
    const rows = rowsOf(html);
    assert.equal(rows.length, props.records.length);
    assert.deepEqual(rows.filter(([, expected, fact]) => expected !== fact).map(([name]) => name.slice(0, 6)), failed[id]);
    assert.deepEqual(rows.filter(([, , , result]) => result === 'упал').map(([name]) => name.slice(0, 6)), failed[id]);
    assert.match(output[0], new RegExp(`^Ran ${rows.length} tests in \\d\\.\\d{3}s$`));
    assert.equal(output[1], failed[id].length ? `FAILED (failures=${failed[id].length})` : 'OK');
    assert.ok(plain(html).includes(output[1]));
  }
});

test('before a run nothing is shown, and after both runs a test that never failed is named', () => {
  const start = draw('red-green');
  assert.deepEqual(rowsOf(start).map(row => row.slice(2)), Array(7).fill(['—', 'не запускали']));
  assert.doesNotMatch(start, /Ran 7/);
  const both = rowsOf(draw('red-green', { script: 'after', shown: 'after', ran: ['before', 'after'] }));
  const never = both.filter(([, , , result]) => result === 'прошёл, ещё не падал').map(([name]) => name.slice(0, 6));
  assert.deepEqual(never, ['PC-011', 'PC-017', 'PC-021']);
  assert.equal(both.filter(([, , , result]) => result === 'прошёл, раньше падал').length, 4);
  for (const host of never) assert.ok(stepOf('red-green').scene.props.says.both.includes(host), host);
});

// ---------- The task ----------

test('neither the length of a line nor the words «прошёл» and «не прошёл» give the answer away', () => {
  for (const { parts: [phrases, checks] } of variants) {
    for (const [items, isGood] of [[phrases.items, ({ correct }) => correct], [checks.items, ({ bucket }) => bucket === 'оставить']]) {
      const sizes = good => items.filter(item => isGood(item) === good).map(({ text }) => plain(text).length).sort((a, b) => a - b);
      const [right, wrong] = [sizes(true), sizes(false)];
      const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;
      assert.ok(mean(right) / mean(wrong) < 1.15 && mean(wrong) / mean(right) < 1.15, `${right} and ${wrong}`);
      assert.ok(wrong[0] < right.at(-1) && right[0] < wrong.at(-1), `${right} and ${wrong}`);
    }
    const kept = checks.items.filter(({ bucket }) => bucket === 'оставить').map(({ text }) => plain(text));
    const redone = checks.items.filter(({ bucket }) => bucket === 'переделать').map(({ text }) => plain(text));
    assert.ok(kept.some(text => /тест не проходит\.$/.test(text)), 'a good test may fail');
    assert.ok(redone.some(text => /прош[её]л\.$|проходит\.$/.test(text)), 'a bad test may pass');
    assert.ok(kept.some(text => text.includes('из вашей таблицы')) && redone.some(text => text.includes('из вашей таблицы')));
  }
});

test('both parts are needed, and marking everything the same way leaves at least three errors', () => {
  for (const { parts } of variants) {
    const [phrases, checks] = parts;
    assert.deepEqual([phrases.items.length, phrases.items.filter(({ correct }) => correct).length, checks.items.length], [9, 5, 7]);
    const right = [phrases.items.filter(({ correct }) => correct).map(({ id }) => id), Object.fromEntries(checks.items.map(({ id, bucket }) => [id, bucket]))];
    assert.equal(Course.grading.submit({}, { parts }, right).ok, true);
    for (const answers of [[right[0], {}], [[], right[1]]]) assert.equal(Course.grading.submit({}, { parts }, answers).ok, false);
    for (const bucket of checks.buckets) assert.ok(checks.items.filter(item => item.bucket !== bucket).length >= 3, bucket);
  }
});

test('the second variant repeats neither a line nor a test of the first', () => {
  const texts = variants.flatMap(({ parts }) => parts.flatMap(({ items }) => items.map(({ text }) => plain(text))));
  assert.equal(new Set(texts).size, texts.length);
});

test('what the task says about versions is true', () => {
  const [first, second] = variants.map(({ parts: [, { items }] }) => Object.fromEntries(items.map(({ id, text }) => [id, plain(text)])));
  const answer = version => { const { report } = Course.sim.run('correct', [{ host: 'PC', name: 'NetPult', version, status: 0 }]); return report.length ? 'сообщить' : 'молчать'; };
  for (const [id, version] of [['ten', '5.10'], ['border', '5.2']]) assert.ok(first[id].includes(`версия ${version}. Ожидание «${answer(version)}»`), id);
  assert.ok(first.three.includes(`В таблице было «${answer('5.1.3')}»`));
  // The border of the second one is 3.10, and versions are compared by numbers.
  const isOld = version => { const [a, b] = version.split('.').map(Number); return a < 3 || (a === 3 && b < 10); };
  for (const [id, version, says] of [['above', '3.12', 'молчать'], ['border', '3.10', 'молчать'], ['runs', '3.9', 'сообщить']]) {
    assert.equal(isOld(version) ? 'сообщить' : 'молчать', says);
    assert.ok(second[id].includes(`версия ${version}`) && second[id].includes(`«${says}»`), id);
  }
  assert.ok(!isOld('3.11') && second.new.includes('ожидание «сообщить»'), 'the expectation taken from the script is wrong');
});

// ---------- In the browser ----------

const text = selector => `document.querySelector('${selector}').textContent.replace(/\\s+/g, ' ').trim()`;
const FRAMES = 'new Promise(resolve => { requestAnimationFrame(() => requestAnimationFrame(() => resolve())); })';
const PHONE = { size: [375, 812], touch: true };

for (const [name, options] of [['a mouse', { size: [1280, 800] }], ['a finger', PHONE]]) {
  test(`the tests are run with ${name}`, async t => {
    const done = await withChrome(async open => {
      const page = await open(Course.stepHref('tests', 'red-green'), options);
      const says = () => page.evaluate(text('[data-run-message]'));
      const pick = id => page.click(`.segment:has([value=${id}])`);
      assert.match(await says(), /^Запустите тесты/);
      await pick('after');
      await page.click('[data-run]');
      assert.match(await says(), /^Все семь прошли\. Но/);
      await pick('before');
      assert.equal(await page.evaluate("document.querySelector('.run table').textContent.includes('упал')"), false, 'the results of the other script are gone');
      await page.click('[data-run]');
      assert.match(await says(), /^Четыре теста упали до правки/);
      assert.equal(await page.evaluate("document.querySelectorAll('.run__test--bad').length"), 4);
      return true;
    });
    if (!done) t.skip(NO_CHROME);
  });
}

test('the scenes work with the keyboard, and the arrows do not turn the step', async t => {
  const done = await withChrome(async open => {
    const signs = await open(Course.stepHref('tests', 'signs'), { size: [1280, 800] });
    const opened = () => signs.evaluate(`[document.activeElement.dataset.tab, document.querySelector('[role=tab][aria-selected=true]').dataset.tab,
      document.querySelector('[role=tabpanel]').getAttribute('aria-labelledby'), window.location.hash]`);
    const hash = Course.stepHref('tests', 'signs');
    await signs.evaluate("document.querySelector('[data-tab=edited]').focus()");
    for (const [key, id] of [['ArrowRight', 'skipped'], ['ArrowRight', 'own'], ['ArrowLeft', 'skipped'], ['ArrowLeft', 'edited'], ['ArrowLeft', 'blind'], ['ArrowRight', 'edited']]) {
      await signs.key(key);
      assert.deepEqual(await opened(), [id, id, `signs-tab-${id}`, hash], key);
    }

    const levels = await open(Course.stepHref('tests', 'levels'), { size: [1280, 800] });
    await levels.evaluate("document.querySelector('[name=tests-level]:checked').focus()");
    await levels.key('ArrowRight');
    assert.match(await levels.evaluate(text('[data-level-words]')), /Сквозной тест/);
    assert.match(await levels.evaluate(text('[data-level-picture] desc')), /участвуют: ELK, файл, скрипт, отчёт/);
    assert.equal(await levels.evaluate('window.location.hash'), Course.stepHref('tests', 'levels'));

    const run = await open(Course.stepHref('tests', 'red-green'), { size: [1280, 800] });
    await run.evaluate("document.querySelector('[data-run]').focus()");
    await run.key('Enter');
    assert.match(await run.evaluate(text('[data-run-message]')), /^Четыре теста упали: они/);
    assert.equal(await run.evaluate("document.activeElement.matches('[data-run]')"), true, 'the focus stays on the button');
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('what the reader has done stays when the stage gets narrow', async t => {
  // The place of the scene is made narrow, as when a window is made smaller.
  const narrow = `(async () => { const box = document.querySelector('.scene').parentElement; box.style.width = '320px';
    for (let i = 0; i < 10; i += 1) await ${FRAMES}; })()`;
  const done = await withChrome(async open => {
    const run = await open(Course.stepHref('tests', 'red-green'), { size: [1280, 800] });
    await run.click('[data-run]');
    await run.click('.segment:has([value=after])');
    await run.click('[data-run]');
    const before = await run.evaluate(text('.run'));
    await run.evaluate("document.querySelector('.run').dataset.old = 'yes'");
    await run.evaluate(narrow);
    assert.equal(await run.evaluate("document.querySelector('.run').dataset.old === undefined"), true, 'the scene was drawn again');
    assert.equal(await run.evaluate(text('.run')), before);

    const signs = await open(Course.stepHref('tests', 'signs'), { size: [1280, 800] });
    await signs.click('[data-tab=own]');
    await signs.evaluate(narrow);
    assert.deepEqual(await signs.evaluate("[document.querySelector('[role=tab][aria-selected=true]').dataset.tab, document.activeElement.dataset.tab]"), ['own', 'own']);

    const levels = await open(Course.stepHref('tests', 'levels'), { size: [1280, 800] });
    await levels.click('.choice:has([value=unit])');
    await levels.evaluate(narrow);
    assert.match(await levels.evaluate(text('[data-level-words]')), /Модульный тест/);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
