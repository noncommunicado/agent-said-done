// Parts of a search screen: a query, records, names of periods. The scene and the task «search» are made of them.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const { kql, clockOf, range, rangeText } = Course.search;

  const DOT = '<span class="hit__dot" aria-hidden="true">·</span>';

  // The code with its meaning, as in a record: «4624, успешный вход»
  function valueText(field, value) {
    const event = field === 'event.code' && Course.logs.events[value];
    return event ? `${value}, ${event.text}` : value;
  }

  const periodWords = period => (typeof period === 'string' ? Course.logs.periods[period] : period);
  const periodName = (period, now) => periodWords(period).text || rangeText(range(period, now));

  // Who or what the record is about: an account or a program with its version.
  function subject(record) {
    return record['user.name'] || [record['package.name'], record['package.version']].filter(Boolean).join('\u00a0');
  }

  // One record: two lines in a narrow place, one line with columns in a wide one. withDay: the date stands before the time.
  function hitHtml(record, { withDay = false } = {}) {
    const { day, clock } = clockOf(record['@timestamp']);
    return `<span class="hit__line"><span>${withDay ? `${day} ` : ''}${clock}</span> ${DOT} <span>${esc(record['host.name'])}</span></span>
      <span class="hit__line"><span>${esc(valueText('event.code', record['event.code']))}</span> ${DOT} <span>${esc(subject(record))}</span></span>`;
  }

  // named: the id of the record to point at, mark: what stands under it
  function hitsHtml(records, { withDay = false, named = null, mark = '' } = {}) {
    if (!records.length) return '<p class="finder__nothing muted">Ничего не найдено</p>';
    return `<ol class="finder__hits">${records.map(record => `<li class="hit${record.id === named ? ' is-wrong' : ''}" data-item data-hit="${esc(record.id)}">
      ${hitHtml(record, { withDay })}${record.id === named ? mark : ''}</li>`).join('')}</ol>`;
  }

  // accent: the condition the step is about, one of the list; accentValue: only its value matters.
  // A line goes on before «and», in a very narrow place before a value.
  function queryHtml(conditions, { accent = null, accentValue = false } = {}) {
    if (!conditions.length) return '<span class="muted">Условий нет</span>';
    const one = (condition, index) => {
      const [name, value] = kql([condition]).split(/(?<=: )/, 2);
      const isAccent = condition === accent;
      const valueHtml = `<span class="keep${isAccent && accentValue ? ' finder__accent' : ''}">${esc(value)}</span>`;
      return `<span class="keep">${index ? 'and ' : ''}<span${isAccent && !accentValue ? ' class="finder__accent"' : ''}>${esc(name)}${valueHtml}</span></span>`;
    };
    return `<code>${conditions.map(one).join(' ')}</code>`;
  }

  // The line of the search. Nothing can be typed here, so it is a text and not a field.
  function lineHtml(content) {
    return `<div class="finder__line"><span class="sr-only">Запрос KQL: </span>${icon('search')}<div class="finder__query" data-kql>${content}</div></div>`;
  }

  const countText = (count, total = null) => `Найдено:\u00a0${count}${total === null ? '' : ` из\u00a0${total}`}`;

  Course.finder = { valueText, periodWords, periodName, hitHtml, hitsHtml, queryHtml, lineHtml, countText };
})(globalThis.Course = globalThis.Course || {});
