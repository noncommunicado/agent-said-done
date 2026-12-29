'use strict';

// The chapter elk: every number in its texts and both variants of its task come out of the search in its own records.
// How the search works is tested in search.test.js, the schemes in scheme.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer } = require('./helpers/answers.js');

const Course = loadCourse();
const { search } = Course;
const steps = Object.fromEntries(Course.chapters.find(({ id }) => id === 'elk').steps.map(step => [step.id, step]));
const { records: NIGHT, now } = steps.time.scene.props;
const [FIRST, SECOND] = steps.task.task.variants.map(({ parts: [part] }) => part);

const textOf = html => html.replace(/<[^>]*>/g, '').replaceAll('&quot;', '"').replace(/[\s\u00a0]+/g, ' ').trim();
const ids = records => records.map(({ id }) => id);
const is = (field, value) => ({ field, value });
const not = (field, value) => ({ field, value, not: true });
const find = (period, ...conditions) => search.run(NIGHT, { now, period, conditions });
const [HOST, BACKUP, LOGIN] = [is('host.name', 'SRV-02'), not('user.name', 'svc-backup'), is('event.code', '4624')];
const program = (name, ...more) => [is('package.name', name), ...more];
const KNOWN = is('host.name', 'PC-074');

// 'r10, r12-r14' -> the ids
const list = text => text.split(', ').filter(Boolean).flatMap(part => {
  const [from, to = from] = part.split('-').map(id => Number(id.slice(1)));
  return Array.from({ length: to - from + 1 }, (_, i) => `${part[0]}${String(from + i).padStart(2, '0')}`);
});

test('every search of the chapter finds the records it should', () => {
  for (const [step, period, conditions, expected] of [
    ['time', '15m', [HOST], ''], ['time', 'night', [HOST], 'r10, r12-r19'], ['time', '24h', [HOST], 'r09, r10, r12-r19, r22'], ['time', '7d', [HOST], 'r00, r09, r10, r12-r19, r22'],
    ['query', '7d', program('NetPult'), 'r05-r07, r18'], ['query', '7d', program('netpult'), ''], ['query', '7d', program('NetPult*'), 'r05-r08, r18'], ['query', '7d', [HOST, is('event.code', '1033')], 'r18'],
    ['narrow', 'night', [], 'r10-r20'], ['narrow', 'night', [HOST], 'r10, r12-r19'], ['narrow', 'night', [BACKUP], 'r12-r20'], ['narrow', 'night', [LOGIN], 'r10, r11, r17'],
    ['narrow', 'night', [HOST, BACKUP], 'r12-r19'], ['narrow', 'night', [HOST, LOGIN], 'r10, r17'], ['narrow', 'night', [BACKUP, LOGIN], 'r17'], ['narrow', 'night', [HOST, BACKUP, LOGIN], 'r17'],
    ['empty', '7d', program('netpult', KNOWN), ''], ['empty', '7d', program('NetPult', KNOWN), 'r07'],
    ['not shown', '24h', [is('host.name', 'SRV-03')], '']
  ]) assert.deepEqual(ids(find(period, ...conditions)), list(expected), `${step}, ${period}: ${search.kql(conditions)}`);
});

test('the scenes ask for exactly these searches, all in the same records', () => {
  const [time, narrow, empty] = ['time', 'narrow', 'empty'].map(id => steps[id].scene.props);
  for (const props of [narrow, empty]) assert.deepEqual([props.records, props.now], [NIGHT, now]);
  const kql = condition => search.kql([condition]);
  assert.deepEqual([time.periods, kql(time.scope)], [['15m', 'night', '24h', '7d'], kql(HOST)]);
  assert.deepEqual([narrow.period, narrow.switches.map(kql)], ['night', [HOST, BACKUP, LOGIN].map(kql)]);
  assert.deepEqual([empty.period, empty.queries.map(({ conditions }) => search.kql(conditions)), kql(empty.known)], ['7d', ['package.name: "netpult"', 'package.name: "NetPult"'], kql(KNOWN)]);
});

test('time is kept in UTC: 02:31 in the office is 23:31 of the day before', () => {
  assert.equal(now, '2026-03-03T07:00:00Z');
  assert.equal(NIGHT.find(({ id }) => id === 'r12')['@timestamp'], '2026-03-02T23:31:00Z');
  assert.match(textOf(steps.time.body), /23:31 2 марта по UTC — это уже 02:31 3 марта.*Сейчас 3 марта, 10:00/);
});

test('the numbers in the texts are those of the search', () => {
  const { rows } = steps.query.scene.props;
  assert.deepEqual(rows.map(({ cells: [query, count] }) => [textOf(query), count]), [
    ['package.name: "NetPult"', '4'], ['package.name: "netpult"', '0'], ['package.name: NetPult*', '5'], ['host.name: "SRV-02" and event.code: "1033"', '1']
  ]);
  assert.match(textOf(rows[0].cells[2]), /Одна из четырёх записей: 2 марта NetPult поставили на PC-074/);

  const body = textOf(steps.narrow.body);
  assert.ok(body.includes(`За ночь на всех компьютерах нашлось ${find('night').length} записей`));
  assert.match(body, /вход в 02:00 вы проверили.*оставшиеся восемь.*Пять неудачных попыток под farm-admin, затем удачный вход, установка NetPult и очистка журнала/);
  assert.deepEqual(find('night', HOST, BACKUP).map(record => record['event.code']), [...Array(5).fill('4625'), '4624', '1033', '1102']);
  assert.equal(search.clockOf(find('night', HOST, is('user.name', 'svc-backup'))[0]['@timestamp']).clock, '02:00');

  // As a text 5.10 comes before 5.2: this is why a script compares the versions.
  const versions = find('7d', ...program('NetPult')).map(record => record['package.version']);
  assert.deepEqual(versions.filter(version => version < '5.2'), ['5.1', '5.10', '5.1']);
  assert.match(textOf(steps.takeaway.body), /версии как текст и примет 5\.10 за старую/);
});

