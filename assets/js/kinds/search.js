// The task «search»: the reader puts a search together, and it has to find exactly the records described in the task.
// part: {
//   kind: 'search', records, now         see core/search.js
//   goal: 'HTML'                         what has to be found
//   periods: [period, …]                 the first one is chosen at the start
//   values: { field: [value, …] }        the fields and their values, in the order of the lists
//   right: { period, conditions, reasons: { period, [field]: 'HTML' } }   a good search and why it is so. Its conditions stand
//                                        in the order in which a wrong record is explained: the computer, then the code
// }
// The answer is { period: id, conditions: [{ field, not, value }] }; '' is a list where nothing is chosen yet.
// Not the text of the query is checked but what it finds.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const { run, matches, kql, idOf, clockOf } = Course.search;
  const { valueText, periodName, hitHtml, hitsHtml, queryHtml, lineHtml, countText, say } = Course.finder;
  const { START_HERE, reviewRow } = Course.tasks;

  const MAX = 3;
  const NEW = { field: '', not: false, value: '' };
  const isFilled = ({ field, value }) => field !== '' && value !== '';
  const words = () => Course.logs.task;

  // ---------- Checking ----------

  // What the search finds so far: a condition that is not filled in yet does not count.
  function find({ records, now, periods }, { period, conditions }) {
    return run(records, { now, period: periods.find(item => idOf(item) === period), conditions: conditions.filter(isFilled) });
  }

  // One fact about a record that should not be there. The time comes last: the reader sees the other fields at once.
  function whyExtra({ right }, record) {
    const failed = right.conditions.find(condition => !matches(record, condition));
    if (!failed) return words().time(clockOf(record['@timestamp']), clockOf(record['@timestamp'], 0));
    const value = record[failed.field];
    if (failed.field === 'host.name') return words().host(esc(value));
    const event = failed.field === 'event.code' && Course.logs.events[value];
    return event ? words().event(event.fact) : words().field(`<code>${esc(failed.field)}</code>`);
  }

  // Two different values for one field: such a search can never find anything.
  const isTwice = conditions => conditions.some((one, i) => conditions.slice(i + 1).some(other => !one.not && !other.not && one.field === other.field && one.value !== other.value));

  function check(part, answer) {
    const found = find(part, answer);
    const needed = find(part, part.right);
    const extra = found.filter(record => !needed.includes(record));
    const missed = needed.filter(record => !found.includes(record)).length;
    const wrong = !found.length ? [{ id: 'nothing', why: isTwice(answer.conditions.filter(isFilled)) ? words().twice : words().nothing }]
      : extra.length ? extra.map(record => ({ id: `record-${record.id}`, why: whyExtra(part, record) }))
        : missed ? [{ id: 'missed', why: words().missed }] : [];
    const isComplete = answer.conditions.length > 0 && answer.conditions.every(isFilled);
    return { ok: isComplete && !wrong.length, wrong, extra: extra.length, missed, judged: isComplete };
  }

  function clean(value, { periods, values }) {
    const { period, conditions } = typeof value === 'object' && value !== null ? value : {};
    const ids = periods.map(idOf);
    const known = item => {
      const field = typeof item.field === 'string' && Object.hasOwn(values, item.field) ? item.field : '';
      return { field, not: item.not === true, value: field && values[field].includes(item.value) ? item.value : '' };
    };
    return {
      period: ids.includes(period) ? period : ids[0],
      conditions: Array.isArray(conditions) ? conditions.filter(item => typeof item === 'object' && item !== null && !Array.isArray(item)).slice(0, MAX).map(known) : []
    };
  }

  Course.grading.register('search', check, { clean });

  // ---------- The builder ----------

  const option = (value, text, isChosen) => `<option value="${esc(value)}"${isChosen ? ' selected' : ''}>${esc(text)}</option>`;

  function valueOptions({ values }, { field, value }) {
    return option('', 'выберите значение', value === '') + (values[field] || []).map(item => option(item, valueText(field, item, true), item === value)).join('');
  }

  function conditionRow(part, condition, index) {
    const list = (key, label, options, isOff = false) => `<select class="field finder__${key}" data-field="${key}" data-key="${key}-${index}" aria-label="${label}"${isOff ? ' disabled' : ''}>${options}</select>`;
    return `<li data-condition><div class="finder__condition" role="group" aria-label="Условие ${index + 1}">
      ${list('field', 'Поле', option('', 'выберите поле', condition.field === '') + Object.keys(part.values).map(field => option(field, field, field === condition.field)).join(''))}
      ${list('not', 'Равно или не равно', option('', 'равно', !condition.not) + option('not', 'не равно', condition.not))}
      ${list('value', 'Значение', valueOptions(part, condition), condition.field === '')}
      <button class="button button--icon finder__remove" type="button" data-once data-remove="${index}" data-key="remove-${index}" aria-label="Убрать условие ${index + 1}">${icon('close')}</button></div></li>`;
  }

  function conditionsHtml(part, conditions) {
    return conditions.map((condition, index) => conditionRow(part, condition, index)).join('');
  }

  // named: the wrong item. A record is marked in the list; when nothing or not everything is found, the query is.
  function lineOf({ conditions }, named = null) {
    const isNamed = ['nothing', 'missed'].includes(named);
    return `<div class="finder__asked${isNamed ? ' is-wrong' : ''}" data-item>${lineHtml(queryHtml(conditions.filter(isFilled)))}${isNamed ? START_HERE : ''}</div>`;
  }

  const isRecord = id => id.startsWith('record-');

  // The reason stands under the record itself.
  function listOf(part, answer, named = null) {
    const { why } = (named && check(part, answer).wrong.find(({ id }) => id === named)) || {};
    return hitsHtml(find(part, answer), { withDay: true, named: named?.replace(/^record-/, ''), why });
  }

  function read(el) {
    return {
      period: el.querySelector('[data-key="period"]').value,
      conditions: [...el.querySelectorAll('[data-condition]')].map(row => {
        const value = key => row.querySelector(`[data-field="${key}"]`).value;
        return { field: value('field'), not: value('not') === 'not', value: value('value') };
      })
    };
  }

  // The lists stay in their places while they are used, so the keyboard keeps working, and the line with the number stays,
  // so a screen reader reads it. An «input» event tells the task to save the draft.
  function bind(el, part) {
    const list = el.querySelector('[data-conditions]');
    const add = el.querySelector('[data-key="add"]');
    const control = key => el.querySelector(`[data-key="${key}"]`);

    el.addEventListener('input', ({ target }) => {
      const row = target.closest('[data-condition]');
      if (row && target.dataset.field === 'field') {
        const values = row.querySelector('[data-field="value"]');
        values.innerHTML = valueOptions(part, { field: target.value, value: '' });
        values.disabled = target.value === '';
      }
      const answer = read(el);
      el.querySelector('[data-line]').innerHTML = lineOf(answer);
      say(el.querySelector('[data-status]'), countText(find(part, answer).length));
      el.querySelector('[data-list]').innerHTML = listOf(part, answer);
    });

    function change(conditions, focus) {
      list.innerHTML = conditionsHtml(part, conditions);
      add.disabled = conditions.length >= MAX;
      control(focus).focus();
      list.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.addEventListener('click', ({ target }) => {
      const button = target.closest('button');
      if (!button) return;
      const { conditions } = read(el);
      if (button === add) {
        change([...conditions, NEW], `field-${conditions.length}`);
        return;
      }
      const index = Number(button.dataset.remove);
      const rest = conditions.filter((condition, i) => i !== index);
      change(rest, rest.length ? `field-${Math.min(index, rest.length - 1)}` : 'add');
    });
  }

  // ---------- The solution ----------

  function review(part, answer) {
    const { right, periods, now } = part;
    const asked = kql(answer.conditions.filter(isFilled));
    const inOrder = conditions => conditions.map(condition => kql([condition])).sort().join();
    const isOther = check(part, answer).ok && inOrder(answer.conditions) !== inOrder(right.conditions);
    return [
      isOther ? reviewRow('<strong>Ваш запрос</strong>', 'Нашёл ровно то, что нужно', `<code>${esc(asked)}</code>`) : '',
      reviewRow('<strong>Период</strong>', esc(periodName(periods.find(item => idOf(item) === right.period), now)), right.reasons.period),
      ...right.conditions.map(condition => reviewRow(`<strong>${Course.logs.fields[condition.field] || esc(condition.field)}</strong>`, `<code>${esc(kql([condition]))}</code>`, right.reasons[condition.field])),
      `<li class="review__item"><div><strong>Нужные записи</strong></div>${hitsHtml(find(part, right), { withDay: true })}</li>`
    ].join('');
  }

  Course.tasks.register('search', {
    fields(part, answer, { named }) {
      const { goal, periods, now } = part;
      const found = find(part, answer);
      const period = `<label class="finder__period"><span class="tag">Период</span>
        <select class="field" data-key="period">${periods.map(item => option(idOf(item), periodName(item, now), idOf(item) === answer.period)).join('')}</select></label>`;
      const status = `<p class="finder__status" role="status"><strong class="finder__count" data-status>${countText(found.length)}</strong></p>`;
      return Course.ui.panel({ title: words().screen, aside: period + status, look: 'panel--search panel--asked' }, `<div class="finder finder--task">
        <div class="finder__controls">
          <div class="finder__goal"><p class="tag">Что нужно найти</p><p>${goal}</p></div>
          <ol class="finder__conditions" aria-label="Условия" data-conditions>${conditionsHtml(part, answer.conditions)}</ol>
          <button class="button finder__add" type="button" data-key="add"${answer.conditions.length < MAX ? '' : ' disabled'}>Добавить условие</button>
        </div>
        <div class="finder__screen"><div data-line>${lineOf(answer, named)}</div><div data-list>${listOf(part, answer, named)}</div></div>
      </div>`);
    },
    read,
    pending(part, { conditions }) {
      if (!conditions.length) return 'Добавьте хотя бы одно условие';
      const index = conditions.findIndex(condition => !isFilled(condition));
      return index < 0 ? '' : `Условие\u00a0${index + 1}: выберите ${conditions[index].field ? 'значение' : 'поле'}`;
    },
    summary: ({ wrong: [first] }) => (first ? words().summary[isRecord(first.id) ? 'extra' : first.id] : ''),
    review,
    beside: isRecord,
    label(part, id, answer) {
      const record = part.records.find(item => `record-${item.id}` === id);
      return record ? `<span class="hit">${hitHtml(record, { withDay: true })}</span>` : `<code>${esc(kql(answer.conditions))}</code>`;
    },
    bind
  });
})(globalThis.Course = globalThis.Course || {});
