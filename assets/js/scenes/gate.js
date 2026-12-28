// Records go through one to three conditions. Those that pass get into the report, the others turn aside.
// props: {
//   records:    [{ text, stop }]          stop: the number of the condition that turns the record aside; none: it passes
//   conditions: [{ text, accent, off }]   accent: what the step is about; off: a condition the script does not have
//   input, report, aside                  captions
//   expected                              the answer known in advance, a label at the input
// }
(function (Course) {
  'use strict';

  const THICK = 0.4; // of a gate
  // card: side of a record; before: from the pile to the first gate; step: from gate to gate; behind: from the last gate
  // to the report; slope: how much longer each next side road is; tall: scale of heights. The first is for a wide stage,
  // the others for a narrow one with one, two and three gates.
  const SIZES = [
    { card: 1, before: 1.2, step: 2.2, behind: 1.7, slope: 0.45, tall: 1 },
    { card: 1.27, before: 1.1, step: 0, behind: 1.7, slope: 0, tall: 1 },
    { card: 1.6, before: 1.1, step: 1.9, behind: 1.3, slope: 0.3, tall: 1.25 },
    { card: 2.3, before: 0.8, step: 2.45, behind: 1, slope: 0.25, tall: 1.6 }
  ];

  function draw({ records, conditions, input = 'Логи', report = 'Отчёт', aside = 'Не в отчёте', expected = '' }, { iso, narrow }) {
    // On a narrow stage the grid is small. Records grow there with the number of gates, so their labels still fit.
    const { card, before, step, behind, slope, tall } = SIZES[narrow ? conditions.length : 0];
    const lane = card / 2; // the middle of the road
    const row = card + 0.3; // from one record of a group to the next
    const start = card + before;
    const low = 0.4 * tall; // height of a record
    const slab = Math.max(0.3, 0.6 / records.length);
    const gateX = index => start + index * step;
    const turnX = index => gateX(index) - 0.6;
    const asideY = index => start + (conditions.length - 1 - index) * slope;
    const trayX = gateX(conditions.length - 1) + behind;
    const lengthOf = list => list.length * row - (row - card);

    const passed = records.filter(record => !record.stop);
    const stopped = conditions.map((condition, index) => records.filter(record => record.stop === index + 1));
    const recordBox = (record, x, y, z) => iso.box({ at: [x, y, z], size: [card, card, low], label: record.text });

    const pile = records.map((record, i) => iso.box({
      at: [0, 0, i * slab], size: [card, card, slab], tone: 'dark', label: i === records.length - 1 ? input : ''
    }));

    const gates = conditions.map(({ accent = false, off = false }, index) => {
      const x = gateX(index);
      const tone = off ? 'ghost' : accent ? 'accent' : 'paper';
      const posts = [-0.3, card + 0.05].map(y => iso.box({ at: [x, y, 0], size: [THICK, 0.25, 1.1 * tall], tone }));
      return { posts, beam: iso.box({ at: [x, -0.3, 1.1 * tall], size: [THICK, card + 0.6, 0.35], tone }) };
    });

    const tray = iso.box({ at: [trayX, 0, 0], size: [card + 0.4, Math.max(card, lengthOf(passed)) + 0.4, 0.2], tone: passed.length ? 'dark' : 'ghost' });
    const accepted = passed.map((record, i) => recordBox(record, trayX + 0.2, 0.2 + i * row, 0.2));

    const sides = stopped.map((list, index) => {
      const x = turnX(index);
      const y = asideY(index);
      return list.length ? {
        road: iso.box({ at: [x - card / 2 - 0.1, card + 0.5, 0], size: [card + 0.2, y + lengthOf(list) - card - 0.4, 0], tone: 'floor' }),
        way: iso.path([[x, lane, 0], [x, y - Math.min(card / 2, low) - 0.12, 0]]),
        boxes: list.map((record, i) => recordBox(record, x - card / 2, y + i * row, 0))
      } : null;
    }).filter(Boolean);

    const roadEnd = passed.length ? trayX - 0.4 : turnX(stopped.findLastIndex(list => list.length));
    const names = list => list.map(({ text }) => text).join(', ');
    return iso.drawing({
      title: `Записи проходят через условия: ${names(conditions)}`,
      desc: [`${report}: ${names(passed) || 'пусто'}`, sides.length ? `${aside}: ${names(stopped.flat())}` : ''].filter(Boolean).join('; '),
      items: [
        iso.box({ at: [-0.3, -0.5, 0], size: [trayX + card + 1, card + 1, 0], tone: 'floor' }),
        sides.map(({ road, way, boxes }) => [road, way, boxes]),
        iso.path([[card + 0.12, lane, 0], [roadEnd, lane, 0]], { accent: passed.length > 0, arrow: passed.length > 0 }),
        pile, tray, accepted,
        gates.map(({ posts, beam }) => [posts, beam]),
        expected && iso.callout({ to: pile.at(-1), text: expected, accent: true, side: 'top' }),
        conditions.map(({ text, accent }, index) => iso.callout({ to: gates[index].beam, text, accent, side: 'top' })),
        iso.callout({ to: tray, text: report, side: 'bottom' }),
        sides.length > 0 && iso.callout({ to: sides.at(-1).boxes.at(-1), text: aside, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('gate', draw);
})(globalThis.Course = globalThis.Course || {});
