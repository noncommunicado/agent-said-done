// The answer is written down and sealed before the script runs: a person with an envelope, a machine with a start key
// that nobody has pressed, and an empty tray for the report.
// props: {
//   expected: ['PC-011', 'PC-017']   the answer on the envelope
//   captions: { expected, run, fact }
// }
(function (Course) {
  'use strict';

  const DEFAULTS = { expected: 'Ожидание записано', run: 'Скрипт не запущен', fact: 'Отчёта нет' };

  function draw({ expected, captions = {} }, { iso, narrow }) {
    if (!expected?.length) throw new Error('expect: no expected answer');
    const { props } = Course;
    const text = { ...DEFAULTS, ...captions };

    // The machine with the records before it and the tray after it.
    function run() {
      const stack = narrow ? null : props.stack(iso, [0, 0.1, 0], { size: [1.25, 1.3], height: 0.6 });
      const from = narrow ? 0.9 : 1.75;
      const machine = props.machine(iso, [from, 0, 0], { button: 'Пуск' });
      const wall = Math.max(0.4, iso.onFace(iso.lineHeight() + 4));
      const at = [machine.max[0] + (narrow ? 0.2 : 0.4), -0.1, 0];
      const size = [narrow ? 0.9 : 1.4, Math.max(1.7, iso.onFace(iso.measure('Отчёт', { strong: true }) + 18)), wall];
      return {
        machine,
        right: at[0] + size[0] + 0.35,
        front: size[1] + 0.3,
        items: [
          stack, machine, props.tray(iso, at, { size, label: 'Отчёт', labelOn: 'x' }),
          iso.callout({ to: [from + 0.5, 0.75, machine.max[2] - 0.36], text: text.run, side: 'top' }),
          iso.callout({ to: [at[0] + size[0] / 2, at[1] + size[1], wall / 2], text: text.fact, side: 'bottom' })
        ]
      };
    }

    // The envelope stands on the ground and reaches the waist of the person who has sealed it. On a narrow stage it lies along
    // the machine, under it on the paper; on a wide one it stands at the side.
    function letter(front) {
      const axis = narrow ? 'y' : 'x';
      const rows = [expected.join(', ')];
      const [long, , high] = props.envelope(iso, [0, 0, 0], { axis: 'y', rows }).max;
      const at = narrow ? [iso.grid(34), front + high * 0.95, 0] : [0.7, front + 0.55, 0];
      const envelope = props.envelope(iso, at, { axis, rows });
      const size = Math.max(2.95, high / 0.44);
      const person = narrow ? [at[0] - size * 0.165, at[1] + size * 0.165, 0] : [at[0] - size * 0.1, at[1] + long + size * 0.2, 0];
      return {
        envelope,
        left: Math.min(person[0] - size * 0.15, -0.35),
        front: Math.max(envelope.max[1], person[1] + size * 0.15) + 0.2,
        items: [props.person(iso, person, { pose: 'work', size }), envelope, iso.callout({ to: narrow ? [at[0] + iso.grid(5), envelope.max[1], 0] : [envelope.max[0], at[1] + long - iso.grid(5), 0], text: text.expected, accent: true, side: 'bottom' })]
      };
    }

    function items() {
      const script = run();
      const paper = letter(script.front);
      const till = paper.envelope.max[0] + (narrow ? 0.2 : 0.5);
      return [
        iso.sheet([[-0.35, -0.4], [script.right, -0.4], [script.right, script.front], [till, script.front], [till, paper.front], [paper.left, paper.front], [paper.left, script.front], [-0.35, script.front]].map(([x, y]) => [x, y, 0]), 'iso__ground'),
        script.items, paper.items
      ];
    }

    return iso.drawing({
      title: 'Ответ записан до запуска скрипта',
      desc: `В конверте ожидание: ${expected.join(', ')}. Кнопку «Пуск» ещё не нажали, лоток отчёта пуст`,
      items, art: narrow ? 360 : 0
    });
  }

  Course.scene.register('expect', draw);
})(globalThis.Course = globalThis.Course || {});
