// Searches invented records the way Kibana does: a period and conditions joined with «and». No DOM.
// The numbers in the texts, on the pictures and in the check of the task all come from here.
//
// A record: { id, '@timestamp': '2026-03-02T23:31:00Z', 'host.name': 'SRV-02', 'event.code': '4625', … }. A field may be absent.
// A condition: { field, value, not }. A value is compared exactly, letter case included; * at its end stands for any ending.
// A period: '15m', '24h', '7d' (the last ones before `now`), the name of one in Course.logs.periods, or { id, from, to }.
// Every time is written in UTC. It is shown by the clock of the office, Course.logs.utcOffset hours ahead; the clock of the
// reader's computer does not matter.
(function (Course) {
  'use strict';

  const MINUTE = 60_000; // ms
  const UNITS = { m: 1, h: 60, d: 24 * 60 }; // minutes
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const NB = '\u00a0';

  // Without a zone the browser would take its own one.
  function parse(time) {
    if (typeof time === 'number') return time;
    const value = /T.*Z$/.test(time) ? Date.parse(time) : NaN;
    if (Number.isNaN(value)) throw new Error(`search: "${time}" is not a time in UTC like 2026-03-02T23:31:00Z`);
    return value;
  }

  // ---------- Periods ----------

  const idOf = period => (typeof period === 'string' ? period : period.id);

  // { from, to } in ms: the beginning belongs to the period, the end does not.
  function range(period, now) {
    const [, count, unit] = String(period).match(/^(\d+)([mhd])$/) || [];
    if (unit) return { from: parse(now) - Number(count) * UNITS[unit] * MINUTE, to: parse(now) };
    const known = typeof period === 'string' ? Course.logs.periods[period] : period;
    if (!known) throw new Error(`search: unknown period "${period}"`);
    const { from, to } = { from: parse(known.from), to: parse(known.to) };
    if (from >= to) throw new Error(`search: the period "${idOf(period)}" ends before it begins`);
    return { from, to };
  }

  // ---------- Searching ----------

  const isPrefix = value => value.endsWith('*');

  function matches(record, { field, value, not = false }) {
    const actual = Object.hasOwn(record, field) ? String(record[field]) : null;
    const isFound = actual !== null && (isPrefix(value) ? actual.startsWith(value.slice(0, -1)) : actual === value);
    return isFound !== Boolean(not); // «not» also finds the records without the field
  }

  // The records found, from the earliest one on.
  function run(records, { now, period, conditions = [] }) {
    const { from, to } = range(period, now);
    const time = record => parse(record['@timestamp']);
    return records
      .filter(record => time(record) >= from && time(record) < to && conditions.every(condition => matches(record, condition)))
      .sort((a, b) => time(a) - time(b));
  }

  // One condition in KQL. In quotes a star is an ordinary character, so a value with a star has none.
  function conditionText({ field, value, not = false }) {
    const text = isPrefix(value) ? `${value.slice(0, -1).replace(/[\\():<>"*{}]/g, '\\$&')}*` : `"${value.replace(/["\\]/g, '\\$&')}"`;
    return `${not ? 'not ' : ''}${field}: ${text}`;
  }

  const kql = conditions => conditions.map(conditionText).join(' and ');

  // ---------- Bars over time ----------

  // The period in equal parts with the number of records in each: [{ from, to, count }].
  function bars(records, { from, to }, count = 8) {
    const step = (to - from) / count;
    const list = Array.from({ length: count }, (_, i) => ({ from: from + i * step, to: from + (i + 1) * step, count: 0 }));
    for (const record of records) list[Math.floor((parse(record['@timestamp']) - from) / step)].count += 1;
    return list;
  }

  // The part with the most records, or null when there is no single one.
  function busiest(list) {
    const most = Math.max(...list.map(({ count }) => count));
    const top = list.filter(({ count }) => count === most);
    return most > 0 && top.length === 1 ? top[0] : null;
  }

  // ---------- Time in words ----------

  const two = number => String(number).padStart(2, '0');

  // { date: '3 марта', day: '03.03', clock: '02:31' } by the clock of the office, or by UTC with the offset 0.
  function clockOf(time, offset = Course.logs.utcOffset) {
    const shifted = new Date(parse(time) + offset * UNITS.h * MINUTE);
    const [day, month] = [shifted.getUTCDate(), shifted.getUTCMonth()];
    return { date: `${day}${NB}${MONTHS[month]}`, day: `${two(day)}.${two(month + 1)}`, clock: `${two(shifted.getUTCHours())}:${two(shifted.getUTCMinutes())}` };
  }

  const isOneDay = ({ from, to }) => clockOf(from).date === clockOf(to - 1).date;

  // «3 марта, 02:00–04:00» or «2 марта, 10:00 – 3 марта, 10:00»
  function rangeText({ from, to }) {
    const [start, end] = [clockOf(from), clockOf(to)];
    return isOneDay({ from, to }) ? `${start.date}, ${start.clock}–${end.clock}` : `${start.date}, ${start.clock}${NB}– ${end.date}, ${end.clock}`;
  }

  Course.search = { run, matches, kql, range, idOf, bars, busiest, clockOf, isOneDay, rangeText };
})(globalThis.Course = globalThis.Course || {});
