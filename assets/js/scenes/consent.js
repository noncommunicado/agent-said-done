// A plan before the work: the agent asks and waits, a person holds a pencil at the box that is still empty.
// props: {
//   title
//   plan: 'План', rows: 3, consent: 'Согласовано'  words of the board with the plan and the number of its lines
//   thought: 'Можно?'                             a word in the cloud over the robot
//   captions: { robot, person }                   accent: the caption to stress
// }
(function (Course) {
  'use strict';

  function draw({ title, plan, rows, consent, thought, captions = {}, accent = '' }, { iso, narrow }) {
    const { props } = Course;
    const label = (name, to, side) => captions[name] && iso.callout({ to, text: captions[name], side, accent: accent === name });

    function items() {
      const words = { axis: 'x', title: plan, rows: Array.from({ length: rows }, () => ({ text: '' })), foot: { text: consent } };
      const { width, height } = props.boardSize(iso, words);
      const robot = [0.5, width + (narrow ? 1.25 : 1.6), 0];
      const reach = iso.grid(narrow ? 6 : 8); // the pencil touches the box, not the edge of the board
      const person = [2.1 - reach, 0.15 + reach, 0];
      const cloud = () => {
        const size = iso.grid(iso.measure(thought, { strong: true }) * (narrow ? 1.45 : 1.6));
        const at = [robot[0], robot[1], 2.75];
        // On a narrow stage the cloud hangs over the board: there is no room for it beside.
        const [head, corner] = [Course.solids.project(at), Course.solids.project([0, width, props.boardLeg + height])];
        const over = Math.max(0, head[1] - corner[1] + (head[0] + size - corner[0]) * 0.577 + iso.grid(2));
        return props.cloud(iso, at, { size, side: narrow ? 'right' : 'left', rise: narrow ? over : 0, draw: pen => pen.text(thought, 0, 0, { strong: true }) });
      };
      return [
        props.board(iso, [0, 0, 0], words),
        props.robot(iso, robot, { size: 2.7 }),
        cloud(),
        props.person(iso, person, { pose: 'write', size: 3.4, facing: 'left' }),
        label('robot', robot, 'bottom'), label('person', person, 'bottom')
      ];
    }

    return iso.drawing({ title, desc: `${plan}: ${consent}`, items, art: narrow ? 370 : 0 });
  }

  Course.scene.register('consent', draw);
})(globalThis.Course = globalThis.Course || {});
