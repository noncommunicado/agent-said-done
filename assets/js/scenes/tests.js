// Scenes of the chapter about tests. Two are pictures, three answer to the reader.
//
// «tests-authors»: who writes what. props: {
//   rows:     ['PC-011 сообщить', …]        two lines of the notebook with the expectations
//   result:   '7 из 7'                      what the tests say
//   captions: { you, agent, run }
// }
//
// «tests-cycle»: the agent repeats three things until the tests pass or the limit stops it. props: {
//   limit:    ['Предел:', '3 раза']          the words on the sign, on a narrow stage only the last line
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
        const [right, front] = [1.2 + screen * 0.66, 1.3 + screen + (narrow ? iso.least(0.4, 12) : 0)];
        const notes = props.notebook(iso, [0.9, front + 0.9, 0], { axis: 'x', rows: narrow ? rows.map(row => row.split(' ')[0]) : rows, accent: true });
        const you = props.person(iso, [0.95, notes.max[1] + iso.least(0.8, narrow ? 30 : 34), 0], { pose: 'show', size: iso.least(2.95, narrow ? 92 : 130) });
        const robot = props.robot(iso, [right + 1.05, 1.1, 0], { state: 'work', facing: 'left', size: iso.least(2.2, narrow ? 76 : 104) });
        const report = props.clipboard(iso, [right + iso.least(1.5, narrow ? 50 : 74), front + (narrow ? iso.least(0.9, 26) : 0.1), 0], { axis: 'x', title: 'Тесты', rows: [result], mark: 'ok' });
        return [
          iso.box({ size: [Math.max(report.max[0], robot.max[0]) + 0.5, you.max[1] + 0.35, 0], tone: 'floor' }),
          laptop, notes, you, robot, report,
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

    const callouts = (laptop, report, code, you) => [
      iso.callout({ to: laptop, text: captions.run, side: 'top' }),
      iso.callout({ to: [report.max[0], report.max[1] - 0.25, report.max[2]], text: captions.read, side: 'top' }),
      iso.callout({ to: code, text: captions.fix, side: 'bottom' }),
      iso.callout({ to: [you.max[0] - 0.3, you.max[1] - 0.3, 0.3], text: captions.stop, side: 'bottom', accent: true })
    ];

    // Along the sides of a square, the sign and the reader beyond its corner.
    function wide() {
      const side = iso.least(4.2, 235);
      const laptop = props.laptop(iso, [0.1, 0.1, 0], { axis: 'x', width: iso.least(1.5, 90) });
      const report = props.clipboard(iso, [side - 0.3, 0.1, 0], { axis: 'x', title: 'Тест', rows: ['упал'], mark: 'bad' });
      const code = props.page(iso, [side - 0.3, side - 0.5, 0], { axis: 'x', lines: 7, size: [iso.least(1.15, 66), iso.least(1.45, 84)] });
      const robot = props.robot(iso, [side * 0.56, side * 0.56, 0], { state: 'work', size: iso.least(2.2, 112) });
      const sign = props.sign(iso, [0.1, side + 0.3, 0], { lines: limit, axis: 'x', under: iso.least(0.6, 18), accent: true });
      const you = props.person(iso, [0.9, side + 0.3 + props.signSize(iso, limit).width + iso.least(1.1, 44), 0], { size: iso.least(2.95, 128) });
      const lane = 0.95;
      const back = code.min[1] + 0.35;
      return [
        iso.box({ size: [code.max[0] + 0.5, side + 0.3, 0], tone: 'floor' }),
        iso.box({ at: [0, side + 0.3, 0], size: [2.1, you.max[1] - side, 0], tone: 'floor' }),
        laptop, report, code, robot, sign, you,
        iso.path([[laptop.max[0] + 0.2, lane, 0], [report.min[0] - 0.8, lane, 0]]),
        iso.path([[side - 0.05, report.max[1] + 0.2, 0], [side - 0.05, code.min[1] - 0.12, 0]]),
        iso.path([[code.min[0] - 0.12, back, 0], [lane, back, 0], [lane, laptop.max[1] + 0.25, 0]]),
        iso.path([[lane, back + 0.15, 0], [lane, you.min[1] - 0.1, 0]], { accent: true }),
        callouts(laptop, report, code, you)
      ];
    }

    // The same way in units of the drawing: the height of a phone picture is free, so the agent and the reader stay as large as elsewhere.
    function small() {
      const px = iso.grid;
      const ground = (...place) => iso.spot(...place);
      // The middle of a sheet or of a laptop with this size stands at a place.
      const put = ([deep, wide], x, y) => { const [a, b] = ground(x, y); return [a - deep / 2, b - wide / 2, 0]; };
      const screen = px(62);
      const laptop = props.laptop(iso, put([screen * 0.66, screen], 52, 0), { axis: 'x', width: screen });
      const sheet = [px(46), px(58)];
      const report = props.clipboard(iso, put([0, sheet[0]], 112, 104), { axis: 'x', lines: 4, size: sheet, mark: 'bad' });
      const code = props.page(iso, put([0, sheet[0]], 52, 196), { axis: 'x', lines: 5, size: sheet });
      const robot = props.robot(iso, ground(40, 126), { state: 'work', size: px(82) });
      const words = limit.slice(-1);
      const sign = props.sign(iso, put([0, props.signSize(iso, words).width], -92, 62), { lines: words, axis: 'x', under: px(16), accent: true });
      const you = props.person(iso, ground(-92, 196), { size: px(92) });
      const way = (points, options) => iso.path(points.map(point => ground(...point)), options);
      return [
        iso.sheet([ground(20, -42), ground(142, 92), ground(20, 246), ground(-138, 178), ground(-138, 66)], 'iso__ground'),
        laptop, report, code, robot, sign, you,
        way([[92, 6], [116, 38]]), way([[106, 136], [84, 172]]),
        way([[26, 184], [-24, 112], [18, 26]]),
        way([[-36, 120], [-68, 168]], { accent: true }),
        callouts(laptop, report, code, you)
      ];
    }

    return iso.drawing({
      title: 'Агент повторяет цикл, пока тесты не пройдут или не сработает предел',
      desc: `Робот повторяет цикл: запускает тесты, читает ошибку, исправляет скрипт. На табличке у выхода написано: «${limit.join(' ')}». После трёх неудачных исправлений он останавливается и рассказывает вам`,
      art: narrow ? 340 : 0,
      items: narrow ? small : wide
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

  function levelPicture({ name, caption, parts }) {
    const iso = Course.scene.kit(true); // the words stand beside or below, so the picture always has the narrow form
    const { props } = Course;
    const has = part => parts.includes(part);
    return iso.drawing({
      title: `${name} тест: ${caption}`,
      desc: `Путь записи: ELK, файл с записями, скрипт, отчёт. В тесте участвуют: ${parts.map(part => ({ function: 'одна функция внутри скрипта', elk: 'ELK', file: 'файл', script: 'скрипт', report: 'отчёт' })[part]).join(', ')}`,
      art: 330,
      items() {
        const shelf = { title: 'ELK', drawers: ['', ''], deep: 1, real: false };
        const sheet = { axis: 'x', title: 'Записи', lines: 3 };
        const plan = { axis: 'x', title: 'Отчёт', lines: 2 };
        const engine = { label: 'Скрипт', on: has('script'), size: [iso.onFace(iso.measure('Скрипт', { strong: true }) + 24), 1.3, Math.max(1.3, iso.onFace(iso.lineHeight() + 30))] };
        const sizeOf = item => item.max.map((value, axis) => value - item.min[axis]);
        // Two rows, one in front of the other. A thing is placed by its left edge on the paper and by its depth.
        const at = ([w, d], left, depth) => [(depth + left + d) / 2, (depth - left - d) / 2, 0];
        const [chest, page, box, list] = [props.cabinetSize(iso, shelf).size, sizeOf(props.page(iso, [0, 0, 0], sheet)), engine.size, sizeOf(props.clipboard(iso, [0, 0, 0], plan))];
        const gap = iso.least(1.2, 34);
        const left = Math.max(chest[0] + chest[1], list[0] + list[1]); // the width of the left column
        const right = Math.max(page[0] + page[1], box[0] + box[1]);
        const middle = (wide, size) => (wide - size[0] - size[1]) / 2;
        const front = iso.least(4.6, 150);
        const cabinet = props.cabinet(iso, at(chest, middle(left, chest), 0), shelf);
        const file = props.page(iso, at(page, left + gap + middle(right, page), 0.4), sheet);
        const machine = props.machine(iso, at(box, left + gap + middle(right, box), front), engine);
        const report = props.clipboard(iso, at(list, middle(left, list), front + 0.3), plan);
        const things = { elk: cabinet, file, script: machine, report };
        // Its own piece of the floor under every thing: an accent one when it takes part in the test.
        const under = ([part, { min, max }]) => iso.box({ at: [min[0] - 0.25, min[1] - 0.25, -0.06], size: [max[0] - min[0] + 0.5, max[1] - min[1] + 0.5, has(part) ? 0.06 : 0], tone: has(part) ? 'accent' : 'floor', hatch: false });
        // One function: a small part on the roof of the script, away from its name.
        const roof = box[2];
        const lamp = [(machine.min[0] + machine.max[0]) / 2, machine.min[1] + box[1] / 2];
        const piece = iso.prism({ at: [machine.max[0] - 0.95, machine.min[1] + 0.12, roof], size: [0.76, 0.76, 0.34], radius: 0.38, tone: 'accent', hatch: false });
        const way = (from, to, part, rise = 0) => iso.hop(from, to, { rise, accent: has(part), dashed: !has(part) });
        return [
          Object.entries(things).map(under), cabinet, file, machine, report, has('function') ? piece : null,
          way([cabinet.max[0] + 0.15, cabinet.min[1] - 0.15, 0.9], [file.min[0] - 0.15, file.max[1] + 0.15, 0.9], 'elk'),
          way([file.max[0] + 0.05, file.max[1] + 0.2, 0.75], [lamp[0] - 0.3, lamp[1] + 0.25, roof + 0.05], 'file', -0.15),
          way([machine.min[0] - 0.1, machine.max[1] + 0.1, 0.6], [report.max[0] + 0.1, report.min[1] - 0.1, 0.8], 'report'),
          iso.callout({ to: has('function') ? [piece.max[0] - 0.05, piece.min[1] + 0.35, roof + 0.2] : [report.min[0], report.max[1] - 0.2, 0.2], text: caption, side: 'bottom', accent: true })
        ];
      }
    });
  }

  const wordsHtml = ({ what, example, who }) => `<dl class="access__words">${[['Что проверяет', what], ['Пример', example], ['Кому поручить', who]]
    .map(([name, value]) => `<div><dt class="tag">${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

  // The frame is that of the scene «access»: a choice, under it the picture and the words beside or below.
  function drawLevels({ legend, levels, start }, { state }) {
    state.level ||= start;
    const level = levels.find(({ id }) => id === state.level);
    if (!level) throw new Error(`tests-levels: no level "${state.level}"`);
    return `<div class="access access--beside"><div class="access__grid">
      <fieldset class="access__switches"><legend class="tag">${esc(legend)}</legend>
        ${levels.map(({ id, name }) => `<label class="choice choice__label"><input class="check" type="radio" name="tests-level" value="${esc(id)}" data-key="level-${esc(id)}"${id === state.level ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}
      </fieldset>
      <div data-level-picture>${levelPicture(level)}</div>
      <div class="access__outcome" role="status" data-level-words>${wordsHtml(level)}</div>
    </div></div>`;
  }

  function mountLevels(el, { levels }, { state }) {
    el.addEventListener('change', ({ target }) => {
      state.level = target.value;
      const level = levels.find(({ id }) => id === state.level);
      el.querySelector('[data-level-picture]').innerHTML = levelPicture(level);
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

  Course.scene.register('tests-authors', authors);
  Course.scene.register('tests-cycle', cycle);
  Course.scene.register('tests-run', drawRun, { mount: mountRun });
  Course.scene.register('tests-levels', drawLevels, { mount: mountLevels });
  Course.scene.register('tests-signs', drawSigns, { mount: mountSigns });
})(globalThis.Course = globalThis.Course || {});
