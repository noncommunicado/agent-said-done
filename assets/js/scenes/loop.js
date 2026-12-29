// Work in a circle: the steps repeat until there is a result.
// props: {
//   steps:  [{ text, accent }]   exactly four, clockwise from the upper corner; up to 7 letters fit a block on a phone
//   input, output                captions of what comes in before the first step and goes out after the last one
// }
(function (Course) {
  'use strict';

  const COUNT = 4;
  // block: side of a step; gap: the way between two steps; way: the length of the entrance and of the exit
  const WIDE = { block: 2.3, gap: 1.9, way: 1.9, height: 0.4 };
  const NARROW = { block: 3, gap: 1.9, way: 1.9, height: 0.4 };

  function draw({ steps, input = 'Запрос', output = 'Результат' }, { iso, narrow }) {
    if (steps.length !== COUNT) throw new Error(`loop: ${steps.length} steps, ${COUNT} are needed`);
    const { block, gap, way, height } = narrow ? NARROW : WIDE;
    const far = block + gap;
    const places = [[0, 0], [far, 0], [far, far], [0, far]];
    const blocks = steps.map(({ text, accent = false }, i) => iso.box({
      at: [...places[i], 0], size: [block, block, height], tone: accent ? 'accent' : 'paper', label: text
    }));
    const lane = block / 2;
    const end = far + block;
    // From edge to edge of two neighbours; the near step hides the ground behind it as far as it is high.
    const from = block + 0.15;
    const till = far - height - 0.15;
    const arrows = [
      [[from, lane, 0], [till, lane, 0]],
      [[far + lane, from, 0], [far + lane, till, 0]],
      [[till, far + lane, 0], [from, far + lane, 0]],
      [[lane, till, 0], [lane, from, 0]]
    ];
    const enter = [-way, lane, 0];
    const leave = [lane, end + way, 0];

    return iso.drawing({
      title: `Цикл работы агента: ${steps.map(({ text }) => text).join(', ')}`,
      desc: 'После четвёртого шага круг начинается снова или работа заканчивается',
      items: [
        iso.box({ at: [-0.2, -0.2, 0], size: [end + 0.4, end + 0.4, 0], tone: 'floor' }),
        iso.path([enter, [-height - 0.1, lane, 0]]),
        arrows.map(points => iso.path(points, { accent: true })),
        iso.path([[lane, end + 0.1, 0], leave]),
        blocks,
        iso.callout({ to: enter, text: input, side: 'top' }),
        iso.callout({ to: leave, text: output, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('loop', draw);
})(globalThis.Course = globalThis.Course || {});
