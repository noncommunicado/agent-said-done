// A request and a ban, side by side. The logs stand on the left behind a sign or a wall, the robot comes from the right:
// it walks around the sign and gets to the logs, but the wall goes round them on all sides.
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
      const chest = { title: logs, drawers: narrow ? ['', ''] : ['', '', ''], deep: 1.2 };
      const shelf = props.cabinetSize(iso, chest).size;
      const robotSize = iso.least(2.2, narrow ? 70 : 82);
      const depth = Math.max(board.width + shelf[1] * 0.72, shelf[1] + 1.4);
      // Behind the sign the logs are open to anybody who walks around it, so there is no lock.
      const cabinet = props.cabinet(iso, [0.25, depth - shelf[1] - 0.25, 0], { ...chest, real: false });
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

      // The wall is higher than the robot and closed on all sides; the cabinet looks out over it.
      const high = robotSize * (narrow ? 1.06 : 1.12);
      const yard = [shelf[0] + thick * 2 + 1, shelf[1] + thick * 2 + 0.9];
      const outside = [yard[0] + robotSize * 0.75, yard[1] * 0.42, 0];
      const barred = [
        iso.box({ at: [-0.3, -0.3, 0], size: [outside[0] + robotSize * 0.4 + 0.3, yard[1] + 0.8, 0], tone: 'floor' }),
        props.wall(iso, [0, 0, 0], { length: yard[1], height: high, thick }),
        props.wall(iso, [thick, 0, 0], { axis: 'y', length: yard[0] - thick, height: high, thick }),
        props.cabinet(iso, [thick + 0.35, thick + 0.35, 0], chest),
        props.wall(iso, [thick, yard[1] - thick, 0], { axis: 'y', length: yard[0] - 2 * thick, height: high, thick }),
        props.wall(iso, [yard[0] - thick, thick, 0], { length: yard[1] - thick, height: high, thick }),
        props.robot(iso, outside, { state: 'look', holds: '', facing: 'left', size: robotSize }),
        iso.callout({ to: [yard[0] / 2, yard[1], high * 0.4], text: ban, side: 'bottom', accent: true })
      ];
      return iso.pictures([asked, barred], narrow ? { gap: -iso.grid(40) } : { row: true, gap: -0.8, drop: 2.2 });
    }

    return iso.drawing({
      title: 'Табличка и стена перед реальными логами',
      desc: `На табличке написано: «${sign.join(' ')}». Робот обходит её и доходит до шкафа с логами. Рядом тот же робот, но шкаф со всех сторон обнесён глухой стеной`,
      items, art: narrow ? 400 : 0
    });
  }

  Course.scene.register('limits', draw);
})(globalThis.Course = globalThis.Course || {});
