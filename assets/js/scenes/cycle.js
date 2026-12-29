// Work in a circle: the same agent in four moments, on four stands with their names. Arrows lead from one to the next and back.
// props: { steps: [{ text, state, holds, accent }] }   exactly four, clockwise from the upper corner; state and holds: of props.robot
(function (Course) {
  'use strict';

  const COUNT = 4;
  const TALL = 164; // units: from the first stand down to the third one
  const STAGE = 272; // units: the width of a narrow picture

  function draw({ steps }, { iso, narrow }) {
    if (steps.length !== COUNT) throw new Error(`cycle: ${steps.length} steps, ${COUNT} are needed`);
    const { props } = Course;

    const agent = (at, tall, { state, holds }, facing = 'right') => {
      const head = [at[0] + tall * 0.12, at[1] - tall * 0.12, at[2] + tall * 0.9];
      return [
        props.robot(iso, at, { size: tall, state, holds, facing }),
        state === 'think' && props.cloud(iso, head, { lines: ['•••'], shift: narrow ? -14 : 30, lift: narrow ? 8 : 14 })
      ];
    };

    // Stands with the names on their sides.
    function wide() {
      const name = Math.max(...steps.map(({ text }) => iso.measure(text, { strong: true })));
      const side = Math.max(1.95, iso.onFace(name + 22));
      const height = iso.onFace(iso.lineHeight() + 10);
      const far = side + 2.25;
      const places = [[0, 0], [far, 0], [far, far], [0, far]];
      const stands = steps.map(({ text, accent = false }, i) => iso.prism({
        at: [...places[i], 0], size: [side, side, height], axis: 'y', radius: 0.04, tone: accent ? 'accent' : 'paper',
        face: (pen, w, h) => pen.text(text, w / 2, h / 2, { strong: true })
      }));
      const robots = steps.map((step, i) => agent([places[i][0] + side * 0.46, places[i][1] + side * 0.46, height], 2.4, step));
      // From one stand to the next; the near stand hides the ground behind it.
      const lane = side / 2;
      const gap = 0.16;
      const [from, till] = [side + gap, far - height - gap];
      const ways = [
        [[from, lane, 0], [till, lane, 0]], [[far + lane, from, 0], [far + lane, till, 0]],
        [[far - gap, far + lane, 0], [from, far + lane, 0]], [[lane, till, 0], [lane, from, 0]]
      ];
      const all = far + side + 0.8;
      return [iso.prism({ at: [-0.4, -0.4, 0], size: [all, all, 0], radius: 0.8, tone: 'floor' }), ways.map(points => iso.path(points)), stands, robots];
    }

    // Round stands and straight names under them. All in units of the drawing: the names take the whole width.
    function small() {
      const px = iso.grid;
      const name = Math.max(...steps.map(({ text }) => iso.measure(text, { strong: true }))) + 14;
      const wing = (STAGE - name) / 2; // from the middle to the stands on the sides
      const r = px(27);
      const ground = (...place) => props.spot(iso, ...place);
      const centres = [[0, 0], [wing, TALL / 2], [0, TALL], [-wing, TALL / 2]];
      const inner = name / 2 + 5;
      const ways = [
        [[inner, 26], [wing - 33, TALL / 2 - 26]], [[wing - 8, TALL / 2 + 52], [inner + 3, TALL + 6]],
        [[-inner - 3, TALL + 6], [8 - wing, TALL / 2 + 52]], [[25 - wing, TALL / 2 - 18], [-inner, 26]]
      ];
      return [
        iso.sheet([ground(0, -40), ground(wing + 32, TALL / 2), ground(0, TALL + 40), ground(-wing - 32, TALL / 2)], 'iso__ground'),
        ways.map(ends => props.way(iso, ends.map(end => ground(...end)))),
        steps.map((step, i) => {
          const at = ground(...centres[i]);
          return [
            iso.prism({ at: [at[0] - r, at[1] - r, 0], size: [2 * r, 2 * r, px(7)], radius: r, tone: step.accent ? 'accent' : 'paper', hatch: false }),
            agent(ground(...centres[i], 7), px(86), step, i === COUNT - 1 ? 'left' : 'right'),
            props.nameplate(iso, ground(centres[i][0], centres[i][1] + 17), step)
          ];
        })
      ];
    }

    return iso.drawing({
      title: `Цикл работы агента: ${steps.map(({ text }) => text.toLowerCase()).join(', ')}`,
      desc: 'Один и тот же робот на четырёх подставках по кругу; после четвёртой стрелка ведёт снова к первой',
      items: narrow ? small : wide,
      art: narrow ? 380 : 500
    });
  }

  Course.scene.register('cycle', draw);
})(globalThis.Course = globalThis.Course || {});
