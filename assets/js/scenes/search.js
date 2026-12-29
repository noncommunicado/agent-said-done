// A search screen like the one of Kibana. Everything it finds is counted by core/search.js.
// props: { title, badge, records, now, period, show } and what belongs to the view; badge is optional.
//   show: 'chart'   the same search in different periods: bars over time, the first and the last record
//     periods: [period, …]                             the choice; period is the one at the start
//     scope: { text, field, value }                    the condition in words, without KQL
//   show: 'rows'    conditions that take away what is not needed, one after another
//     switches: [{ id, text, field, value, not }]      all of them are off at the start
//   show: 'check'   a query is tried on a record that is certainly there
//     queries: [{ id, text, conditions }]              the choice, the first one at the start
//     known: { text, back, field, value }              the button that adds the condition; back: its words when it is pressed
//     says: { queryId: ['HTML', 'HTML'] }              what comes out, without the known record and with it
//     reply: 'HTML'                                    shown when a query has found the known record
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const { run, range, idOf, bars, busiest, clockOf, isOneDay, rangeText } = Course.search;
  const { periodWords, periodName, hitHtml, hitsHtml, queryHtml, lineHtml, countText } = Course.finder;

  const NAME = 'finder'; // of the radio buttons and marks; there is one scene on a page

  // Everything that can stand in a place lies there, only one of it is visible: the place is as large as the largest one.
  // look: ' finder__sizer--wide' keeps the place only where the panel stands in the middle of the stage, not on a phone.
  const roomy = (content, others, look = '') => `<div class="finder__room"><div data-live>${content}</div>${
    others.map(html => `<div class="finder__sizer${look}" aria-hidden="true">${html}</div>`).join('')}</div>`;

  // The name of a computer or a server stays in one line.
  const keepNames = html => html.replace(/\b[A-Z]{2,}-\d+/g, '<span class="keep">$&</span>');

  // options: [[id, text], …]
  const segments = (kind, legend, look, options, chosen) => `<fieldset class="finder__set">${legend}<div class="segments${look}">${
    options.map(([id, text]) => `<label class="segment"><input class="sr-only" type="radio" name="${NAME}-${kind}" value="${esc(id)}"${id === chosen ? ' checked' : ''}><span>${esc(text)}</span></label>`).join('')}</div></fieldset>`;

  const statusHtml = content => `<p class="finder__status" role="status" data-status>${content}</p>`;
  const countHtml = (count, total) => `<strong class="finder__count">${countText(count, total)}</strong>`;

  // ---------- «chart» ----------

  function barsHtml(list, span) {
    const most = Math.max(...list.map(({ count }) => count));
    const edge = time => { const { day, clock } = clockOf(time); return isOneDay(span) ? clock : `${day} ${clock}`; };
    return `<div aria-hidden="true"><div class="finder__bars">${list.map(({ count }) => `<div class="finder__part">${
      count ? `<span class="finder__number">${count}</span><span class="finder__bar" style="--share: ${count / most}"></span>` : ''}</div>`).join('')}</div>
      <div class="split finder__axis"><span>${edge(span.from)}</span><span>${edge(span.to)}</span></div></div>`;
  }

  function peakText(list, span) {
    const top = busiest(list);
    if (!top) return '';
    return isOneDay(span) ? `Больше всего записей с\u00a0${clockOf(top.from).clock} до\u00a0${clockOf(top.to).clock}` : `Больше всего записей: ${rangeText(top)}`;
  }

  const chart = {
    begin(props, state) {
      state.period ??= idOf(props.period);
      if (!props.periods.some(period => idOf(period) === state.period)) throw new Error(`search: the period "${state.period}" is not in the list`);
    },
    find: ({ records, now, scope }, period) => run(records, { now, period, conditions: [scope] }),
    status(props, state) {
      const period = props.periods.find(item => idOf(item) === state.period);
      return `${countHtml(chart.find(props, period).length)} <span class="muted">${rangeText(range(period, props.now))}</span>`;
    },
    view(props, period) {
      const found = chart.find(props, period);
      if (!found.length) return `<p class="finder__nothing">Ничего не найдено ${periodWords(period).empty || 'за\u00a0этот период'}</p>`;
      const span = range(period, props.now);
      const list = bars(found, span);
      const ends = found.length > 1 ? [['Первая', found[0]], ['Последняя', found.at(-1)]] : [['Запись', found[0]]];
      return `${barsHtml(list, span)}<p class="finder__peak">${peakText(list, span)}</p>
        <dl class="finder__ends">${ends.map(([name, record]) => `<div class="finder__end"><dt class="tag">${name}</dt><dd class="hit">${hitHtml(record, { withDay: !isOneDay(span) })}</dd></div>`).join('')}</dl>`;
    },
    controls: ({ periods, now }, state) => segments('period', '<legend class="tag">Период</legend>', ' finder__segments',
      periods.map(period => [idOf(period), periodWords(period).short || periodName(period, now)]), state.period),
    screen: (props, state) => `<div class="finder__head"><p class="finder__scope">${esc(props.scope.text)}</p>${statusHtml(chart.status(props, state))}</div>
      <div class="finder__room">${props.periods.map(period => `<div class="finder__view" data-period="${esc(idOf(period))}"${idOf(period) === state.period ? '' : ' data-off'}>${chart.view(props, period)}</div>`).join('')}</div>`,
    update(el, props, state) {
      for (const view of el.querySelectorAll('[data-period]')) view.toggleAttribute('data-off', view.dataset.period !== state.period);
    }
  };

  // ---------- «rows» ----------

  const rows = {
    begin(props, state) { state.on ??= []; }, // in the order of switching on
    conditions: ({ switches }, on) => switches.filter(({ id }) => on.includes(id)),
    find: (props, on) => run(props.records, { now: props.now, period: props.period, conditions: rows.conditions(props, on) }),
    status: (props, { on }) => countHtml(rows.find(props, on).length, rows.find(props, []).length),
    // The condition that came last is the one to look at.
    query: (props, on) => queryHtml(rows.conditions(props, on), { accent: props.switches.find(({ id }) => id === on.at(-1)) }),
    list: (props, on) => hitsHtml(rows.find(props, on), { withDay: !isOneDay(range(props.period, props.now)) }),
    controls: ({ switches }, { on }) => `<fieldset class="finder__set finder__switches"><legend class="tag">Условия</legend>${
      switches.map(({ id, text }) => `<label class="choice choice__label"><input class="check" type="checkbox" name="${NAME}-switch" value="${esc(id)}"${on.includes(id) ? ' checked' : ''}><span>${keepNames(esc(text))}</span></label>`).join('')}</fieldset>`,
    screen: (props, state) => `${lineHtml(roomy(rows.query(props, state.on), [rows.query(props, props.switches.map(({ id }) => id))]))}
      ${statusHtml(rows.status(props, state))}
      <div data-rows>${roomy(rows.list(props, state.on), [rows.list(props, [])], ' finder__sizer--wide')}</div>`,
    update(el, props, { on }) {
      el.querySelector('[data-kql] [data-live]').innerHTML = rows.query(props, on);
      el.querySelector('[data-rows] [data-live]').innerHTML = rows.list(props, on);
    }
  };

  // ---------- «check» ----------

  const check = {
    begin(props, state) {
      state.query ??= props.queries[0].id;
      state.isKnown ??= false; // stays when the query changes: the new one is tried on the same record
    },
    states: ({ queries }) => queries.flatMap(({ id }) => [false, true].map(isKnown => ({ query: id, isKnown }))),
    asked: ({ queries }, { query }) => queries.find(({ id }) => id === query).conditions,
    conditions: (props, state) => [...check.asked(props, state), ...(state.isKnown ? [props.known] : [])],
    find: (props, state) => run(props.records, { now: props.now, period: props.period, conditions: check.conditions(props, state) }),
    count: (props, state) => countHtml(check.find(props, state).length),
    query: (props, state) => queryHtml(check.conditions(props, state), { accent: check.asked(props, state)[0], accentValue: true }),
    list(props, state) {
      const found = check.find(props, state);
      return found.length ? hitsHtml(found, { withDay: true }) : ''; // the words under it say that there is nothing
    },
    words(props, state) {
      const text = `<span>${props.says[state.query][Number(state.isKnown)]}</span>`;
      if (!state.isKnown) return `<p class="finder__says">${text}</p>`;
      const isFound = check.find(props, state).length > 0;
      return `<p class="finder__says finder__says--${isFound ? 'ok' : 'bad'}">${icon(isFound ? 'check' : 'cross')}${text}</p>${isFound && props.reply ? `<p class="callout">${props.reply}</p>` : ''}`;
    },
    controls: (props, state) => segments('query', '<legend class="sr-only">Запрос</legend>', '', props.queries.map(({ id, text }) => [id, text]), state.query),
    button: ({ known }, { isKnown }) => esc(isKnown ? known.back : known.text),
    screen(props, state) {
      const states = check.states(props);
      return `${lineHtml(roomy(check.query(props, state), states.map(item => check.query(props, item))))}
        <div class="finder__tried"><button class="button finder__known" type="button" data-key="known">${check.button(props, state)}</button>
          <p class="finder__status" data-count>${check.count(props, state)}</p></div>
        <div class="finder__room"><div class="finder__outcome"><div data-list>${check.list(props, state)}</div><div class="finder__words" role="status" data-words>${check.words(props, state)}</div></div>
          ${states.map(item => `<div class="finder__outcome finder__sizer finder__sizer--wide" aria-hidden="true"><div>${check.list(props, item)}</div><div class="finder__words">${check.words(props, item)}</div></div>`).join('')}</div>`;
    },
    update(el, props, state) {
      el.querySelector('[data-kql] [data-live]').innerHTML = check.query(props, state);
      el.querySelector('[data-key="known"]').innerHTML = check.button(props, state);
      el.querySelector('[data-count]').innerHTML = check.count(props, state);
      el.querySelector('[data-list]').innerHTML = check.list(props, state);
      el.querySelector('[data-words]').innerHTML = check.words(props, state);
    }
  };

  // ---------- The scene ----------

  const VIEWS = { chart, rows, check };

  function draw(props, { state }) {
    const view = Object.hasOwn(VIEWS, props.show) ? VIEWS[props.show] : null;
    if (!view) throw new Error(`search: show is "${props.show}", it can be ${Object.keys(VIEWS).join(', ')}`);
    view.begin(props, state);
    // Kibana shows the period at the top; here it is a line in the head, unless it can be chosen.
    const note = props.periods ? '' : periodName(props.period, props.now);
    return Course.ui.panel({ title: props.title, note, pill: props.badge }, `<div class="finder finder--${props.show}">
      <div class="finder__controls">${view.controls(props, state)}</div>
      <div class="finder__screen">${view.screen(props, state)}</div></div>`);
  }

  // Only what has been found changes: the controls keep the focus, and a screen reader reads the new words.
  function mount(el, props, { state }) {
    const view = VIEWS[props.show];
    const update = () => {
      const status = el.querySelector('[data-status]');
      if (status) status.innerHTML = view.status(props, state);
      view.update(el, props, state);
    };
    el.addEventListener('change', ({ target: { name, value, checked } }) => {
      if (name === `${NAME}-period`) state.period = value;
      if (name === `${NAME}-query`) state.query = value;
      if (name === `${NAME}-switch`) state.on = [...state.on.filter(id => id !== value), ...(checked ? [value] : [])];
      update();
    });
    el.querySelector('[data-key="known"]')?.addEventListener('click', () => {
      state.isKnown = !state.isKnown;
      update();
    });
  }

  Course.scene.register('search', draw, { mount });
})(globalThis.Course = globalThis.Course || {});
