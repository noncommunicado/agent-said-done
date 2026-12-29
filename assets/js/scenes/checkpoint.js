// Three places that a gate for people and a script have in common: in, a question, out.
// The upper row is the gate: you with a pass, a guard with a list, a turnstile. The lower row is the script: records, a frame, a report.
// props: { records: [{ name, version }], question: ['Ниже', '5.2?'], report, places: ['Вход', 'Условие', 'Выход'] }
//        records: the first one waits, the second one is in the report
(function (Course) {
  'use strict';

  // Units of the drawing: a place along the row and the gap to the next one, the depth of the upper row, from it to the lower one,
  // a person, the turnstile, the belt. aside: the lower row moves along x too, then both rows take the same width of a narrow stage.
  const UNITS = {
    wide: { zone: 136, gap: 10, row: 84, between: 76, aside: 0, person: 146, gate: 84, belt: 30, pass: 36 },
    narrow: { zone: 71, gap: 4, row: 40, between: 76, aside: 112, person: 84, gate: 50, belt: 14, pass: 22 }
  };

  function draw({ records, question, report, places }, { iso, narrow }) {
    if (places.length !== 3 || records.length !== 2) throw new Error(`checkpoint: ${places.length} places and ${records.length} records, 3 and 2 are needed`);
    const { props } = Course;
    const U = UNITS[narrow ? 'narrow' : 'wide'];
    return iso.drawing({
      title: `Проходная и скрипт устроены одинаково: ${places.join(', ').toLowerCase()}`,
      desc: `Проходная: вы с пропуском, охранник со списком, турникет. Скрипт: запись, вопрос «${question.join(' ')}», ${report.toLowerCase()}`,
      art: narrow ? 380 : 440,
      items() {
        const px = iso.grid;
        const card = props.cardSize(iso, records);
        const start = i => i * px(U.zone + U.gap);
        const middle = i => start(i) + px(U.zone) / 2;
        const width = card.width + px(8); // of the belt
        const side = px(narrow ? 3 : 10); // of the floor beside the belt
        const dx = px(U.aside);
        const dy = px(U.row + U.between);
        const floor = (i, x, y, deep) => iso.box({ at: [start(i) + x, y, 0], size: [px(U.zone), deep, 0], tone: 'floor' });
        const floors = places.map((_, i) => (dx ? [floor(i, 0, 0, px(U.row)), floor(i, dx, dy - side, width + 2 * side)] : floor(i, 0, 0, dy + width + side)));

        // The gate. A thing in the hand of a person: so many units to the right of the feet and up from them.
        const lane = px(U.row * 0.6);
        const inHand = ([x, y], right, up) => [x + px(right) * 0.577, y - px(right) * 0.577, px(up)];
        const you = [middle(0) - px(U.person * 0.06), lane, 0];
        const hand = inHand(you, U.person * 0.31, U.person * 0.6);
        const pass = props.pass(iso, [hand[0], hand[1] - px(U.pass) * 0.36, hand[2] - px(U.pass) * 0.3], { size: px(U.pass) });
        const guard = [middle(1) + px(narrow ? 6 : 14), lane - px(narrow ? 6 : 10), 0]; // the board of the frame does not hide the list
        const gate = [middle(2) - px(U.gate) * 0.4, lane - px(U.gate) * 0.5, 0];

        // The script.
        const height = px(U.belt);
        const place = (i, off = 0) => middle(i) + dx + px(off);
        const frame = props.frame(iso, [place(1, -4), dy, height], { width, under: card.height + px(6), lines: question, accent: true });
        const wall = iso.onFace(iso.lineHeight() + 4);
        const tray = { at: [start(2) + dx + px(narrow ? 1 : 6), dy, 0], size: [px(U.zone - (narrow ? 2 : 12)), width, wall] };
        return [
          floors,
          props.person(iso, you, { size: px(U.person), pose: 'show', pass: false }), pass,
          props.person(iso, guard, { size: px(U.person), colleague: true, holds: 'sheet', facing: 'left' }),
          props.turnstile(iso, gate, { size: px(U.gate), open: true }),
          props.belt(iso, [dx + px(narrow ? 1 : 6), dy, 0], { length: start(2) - px(U.gap + (narrow ? 1 : 6)), width, height }),
          props.card(iso, [place(0, narrow ? -12 : -14), dy + px(4), height], { ...records[0], size: card }),
          frame.items,
          props.tray(iso, tray.at, { size: tray.size, label: report, labelOn: 'x' }),
          props.card(iso, [place(2, narrow ? -4 : -10), dy + px(4), wall * 0.6], { ...records[1], size: card }),
          places.map((text, i) => iso.callout({ to: [place(i), dy + width + side, 0], text, side: 'bottom', accent: i === 1 }))
        ];
      }
    });
  }

  Course.scene.register('checkpoint', draw);
})(globalThis.Course = globalThis.Course || {});
