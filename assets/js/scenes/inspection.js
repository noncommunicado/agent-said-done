// A list of checks on a board: a person ticks them one after another, the stamp waits until all of them are done.
// props: {
//   title, heading
//   checks: [{ text, done }]
//   goal: 'Принято'                 a dashed place for the stamp under the checks
//   captions: { robot, stamp }      accent: the caption to stress; the robot with its work stands only on a wide stage
// }
(function (Course) {
  'use strict';

  function draw({ title, heading, checks, goal, captions = {}, accent = '' }, { iso, narrow }) {
    const { props } = Course;
    const label = (name, to, side) => captions[name] && iso.callout({ to, text: captions[name], side, accent: accent === name });

    function items() {
      const words = { axis: 'x', title: heading, rows: checks, foot: { text: goal, lost: true } };
      const { width } = props.boardSize(iso, words);
      const person = narrow ? [2.1, 0.15, 0] : [1.7, -0.25, 0];
      const robot = [0.5, width + 1.8, 0];
      return [
        props.board(iso, [0, 0, 0], words),
        !narrow && [props.robot(iso, robot, { size: 2.7, holds: 'sheet' }), label('robot', robot, 'bottom')],
        props.person(iso, person, { pose: 'write', size: 3.4, facing: 'left' }),
        props.stamp(iso, [1.2, width * 0.55, 0], { size: 1.2 }),
        label('stamp', [1.7, width * 0.55 + 0.72, 0.2], 'bottom')
      ];
    }

    return iso.drawing({ title, desc: checks.map(({ text, done }) => `${text}: ${done ? 'пройдена' : 'впереди'}`).join('; '), items, art: narrow ? 410 : 0 });
  }

  Course.scene.register('inspection', draw);
})(globalThis.Course = globalThis.Course || {});
