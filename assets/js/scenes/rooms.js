// Two places that never meet. In the first the robot writes the script on invented logs. The second is a room with high walls:
// a person runs the script there on the real logs, and there is no robot. An arrow over the wall carries the script.
// props: { write, carry, run, samples }   captions of the first place, of the arrow and of the second place; the word on the logs
(function (Course) {
  'use strict';

  const named = (name, item) => ({ ...item, name });

  function draw({ write, carry, run, samples = 'Примеры' }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ write, carry, run })) if (!value) throw new Error(`rooms: no ${name}`);
    const { props } = Course;

    function robotPlace() {
      const own = iso.onFace(iso.measure(samples, { strong: true }) + 18); // the logs are as wide as their word
      const size = iso.least(2.2, narrow ? 84 : 104);
      const front = size * 0.62; // the logs lie in front of the robot
      const logs = props.stack(iso, [0.25, front, 0], { size: [own, Math.max(1.3, iso.grid(46))], height: 0.45, title: samples });
      const script = props.page(iso, [own + 0.45 + iso.grid(14), 0.15, 0], { axis: 'x', title: 'Скрипт', lines: 5 });
      return [
        iso.box({ size: [script.max[0] + 0.45, logs.max[1] + 0.3, 0], tone: 'floor' }),
        logs, named('script', script),
        props.robot(iso, [size * 0.4, size * 0.38, 0], { state: 'work', size }),
        iso.callout({ to: [size * 0.4, size * 0.38, size], text: write, side: 'top' })
      ];
    }

    function yourPlace() {
      const wall = iso.least(0.3, 10);
      const drawers = narrow ? ['', ''] : ['', '', ''];
      const cabinet = props.cabinet(iso, [0.2, 0.2, 0], { drawers, deep: 1.2 });
      const chest = props.cabinetSize(iso, { drawers, deep: 1.2 }).size;
      const machine = props.machine(iso, [chest[0] + (narrow ? 0.7 : 0.95), 0.35, 0], { on: true, button: 'Пуск' });
      const box = [narrow ? 0.9 : 1.2, Math.max(1.6, iso.onFace(iso.measure('Отчёт', { strong: true }) + 16)), Math.max(0.4, iso.onFace(iso.lineHeight() + 4))];
      const tray = [machine.max[0] + 0.3, 0.3, 0];
      const size = iso.least(2.95, narrow ? 96 : 128);
      const depth = Math.max(chest[1] + 0.7, machine.max[1] + size * 0.45) + (narrow ? 0.35 : 0);
      const width = tray[0] + box[0] + 0.3;
      const height = Math.max(3.1, chest[2] + 0.35);
      const stand = [0.2 + chest[0] + size * 0.13, depth - size * 0.12, 0];
      const plug = [machine.min[0] + 0.32, machine.max[1], 0.32];
      const wired = { axis: 'y', size: 0.32, inserted: true };
      const end = props.plugEnd(plug, wired);
      return [
        iso.box({ size: [width, depth, 0], tone: 'floor' }),
        props.wall(iso, [-wall, -wall, 0], { length: depth + wall, height, thick: wall }),
        props.wall(iso, [0, -wall, 0], { axis: 'y', length: width, height, thick: wall }),
        cabinet, named('machine', machine),
        props.plug(iso, plug, wired),
        iso.cable([end, [end[0] - 0.05, end[1] + 0.25, 0.05], [end[0] - 0.45, end[1] + 0.1, 0.03], [cabinet.max[0] + 0.02, 1, 0.2]]),
        props.tray(iso, tray, { size: box, label: 'Отчёт', labelOn: 'x' }),
        props.page(iso, [tray[0] + box[0] * 0.4, tray[1] + 0.2, 0.1], { axis: 'x', size: [box[1] - 0.4, Math.max(1, box[2] * 1.9)], lines: 4 }),
        props.person(iso, stand, { pose: 'show', size }),
        iso.callout({ to: stand, text: run, side: 'bottom' })
      ];
    }

    function items() {
      const all = iso.pictures([robotPlace(), yourPlace()], narrow ? { gap: -1.2 } : { row: true, gap: -0.35, drop: 0.8 });
      const [script, machine] = ['script', 'machine'].map(name => all.find(item => item.name === name));
      // On a narrow stage the arrow goes past the right edge of the sheet, or it would lie on its words.
      const way = narrow
        ? iso.hop([script.max[0] + 0.1, script.min[1], 0.5], [machine.max[0] - 0.15, machine.min[1] + 0.35, machine.max[2] + 0.05], { rise: 0, aside: 0.35, accent: true })
        : iso.hop([script.max[0], (script.min[1] + script.max[1]) / 2, script.max[2] + 0.1], [machine.min[0] + 0.6, machine.min[1] + 0.45, machine.max[2] + 0.05], { rise: 2.1, accent: true });
      return [all, way, iso.callout({ to: way.middle, text: carry, accent: true, side: 'top' })];
    }

    return iso.drawing({
      title: 'Агент пишет скрипт по вымышленным логам, вы запускаете его на реальных',
      desc: 'Слева робот, вымышленные логи и готовый лист «Скрипт». Справа комната с высокими стенами: вы, машина «Скрипт», к ней подключён шкаф ELK под замком, в лотке отчёт. Робота в комнате нет',
      items, art: narrow ? 392 : 0
    });
  }

  Course.scene.register('rooms', draw);
})(globalThis.Course = globalThis.Course || {});
