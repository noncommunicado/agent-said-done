// Sessions as desks that stand apart: the sheets on a desk are what the agent keeps in view in that session.
// props: {
//   desks: [{ text, sheets: [{ text, accent, off }], side, accent }]   two desks, one to three sheets on each;
//                                                                      text: the caption; off: a sheet that is only in the way
// }
(function (Course) {
  'use strict';

  function draw({ desks }, { iso, narrow }) {
    if (desks.length !== 2) throw new Error(`desk: ${desks.length} desks, 2 are needed`);
    for (const { text, sheets } of desks) if (!sheets.length || sheets.length > 3) throw new Error(`desk: "${text}" has ${sheets.length} sheets, 1 to 3 are possible`);
    // On a narrow stage the sheets are larger against the gaps, so that a word still fits on them.
    const sheet = narrow ? 2.6 : 1.5;
    const edge = narrow ? 0.1 : 0.25; // of the desk around the sheets
    const floor = narrow ? 0.1 : 0.4;
    const step = sheet + (narrow ? 0.1 : 0.25);
    const apart = narrow ? 1.2 : 1.4; // two sessions must not look like one desk
    const width = sheet + 2 * edge;
    const longest = Math.max(...desks.map(({ sheets }) => sheets.length));
    const length = (longest - 1) * step + width;
    const tops = desks.map((desk, i) => {
      const x = i * (width + apart);
      const board = iso.box({ at: [x, 0, 0.7], size: [width, length, 0.25], tone: 'dark' });
      const legs = [[x + 0.1, length - 0.4], [x + width - 0.4, length - 0.4], [x + width - 0.4, 0.1]].map(at => iso.box({ at: [...at, 0], size: [0.3, 0.3, 0.7], tone: 'dark', hatch: false }));
      const sheets = desk.sheets.map(({ text, accent = false, off = false }, k) => iso.box({
        at: [x + edge, edge + k * step, 0.95], size: [sheet, sheet, 0.1], tone: off ? 'dark' : accent ? 'accent' : 'paper', hatch: false, label: text
      }));
      return { board, parts: [legs, board, sheets] };
    });
    return iso.drawing({
      title: 'Два стола: две сессии агента',
      desc: desks.map(({ text, sheets }) => `${text}: ${sheets.map(sheet => sheet.text).join(', ')}`).join('; '),
      items: [
        desks.map((desk, i) => iso.box({ at: [i * (width + apart) - floor, -floor, 0], size: [width + 2 * floor, length + 2 * floor, 0], tone: 'floor' })),
        tops.map(({ parts }) => parts),
        desks.map(({ text, side = 'auto', accent = false }, i) => iso.callout({ to: tops[i].board, text, side, accent }))
      ]
    });
  }

  Course.scene.register('desk', draw);
})(globalThis.Course = globalThis.Course || {});
