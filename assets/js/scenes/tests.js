// Scenes of the chapter about tests. Two are pictures, three answer to the reader.
//
// «tests-authors»: who writes what. props: {
//   rows:     ['PC-011 сообщить', …]        two lines of the notebook with the expectations
//   result:   '7 из 7'                      what the tests say
//   captions: { you, agent, run }
// }
//
// «tests-cycle»: the agent repeats three things until the tests pass or the limit stops it. props: {
//   limit:    ['Не больше', 'трёх раз']     the words on the sign
//   captions: { run, read, fix, stop }
// }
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

  // ---------- Who writes what ----------

  function authors({ rows, result, captions }, { iso, narrow }) {
    need('tests-authors', captions, ['you', 'agent', 'run']);
    const { props } = Course;
    return iso.drawing({
      title: 'Вы пишете ожидания, агент пишет код тестов',
      desc: `Человек стоит у блокнота с ожиданиями: ${rows.join(', ')}. Робот с карандашом пишет код на ноутбуке. Тесты сравнили вывод скрипта с ожиданиями: ${result}`,
      items() {
        const screen = iso.least(1.9, narrow ? 74 : 124);
        const laptop = props.laptop(iso, [1.2, 1.3, 0], { axis: 'x', width: screen });
        const [right, front] = [1.2 + screen * 0.66, 1.3 + screen];
        const notes = props.notebook(iso, [0.9, front + 0.9, 0], { axis: 'x', rows: narrow ? rows.map(row => row.split(' ')[0]) : rows, accent: true });
        const you = props.person(iso, [0.95, notes.max[1] + (narrow ? 0.75 : 0.62), 0], { pose: 'show', size: iso.least(2.95, narrow ? 92 : 130) });
        const robot = props.robot(iso, [right + 1.05, 1.1, 0], { state: 'work', facing: 'left', size: iso.least(2.2, narrow ? 76 : 104) });
        const report = props.clipboard(iso, [right + (narrow ? 1.5 : 1.9), front - 0.1, 0], { axis: 'x', title: 'Тесты', rows: [result], mark: 'ok' });
        const lane = front - 0.35;
        return [
          iso.box({ size: [Math.max(report.max[0], robot.max[0]) + 0.5, you.max[1] + 0.35, 0], tone: 'floor' }),
          laptop, notes, you, robot, report,
          iso.path([[right + 0.2, lane, 0], [report.min[0] + 0.1, lane, 0], [report.min[0] + 0.1, report.min[1] - 0.08, 0]]),
          iso.path([[1.7, notes.min[1] - 0.05, 0], [1.7, front + 0.12, 0]], { accent: true }),
          iso.callout({ to: [you.min[0] + 0.3, you.min[1] + 0.3, you.max[2]], text: captions.you, side: 'top', accent: true }),
          iso.callout({ to: [robot.min[0] + 0.3, robot.min[1] + 0.3, robot.max[2] - 0.2], text: captions.agent, side: 'top' }),
          iso.callout({ to: report, text: captions.run, side: 'bottom' })
        ];
      }
    });
  }

  // ---------- The cycle with a limit ----------

  function cycle({ limit, captions }, { iso, narrow }) {
    need('tests-cycle', captions, ['run', 'read', 'fix', 'stop']);
    const { props } = Course;
    return iso.drawing({
      title: 'Агент повторяет цикл, пока тесты не пройдут или не сработает предел',
      desc: `Робот повторяет цикл: запускает тесты, читает ошибку, исправляет скрипт. На табличке у выхода написано: «${limit.join(' ')}». После трёх неудачных исправлений он останавливается и рассказывает вам`,
      art: narrow ? 300 : 0,
      items() {
        const side = iso.least(4.2, narrow ? 150 : 235); // of the square the way goes along
        const laptop = props.laptop(iso, [0.1, 0.1, 0], { axis: 'x', width: iso.least(1.5, narrow ? 56 : 90) });
        const report = props.clipboard(iso, [side - 0.3, 0.1, 0], { axis: 'x', title: 'Тест', rows: ['упал'], mark: 'bad' });
        const code = props.page(iso, [side - 0.3, side - 0.5, 0], { axis: 'x', lines: narrow ? 5 : 7, size: [iso.least(1.15, narrow ? 44 : 66), iso.least(1.45, narrow ? 54 : 84)] });
        const robot = props.robot(iso, [side * 0.56, side * 0.56, 0], { state: 'work', size: iso.least(2.2, narrow ? 78 : 112) });
        const board = props.signSize(iso, limit);
        const sign = props.sign(iso, [0.1, side + 0.55, 0], { lines: limit, axis: 'x', under: iso.least(0.6, 18), accent: true });
        const you = props.person(iso, [0.9, side + 0.55 + board.width + (narrow ? 0.7 : 0.75), 0], { size: iso.least(2.95, narrow ? 88 : 128) });
        const lane = 0.95;
        const back = code.min[1] + 0.35;
        return [
          iso.box({ size: [report.max[0] + 0.5, you.max[1] + 0.3, 0], tone: 'floor' }),
          laptop, report, code, robot, sign, you,
          iso.path([[laptop.max[0] + 0.2, lane, 0], [report.min[0] - 0.15, lane, 0]]),
          iso.path([[side - 0.05, report.max[1] + 0.2, 0], [side - 0.05, code.min[1] - 0.12, 0]]),
          iso.path([[code.min[0] - 0.12, back, 0], [lane, back, 0], [lane, laptop.max[1] + 0.25, 0]]),
          iso.path([[lane, back + 0.15, 0], [lane, you.min[1] - 0.1, 0]], { accent: true }),
          iso.callout({ to: laptop, text: captions.run, side: 'top' }),
          iso.callout({ to: [report.max[0], report.min[1] + 0.3, report.max[2] - 0.1], text: captions.read, side: 'top' }),
          iso.callout({ to: code, text: captions.fix, side: 'bottom' }),
          iso.callout({ to: [you.max[0] - 0.3, you.max[1] - 0.3, 0.3], text: captions.stop, side: 'bottom', accent: true })
        ];
      }
    });
  }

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
    const past = ran.length > 1 ? `, ${failedBefore ? 'раньше падал' : 'ещё не падал'}` : '';
    return `<span class="run__test run__test--ok">${icon('check')}<span>прошёл${past}</span></span>`;
  }

  const aboutHtml = ({ host, name, version, status }) => `<code class="keep">${esc(host)}</code> ${esc(name)}\u00a0${version === null ? 'без версии' : esc(version)}, ${Course.sim.isInstalled(status) ? 'успешно' : `ошибка\u00a0${status}`}`;

  const messageOf = ({ says }, { shown, ran }) => (!shown && !ran.length ? says.start : ran.length > 1 ? says.both : says[ran[0]]);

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

  function levelPicture({ name, caption, parts }) {
    const iso = Course.scene.kit(true); // the words stand beside or below, so the picture always has the narrow form
    const { props } = Course;
    const has = part => parts.includes(part);
    return iso.drawing({
      title: `${name} тест: ${caption}`,
      desc: `Путь записи: ELK, файл с записями, скрипт, отчёт. В тесте участвуют: ${parts.map(part => ({ function: 'одна функция внутри скрипта', elk: 'ELK', file: 'файл', script: 'скрипт', report: 'отчёт' })[part]).join(', ')}`,
      art: 250,
      items() {
        const shelf = { title: 'ELK', drawers: ['', ''], deep: 1.1, real: false };
        const chest = props.cabinetSize(iso, shelf).size;
        const gap = iso.least(0.7, 24);
        // Around a square, clockwise: ELK on the left, the file behind, the script on the right, the report in front.
        const cabinet = props.cabinet(iso, [0.3, 0.3 + iso.least(1.2, 34), 0], shelf);
        const far = 0.3 + chest[0] + gap;
        const file = props.page(iso, [far, 0.3, 0], { axis: 'x', title: 'Записи', lines: 3 });
        const machine = props.machine(iso, [file.max[0] + gap + 0.5, 0.5, 0], { label: 'Скрипт', on: has('script') });
        const report = props.clipboard(iso, [machine.min[0] + 0.4, Math.max(cabinet.max[1], machine.max[1] + gap + 0.3), 0], { axis: 'x', title: 'Отчёт', lines: 3 });
        const things = { elk: cabinet, file, script: machine, report };
        const under = ({ min, max }) => iso.box({ at: [min[0] - 0.22, min[1] - 0.22, 0], size: [max[0] - min[0] + 0.44, max[1] - min[1] + 0.44, 0], tone: 'accent' });
        const cog = iso.prism({ at: [machine.max[0] + 0.35, machine.min[1] + 0.3, 0], size: [0.7, 0.7, 0.4], radius: 0.35, tone: 'accent' });
        return [
          iso.box({ size: [cog.max[0] + 0.35, report.max[1] + 0.4, 0], tone: 'floor' }),
          Object.entries(things).filter(([part]) => has(part)).map(([, thing]) => under(thing)),
          cabinet, file, machine, report, has('function') ? cog : null,
          iso.path([[1, cabinet.min[1] - 0.25, 0], [1, 0.8, 0], [file.min[0] - 0.12, 0.8, 0]], { dashed: !has('elk'), accent: has('elk') }),
          iso.path([[file.max[0] + 0.25, 1, 0], [machine.min[0] - 0.12, 1, 0]], { dashed: !has('file'), accent: has('file') }),
          iso.path([[machine.min[0] + 0.45, machine.max[1] + 0.25, 0], [machine.min[0] + 0.45, report.min[1] - 0.12, 0]], { dashed: !has('report'), accent: has('report') }),
          iso.callout({ to: has('function') ? cog : has('elk') ? [cabinet.min[0] + 0.1, cabinet.max[1] - 0.1, 0.3] : report, text: caption, side: 'bottom', accent: true })
        ];
      }
    });
  }

  const wordsHtml = ({ what, example, who }) => `<dl class="access__words">${[['Что проверяет', what], ['Пример', example], ['Кому поручить', who]]
    .map(([name, value]) => `<div><dt class="tag">${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

  // The frame is that of the scene «access»: a picture, a choice under it, words beside or below.
  function drawLevels({ legend, levels, start }, { state }) {
    state.level ||= start;
    const level = levels.find(({ id }) => id === state.level);
    if (!level) throw new Error(`tests-levels: no level "${state.level}"`);
    return `<div class="access access--beside"><div class="access__grid">
      <div data-level-picture>${levelPicture(level)}</div>
      <fieldset class="access__switches"><legend class="tag">${esc(legend)}</legend>
        ${levels.map(({ id, name }) => `<label class="choice choice__label"><input class="check" type="radio" name="tests-level" value="${esc(id)}" data-key="level-${esc(id)}"${id === state.level ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}
      </fieldset>
      <div class="access__outcome" role="status" data-level-words>${wordsHtml(level)}</div>
    </div></div>`;
  }

  function mountLevels(el, { levels }, { state }) {
    el.addEventListener('change', ({ target }) => {
      state.level = target.value;
      const level = levels.find(({ id }) => id === state.level);
      el.querySelector('[data-level-picture]').innerHTML = levelPicture(level);
      const words = el.querySelector('[data-level-words]');
      words.innerHTML = wordsHtml(level);
      words.scrollIntoView({ block: 'nearest' }); // where not everything fits; otherwise nothing moves
    });
  }

  // ---------- Signs that the tests cannot be trusted ----------

  const seenHtml = ({ note = '', ...code }) => `${note ? `<p>${note}</p>` : ''}${Course.lesson.codeHtml(code)}`;

  const caseHtml = ({ id, steps, seen, cause, action }, isOpen) => `<div class="signs__case" role="tabpanel" id="signs-panel-${id}" aria-labelledby="signs-tab-${id}" data-case="${id}"${isOpen ? '' : ' hidden'}>
      ${steps ? `<section class="signs__part"><h3 class="tag">Опыт</h3><ol class="signs__steps">${steps.map(text => `<li>${text}</li>`).join('')}</ol></section>` : ''}
      <section class="signs__part"><h3 class="tag">Что видно</h3>${seen.map(seenHtml).join('')}</section>
      <section class="signs__part"><h3 class="tag">Что случилось</h3><p>${cause}</p></section>
      <section class="signs__part"><h3 class="tag">Что сделать</h3><p>${action}</p></section>
    </div>`;

  function drawSigns({ title, cases }, { state }) {
    state.open ||= cases[0].id;
    return panel({ title, pill: 'Имитация', look: 'signs' }, `<div class="signs__tabs" role="tablist" aria-label="Четыре случая">${cases.map(({ id, name }) => `<button class="signs__tab" type="button" role="tab" id="signs-tab-${id}"
        aria-controls="signs-panel-${id}" aria-selected="${id === state.open}" tabindex="${id === state.open ? 0 : -1}" data-tab="${id}" data-key="tab-${id}">${esc(name)}</button>`).join('')}</div>
      ${cases.map(item => caseHtml(item, item.id === state.open)).join('')}`);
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
      for (const item of el.querySelectorAll('[data-case]')) item.hidden = item.dataset.case !== id;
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

  Course.scene.register('tests-authors', authors);
  Course.scene.register('tests-cycle', cycle);
  Course.scene.register('tests-run', drawRun, { mount: mountRun });
  Course.scene.register('tests-levels', drawLevels, { mount: mountLevels });
  Course.scene.register('tests-signs', drawSigns, { mount: mountSigns });
})(globalThis.Course = globalThis.Course || {});
