// A room with high walls and the place outside it. Outside the robot writes the script on invented logs. The script is carried
// through the doorway, and inside a person runs it on the real logs: ELK is plugged into the machine, there is no robot.
// props: { write, carry, run, samples }   captions of the robot, of the way through the doorway and of the person; the word on the logs
(function (Course) {
  'use strict';

  function draw({ write, carry, run, samples = 'Примеры' }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ write, carry, run })) if (!value) throw new Error(`rooms: no ${name}`);
    const { props } = Course;

    const strong = text => iso.onFace(iso.measure(text, { strong: true }));
    const flat = points => iso.sheet(points.map(([x, y]) => [x, y, 0]), 'iso__ground');

    // The room: walls along x = 0 and y = 0. The doorway is at the near end of the first one, lane is the middle of the way through it.
    function room() {
      const thick = iso.least(0.3, 9);
      const chest = { drawers: ['', '', ''], deep: 1.2 };
      const shelf = narrow ? props.smallCabinetSize(iso) : props.cabinetSize(iso, chest).size;
      const elk = [0.25, narrow ? 0.45 : 0.2, 0];
      const machine = props.machine(iso, [elk[0] + shelf[0] + (narrow ? 0.8 : 1.1), 0.3, 0], { on: true, button: 'Пуск' });
      const size = iso.least(narrow ? 2.2 : 2.95, narrow ? 74 : 128);
      const gap = size * 0.5; // the width of the doorway
      const lane = Math.max(elk[1] + shelf[1], machine.max[1]) + (narrow ? 0.45 : 0.6) + size * 0.24 + gap / 2;
      const depth = lane + gap / 2 + 0.3;
      const door = size + 0.15;
      const height = Math.max(door + 0.3, shelf[2] + 0.3);
      const box = [narrow ? 0.9 : 1.2, Math.max(1.4, strong('Отчёт') + iso.grid(14)), Math.max(0.4, iso.onFace(iso.lineHeight() + 4))];
      const tray = [machine.max[0] + (narrow ? 0.15 - box[0] : 0.25), narrow ? machine.max[1] + 0.35 : 0.3, 0];
      const width = Math.max(tray[0] + box[0], machine.max[0]) + 0.25;
      const slab = (y, long, z, tall) => props.wall(iso, [-thick, y, z], { length: long, height: tall, thick });
      // Over the doorway. For the order of drawing it reaches the floor, or what is lower than it would count as behind it.
      const beam = slab(lane - gap / 2, gap, door, height - door);
      const lintel = { ...beam, min: [beam.min[0], beam.min[1], 0] };
      const stand = [elk[0] + shelf[0] + size * 0.05, lane - size * 0.27, 0];
      const plug = [machine.min[0] + (narrow ? 0.62 : 0.8), machine.max[1], 0.4];
      const wired = { axis: 'y', size: 0.42, inserted: true };
      const end = props.plugEnd(plug, wired);
      return {
        thick, lane, gap, depth, width, height, size, stand, machine,
        floor: [[-thick, -thick], [width, -thick], [width, depth], [-thick, depth]],
        items: [
          slab(-thick, lane - gap / 2 + thick, 0, height), slab(lane + gap / 2, 0.3, 0, height), lintel,
          props.wall(iso, [0, -thick, 0], { axis: 'y', length: width, height, thick }),
          narrow ? props.smallCabinet(iso, elk) : props.cabinet(iso, elk, chest),
          iso.group(machine, props.plug(iso, plug, wired)), // one thing: the person stands before the plug but behind the machine
          iso.cable([end, [end[0] - 0.1, end[1] + 0.3, 0.06], [end[0] - 0.75, end[1] + 0.15, 0.04], [elk[0] + shelf[0] + 0.03, elk[1] + shelf[1] * 0.55, 0.3]], { tone: 'paper' }),
          props.tray(iso, tray, { size: box, label: 'Отчёт', labelOn: 'x' }),
          props.page(iso, [tray[0] + box[0] * 0.4, tray[1] + 0.2, 0.1], { axis: 'x', size: [box[1] - 0.4, Math.max(1, box[2] * 1.9)], lines: 4 }),
          props.person(iso, stand, { pose: 'show', size })
        ]
      };
    }

    function items() {
      const inside = room();
      const { thick, lane, gap, depth, height, machine, stand } = inside;
      const target = [(machine.min[0] + machine.max[0]) / 2 - (narrow ? 0.5 : 0), machine.max[1] + 0.12, 0];
      const size = iso.least(2.2, narrow ? 74 : 104);
      const sheet = [strong('Скрипт') + iso.grid(20), iso.least(1.5, narrow ? 46 : 58)];
      const logs = [strong(samples) + iso.grid(14), Math.max(1.1, iso.grid(narrow ? 34 : 42))];

      // Outside, where no wall hides it: on a wide stage to the left of the room, on a narrow one higher than its walls.
      const far = -thick - (narrow ? height : 3.2); // the sheet stands here
      const page = narrow ? [far - 0.8, -sheet[0] - 1.35, 0] : [far, lane - 0.05, 0];
      const robot = narrow ? [page[0] - 0.55, page[1] + sheet[0] + size * 0.46, 0] : [page[0] - size * 0.42, page[1] + sheet[0] + size * 0.12, 0];
      const stack = narrow ? [page[0] - 0.9, page[1] - logs[1] - 0.9, 0] : [robot[0] - logs[0] * 0.35, robot[1] + size * 0.3, 0];
      const back = Math.min(stack[0], robot[0] - size * 0.3) - 0.2;
      // On a narrow stage the way goes past the robot and then straight down the paper, to the left of the room.
      const around = depth + thick + 0.35;
      const front = page[0] + 0.15;
      const start = narrow ? [[front, page[1] + sheet[0] * 0.7, 0], [front, front + around, 0], [lane - around, lane, 0]] : [[front, lane, 0]];
      const edge = around + 0.3;
      const low = narrow ? lane + gap / 2 : stack[1] + logs[1] + 0.2;
      const ground = narrow
        ? [[back, stack[1] - 0.2], [-thick, stack[1] - 0.2], [-thick, low], [low - edge, low], [back, back + edge]]
        : [[back, page[1] - 0.2], [-thick, page[1] - 0.2], [-thick, low], [back, low]];

      return [
        flat(ground), flat(inside.floor), inside.items,
        props.page(iso, page, { axis: 'x', title: 'Скрипт', lines: 5, size: sheet }),
        props.robot(iso, robot, { state: 'work', size }),
        props.stack(iso, stack, { size: logs, height: 0.4, title: samples }),
        iso.path([...start, [target[0], lane, 0], target], { accent: true }),
        iso.callout({ to: [robot[0], robot[1], size], text: write, side: 'top' }),
        iso.callout({ to: [-thick / 2, lane, 0], text: carry, side: 'bottom', accent: true }),
        iso.callout({ to: stand, text: run, side: 'bottom' })
      ];
    }

    return iso.drawing({
      title: 'Агент пишет скрипт по вымышленным логам, вы запускаете его на реальных',
      desc: 'Снаружи робот, вымышленные логи и готовый лист «Скрипт». Стрелка несёт его через дверной проём в комнату с высокими стенами. Внутри вы, машина «Скрипт», в неё включён шкаф ELK под замком, в лотке отчёт. Робота в комнате нет',
      items, art: narrow ? 360 : 430
    });
  }

  Course.scene.register('rooms', draw);
})(globalThis.Course = globalThis.Course || {});
