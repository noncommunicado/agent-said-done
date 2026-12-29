'use strict';

// Searching in the invented logs: core/search.js, the scene and the task «search». The expected numbers are those of the method.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer, carelessAnswers } = require('./helpers/answers.js');
const { withChrome } = require('./helpers/chrome.js');

const Course = loadCourse();
require('./fixtures/search-data.js');
require('./fixtures/search-chapter.js');

const { search, searchData: { utc, NIGHT, now, PARTS, SCENES } } = Course;
const { check, clean, submit } = Course.grading;
const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');

const eq = (field, value) => ({ field, value });
const not = (field, value) => ({ field, value, not: true });
const ids = records => records.map(({ id }) => id);
// 'r10, r12-r14' -> the ids
const list = text => text.split(', ').filter(Boolean).flatMap(part => {
  const [from, to = from] = part.split('-');
  return Array.from({ length: Number(to.slice(1)) - Number(from.slice(1)) + 1 }, (_, i) => `${from[0]}${String(Number(from.slice(1)) + i).padStart(2, '0')}`);
});

const [HOST, BACKUP, LOGIN] = [eq('host.name', 'SRV-02'), not('user.name', 'svc-backup'), eq('event.code', '4624')];

// ---------- Searching ----------

for (const [step, period, conditions, expected, kql] of [
  ['5.4', '15m', [HOST], '', 'host.name: "SRV-02"'],
  ['5.4', 'night', [HOST], 'r10, r12-r19', 'host.name: "SRV-02"'],
  ['5.4', '24h', [HOST], 'r09, r10, r12-r19, r22', 'host.name: "SRV-02"'],
  ['5.4', '7d', [HOST], 'r00, r09, r10, r12-r19, r22', 'host.name: "SRV-02"'],
  ['5.5', '7d', [eq('package.name', 'NetPult')], 'r05-r07, r18', 'package.name: "NetPult"'],
  ['5.5', '7d', [eq('package.name', 'netpult')], '', 'package.name: "netpult"'],
  ['5.5', '7d', [eq('package.name', 'NetPult*')], 'r05-r08, r18', 'package.name: NetPult*'],
  ['5.5', '7d', [HOST, eq('event.code', '1033')], 'r18', 'host.name: "SRV-02" and event.code: "1033"'],
  ['5.6', 'night', [], 'r10-r20', ''],
  ['5.6', 'night', [HOST], 'r10, r12-r19', 'host.name: "SRV-02"'],
  ['5.6', 'night', [HOST, BACKUP], 'r12-r19', 'host.name: "SRV-02" and not user.name: "svc-backup"'],
  ['5.6', 'night', [HOST, BACKUP, LOGIN], 'r17', 'host.name: "SRV-02" and not user.name: "svc-backup" and event.code: "4624"'],
  ['5.6', 'night', [BACKUP], 'r12-r20', 'not user.name: "svc-backup"'],
  ['5.6', 'night', [LOGIN], 'r10, r11, r17', 'event.code: "4624"'],
  ['5.6', 'night', [HOST, LOGIN], 'r10, r17', 'host.name: "SRV-02" and event.code: "4624"'],
  ['5.6', 'night', [BACKUP, LOGIN], 'r17', 'not user.name: "svc-backup" and event.code: "4624"'],
  ['5.7', '7d', [eq('package.name', 'netpult'), eq('host.name', 'PC-074')], '', 'package.name: "netpult" and host.name: "PC-074"'],
  ['5.7', '7d', [eq('package.name', 'NetPult'), eq('host.name', 'PC-074')], 'r07', 'package.name: "NetPult" and host.name: "PC-074"'],
  ['not shown', '24h', [eq('host.name', 'SRV-03')], '', 'host.name: "SRV-03"']
]) {
  test(`${step}, ${period}: ${kql || 'no conditions'}`, () => {
    assert.deepEqual(ids(search.run(NIGHT, { now, period, conditions })), list(expected));
    assert.equal(search.kql(conditions), kql);
  });
}

