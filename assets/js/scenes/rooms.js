// Two rooms with a wall between them: the robot writes the script on invented logs, a person takes the script over
// and runs it on the real ones, where there is no robot.
// props: { samples, carry, real }   captions
(function (Course) {
  'use strict';

  function draw({ samples, carry, real }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ samples, carry, real })) if (!value) throw new Error(`rooms: no ${name}`);
    const { props } = Course;

    function items() {
      const drawers = narrow ? [''] : ['', ''];
      const chest = props.cabinetSize(iso, { drawers });
      const deep = Math.max(narrow ? 3.4 : 3.8, chest.size[1] + 1.3);
      const wall = narrow ? 3.1 : 3.9; // from the back corner to the wall
      const thick = iso.least(0.35, 12);
      const yours = wall + thick;
      const till = yours + chest.size[0] + (narrow ? 0.9 : 3);
      const logs = props.stack(iso, [narrow ? 1.5 : 2, 0.1, 0], { size: [1.2, 1.35], height: 0.5 });
      const laptop = props.laptop(iso, [narrow ? 1.8 : 2.3, deep - 1.9, 0], { width: narrow ? 1.35 : 1.6 });
      const robot = props.robot(iso, [narrow ? 0.85 : 1.1, deep - 1.05, 0], { state: 'work' });
      const cabinet = props.cabinet(iso, [yours + 0.4, 0.1, 0], { drawers });
      const person = props.person(iso, [yours + (narrow ? 1.15 : 1.5), deep - 0.45, 0], { holds: 'sheet', facing: 'left' });
      const own = narrow ? null : props.laptop(iso, [yours + 2.9, 1.5, 0], { width: 1.6, screen: 'logs' });
      const hand = [(person.min[0] + person.max[0]) / 2 - 0.55, deep - 0.45 + 0.4, 2.15]; // the upper edge of the sheet
      return [
        iso.box({ at: [-0.1, -0.2, 0], size: [wall + 0.1, deep + 0.4, 0], tone: 'floor' }),
        iso.box({ at: [yours, -0.2, 0], size: [till - yours, deep + 0.4, 0], tone: 'floor' }),
        logs, laptop, robot, props.wall(iso, [wall, -0.2, 0], { length: deep + 0.4, height: 1.3, thick }), cabinet, person, own,
        iso.hop([laptop.min[0] + 0.5, laptop.min[1] + 0.6, 1.2], hand, { rise: 0.8, accent: true }),
        iso.callout({ to: [logs.min[0] + 0.5, 0.6, 0.5], text: samples, side: 'top' }),
        iso.callout({ to: [cabinet.min[0] + 0.7, 0.6, cabinet.max[2]], text: real, side: 'top' }),
        iso.callout({ to: [(person.min[0] + person.max[0]) / 2, deep - 0.45, 0], text: carry, accent: true, side: 'bottom' })
      ];
    }

    return iso.drawing({
      title: 'Агент пишет скрипт по вымышленным логам, вы запускаете его на реальных',
      desc: 'Две комнаты, между ними стена. В первой робот с ноутбуком и вымышленные логи. Во второй вы со скриптом в руке и шкаф ELK под замком, робота нет',
      items
    });
  }

  Course.scene.register('rooms', draw);
})(globalThis.Course = globalThis.Course || {});
