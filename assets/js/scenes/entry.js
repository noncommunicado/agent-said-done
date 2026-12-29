// The way into an office: you show a pass, a guard looks into the list, the turnstile opens. A script has the same three places.
// props: { input, condition, output }   captions of the pass, the guard and the turnstile
(function (Course) {
  'use strict';

  function draw({ input, condition, output }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ input, condition, output })) if (!value) throw new Error(`entry: no ${name}`);
    const { props } = Course;
    const [LONG, DEEP] = narrow ? [4.9, 3.1] : [6.2, 3.3];
    const gate = narrow ? 2.2 : 2.7;
    const way = 1.95; // the middle of the way

    const you = props.person(iso, [narrow ? 1 : 1.2, way + 0.1, 0], { holds: 'pass', pass: false });
    const guard = props.person(iso, [gate + 0.7, 0.35, 0], { colleague: true, holds: 'sheet', facing: 'left' });
    return iso.drawing({
      title: 'Вход, условие и выход в проходной',
      desc: 'Вы показываете пропуск, охранник сверяет его со списком, турникет открывается',
      items: [
        iso.box({ size: [LONG, DEEP, 0], tone: 'floor' }),
        you, guard, props.turnstile(iso, [gate, way - 0.94, 0], { width: 1.2, open: true }),
        iso.path([[(narrow ? 1.6 : 1.9), way, 0], [LONG - 0.2, way, 0]], { accent: true }),
        iso.callout({ to: [you.min[0] + 0.3, way + 0.1, 0], text: input, side: 'bottom' }),
        iso.callout({ to: [gate + 0.75, 0.45, 2.9], text: condition, side: 'top', accent: true }),
        iso.callout({ to: [gate + 0.7, way + 0.94, 0.25], text: output, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('entry', draw);
})(globalThis.Course = globalThis.Course || {});
