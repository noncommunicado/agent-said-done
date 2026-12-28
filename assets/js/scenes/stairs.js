// Stairs that go up from the left front corner to the right back one: every check is a step, the goal is at the top.
// props: { steps: [{ text, accent }], goal: 'Принять' }   two to four steps
(function (Course) {
  'use strict';

  const DEPTH = 1.7;
  const RISE = 0.55;

  function draw({ steps, goal }, { iso, narrow }) {
    if (steps.length < 2 || steps.length > 4) throw new Error(`stairs: ${steps.length} steps, 2 to 4 are possible`);
    const run = narrow ? 1.35 : 1.5;
    const top = steps.length;
    const at = i => [0, (top - i) * run, 0];
    const boxes = steps.map(({ accent = false }, i) => iso.box({ at: at(i), size: [DEPTH, run, RISE * (i + 1)], tone: accent ? 'accent' : 'paper', label: narrow ? '' : String(i + 1) })); // there the captions become numbers themselves
    const last = iso.box({ at: at(top), size: [DEPTH, run, RISE * (top + 1)], tone: 'dark' });
    return iso.drawing({
      title: `Ступени: ${steps.map(({ text }) => text).join(', ')}`,
      desc: `Последняя ступень ведёт к цели: ${goal}`,
      items: [
        iso.box({ at: [-0.4, -0.4, 0], size: [DEPTH + 0.8, (top + 1) * run + 0.8, 0], tone: 'floor' }),
        boxes, last,
        // From the left corner of a step the line goes up beside the stairs, not across them.
        steps.map(({ text, accent = false }, i) => iso.callout({ to: [0.08, at(i)[1] + run - 0.08, boxes[i].max[2]], text, side: 'top', accent })),
        iso.callout({ to: last, text: goal, side: 'top' })
      ]
    });
  }

  Course.scene.register('stairs', draw);
})(globalThis.Course = globalThis.Course || {});
