// A desk of a limited size: the sheets on it are what the agent sees. Other sheets lie on the floor beside the desk.
// props: {
//   desk:    'Контекст'            caption of the desk
//   sheets:  [{ text, accent }]    on the desk, up to four
//   outside: [{ text, accent }]    beside the desk, one or two
//   aside:   'Не на столе'         caption of the sheets beside the desk
//   accent:  'desk' | 'aside'      the caption to stress
// }
(function (Course) {
  'use strict';

  const PLACES = 4;
  const BESIDE = 2;

  function draw({ desk = 'Контекст', sheets, outside = [], aside = 'Не на столе', accent = '' }, { iso, narrow }) {
    if (sheets.length > PLACES || outside.length > BESIDE) throw new Error(`context: ${sheets.length} sheets and ${outside.length} beside, at most ${PLACES} and ${BESIDE} are possible`);
    const sheet = narrow ? 2.6 : 2;
    const row = sheet + 0.3;
    const top = narrow ? 1.5 : 1.3; // height of the desk
    const side = 2 * row + 0.3;
    const thick = 0.3;
    const place = i => [0.3 + (i % 2) * row, 0.3 + Math.floor(i / 2) * row];
    const legs = [[0.1, side - 0.5], [side - 0.5, side - 0.5], [side - 0.5, 0.1]].map(([x, y]) => iso.box({ at: [x, y, 0], size: [0.4, 0.4, top - thick], tone: 'dark', hatch: false }));
    const board = iso.box({ at: [0, 0, top - thick], size: [side, side, thick], tone: 'dark' });
    const on = sheets.map(({ text, accent: isAccent = false }, i) => iso.box({ at: [...place(i), top], size: [sheet, sheet, 0.08], tone: isAccent ? 'accent' : 'paper', hatch: false, label: text }));
    const free = Array.from({ length: PLACES - sheets.length }, (_, i) => iso.box({ at: [...place(sheets.length + i), top], size: [sheet, sheet, 0], tone: 'ghost' }));

    // The sheets on the floor lie to the right of the desk. A narrow stage has more room in front of its corner.
    const strip = side + 1.1;
    const front = outside.length > 1 ? [[side + 0.6, side - 1.9], [side - 1.9, side + 0.6]] : [[side + 0.3, side - 0.6]];
    const floor = narrow ? front : outside.map((sheetBeside, i) => [strip, i * row - (outside.length - 2) * row / 2]);
    const beside = outside.map(({ text, accent: isAccent = false }, i) => iso.box({ at: [...floor[i], 0], size: [sheet, sheet, 0.08], tone: isAccent ? 'accent' : 'ghost', label: text }));

    const names = list => list.map(({ text }) => text).join(', ');
    return iso.drawing({
      title: `Стол агента: ${desk}`,
      desc: [`На столе: ${names(sheets)}`, outside.length ? `рядом, но не на столе: ${names(outside)}` : ''].filter(Boolean).join('; '),
      items: [
        iso.box({ at: [-0.5, -0.5, 0], size: [side + 1, side + 1, 0], tone: 'floor' }),
        legs, board, free, on, beside,
        iso.callout({ to: board, text: desk, side: 'top', accent: accent === 'desk' }),
        beside.length > 0 && iso.callout({ to: beside.at(-1), text: aside, side: 'bottom', accent: accent === 'aside' })
      ]
    });
  }

  Course.scene.register('context', draw);
})(globalThis.Course = globalThis.Course || {});
