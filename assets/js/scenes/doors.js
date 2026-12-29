// The agent with your pass before three rooms: what is open to you is open to it, what is closed to you is closed to it.
// props: {
//   pass, open, closed   captions of the pass, of the rooms that are open and of the one that is locked
//   rooms: ['Логи', 'Код', 'Банк']   words over the doors, the last one is locked
// }
(function (Course) {
  'use strict';

  const DOOR = 2.95; // the height of a door: a person can walk in

  function draw({ pass, open, closed, rooms }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title: `Агент с вашим пропуском и три двери: ${rooms.join(', ')}`,
      desc: `Двери «${rooms[0]}» и «${rooms[1]}» открыты, дверь «${rooms[2]}» заперта. Робот стоит перед ними с вашим пропуском на шее`,
      art: narrow ? 330 : 430,
      items() {
        const width = Math.max(narrow ? 1.3 : 1.5, ...rooms.map(text => iso.onFace(iso.measure(text, { strong: true }) + (narrow ? 20 : 22)) - 0.28));
        const wall = narrow ? 0.65 : 1; // between the doors
        const over = Math.max(0.36, iso.onFace(iso.lineHeight() + 6));
        const high = DOOR + over + 0.25;
        const step = width + wall;
        // From the left door to the right one: y goes down.
        // The door that is open must not hide the lock of the next one.
        const more = narrow ? 0.3 : 0;
        const froms = rooms.map((_, i) => (rooms.length - 1 - i) * step + wall + (i < 2 ? more : 0));
        const length = rooms.length * step + wall + more;
        const block = (y, wide, z, tall) => iso.prism({ at: [0, y, z], size: [0.24, wide, tall], axis: 'x', front: 'left', hatch: false });
        const doors = froms.map((y, i) => props.door(iso, [0, y, 0], { width, height: DOOR, label: rooms[i], state: i < 2 ? 'open' : 'locked' }));
        const spot = [2.6, froms[1] - 0.3, 0]; // before the wall between the second and the third door
        const you = [2.9, froms[0] + 0.5, 0];
        const robot = props.robot(iso, spot, { pass: 'accent' });
        // Behind the wall the floor ends where the wall hides it from the reader.
        const front = you[1] + 0.8;
        const floor = [[-1.7, 0], ...(narrow ? [[1.6, 0], [1.6, 0.9], [3.7, 0.9]] : [[3.7, 0]]), [3.7, front], [1.6, front], [1.6, length], [0.1, length], [-1.7, length - 1.8]];
        return [
          iso.sheet(floor.map(point => [...point, 0]), 'iso__ground'),
          block(0, wall - 0.14, 0, high),
          froms.map((y, i) => [block(y + width + 0.14, wall - 0.28 + (i === 2 ? more : 0), 0, high), block(y - 0.14, width + 0.28, DOOR + over, 0.25)]),
          props.stack(iso, [narrow ? -1.1 : -1.35, froms[0] - (narrow ? 0.85 : 0.75), 0], { size: [1, 1.2], height: 0.6 }),
          props.desk(iso, [-1.45, froms[1] - 0.7, 0], { size: [1, 1.5], height: 0.8 }), props.laptop(iso, [-1.35, froms[1] - 0.45, 0.8], { width: 1.05 }),
          doors, robot,
          props.person(iso, you, { pose: 'show', pass: false }),
          iso.callout({ to: [spot[0], spot[1], 0.12], text: pass, side: 'bottom', accent: true }),
          iso.callout({ to: [0.45, froms[0] - 0.03, DOOR - 0.35], text: open, side: 'top' }),
          iso.callout({ to: [0.13, froms[2] + 0.04, DOOR - 0.35], text: closed, side: 'top' })
        ];
      }
    });
  }

  Course.scene.register('doors', draw);
})(globalThis.Course = globalThis.Course || {});
