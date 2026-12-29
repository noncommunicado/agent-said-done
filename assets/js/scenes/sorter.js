// The way of records through the conditions of a script: every record is a line that goes from left to right.
// It stops at the condition it does not pass, the others get into the report.
// props: {
//   records: [{ name, version, outcome, stop, mark, lost, note }]
//            name ('NetPult' by default), version (null: there is none), outcome: ok, failed;
//            stop: the number of the condition that stops the record; none: it gets into the report;
//            mark: ok, bad: a sign of the check; note: { text, accent }: what to say about the record;
//            lost: { text }: it had to get into the report
//   frames:  [{ lines, accent, off, falls, note }]   lines: the question; off: nobody has put this condition into the script;
//            falls: the answer that takes a record out of the report, 'нет' by default; note: { text } over the condition
//   report, aside     words for the two ends; aside is a list of lines
//   list:     { title, rows }    the list that the last condition looks into
//   expected: { title, rows }    the answer written before the run
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const num = value => Math.round(value * 10) / 10;
  const MAX_FRAMES = 3;

  function check(records, frames) {
    const { length } = frames;
    if (length < 1 || length > MAX_FRAMES) throw new Error(`sorter: ${length} frames, 1 to ${MAX_FRAMES} are possible`);
    if (!records.length) throw new Error('sorter: no records');
    for (const { name = 'NetPult', version, stop } of records) {
      if (stop === undefined || (Number.isInteger(stop) && stop >= 1 && stop <= length)) continue;
      throw new Error(`sorter: record "${name} ${version}" has stop ${JSON.stringify(stop)}, 1 to ${length} are possible`);
    }
  }

  const nameOf = ({ name = 'NetPult', version }) => `${name} ${version === null ? 'без версии' : version}`;
  const OUTCOMES = { ok: 'успешно', failed: 'ошибка' };

  function draw({ records, frames, report = 'Отчёт', aside = ['Не в', 'отчёте'], list = null, expected = null }, { iso, narrow }) {
    check(records, frames);
    const width = narrow ? 300 : 540;
    const row = iso.lineHeight();
    const small = row * 0.92;
    const EDGE = narrow ? 5 : 6;
    const say = (lines, x, top, name, height = row) => `<text class="${name}">${lines.map((text, i) => `<tspan x="${num(x)}" y="${num(top + (i + 0.5) * height)}" dy="${iso.TO_BASELINE}">${esc(text)}</tspan>`).join('')}</text>`;
    const plate = (name, x, y, wide, high, radius = 8) => `<rect class="${name}" data-plate x="${num(x)}" y="${num(y)}" width="${num(wide)}" height="${num(high)}" rx="${radius}"/>`;

    // The columns: the record, the conditions, the end. Every plate is as wide as its words and their padding.
    const STRONG = { strong: true };
    const isOne = frames.length === 1;
    const PAD = narrow ? 6 : frames.length > 2 ? 9 : 11;
    const TIGHT = 6; // the same where a wide font leaves no room
    const widest = (lines, options = STRONG) => Math.max(0, ...lines.map(text => iso.measure(text, options)));
    const wordsIn = (short, inThree) => ({ name = 'NetPult', version, outcome }) => {
      if (inThree && version === null) return [name, 'без', 'версии'];
      const said = version === null ? 'без версии' : version;
      if (outcome) return [name, `${said}, ${short ? (outcome === 'ok' ? 'ок' : 'сбой') : OUTCOMES[outcome]}`];
      return narrow || iso.measure(`${name} ${said}`, STRONG) > 130 ? [name, said] : [`${name} ${said}`];
    };
    const ends = [records.some(({ stop }) => stop === undefined) && report, records.some(({ stop }) => stop !== undefined) && aside.join(' ')].filter(Boolean);
    const FREE = 8; // between two questions
    const textOf = ({ lines, off, note }, i) => (narrow && !isOne ? `${i + 1}. ` : '') + lines.join(' ') + (off && !note ? ' (забыли)' : '');

    // The answers on the lines, and on a phone the equal gaps between them and the plates.
    const other = answer => (answer === 'нет' ? 'да' : 'нет');
    const answerOf = ({ stop }, i) => { const { falls = 'нет' } = frames[i]; return i === stop - 1 ? falls : other(falls); };
    const wideOf = answer => iso.measure(answer, STRONG) + (narrow ? 11 : 16);
    const answers = frames.map((_, i) => Math.max(...records.filter(({ stop }) => stop === undefined || i < stop).map(record => wideOf(answerOf(record, i))), 0));
    const airOf = length => (length - answers.reduce((sum, value) => sum + value, 0)) / (frames.length + 1);

    // The words at the end stand in one line when the conditions leave them the room, and in two when they do not.
    // The questions stand over their conditions; on a phone they are a numbered list above.
    // short: the outcome of a record in fewer letters, and less air in the plates.
    const plan = ([max, short]) => {
      const [wordsOf, pad] = [wordsIn(narrow || short, narrow && short), short ? TIGHT : PAD];
      const chip = Math.max(narrow ? (short ? 60 : 76) : short ? 90 : 116, widest(records.flatMap(wordsOf)) + 2 * PAD + (narrow && !short ? 2 : 0));
      const from = EDGE + chip;
      const end = Math.max(narrow ? (isOne ? 84 : 62) : short ? 70 : 84, widest(ends.flatMap(text => iso.wrap(text, max, STRONG))) + 2 * PAD);
      const length = width - EDGE - end - from;
      const ask = room => frames.map((frame, i) => iso.wrap(textOf(frame, i), room, STRONG));
      const base = { wordsOf, chip, from, pad, end, max, length };
      if (narrow) return { ...base, questions: ask(width - 2 * EDGE - 16), fits: airOf(length) >= 4 };
      for (const room of [260, length / frames.length - 2 * pad - FREE]) {
        const questions = ask(room);
        const needs = questions.map(lines => widest(lines) + 2 * pad);
        const rest = length - needs.reduce((sum, value) => sum + value, 0);
        if (rest >= FREE * frames.length) return { ...base, questions, lanes: needs.map(value => value + rest / frames.length), fits: true };
      }
      return { ...base, questions: ask(length / frames.length - 2 * pad), lanes: frames.map(() => length / frames.length), fits: false };
    };
    const plans = (narrow ? [[100], [84], [56], [56, true]] : [[130], [100], [76], [76, true]]).map(plan);
    const { wordsOf, chip, from, pad: padOf, end, max: endMax, length, questions, lanes } = plans.find(({ fits }) => fits) || plans.at(-1);
    const till = width - EDGE - end;
    const gates = !narrow ? lanes.map((lane, i) => from + lanes.slice(0, i).reduce((sum, value) => sum + value, 0) + lane / 2)
      : answers.map((value, i) => from + airOf(length) * (i + 1) + answers.slice(0, i).reduce((sum, one) => sum + one, 0) + value / 2);

    let y = EDGE;
    let head = '';
    const room = width - 2 * EDGE;
    const notes = frames.map(({ note }, i) => (note ? iso.wrap(note.text, narrow ? room : isOne ? 260 : lanes[i] * 1.5) : []));
    const above = Math.max(0, ...notes.map(lines => lines.length)) * small;
    if (narrow) {
      frames.forEach(({ accent, off }, i) => {
        const high = questions[i].length * row + 8;
        head += `<g class="way__gate${accent ? ' way__gate--accent' : ''}${off ? ' way__gate--off' : ''}">${plate('way__question', EDGE, y, room, high)}${say(questions[i], width / 2, y + 4, 'way__ask')}</g>`;
        y += high + 6;
        if (notes[i].length) { head += say(notes[i], width / 2, y, 'way__note', small); y += notes[i].length * small + 6; }
      });
    } else {
      const high = Math.max(...questions.map(lines => lines.length)) * row + 12;
      frames.forEach(({ accent, off }, i) => {
        const wide = widest(questions[i]) + 2 * padOf;
        if (notes[i].length) head += say(notes[i], gates[i], y + above - 3 - notes[i].length * small, 'way__note', small);
        head += `<g class="way__gate${accent ? ' way__gate--accent' : ''}${off ? ' way__gate--off' : ''}">${plate('way__question', gates[i] - wide / 2, y + above + 4, wide, high)}${say(questions[i], gates[i], y + above + 4 + (high - questions[i].length * row) / 2, 'way__ask')}</g>`;
      });
      y += above + 4 + high;
    }
    if (list) {
      const lines = [`${list.title}: ${list.rows.join(', ')}`];
      const wide = iso.measure(lines[0]) + 24;
      const x = Math.min(Math.max(gates.at(-1) - wide / 2, EDGE), width - EDGE - wide);
      head += plate('way__list', x, y + 6, wide, small + 8, 5) + say(lines, x + wide / 2, y + 10, 'way__paper', small);
      y += small + 14;
    }
    const start = y;
    y += narrow && !isOne ? 32 : 18;

    const goals = [iso.wrap(report, endMax, STRONG), iso.wrap(aside.join(' '), endMax, STRONG)];
    const high = Math.max(...records.map(record => Math.max(wordsOf(record).length, goals[record.stop === undefined ? 0 : 1].length))) * row + 12;
    // The words under a record stand to the right of the last condition; where they are too long for that, its line stops for them.
    const free = width - EDGE - gates.at(-1) - 10;
    const breaks = [];
    let body = '';
    for (const record of records) {
      const { stop, mark = '', note = null, lost = null } = record;
      const inReport = stop === undefined;
      const words = wordsOf(record);
      const goal = goals[inReport ? 0 : 1];
      const middle = y + high / 2;
      const stopAt = inReport ? till : gates[stop - 1];
      body += `<path class="way__line${inReport ? ' way__line--in' : ''}" d="M${num(from + 2)} ${num(middle)}H${num(stopAt - (inReport ? 1 : 0))}"/>`;
      if (inReport && till - gates.at(-1) > 32) body += `<path class="way__line way__line--in" d="M${num(till - 11)} ${num(middle - 5)}L${num(till - 3)} ${num(middle)}L${num(till - 11)} ${num(middle + 5)}"/>`;
      else body += `<path class="way__line way__line--out" d="M${num(stopAt)} ${num(middle)}H${num(till)}"/>`;
      body += plate('way__record', EDGE, y, chip, high) + say(words, EDGE + chip / 2, middle - words.length * row / 2, 'way__name');
      frames.forEach(({ off }, i) => {
        if (off || (!inReport && i > stop - 1)) return;
        const isStop = i === stop - 1;
        const answer = answerOf(record, i);
        const wide = wideOf(answer);
        body += `<g class="way__answer${isStop ? ' way__answer--stop' : ''}">${plate('', gates[i] - wide / 2, middle - row / 2 - 4, wide, row + 8, narrow ? 5 : 11)}${say([answer], gates[i], middle - row / 2, 'way__word')}</g>`;
      });
      body += plate(inReport ? 'way__end' : 'way__end way__end--out', till, y, end, high) + say(goal, till + end / 2, middle - goal.length * row / 2, inReport ? 'way__goal' : 'way__goal way__goal--out');
      if (mark) body += `<g class="way__mark way__mark--${mark}"><circle cx="${num(width - EDGE - 4)}" cy="${num(y + 1)}" r="9"/><path d="${mark === 'ok' ? `M${num(width - EDGE - 8)} ${num(y + 1)}l3 3l5-6` : `M${num(width - EDGE - 7.5)} ${num(y - 2.5)}l7 7m0-7l-7 7`}"/></g>`;
      y += high + 4;
      const under = [expected && [`Ожидание: ${expected.rows.join(' ')}`, false], note && [note.text, note.accent], lost && [lost.text, false]].filter(Boolean);
      for (const [text, accent] of under) {
        const beside = iso.wrap(text, free);
        const parts = widest(beside, {}) <= free && beside.length < 3 ? beside : iso.wrap(text, width - 2 * EDGE);
        if (parts !== beside) breaks.push({ from: y, till: y + parts.length * small, left: width - EDGE - widest(parts, {}) - 8 });
        body += say(parts, width - EDGE, y, `way__note way__note--end${accent ? ' way__note--accent' : ''}`, small);
        y += parts.length * small;
      }
      y += narrow ? 10 : 14;
    }
    const bottom = y - (narrow ? 6 : 8);
    const cutsOf = x => breaks.filter(({ left }) => left < x).map(one => `V${num(one.from)}M${num(x)} ${num(one.till)}`).join('');
    const bars = frames.map(({ accent, off }, i) => `<path class="way__bar${accent ? ' way__bar--accent' : ''}${off ? ' way__bar--off' : ''}" d="M${num(gates[i])} ${num(narrow && !isOne ? start + 24 : start)}${cutsOf(gates[i])}V${num(bottom)}"/>${
      narrow && !isOne ? `<g class="way__number"><circle cx="${num(gates[i])}" cy="${num(start + 11)}" r="12"/>${say([String(i + 1)], gates[i], start + 11 - row / 2, 'way__digit')}</g>` : ''}`).join('');

    const passed = records.filter(({ stop }) => stop === undefined);
    const stopped = records.filter(({ stop }) => stop !== undefined);
    const names = all => all.map(nameOf).join(', ');
    const asked = frames.filter(({ off }) => !off).map(({ lines }) => lines.join(' '));
    const id = `way-${Math.random().toString(36).slice(2, 8)}`;
    const desc = [`${report}: ${names(passed) || 'пусто'}`, stopped.length ? `${aside.join(' ')}: ${names(stopped)}` : '',
      ...records.flatMap(({ note, lost }) => [note?.text, lost?.text]), ...frames.map(({ note }) => note?.text)].filter(Boolean).join('; ');
    return `<svg class="art way${narrow ? ' art--narrow' : ''}" viewBox="0 0 ${width} ${Math.ceil(bottom + EDGE)}" role="img" aria-labelledby="${id}-title" aria-describedby="${id}-desc">
      <title id="${id}-title">Записи проходят условия: ${esc(asked.join(', '))}</title><desc id="${id}-desc">${esc(desc)}</desc>${bars}${head}${body}</svg>`;
  }

  Course.scene.register('sorter', draw);
})(globalThis.Course = globalThis.Course || {});
