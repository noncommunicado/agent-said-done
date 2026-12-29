// A request and a ban, side by side. The logs stand on the left behind a sign or a wall, the robot comes from the right:
// it walks around the sign and gets to the logs, but it cannot pass the wall.
// props: {
//   sign:    ['Не читай', 'реальные', 'логи']   the words on the sign
//   request, ban                                captions of the two pictures
//   logs:    'Логи'                             the plate of the cabinet
// }
(function (Course) {
  'use strict';

  function draw({ sign, request, ban, logs = 'Логи' }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ sign, request, ban })) if (!value) throw new Error(`limits: no ${name}`);
    const { props } = Course;

    function items() {
      const board = props.signSize(iso, sign);
      const chest = { title: logs, drawers: ['', ''], deep: 1.2 };
      const shelf = props.cabinetSize(iso, chest).size;
      const robotSize = iso.least(2.2, narrow ? 70 : 82);
      const depth = Math.max(board.width + shelf[1] * 0.72, shelf[1] + 1.4);
      const cabinet = props.cabinet(iso, [0.25, depth - shelf[1] - 0.25, 0], chest);
      const between = 0.25 + shelf[0] + 1.1; // where the sign or the wall stands
      const thick = iso.least(0.35, 12);
      const width = between + 1.1 + robotSize * 0.75;
      const floor = iso.box({ size: [width, depth, 0], tone: 'floor' });

      const lane = depth - 0.55 - shelf[1] * 0.3;
      const under = iso.least(1, 26); // the board of the sign
      const start = [between + 0.8 + robotSize * 0.42, 0.75, 0];
      const asked = [
        floor, cabinet,
        props.sign(iso, [between, 0.15, 0], { lines: sign, under }),
        props.robot(iso, start, { state: 'look', holds: '', facing: 'left', size: robotSize }),
        iso.path([[start[0] - 0.15, start[1] + 0.55, 0], [start[0] - 0.8, lane, 0], [0.25 + shelf[0] + 0.25, lane, 0]], { accent: true }),
        iso.callout({ to: [between + 0.2, 0.3, under + board.height], text: request, side: 'top' })
      ];

      const barred = [
        floor, cabinet,
        props.wall(iso, [between, 0, 0], { length: depth, height: iso.least(1.9, 60), thick }),
        props.robot(iso, start, { state: 'calm', facing: 'left', size: robotSize }),
        iso.callout({ to: [between + thick / 2, depth, 0.5], text: ban, side: 'bottom', accent: true })
      ];
      return iso.pictures([asked, barred], narrow ? { gap: -iso.grid(40) } : { row: true, gap: -0.8, drop: 2.2 });
    }

    return iso.drawing({
      title: 'Табличка и стена перед реальными логами',
      desc: `На табличке написано: «${sign.join(' ')}». Робот обходит её и доходит до шкафа с логами. Рядом тот же робот, но шкаф стоит за стеной`,
      items, art: narrow ? 375 : 0
    });
  }

  Course.scene.register('limits', draw);
})(globalThis.Course = globalThis.Course || {});
