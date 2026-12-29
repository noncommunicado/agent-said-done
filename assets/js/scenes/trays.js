// Records sorted into two or three trays: what the right answer to each of them is.
// props: { title, trays: [{ text, records: ['5.1', …], accent }] }   up to 4 records of up to 5 characters in a tray
(function (Course) {
  'use strict';

  const ROWS = 2; // records of a tray stand in two rows, so the picture stays compact on a phone
  const SIZES = { wide: { gap: 0.25, between: 0.7, edge: 0.3 }, narrow: { gap: 0.04, between: 0.5, edge: 0.04 } }; // in cards

  function draw({ title, trays }, { iso, narrow }) {
    const most = Math.max(...trays.map(({ records }) => records.length));
    if (most < 1 || most > 4 || trays.length < 2 || trays.length > 3) throw new Error(`trays: ${trays.length} trays with up to ${most} records, 2 to 3 trays with up to 4 are possible`);
    const { gap, between, edge } = SIZES[narrow ? 'narrow' : 'wide'];
    const step = 1 + gap;
    const deep = ROWS * step + gap;
    let x = 0;
    const boxes = [];
    const cards = [];
    for (const { records, accent = false } of trays) {
      const width = Math.ceil(records.length / ROWS) * step + gap;
      boxes.push(iso.box({ at: [x, 0, 0], size: [width, deep, 0.2], tone: accent ? 'accent' : 'dark' }));
      records.forEach((label, i) => cards.push(iso.box({
        at: [x + gap + Math.floor(i / ROWS) * step, gap + (i % ROWS) * step, 0.2], size: [1, 1, 0.3], label
      })));
      x += width + between;
    }
    return iso.drawing({
      title,
      desc: trays.map(({ text, records }) => `${text}: ${records.join(', ')}`).join('; '),
      items: [
        iso.box({ at: [-edge, -edge, 0], size: [x - between + 2 * edge, deep + 2 * edge, 0], tone: 'floor' }),
        boxes, cards,
        trays.map(({ text, accent }, i) => (i === 0 && trays.length === 3
          ? iso.callout({ to: [boxes[i].min[0], boxes[i].max[1], 0.2], text, accent, side: 'top' }) // the free corner of the tray
          : iso.callout({ to: boxes[i], text, accent, side: 'bottom' })))
      ]
    });
  }

  Course.scene.register('trays', draw);
})(globalThis.Course = globalThis.Course || {});