test('the pictures show records of the same night, and the codes have the meanings of the search screen', () => {
  const wordsOf = id => JSON.stringify(steps[id].scene.props);
  for (const id of ['r19', 'r22']) assert.ok(wordsOf('case').includes(search.clockOf(NIGHT.find(record => record.id === id)['@timestamp']).clock), id);
  const [login] = find('night', HOST, BACKUP, LOGIN);
  const { clock } = search.clockOf(login['@timestamp']);
  for (const word of [`3 марта, ${clock}`, login['host.name'], login['event.code'], login['user.name']]) assert.ok(wordsOf('records').replaceAll('\u00a0', ' ').includes(word.replaceAll('\u00a0', ' ')), word);

  const codes = Object.fromEntries(steps.records.facts.rows.map(([code, meaning]) => [textOf(code), meaning]));
  assert.deepEqual(Object.keys(codes).sort(), Object.keys(Course.logs.events).sort());
  for (const code of ['4624', '4625']) assert.equal(codes[code], Course.logs.events[code].text);
});

test('the task: the right records of both variants, and the hour that is not translated finds others', () => {
  for (const [part, right, wrong] of [[FIRST, 'a05, a06, a08, a10', 'a02'], [SECOND, 'b04, b07, b11, b13', 'b02, b03']]) {
    const found = id => ids(search.run(part.records, { now: part.now, period: part.periods.find(period => period.id === id), conditions: part.right.conditions }));
    assert.deepEqual([found('office'), found('as-is')], [list(right), list(wrong)]);
    assert.equal(part.records.length, 16);
    for (const { field, value } of part.right.conditions) assert.ok(part.values[field].includes(value), 'the right values can be chosen');
  }
});

// All sets of up to three different conditions in every period.
function* allAnswers({ periods, values }) {
  const single = Object.entries(values).flatMap(([field, options]) => options.flatMap(value => [{ field, value, not: false }, { field, value, not: true }]));
  const sets = [[], ...single.map(one => [one]), ...single.flatMap((one, i) => single.slice(i + 1).flatMap((two, j) => [[one, two], ...single.slice(i + j + 2).map(three => [one, two, three])]))];
  for (const period of periods) for (const conditions of sets) yield { period: search.idOf(period), conditions };
}

test('the task cannot be guessed: of 11 808 searches 15 and 12 are right, all in the right hour and with two conditions or more', () => {
  for (const [part, count] of [[FIRST, 15], [SECOND, 12]]) {
    const all = [...allAnswers(part)];
    const right = all.filter(answer => Course.grading.check(part, answer).ok);
    assert.deepEqual([all.length, right.length], [11_808, count]);
    assert.ok(right.every(({ period, conditions }) => period === 'office' && conditions.length > 1));
    assert.deepEqual(right.filter(({ conditions }) => conditions.length === 2), [rightAnswer(part)].map(({ period, conditions }) => ({ period, conditions: conditions.map(({ field, value }) => ({ field, value, not: false })) })));
  }
});

test('the words around the task say what its records say', () => {
  for (const { goal, right, periods } of [FIRST, SECOND]) {
    const [host, code] = right.conditions.map(({ value }) => value);
    const { from, to } = periods.find(({ id }) => id === right.period);
    const [start, end] = [from, to].map(time => search.clockOf(time, 0));
    const what = { 4624: 'Успешные', 4625: 'Неудачные' }[code];
    assert.equal(textOf(goal), `${what} входы на сервер ${host}. Время: ${textOf(start.date)}, с ${start.clock} до ${end.clock} по UTC.`);
    const [office, until] = [from, to].map(time => search.clockOf(time));
    const reason = textOf(right.reasons.period);
    assert.ok(reason.startsWith(`${start.clock} по UTC`) && reason.endsWith(`${textOf(office.date)}, ${office.clock}–${until.clock}.`), reason);
    assert.ok(reason.includes(`плюс три часа — ${office.clock === '00:00' ? 'полночь' : `${office.clock} следующего дня`}.`), reason);
  }
  assert.deepEqual(steps.records.facts.rows.map(([code, text]) => [textOf(code), text]), [['4624', 'успешный вход'], ['4625', 'неудачный вход'], ['1033', 'установщик Windows закончил установку'], ['1102', 'журнал безопасности очищен']]);
});

test('the glossary gives the codes and the hours as the chapter does', () => {
  const of = id => Course.glossary.find(term => term.id === id);
  assert.match(textOf(of('event-code').example), /4624 — успешный вход, 4625 — неудачный\./);
  assert.match(textOf(of('kql').example), /event\.code: "4625" находит неудачные входы/);
  const [utc, office] = [0, undefined].map(shift => search.clockOf(Date.parse('2026-03-02T23:31:00Z'), shift).clock);
  assert.ok(textOf(of('utc').example).includes(utc) && textOf(of('utc').example).includes(office), of('utc').example);
});
