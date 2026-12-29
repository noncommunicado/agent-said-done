// Parts of a search screen: a query, records, names of periods. The scene and the task «search» are made of them.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const { kql, clockOf, range, rangeText } = Course.search;

  const DOT = '<span class="hit__dot" aria-hidden="true">·</span>';

  // The code with its meaning, as in a record: «4624, успешный вход». isShort: for a list to choose from
  function valueText(field, value, isShort = false) {
    const event = field === 'event.code' && Course.logs.events[value];
    return event ? `${value}, ${(isShort && event.short) || event.text}` : value;
  }

  const periodWords = period => (typeof period === 'string' ? Course.logs.periods[period] : period);
  const periodName = (period, now) => periodWords(period).text || rangeText(range(period, now));

  // Who or what the record is about: an account or a program with its version. Returns [name of the field, value].
  function subject(record) {
    if (record['user.name']) return ['user.name', record['user.name']];
    return ['package.name', [record['package.name'], record['package.version']].filter(Boolean).join('\u00a0')];
  }

  // Two groups of two values: two lines in a narrow place, one line with columns in a wide one.
  const linesHtml = ([time, host, event, who]) => [[time, host], [event, who]]
    .map(([one, other]) => `<span class="hit__line"><span>${one}</span> ${DOT} <span>${other}</span></span>`).join(' ');

  // One record. The names of the fields are read aloud; the eye finds them over the list. withDay: the date stands before the time.
  function hitHtml(record, { withDay = false } = {}) {
    const { day, clock } = clockOf(record['@timestamp']);
    const named = (field, value) => `<span class="sr-only">${field}: </span>${esc(value)}`;
    return linesHtml([
      named('@timestamp', `${withDay ? `${day} ` : ''}${clock}`), named('host.name', record['host.name']),
      named('event.code', valueText('event.code', record['event.code'])), named(...subject(record))
    ]);
  }

  const NAMES = `<p class="hit finder__names" aria-hidden="true">${linesHtml(['@timestamp', 'host.name', 'event.code', 'user.name / package.name'])}</p>`;

  // named: the id of the record to point at, why: the reason that stands under it, HTML
  function hitsHtml(records, { withDay = false, named = null, why = '' } = {}) {
    if (!records.length) return '<p class="finder__nothing muted">Ничего не найдено</p>';
    return `<div class="finder__hits"><div class="finder__table">${NAMES}<ol>${records.map(record => `<li class="hit${record.id === named ? ' is-wrong' : ''}" data-item data-hit="${esc(record.id)}">
      ${hitHtml(record, { withDay })}${record.id === named ? `<p class="mark">${icon('cross')}<span>${why}</span></p>` : ''}</li>`).join('')}</ol></div></div>`;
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

  // New words for a line that is read aloud. The same words are not put again, or they would be read twice.
  function say(el, html) {
    const { content } = Object.assign(document.createElement('template'), { innerHTML: html });
    if (el.textContent !== content.textContent) el.replaceChildren(content);
  }

  Course.finder = { valueText, periodWords, periodName, hitHtml, hitsHtml, queryHtml, lineHtml, countText, say };
})(globalThis.Course = globalThis.Course || {});
