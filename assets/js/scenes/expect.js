// The expected answer is written down before the script runs, and stands in front of the gate while the fact is unknown.
// props: {
//   records:  7          how many records there are
//   expected: 2          the answer known in advance
//   fact:     null       what the script has answered; null: it has not run yet (dashed, «?»)
//   captions: { records, expected, run, fact }
// }
(function (Course) {
  'use strict';

  const DEFAULTS = { records: 'Записи', expected: 'Ожидание', run: 'Запуск', fact: 'Факт' };

  function draw({ records, expected, fact = null, captions = {} }, { iso }) {
    const text = { ...DEFAULTS, ...captions };
    const pile = Array.from({ length: 4 }, (_, i) => iso.box({ at: [0, 0, i * 0.22], size: [1.5, 1.5, 0.22], tone: 'dark', label: i === 3 ? String(records) : '' }));
    const paper = iso.box({ at: [3, 0, 0], size: [1.5, 1.5, 0.3], tone: 'accent', label: String(expected) });
    const posts = [-0.45, 1.6].map(y => iso.box({ at: [6.7, y, 0], size: [0.4, 0.35, 1.5] }));
    const beam = iso.box({ at: [6.7, -0.45, 1.5], size: [0.4, 2.4, 0.35] });
    // The bar of a closed gate: the script has not run yet.
    const bar = fact === null && iso.box({ at: [6.8, -0.1, 0.55], size: [0.2, 1.7, 0.2], hatch: false });
    const result = iso.box({ at: [9, 0, 0], size: [1.5, 1.5, 0.3], tone: fact === null ? 'ghost' : 'paper', label: fact === null ? '?' : String(fact) });
    return iso.drawing({
      title: 'Сначала ожидание, потом запуск',
      desc: `Записей: ${records}, ожидание: ${expected}, факт: ${fact === null ? 'пока неизвестен' : fact}`,
      items: [
        iso.box({ at: [-0.4, -0.7, 0], size: [11.3, 3.7, 0], tone: 'floor' }),
        iso.link(pile[0], paper), iso.path([[4.65, 0.75, 0], [6.2, 0.75, 0]]),
        fact !== null && iso.path([[7.2, 0.75, 0], [8.5, 0.75, 0]]),
        // Both answers meet only at the end.
        iso.path([[3.75, 1.65, 0], [3.75, 2.5, 0], [9.75, 2.5, 0], [9.75, 1.75, 0]], { dashed: true, accent: true }),
        pile, paper, posts, beam, bar, result,
        iso.callout({ to: pile[3], text: text.records, side: 'bottom' }),
        iso.callout({ to: paper, text: text.expected, accent: true, side: 'top' }),
        iso.callout({ to: beam, text: text.run, side: 'top' }),
        iso.callout({ to: result, text: text.fact, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('expect', draw);
})(globalThis.Course = globalThis.Course || {});
