// The expected answer is written down before the script runs, and stands in front of the gate while the fact is unknown.
// props: {
//   records:  7                how many records there are
//   expected: ['011', '017']   the computers named in advance, two short labels; on a narrow stage only the caption names them
//   captions: { records, expected, run, fact }
// }
(function (Course) {
  'use strict';

  const DEFAULTS = { records: 'Записи', expected: 'Ожидание', run: 'Запуска ещё не было', fact: 'Факт пока неизвестен' };
  const CARD = 1.15;
  const GAP = 0.2;
  const DEEP = 2 * CARD + 3 * GAP;
  const LANE = DEEP / 2; // the middle of the road

  function draw({ records, expected, captions = {} }, { iso, narrow }) {
    if (expected.length !== 2) throw new Error(`expect: ${expected.length} expected computers, 2 are needed`);
    const text = { ...DEFAULTS, ...captions };
    const pile = Array.from({ length: 4 }, (_, i) => iso.box({ at: [0, LANE - 0.75, i * 0.22], size: [1.5, 1.5, 0.22], tone: 'dark', label: i === 3 ? String(records) : '' }));
    // Two answers on a sheet: written down on the left, empty places for the same two on the right.
    const sheet = (x, tone, cards, labels) => [
      iso.box({ at: [x, 0, 0], size: [CARD + 2 * GAP, DEEP, 0.2], tone }),
      ...labels.map((label, i) => iso.box({ at: [x + GAP, GAP + i * (CARD + GAP), 0.2], size: [CARD, CARD, 0.3], tone: cards, label }))
    ];
    const paper = sheet(2.7, 'accent', 'paper', expected.map(label => (narrow ? '' : label)));
    const result = sheet(7.9, 'ghost', 'ghost', ['?', '?']);
    const gateX = 6.1;
    const posts = [LANE - 1.2, LANE + 0.85].map(y => iso.box({ at: [gateX, y, 0], size: [0.4, 0.35, 1.5] }));
    const beam = iso.box({ at: [gateX, LANE - 1.2, 1.5], size: [0.4, 2.4, 0.35] });
    const bar = iso.box({ at: [gateX + 0.1, LANE - 0.85, 0.55], size: [0.2, 1.7, 0.2], hatch: false }); // the gate is closed: no run yet
    const back = DEEP + 0.45;
    return iso.drawing({
      title: 'Сначала ожидание, потом запуск',
      desc: `Записей: ${records}`,
      items: [
        iso.box({ at: [-0.3, -0.4, 0], size: [10.1, DEEP + 1.2, 0], tone: 'floor' }),
        iso.link(pile[0], paper[0]), iso.path([[4.4, LANE, 0], [5.7, LANE, 0]]),
        // The two answers meet only at the end.
        iso.path([[3.5, DEEP + 0.1, 0], [3.5, back, 0], [8.7, back, 0], [8.7, DEEP + 0.1, 0]], { dashed: true, accent: true }),
        pile, paper, posts, beam, bar, result,
        iso.callout({ to: pile[3], text: text.records, side: 'bottom' }),
        iso.callout({ to: paper[0], text: text.expected, accent: true, side: 'top' }),
        iso.callout({ to: beam, text: text.run, side: 'top' }),
        iso.callout({ to: result[0], text: text.fact, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('expect', draw);
})(globalThis.Course = globalThis.Course || {});
