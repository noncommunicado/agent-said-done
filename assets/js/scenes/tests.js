// Scenes of the chapter about tests that answer to the reader.
//
// «tests-run»: the reader runs the tests on a script before and after the change. props: {
//   title, command, legend
//   records:  [{ host, name, version, status }]   the expectation of each one is the answer of the correct script
//   scripts:  [{ id, name, script, output }]      two; script: a variant of Course.sim, output: the last lines of the real run
//   says:     { start, before, after, both }      HTML; before and after are the ids of the scripts
// }
//
// «tests-levels»: which parts take part in a test. props: {
//   legend, start                            start: the id chosen at first
//   levels: [{ id, name, caption, parts, what, example, who }]   parts: function, elk, file, script, report; the last three texts are HTML
// }
//
// «tests-signs»: cases in tabs, each with its evidence. props: {
//   title
//   cases: [{ id, name, steps, seen: [{ note, lang, lines, highlight }], cause, action }]   steps: an experiment, optional
// }
(function (Course) {
  'use strict';

  const { esc, icon, panel } = Course.ui;

  const need = (scene, props, names) => { for (const name of names) if (!props[name]) throw new Error(`${scene}: no ${name}`); };

  // ---------- The tests before and after the change ----------

  const ANSWERS = { report: 'сообщить', manual: 'проверить вручную', silent: 'молчать' };

  function answerOf(script, record) {
    const { report, manual } = Course.sim.run(script, [record]);
    return report.length ? ANSWERS.report : manual.length ? ANSWERS.manual : ANSWERS.silent;
  }

  // One entry for every record: did the test pass on the script, and has it ever failed in the runs of the reader.
  function results({ records, scripts }, { shown, ran }) {
    return records.map(record => {
      const expected = answerOf('correct', record);
      const factOf = id => answerOf(scripts.find(item => item.id === id).script, record);
      return {
        record, expected, fact: shown ? factOf(shown) : null,
        passed: shown ? factOf(shown) === expected : null,
        failedBefore: ran.filter(id => id !== shown).some(id => factOf(id) !== expected)
      };
    });
  }

  function testHtml({ passed, failedBefore }, { shown, ran }) {
    if (!shown) return '<span class="run__test muted">не запускали</span>';
    if (!passed) return `<span class="run__test run__test--bad">${icon('cross')}<strong>упал</strong></span>`;
    const past = ran.length > 1 ? `,<br>${failedBefore ? 'раньше падал' : 'ещё не падал'}` : '';
    return `<span class="run__test run__test--ok">${icon('check')}<span>прошёл${past}</span></span>`;
  }

  const aboutHtml = ({ host, name, version, status }) => `<code class="keep">${esc(host)}</code> ${esc(name)}\u00a0${version === null ? 'без версии' : esc(version)}, ${Course.sim.isInstalled(status) ? 'успешно' : `ошибка <span class="keep">${status}</span>`}`;

  // The words are always about the script that is chosen now: after a change of it the old results say nothing.
  function messageOf({ says, scripts }, { script, shown, ran }) {
    if (!shown && !ran.length && script === scripts[0].id) return says.start;
    if (!shown) return `Выбран скрипт «${esc(scripts.find(({ id }) => id === script).name)}». Нажмите «Запустить тесты».`;
    return ran.length > 1 ? says.both : says[shown];
  }

  function tableOf(props, state) {
    return Course.lesson.tableHtml({
      columns: ['Запись', 'Ожидание', 'Факт', 'Тест'],
      rows: results(props, state).map(row => ({
        cells: [aboutHtml(row.record), row.expected, row.fact === null ? '—' : row.passed ? row.fact : `<strong>${row.fact}</strong>`, testHtml(row, state)],
        accent: row.passed === false
      }))
    });
  }

  function outputHtml({ command, scripts, legend }, { shown }) {
    const output = shown ? scripts.find(({ id }) => id === shown).output : [];
    return `${Course.lesson.codeHtml({ lines: [`> ${command}`, ...output] })}${shown ? `<p class="muted">${legend}</p>` : ''}`;
  }

  function drawRun(props, { state }) {
    need('tests-run', props, ['title', 'command', 'records', 'scripts', 'says', 'legend']);
    state.script ||= props.scripts[0].id;
    state.shown ||= null; // the script of the results on the screen
    state.ran ||= []; // the scripts that were run at least once
    return panel({ title: props.title, pill: 'Имитация', look: 'panel--table run' }, `<div class="run__controls">
        <fieldset class="run__scripts"><legend class="tag">Скрипт</legend><div class="segments">${props.scripts.map(({ id, name }) => `<label class="segment">
          <input class="sr-only" type="radio" name="tests-script" value="${esc(id)}" data-key="script-${esc(id)}"${state.script === id ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}</div></fieldset>
        <button class="button button--primary" type="button" data-run data-key="run">Запустить тесты</button>
        <p class="run__message" role="status" data-run-message>${messageOf(props, state)}</p>
      </div>
      <div data-run-table>${tableOf(props, state)}</div>
      <div class="panel__foot run__output" data-run-output>${outputHtml(props, state)}</div>`);
  }

  function mountRun(el, props, { state }) {
    function show() {
      el.querySelector('[data-run-table]').innerHTML = tableOf(props, state);
      el.querySelector('[data-run-output]').innerHTML = outputHtml(props, state);
      const message = el.querySelector('[data-run-message]');
      const text = messageOf(props, state);
      if (message.dataset.said !== text) message.innerHTML = text; // the same words are not read twice
      message.dataset.said = text;
    }
    el.querySelector('[data-run-message]').dataset.said = messageOf(props, state);
    // Another script: its tests have not been run yet, so the old results go away.
    el.addEventListener('change', ({ target }) => {
      state.script = target.value;
      state.shown = null;
      show();
    });
    el.querySelector('[data-run]').addEventListener('click', () => {
      state.shown = state.script;
      if (!state.ran.includes(state.script)) state.ran.push(state.script);
      show();
    });
  }

  // ---------- Which parts take part ----------

  // The way of a record: the parts of the test are solid, the others are only outlined.
  function levelPicture({ name, caption, parts }, narrow) {
    const one = parts.includes('function');
    const has = part => parts.includes(part) || (one && part === 'script');
    const names = { function: 'одна функция внутри скрипта', elk: 'ELK', file: 'файл', script: 'скрипт', report: 'отчёт' };
    const node = (id, at, icon, title, line) => ({ id, at, icon, title, lines: [line], tone: !has(id) ? 'ghost' : id === 'script' ? 'accent' : 'paper' });
    const nodes = [
      node('elk', [1, 1], 'base', 'ELK', 'На стенде'), node('file', [2, 1], 'file', 'Файл', 'Вымышленные записи'),
      node('script', [2, 2], 'tool', 'Скрипт', one ? 'Одна функция' : 'Весь целиком'), node('report', [1, 2], 'file', 'Отчёт', 'Два раздела')
    ];
    const links = [['elk', 'file'], ['file', 'script'], ['script', 'report']].map(([from, to]) => ({ from, to, accent: has(from) && has(to), dashed: !(has(from) && has(to)) }));
    const desc = `Путь записи: ELK, файл с записями, скрипт, отчёт. В тесте участвуют: ${parts.map(part => names[part]).join(', ')}`;
    return Course.scene.draw({ type: 'scheme', props: { title: `${name} тест: ${caption}`, desc, gap: [64, 44], nodes, links } }, narrow);
  }

  const wordsHtml = ({ what, example, who }) => `<dl class="access__words">${[['Что проверяет', what], ['Пример', example], ['Кому поручить', who]]
    .map(([name, value]) => `<div><dt class="tag">${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

  // The frame is that of the scene «access»: a choice, under it the picture and the words beside or below.
  function drawLevels({ legend, levels, start }, { narrow, state }) {
    state.level ||= start;
    const level = levels.find(({ id }) => id === state.level);
    if (!level) throw new Error(`tests-levels: no level "${state.level}"`);
    return `<div class="access access--beside"><div class="access__grid">
      <fieldset class="access__switches"><legend class="tag">${esc(legend)}</legend>
        ${levels.map(({ id, name }) => `<label class="choice choice__label"><input class="check" type="radio" name="tests-level" value="${esc(id)}" data-key="level-${esc(id)}"${id === state.level ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}
      </fieldset>
      <div data-level-picture>${levelPicture(level, narrow)}</div>
      <div class="access__outcome" role="status" data-level-words>${wordsHtml(level)}</div>
    </div></div>`;
  }

  function mountLevels(el, { levels }, { narrow, state }) {
    el.addEventListener('change', ({ target }) => {
      state.level = target.value;
      const level = levels.find(({ id }) => id === state.level);
      el.querySelector('[data-level-picture]').innerHTML = levelPicture(level, narrow);
      el.querySelector('[data-level-words]').innerHTML = wordsHtml(level);
    });
  }

  // ---------- Signs that the tests cannot be trusted ----------

  const seenHtml = ({ note = '', ...code }) => `${note ? `<p>${note}</p>` : ''}${Course.lesson.codeHtml(code)}`;

  const caseHtml = ({ steps, seen, cause, action }) => `<section class="signs__part"><h3 class="tag">Что видно</h3>${seen.map(seenHtml).join('')}</section>
      <section class="signs__part"><h3 class="tag">Что случилось</h3><p>${cause}</p></section>
      <section class="signs__part"><h3 class="tag">Что сделать</h3><p>${action}</p></section>
      ${steps ? `<section class="signs__part"><h3 class="tag">Как провести опыт</h3><ol class="signs__steps">${steps.map(text => `<li>${text}</li>`).join('')}</ol></section>` : ''}`;

  // One panel for all tabs: its contents are replaced, so the scrolling box around it learns about the new height.
  function drawSigns({ title, cases }, { state }) {
    state.open ||= cases[0].id;
    return panel({ title, pill: 'Имитация', look: 'signs' }, `<div class="signs__tabs" role="tablist" aria-label="Четыре случая">${cases.map(({ id, name }) => `<button class="signs__tab" type="button" role="tab" id="signs-tab-${id}"
        aria-controls="signs-panel" aria-selected="${id === state.open}" tabindex="${id === state.open ? 0 : -1}" data-tab="${id}" data-key="tab-${id}">${esc(name)}</button>`).join('')}</div>
      <div class="signs__case" role="tabpanel" id="signs-panel" aria-labelledby="signs-tab-${state.open}" data-case>${caseHtml(cases.find(({ id }) => id === state.open))}</div>`);
  }

  function mountSigns(el, { cases }, { state }) {
    const ids = cases.map(({ id }) => id);
    function open(id) {
      state.open = id;
      for (const tab of el.querySelectorAll('[data-tab]')) {
        const isOpen = tab.dataset.tab === id;
        tab.setAttribute('aria-selected', isOpen);
        tab.tabIndex = isOpen ? 0 : -1;
        if (isOpen) tab.focus({ preventScroll: true });
      }
      const place = el.querySelector('[data-case]');
      place.setAttribute('aria-labelledby', `signs-tab-${id}`);
      place.innerHTML = caseHtml(cases.find(item => item.id === id));
    }
    const list = el.querySelector('[role=tablist]');
    list.addEventListener('click', ({ target }) => {
      const tab = target.closest('[data-tab]');
      if (tab) open(tab.dataset.tab);
    });
    list.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const at = ids.indexOf(event.target.closest('[data-tab]').dataset.tab);
      const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault(); // otherwise the arrow would turn the step
      open(ids[(next + ids.length) % ids.length]);
    });
  }

  Course.scene.register('tests-run', drawRun, { mount: mountRun });
  Course.scene.register('tests-levels', drawLevels, { mount: mountLevels });
  Course.scene.register('tests-signs', drawSigns, { mount: mountSigns });
})(globalThis.Course = globalThis.Course || {});