test('the beginning of a period belongs to it, the end does not', () => {
  const at = time => ({ id: time, '@timestamp': time });
  const records = ['2026-03-03T06:44:59Z', '2026-03-03T06:45:00Z', '2026-03-03T06:59:59Z', '2026-03-03T07:00:00Z'].map(at);
  assert.deepEqual(ids(search.run(records, { now, period: '15m' })), [records[1].id, records[2].id]);
  assert.equal(now, '2026-03-03T07:00:00Z', '10:00 in the office');
});

test('the records come in the order of time and the given list stays as it was', () => {
  const mixed = NIGHT.toReversed();
  assert.deepEqual(search.run(mixed, { now, period: '7d' }).map(({ id }) => id), ids(NIGHT));
  assert.deepEqual(ids(mixed), ids(NIGHT.toReversed()));
});

test('«not» finds the records without the field, the other conditions do not', () => {
  const [installed] = search.run(NIGHT, { now, period: 'night', conditions: [eq('event.code', '1033')] });
  assert.equal(Object.hasOwn(installed, 'user.name'), false);
  assert.equal(search.matches(installed, BACKUP), true);
  for (const value of ['', '*', 'undefined']) assert.equal(search.matches(installed, eq('user.name', value)), false, value);
  assert.equal(search.matches({ constructor: 'x' }, eq('toString', '*')), false);
});

test('special characters are escaped in KQL, a star in a value with quotes stays a character', () => {
  assert.equal(search.kql([eq('user.name', 'a "b" \\c')]), 'user.name: "a \\"b\\" \\\\c"');
  assert.equal(search.kql([eq('package.name', 'a*b')]), 'package.name: "a*b"');
  assert.equal(search.matches({ x: 'aZb' }, eq('x', 'a*b')), false);
  assert.equal(search.kql([eq('package.name', 'Net(1)*')]), 'package.name: Net\\(1\\)*');
});

test('a time without a zone, an unknown period and a period that ends too early are errors', () => {
  const run = options => () => search.run([{ '@timestamp': '2026-03-03T01:00:00Z' }], { now, period: '15m', ...options });
  assert.throws(run({ now: '2026-03-03T07:00:00' }), /UTC/);
  assert.throws(run({ now: '2026-03-03' }), /UTC/);
  assert.throws(run({ period: 'week' }), /unknown period "week"/);
  assert.throws(run({ period: { id: 'x', from: now, to: now } }), /ends before/);
});

