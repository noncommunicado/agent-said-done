// The answer is written down and sealed before the script runs: a person with an envelope, a machine with a start key
// that nobody has pressed, and an empty tray for the report.
// props: {
//   expected: ['PC-011', 'PC-017']   the answer on the envelope
//   captions: { records, expected, run, fact }
// }
(function (Course) {
  'use strict';

  const DEFAULTS = { records: 'Записи', expected: 'Ожидание записано', run: 'Скрипт не запущен', fact: 'Отчёта нет' };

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
          narrow ? null : iso.callout({ to: [0.6, 0.7, 0.6], text: text.records, side: 'top' }),
          iso.callout({ to: [at[0] + size[0] / 2, at[1] + size[1], wall / 2], text: text.fact, side: 'bottom' })
        ]
      };
    }

    // On a narrow stage the person stands behind the envelope and takes no room at its side.
    function letter(at) {
      const envelope = props.envelope(iso, at, { title: narrow ? '' : 'Жду в отчёте', rows: expected });
      const [, deep] = envelope.max;
      const size = iso.least(2.95, narrow ? 146 : 118);
      const person = narrow ? props.person(iso, [at[0] - size * 0.12, (at[1] + deep) / 2 - size * 0.08, 0], { size })
        : props.person(iso, [at[0] - 0.15, deep + size * 0.33, 0], { pose: 'show', size });
      return { front: narrow ? deep + 0.2 : person.max[1] + 0.3, items: [person, envelope, iso.callout({ to: [envelope.max[0], deep - 0.15, 0.1], text: text.expected, accent: true, side: 'bottom' })] };
    }

    function items() {
      const script = run();
      const [from, till] = narrow ? [-0.3, 0.9] : [-0.2, 1.6];
      const paper = letter([narrow ? 0.4 : 0.7, script.front + (narrow ? 0.05 : 0.6), 0]);
      return [
        iso.sheet([[-0.35, -0.4], [script.right, -0.4], [script.right, script.front], [till, script.front], [till, paper.front], [from, paper.front], [from, script.front], [-0.35, script.front]].map(([x, y]) => [x, y, 0]), 'iso__ground'),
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
