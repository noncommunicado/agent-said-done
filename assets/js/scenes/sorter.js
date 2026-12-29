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
    const EDGE = 6;
    const say = (lines, x, top, name, height = row) => `<text class="${name}">${lines.map((text, i) => `<tspan x="${num(x)}" y="${num(top + (i + 0.5) * height)}" dy="${iso.TO_BASELINE}">${esc(text)}</tspan>`).join('')}</text>`;
    const plate = (name, x, y, wide, high, radius = 8) => `<rect class="${name}" data-plate x="${num(x)}" y="${num(y)}" width="${num(wide)}" height="${num(high)}" rx="${radius}"/>`;

    // The columns: the record, the conditions, the end.
    const chip = narrow ? 94 : frames.length > 2 ? 116 : 136;
    const ends = [report, ...aside];
    const end = narrow ? 92 : 116;
    const [from, till] = [EDGE + chip, width - EDGE - end];
    const lane = (till - from) / frames.length;
    const gates = frames.map((_, i) => from + lane * (i + 0.5));

    // The questions stand over their conditions; on a phone they are a numbered list above.
    let y = EDGE;
    let head = '';
    const room = narrow ? width - 2 * EDGE : lane - 5;
    const isOne = frames.length === 1;
    const questions = frames.map(({ lines, off }, i) => {
      const text = lines.join(' ') + (off && !frames[i].note ? ' (забыли)' : '');
      return iso.wrap(narrow && !isOne ? `${i + 1}. ${text}` : text, room - 8);
    });
    const notes = frames.map(({ note }, i) => (note ? iso.wrap(note.text, narrow ? room : frames.length === 1 ? 260 : lane * 1.5) : []));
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
        const wide = Math.min(room, Math.max(...questions[i].map(text => iso.measure(text, { strong: true }))) + 20);
        if (notes[i].length) head += say(notes[i], gates[i], y + above - notes[i].length * small, 'way__note', small);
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

    const other = answer => (answer === 'нет' ? 'да' : 'нет');
    let body = '';
    for (const record of records) {
      const { stop, outcome, mark = '', note = null, lost = null } = record;
      const inReport = stop === undefined;
      const lines = [record.name || 'NetPult', record.version === null ? 'без версии' : record.version];
      const words = narrow || outcome ? [lines[0], outcome ? `${lines[1]}, ${narrow ? (outcome === 'ok' ? 'ок' : 'сбой') : OUTCOMES[outcome]}` : lines[1]] : iso.measure(lines.join(' '), { strong: true }) > chip - 12 ? lines : [lines.join(' ')];
      const goal = inReport ? iso.wrap(report, end - 14) : iso.wrap(aside.join(' '), end - 14);
      const high = Math.max(words.length, goal.length) * row + 12;
      const middle = y + high / 2;
      const stopAt = inReport ? till : gates[stop - 1];
      body += `<path class="way__line${inReport ? ' way__line--in' : ''}" d="M${num(from + 2)} ${num(middle)}H${num(stopAt - (inReport ? 3 : 0))}"/>`;
      if (inReport) body += `<path class="way__line way__line--in" d="M${num(till - 11)} ${num(middle - 5)}L${num(till - 3)} ${num(middle)}L${num(till - 11)} ${num(middle + 5)}"/>`;
      else body += `<path class="way__line way__line--out" d="M${num(stopAt)} ${num(middle)}H${num(till)}"/>`;
      body += plate('way__record', EDGE, y, chip, high) + say(words, EDGE + chip / 2, middle - words.length * row / 2, 'way__name');
      frames.forEach(({ falls = 'нет', off }, i) => {
        if (off || (!inReport && i > stop - 1)) return;
        const isStop = i === stop - 1;
        const answer = isStop ? falls : other(falls);
        const wide = iso.measure(answer, { strong: true }) + 14;
        body += `<g class="way__answer${isStop ? ' way__answer--stop' : ''}">${plate('', gates[i] - wide / 2, middle - row / 2 - 2, wide, row + 4, 12)}${say([answer], gates[i], middle - row / 2, 'way__word')}</g>`;
      });
      body += plate(inReport ? 'way__end' : 'way__end way__end--out', till, y, end, high) + say(goal, till + end / 2, middle - goal.length * row / 2, inReport ? 'way__goal' : 'way__goal way__goal--out');
      if (mark) body += `<g class="way__mark way__mark--${mark}"><circle cx="${num(width - EDGE - 4)}" cy="${num(y + 4)}" r="9"/><path d="${mark === 'ok' ? `M${num(width - EDGE - 8)} ${num(y + 4)}l3 3l5-6` : `M${num(width - EDGE - 7.5)} ${num(y + 0.5)}l7 7m0-7l-7 7`}"/></g>`;
      y += high + 4;
      const under = [expected && [`Ожидание: ${expected.rows.join(' ')}`, false], note && [note.text, note.accent], lost && [lost.text, false]].filter(Boolean);
      for (const [text, accent] of under) {
        const parts = iso.wrap(text, width - 2 * EDGE);
        body += say(parts, width - EDGE, y, `way__note way__note--end${accent ? ' way__note--accent' : ''}`, small);
        y += parts.length * small;
      }
      y += narrow ? 10 : 14;
    }
    const bottom = y - (narrow ? 6 : 8);
    const bars = frames.map(({ accent, off }, i) => `<path class="way__bar${accent ? ' way__bar--accent' : ''}${off ? ' way__bar--off' : ''}" d="M${num(gates[i])} ${num(narrow && !isOne ? start + 24 : start)}V${num(bottom)}"/>${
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