test('times are those of the office and of UTC, whatever the clock of the computer', () => {
  const script = `
    const Course = require('./tests/helpers/load.js').loadCourse();
    require('./tests/fixtures/search-data.js');
    const { search, searchData: { NIGHT, now } } = Course;
    const r12 = NIGHT.find(({ id }) => id === 'r12')['@timestamp'];
    console.log(JSON.stringify([r12, search.clockOf(r12), search.clockOf(r12, 0), search.rangeText(search.range('night', now)), search.run(NIGHT, { now, period: 'night' }).length]));`;
  for (const TZ of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles']) {
    const { stdout, stderr } = spawnSync(process.execPath, ['-e', script], { cwd: root, env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.deepEqual(JSON.parse(stdout || JSON.stringify(stderr)), ['2026-03-02T23:31:00Z', { date: '3\u00a0марта', day: '03.03', clock: '02:31' },
      { date: '2\u00a0марта', day: '02.03', clock: '23:31' }, '3\u00a0марта, 02:00–04:00', 11], TZ);
  }
});

test('periods in words', () => {
  const name = period => Course.finder.periodName(period, now);
  assert.equal(name({ id: 'x', from: utc('10.03 00:00'), to: utc('10.03 01:00') }), '10\u00a0марта, 00:00–01:00');
  assert.equal(name({ id: 'x', from: utc('09.03 23:00'), to: utc('10.03 00:00') }), '9\u00a0марта, 23:00–00:00', 'midnight belongs to the evening');
  assert.equal(name({ id: 'x', from: utc('28.02 23:00'), to: utc('01.03 01:00') }), '28\u00a0февраля, 23:00\u00a0– 1\u00a0марта, 01:00');
  assert.equal(name('15m'), 'Последние 15\u00a0минут');
  assert.equal(name('night'), 'Ночь, 3\u00a0марта, 02:00–04:00');
});

test('bars: eight equal parts, as in the method', () => {
  const heights = period => search.bars(search.run(NIGHT, { now, period, conditions: [HOST] }), search.range(period, now)).map(({ count }) => count);
  assert.deepEqual(heights('night'), [1, 0, 6, 2, 0, 0, 0, 0]);
  assert.deepEqual(heights('24h'), [0, 0, 1, 0, 0, 9, 0, 1]);
  assert.deepEqual(heights('7d'), [0, 0, 0, 1, 0, 0, 0, 11]);
  assert.equal(search.busiest([{ count: 2 }, { count: 2 }]), null, 'no single largest one');
  assert.equal(search.busiest([{ count: 0 }]), null);
});

// ---------- The scene ----------

const textOf = html => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/[\s\u00a0]+/g, ' ').trim();
const draw = (props, state = {}) => Course.scene.draw({ type: 'search', props }, false, state);
const status = html => textOf(html.match(/data-status>(.*?)<\/p>/s)[1]);
const query = html => textOf(html.match(/data-kql>(.*?)<\/code>|data-kql>(.*?)<\/div>/s).slice(1).find(Boolean));

test('scene «chart»: every period has its number, an empty one says so, and KQL is not shown', () => {
  for (const [period, words] of Object.entries({ '15m': 'Найдено: 0 3 марта, 09:45–10:00', night: 'Найдено: 9 3 марта, 02:00–04:00', '24h': 'Найдено: 11 2 марта, 10:00 – 3 марта, 10:00', '7d': 'Найдено: 12 24 февраля, 10:00 – 3 марта, 10:00' })) {
    const html = draw(SCENES.time, { period });
    assert.equal(status(html), words);
    assert.equal((html.match(/ data-off/g) || []).length, 3, 'one view is visible');
    assert.doesNotMatch(html, /data-kql/);
  }
  const text = textOf(draw(SCENES.time));
  for (const words of ['Сервер: SRV-02', 'Ничего не найдено за последние 15 минут', 'Больше всего записей с 02:30 до 02:45', 'Больше всего записей: 3 марта, 01:00–04:00']) assert.ok(text.includes(words), words);
});

test('scene «rows»: all eight sets of conditions, in any order of switching', () => {
  const expected = { '': 11, host: 9, backup: 9, login: 3, 'host backup': 8, 'host login': 2, 'backup login': 1, 'host backup login': 1 };
  for (const [set, count] of Object.entries(expected)) {
    for (const on of [set.split(' ').filter(Boolean), set.split(' ').filter(Boolean).reverse()]) {
      const html = draw(SCENES.narrow, { on });
      assert.equal(status(html), `Найдено: ${count} из 11`);
      assert.equal(query(html), search.kql(SCENES.narrow.switches.filter(({ id }) => on.includes(id))) || 'Условий нет');
      assert.equal((html.match(/finder__accent">/g) || []).length >= Number(on.length > 0), true);
    }
  }
});

test('scene «check»: four states, and the reply only after the query has found the known record', () => {
  for (const [query, isKnown, count, words, mark] of [['agent', false, 0, 'Пока неизвестно', 'note'], ['agent', true, 0, 'Ошибка в запросе', 'bad'], ['fixed', false, 4, 'Теперь проверьте', 'note'], ['fixed', true, 1, 'ещё не доказывает', 'ok']]) {
    const html = draw(SCENES.empty, { query, isKnown });
    const said = html.match(/data-words>(.*?)<\/div><\/div>/s)[1];
    assert.equal(textOf(html.match(/data-count>(.*?)<\/p>/s)[1]), `Найдено: ${count}`);
    assert.ok(textOf(said).includes(words), words);
    assert.equal(said.includes('Агенту напишите'), mark === 'ok');
    assert.equal(said.match(/result--(\w+)/)[1], mark);
    assert.ok(html.includes(`data-key="known">${isKnown ? 'Искать на всех компьютерах' : 'Проверить на PC-074'}<`));
  }
});

test('the text of the scene «check» does not repeat the number that stands beside it', () => {
  for (const words of Object.values(SCENES.empty.says).flat()) assert.doesNotMatch(words, /Найдено: *\d/);
});

test('a record names its fields for a screen reader, the user or the program', () => {
  const { hitHtml, hitsHtml } = Course.finder;
  const [login, installed] = ['r17', 'r18'].map(id => textOf(hitHtml(NIGHT.find(record => record.id === id), { withDay: true })));
  assert.equal(login, '@timestamp: 03.03 02:41 · host.name: SRV-02 event.code: 4624, успешный вход · user.name: farm-admin');
  assert.equal(installed, '@timestamp: 03.03 02:52 · host.name: SRV-02 event.code: 1033, установка закончилась · package.name: NetPult 5.1');
  assert.match(hitsHtml(NIGHT), /<p class="hit finder__names" aria-hidden="true">.*@timestamp.*host\.name.*event\.code.*user\.name \/ package\.name/s);
});

test('a scene with a mistake in its props says what is wrong', () => {
  assert.throws(() => draw({ ...SCENES.time, show: 'bars' }), /show is "bars"/);
  assert.throws(() => draw({ ...SCENES.time, period: '1h' }), /"1h" is not in the list/);
});

// ---------- The task ----------

const [FIRST, SECOND] = PARTS;
const answer = (period, ...conditions) => ({ period, conditions: conditions.map(condition => ({ not: false, ...condition })) });
const whyOf = (part, given) => check(part, given).wrong[0].why.replace(/\u00a0/g, ' ');

test('the right search finds exactly the records of the method', () => {
  for (const [part, expected] of [[FIRST, 'a05, a06, a08, a10'], [SECOND, 'b04, b07, b11, b13']]) {
    const { period, conditions } = part.right;
    assert.deepEqual(ids(search.run(part.records, { now: part.now, period: part.periods.find(({ id }) => id === period), conditions })), list(expected));
    assert.equal(check(part, rightAnswer(part)).ok, true);
    for (const { field, value } of conditions) assert.ok(part.values[field].includes(value), 'the right values can be chosen');
  }
});

// All sets of up to three different conditions in every period.
function* allAnswers({ periods, values }) {
  const single = Object.entries(values).flatMap(([field, options]) => options.flatMap(value => [eq(field, value), not(field, value)]));
  const sets = [[], ...single.map(one => [one]), ...single.flatMap((one, i) => single.slice(i + 1).flatMap((two, j) => [[one, two], ...single.slice(i + j + 2).map(three => [one, two, three])]))];
  for (const period of periods) for (const conditions of sets) yield answer(period.id || period, ...conditions);
}

test('of 11 808 possible searches 15 and 12 are right, none of them in another period or with one condition', () => {
  for (const [part, count] of [[FIRST, 15], [SECOND, 12]]) {
    const all = [...allAnswers(part)];
    assert.equal(all.length, 11_808);
    const right = all.filter(given => check(part, given).ok);
    assert.equal(right.length, count);
    assert.deepEqual([...new Set(right.map(({ period }) => period))], ['office']);
    assert.equal(right.filter(({ conditions }) => conditions.length < 2).length, 0);
    assert.deepEqual(right.filter(({ conditions }) => conditions.length === 2), [clean(part, rightAnswer(part))]);
    // Every wrong complete answer has one explained reason, and none of the reasons gives the answer away.
    const reasons = new Set(all.filter(({ conditions }) => conditions.length).flatMap(given => { const { ok, wrong } = check(part, given); assert.equal(ok, !wrong.length); return wrong.slice(0, 1).map(({ why }) => why); }));
    const { from, to } = search.range(part.periods.find(({ id }) => id === 'office'), part.now);
    for (const why of reasons) {
      assert.doesNotMatch(why, new RegExp(`${part.right.conditions[0].value}|undefined`), why);
      assert.ok(!why.includes(part.right.conditions[1].value), why);
      assert.ok(!why.includes(search.rangeText({ from, to })), why);
    }
  }
});

test('one wrong record is named, the first one, with one fact: the computer, then the code, then the time', () => {
  const server = part => part.right.conditions[0];
  const code = part => part.right.conditions[1];
  assert.equal(whyOf(FIRST, answer('office', code(FIRST))), 'Эта запись с SRV-06. В задании названа другая машина.');
  assert.equal(whyOf(FIRST, answer('office', server(FIRST))), 'Код 4624 — это успешный вход. Сверьте с тем, что нужно найти.');
  assert.equal(whyOf(SECOND, answer('office', server(SECOND))), 'Код 4625 — это неудачный вход. Сверьте с тем, что нужно найти.');
  assert.equal(whyOf(FIRST, answer('15m', eq('event.code', '1033'))), 'Эта запись с PC-070. В задании названа другая машина.');
  assert.equal(whyOf(FIRST, answer('office', server(FIRST), eq('package.name', 'Zip'))), 'Код 1033: установщик закончил установку. Сверьте с тем, что нужно найти.');
  assert.equal(whyOf(FIRST, answer('as-is', server(FIRST), code(FIRST))), 'В офисе было 4 марта, 22:15. По UTC это 4 марта, 19:15.');
  assert.equal(check(FIRST, answer('as-is', server(FIRST), code(FIRST))).wrong[0].id, 'record-a02');
});

test('nothing found, and two values for one field', () => {
  const nothing = 'Под эти условия не подошла ни одна запись. Проверьте период, потом убирайте условия по одному.';
  const twice = 'Одно поле не может быть равно двум значениям сразу.';
  const [one, other] = [eq('host.name', 'SRV-05'), eq('host.name', 'SRV-06')];
  assert.equal(whyOf(FIRST, answer('15m', one)), nothing);
  assert.equal(whyOf(FIRST, answer('office', one, other)), twice);
  assert.equal(whyOf(FIRST, answer('office', one, eq('event.code', '4625'), other)), twice);
  assert.equal(whyOf(FIRST, answer('15m', one, one)), nothing, 'the same value twice');
  assert.equal(whyOf(FIRST, answer('office', one, not('host.name', 'SRV-05'))), nothing, '«equal» with «not equal»');
  assert.equal(whyOf(FIRST, answer('15m', not('host.name', 'PC-066'), not('event.code', '1033'))), nothing, 'two «not»');
});

test('too few records: no number and no name', () => {
  const given = answer('office', ...FIRST.right.conditions, eq('user.name', 'admin'));
  assert.deepEqual(check(FIRST, given).wrong.map(({ id }) => id), ['missed']);
  assert.equal(whyOf(FIRST, given), 'Лишних записей нет, но нашлись не все нужные. Одно из условий отсекает и их.');
});

test('the summary has no numbers', () => {
  const { summary } = Course.tasks.view('search');
  const say = given => summary(check(FIRST, given), FIRST);
  assert.equal(say(answer('24h', FIRST.right.conditions[0])), 'Среди найденных есть лишние записи.');
  assert.equal(say(answer('15m', FIRST.right.conditions[0])), 'Ничего не найдено.');
  assert.equal(say(answer('office', ...FIRST.right.conditions, eq('user.name', 'admin'))), 'Нашлись не все нужные записи.');
});

test('careless answers do not pass', () => {
  for (const part of PARTS) for (const given of carelessAnswers(part)) assert.equal(check(part, given).ok, false, JSON.stringify(given));
});

test('damaged answers become valid ones, and an unfinished one is not an error', () => {
  const empty = { period: '15m', conditions: [] };
  for (const junk of [null, undefined, 5, 'x', [], {}, { period: 'constructor', conditions: 'x' }, { conditions: [null, 3, []] }]) assert.deepEqual(clean(FIRST, junk), empty);
  assert.deepEqual(clean(FIRST, { period: '24h', conditions: [{ field: 'constructor', value: 'x' }, { field: 'host.name', value: 'SRV-99', not: 'yes' }, { field: 'event.code', value: '4624', not: true, more: 1 }, {}] }),
    { period: '24h', conditions: [{ field: '', not: false, value: '' }, { field: 'host.name', not: false, value: '' }, { field: 'event.code', not: true, value: '4624' }] });

  const variant = { parts: [FIRST] };
  const view = Course.tasks.view('search');
  for (const given of [empty, answer('office', ...FIRST.right.conditions, { field: 'user.name', value: '' })]) {
    const result = submit({}, variant, [given]);
    assert.deepEqual([result.ok, result.state.attempts], [false, 0]);
    assert.ok(view.pending(FIRST, given));
    assert.equal(typeof view.summary(result.results[0], FIRST), 'string');
  }
  assert.equal(view.pending(FIRST, empty), 'Добавьте хотя бы одно условие');
  assert.equal(view.pending(FIRST, answer('15m', eq('host.name', ''))), 'Условие\u00a01: выберите значение');
  assert.equal(view.pending(FIRST, answer('15m', HOST, eq('', ''))), 'Условие\u00a02: выберите поле');
});

test('the solution names the query of the reader when it is another one', () => {
  const { review } = Course.tasks.view('search');
  const [server] = FIRST.right.conditions;
  const other = answer('office', server, not('event.code', '4624'), not('event.code', '1033'));
  assert.equal(check(FIRST, other).ok, true);
  assert.match(textOf(review(FIRST, other)), /^Ваш запрос.*not event\.code: "4624".*Период 5 марта, 01:00–02:00/);
  assert.match(textOf(review(FIRST, clean(FIRST, rightAnswer(FIRST)))), /^Период/);
  assert.match(textOf(review(SECOND, answer('15m', server))), /^Период 10 марта, 00:00–01:00.*Компьютер.*Событие.*Нужные записи.*10\.03 00:04.*10\.03 00:55/);
});

// ---------- In a browser ----------

const TOOL = path.join(root, 'tools', 'layout_audit.mjs');
const fixture = name => path.join(__dirname, 'fixtures', name);

test('the scene and the task work in a browser', t => {
  const run = spawnSync(process.execPath, [TOOL, ...['search-data.js', 'search-chapter.js', 'search-behaviour.js'].flatMap(name => ['--inject', fixture(name)]),
    '--routes', '#/98/1,#/98/2,#/98/3,#/98/5', '--widths', '320,1366x640', '--themes', 'dark'], { encoding: 'utf8' });
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  // 4 pages; 4 periods, all conditions, 4 states of the check, 2 variants with 11 states each; 18 checks; at two widths
  assert.match(run.stderr, /^0 violations, 106 views checked/);
});

test('a careless reader gets no credit, and a double click does one thing', async t => {
  const scripts = [read('tools', 'audit_wait.js'), read('tools', 'audit_states.js'), read('tests', 'fixtures', 'walk.js')];
  const before = `window.addEventListener('DOMContentLoaded', () => {}, { once: true });
    new MutationObserver((list, watch) => {
      if (!document.querySelector('script[src="assets/js/app.js"]') || !globalThis.Course?.addChapter || Course.searchData) return;
      watch.disconnect();
      ${read('tests', 'fixtures', 'search-data.js')}
      ${read('tests', 'fixtures', 'search-chapter.js')}
    }).observe(document, { childList: true, subtree: true });`;
  const done = await withChrome(async open => {
    const page = await open('#/98/5', { scripts, before, size: [1280, 800] });
    assert.equal(await page.evaluate('Boolean(document.querySelector(".finder--task"))'), true, 'the chapter is on the site');

    // «Убрать» twice in a row removes one condition.
    for (let i = 0; i < 3; i += 1) await page.click('[data-key=add]');
    await page.click('[data-remove="0"]', { times: 2 });
    assert.equal(await page.evaluate('document.querySelectorAll("[data-condition]").length'), 2);

    // Enter in a list does not send the answer.
    await page.evaluate('document.querySelector("[data-key=period]").focus()');
    await page.key('Enter');
    assert.equal(await page.evaluate('document.querySelector("[data-pending]").textContent'), '');

    // Half of the right answer is still there after the page is loaded again, and the rest earns the credit.
    const draft = await page.evaluate('walk.begin("demo-search")');
    await page.reload();
    assert.equal(await page.evaluate('walk.draft("demo-search")'), draft);

    for (const variant of [0, 1]) {
      for (const manner of ['nothing', 'everything', 'first', 'last']) {
        const result = await page.evaluate(`walk.careless('demo-search', ${variant}, '${manner}')`);
        const where = `variant ${variant + 1}, ${manner}: ${JSON.stringify(result)}`;
        assert.equal(result.done, false, where);
        if (manner === 'nothing') assert.deepEqual([result.attempts, result.asksForMore], [0, true], where);
        else assert.ok(result.isClosed && result.attempts === 3, where);
      }
    }
    return true;
  });
  if (!done) t.skip('Google Chrome not found');
});
