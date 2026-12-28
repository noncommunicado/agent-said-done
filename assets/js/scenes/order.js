// Versions in a row, cut by a wall: those before the wall are reported, those behind it are not.
// Several rows show the same versions in different orders; the wall is the same for all of them.
// props: {
//   title
//   rows:   [{ before: ['5.1'], after: ['5.2', '5.10'], text }]   text: a label at the stressed version of the row
//   accent: '5.10'                                               the version the step is about
//   left, right, wall                                            captions
// }
(function (Course) {
  'use strict';

  const CARD = 1.4;
  const STEP = CARD + 0.3;
  const HALF = 0.55; // from the wall to the nearest version
  const LANE = 2.5; // from one row to the next

  function draw({ title, rows, accent, left = 'Сообщить', right = 'Молчать', wall = '' }, { iso }) {
    const most = side => Math.max(...rows.map(row => row[side].length));
    const deep = (rows.length - 1) * LANE + CARD;
    const lanes = rows.map((row, i) => i * LANE - 0.3);
    const from = -(HALF + most('before') * STEP);
    const till = HALF + most('after') * STEP;
    const boxes = rows.map(({ before, after }, i) => {
      const card = (label, x) => ({ label, box: iso.box({ at: [x, i * LANE, 0.1], size: [CARD, CARD, 0.45], tone: label === accent ? 'accent' : 'paper', label }) });
      return [
        ...before.map((label, j) => card(label, -HALF - CARD - (before.length - 1 - j) * STEP)),
        ...after.map((label, j) => card(label, HALF + j * STEP))
      ];
    });
    // Every row has its own strip on both sides of the wall.
    const ground = lanes.flatMap(y => [[from, -from - 0.25], [0.25, till - 0.25]].map(([x, width]) => iso.box({ at: [x, y, 0], size: [width, CARD + 0.6, 0.1], tone: 'floor' })));
    const fence = iso.box({ at: [-0.12, -0.5, 0], size: [0.24, deep + 1, 1.1], tone: 'dark' });
    const stressed = boxes.map(row => row.find(({ label }) => label === accent));
    return iso.drawing({
      title,
      desc: rows.map(({ before, after }) => `${left}: ${before.join(', ')}; ${right}: ${after.join(', ')}`).join('. '),
      items: [
        ground, fence, boxes.flat().map(({ box }) => box),
        iso.callout({ to: [from + 0.3, deep + 0.3, 0.1], text: left, side: 'bottom' }),
        iso.callout({ to: [till - 0.3, deep + 0.3, 0.1], text: right, side: 'bottom' }),
        wall && iso.callout({ to: [0, -0.5, 1.1], text: wall, side: 'top' }),
        rows.map(({ text }, i) => text && iso.callout({ to: stressed[i].box, text, accent: true, side: 'top' }))
      ]
    });
  }

  Course.scene.register('order', draw);
})(globalThis.Course = globalThis.Course || {});
