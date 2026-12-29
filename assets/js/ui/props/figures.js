// The agent and people: flat figures that stand on the ground, like the sheep and the shepherd.
// Course.props.robot(iso, at, options), Course.props.person(iso, at, options). at is the point between the feet.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};

  // ---------- What a figure holds: a small picture around the hand at (0, 0) ----------

  const HELD = {
    lens: (pen, x, y) => pen.limb('dark', [x, y], [x + 9, y + 15], 3.4) + pen.oval('paper', x - 7, y - 12, 14.5) + pen.oval('glass', x - 7, y - 12, 10.5)
      + pen.path('light', `M${x - 13} ${y - 13}Q${x - 12} ${y - 19} ${x - 6} ${y - 19}`),
    pencil: (pen, x, y) => pen.path('accent', `M${x - 13} ${y + 13}L${x + 11} ${y - 21}L${x + 18} ${y - 16}L${x - 6} ${y + 18}Z`)
      + pen.path('paper', `M${x - 13} ${y + 13}L${x - 6} ${y + 18}L${x - 15} ${y + 23}Z`) + pen.path('dark', `M${x + 11} ${y - 21}L${x + 14} ${y - 25}L${x + 21} ${y - 20}L${x + 18} ${y - 16}Z`),
    pass: (pen, x, y) => pen.rect('paper', x - 11, y - 32, 24, 32, 3) + pen.oval('dark', x + 1, y - 21, 4.6) + pen.path('dark', `M${x - 7} ${y - 8}Q${x - 6} ${y - 14} ${x + 1} ${y - 14}Q${x + 8} ${y - 14} ${x + 9} ${y - 8}Z`),
    sheet: (pen, x, y) => pen.path('paper', `M${x - 12} ${y - 30}L${x + 20} ${y - 34}L${x + 25} ${y + 8}L${x - 7} ${y + 12}Z`)
      + pen.path('hatch', `M${x - 5} ${y - 22}L${x + 15} ${y - 24.5}M${x - 4} ${y - 14}L${x + 16} ${y - 16.5}M${x - 3} ${y - 6}L${x + 11} ${y - 7.7}`)
  };

  Course.props.held = HELD; // held.lens(pen, x, y): the same things for other places

  // ---------- The robot: a box about 84 by 138 ----------

  const ROBOT = { tall: 138, wide: 92 };

  // Eyes by state: calm looks at the reader, think looks up, work looks down at its hands, look has wide open eyes.
  const FACES = {
    calm: pen => pen.rect('paper bare', -13, -103, 8, 14, 4) + pen.rect('paper bare', 7, -103, 8, 14, 4) + pen.path('light', 'M-3 -84Q1 -80.5 5 -84'),
    think: pen => pen.oval('paper bare', -5, -103, 4.6) + pen.oval('paper bare', 14, -103, 4.6) + pen.path('light', 'M0 -86L8 -88'),
    work: pen => pen.oval('paper bare', -9, -96, 7.2) + pen.oval('paper bare', 11, -96, 7.2) + pen.oval('ink bare', -6, -92.5, 3.6) + pen.oval('ink bare', 14, -92.5, 3.6)
      + pen.path('light', 'M-2 -83.500L4 -83.500'),
    look: pen => pen.oval('paper bare', -9, -97, 7.6) + pen.oval('paper bare', 11, -97, 7.6) + pen.oval('ink bare', -6, -96, 3.4) + pen.oval('ink bare', 14, -96, 3.4)
      + pen.path('light', 'M-1 -84L4 -84')
  };

  // Arms from the shoulders: [elbow, hand] on the near side (the one it looks to) and on the other one.
  const ARMS = {
    calm: { near: [[36, -45], [35, -30]], far: [[-37, -45], [-36, -30]] },
    think: { near: [[40, -48], [21, -68]], far: [[-37, -45], [-36, -30]] },
    work: { near: [[40, -46], [54, -57]], far: [[-34, -38], [-14, -36]] },
    look: { near: [[40, -46], [54, -60]], far: [[-37, -45], [-36, -30]] }
  };

  const largePass = pen => pen.path('line bold', 'M-17 -73L0 -58L18 -73') + pen.rect('accent', -15, -60, 30, 37, 4) + pen.rect('paper', -10, -51, 20, 23, 2)
    + pen.oval('dark', 0, -44, 4.4) + pen.path('dark', 'M-7 -31Q-7 -38 0 -38Q7 -38 7 -31Z') + pen.rect('dark', -4, -58.5, 8, 3, 1.5);

  // options: size (height), state: calm, think, work, look; holds: lens, pencil, sheet, pass; facing;
  // pass: a pass on its neck, 'accent': your pass, large, the thing to look at.
  Course.props.robot = function robot(iso, at, { size = 2.2, state = 'calm', holds = state === 'look' ? 'lens' : state === 'work' ? 'pencil' : '', pass = false, facing = 'right' } = {}) {
    if (!FACES[state]) throw new Error(`robot: no state "${state}"`);
    if (holds && !HELD[holds]) throw new Error(`robot: cannot hold "${holds}"`);
    const { near, far } = ARMS[holds && state === 'calm' ? 'look' : state];
    const arm = (pen, shoulder, [elbow, hand]) => pen.limb('dark', shoulder, elbow, 4.4) + pen.limb('dark', elbow, hand, 4.4);
    return iso.figure(at, {
      ...ROBOT, size, side: facing === 'left' ? -1 : 1,
      draw: pen => [
        pen.oval('shadow', 3, -2, 40, 9),
        pen.rect('dark-side', -19, -24, 11, 20, 3), pen.rect('dark-side', 9, -24, 11, 20, 3),
        pen.rect('dark', -26, -10, 21, 10, 5), pen.rect('dark', 6, -10, 21, 10, 5),
        arm(pen, [-26, -56], far), pen.oval('side', ...far[1], 6),
        pen.rect('dark-side', -8, -76, 17, 12),
        pen.rect('side', -28, -68, 57, 49, 13),
        pen.path('shade bare', 'M29 -56L29 -32Q29 -19 16 -19L-4 -19Q22 -24 29 -56Z'),
        pen.path('hatch', 'M2 -20.5L28 -46.5M9.500 -20.5L28.500 -39.500M17 -20.5L28 -31.5'),
        pen.rect('line', -28, -68, 57, 49, 13),
        pass ? '' : pen.rect('paper', -16, -57, 22, 13, 4) + pen.oval('dark', -10, -50.5, 2.4) + pen.path('line', 'M-4 -50.5L2 -50.5'),
        pass && pass !== 'accent' ? pen.path('line bold', 'M-14 -72L0 -52L15 -72') + badge(pen, 0, -54) : '',
        // The head: a case with a screen, ears and an aerial.
        pen.rect('dark bare', -1, -130, 4, 14), pen.oval('shade', 1, -131, 5.5),
        pen.rect('dark', -42, -104, 10, 18, 4), pen.rect('dark', 34, -104, 10, 18, 4),
        pen.rect('paper', -36, -119, 74, 48, 15),
        pen.path('side bare', 'M37.500 -102L37.500 -86Q37.500 -71.5 23 -71.5L2 -71.5Q33 -75 37.500 -102Z'),
        pen.rect('line', -36, -119, 74, 48, 15),
        pen.rect('screen', -26, -111, 54, 33, 10),
        FACES[state](pen),
        arm(pen, [28, -56], near), holds ? HELD[holds](pen, near[1][0] + 2, near[1][1]) : '', pen.oval('side', ...near[1], 6),
        pass === 'accent' ? largePass(pen) : ''
      ].join('')
    });
  };

  // ---------- A person: the lines and the height of the shepherd ----------

  const PERSON = { tall: 138, wide: 76 };

  function badge(pen, x, y) {
    return pen.rect('paper', x - 9, y, 18, 23, 3) + pen.oval('dark', x, y + 8, 3.6) + pen.path('line', `M${x - 5} ${y + 17}L${x + 5} ${y + 17}`);
  }

  const POSES = {
    calm: { near: [[25, -62], [24, -44]], far: [[-25, -62], [-24, -44]] },
    show: { near: [[27, -72], [43, -84]], far: [[-25, -62], [-24, -44]] },
    work: { near: [[27, -60], [40, -66]], far: [[-22, -56], [-2, -52]] },
    write: { near: [[27, -72], [43, -84]], far: [[-25, -62], [-24, -44]] },
    // Counts or thinks: the hand at the chin.
    think: { near: [[28, -68], [12, -86]], far: [[-23, -58], [8, -60]] }
  };

  const writing = pen => pen.path('accent', 'M28 -99L55 -79L61 -87L34 -107Z') + pen.path('paper', 'M55 -79L69 -74L61 -87Z') + pen.path('ink bare', 'M64 -75.8L69 -74L66.2 -78.5Z')
    + pen.path('dark', 'M28 -99L34 -107L29 -110.5L23 -102.5Z') + pen.oval('paper', 44, -88, 5.6);

  // options: size (height), pose: calm, show, work, think, write (on a board, the pencil points at it); holds: lens, pencil, sheet, pass; colleague: another person; pass; facing.
  Course.props.person = function person(iso, at, { size = 2.95, pose = 'calm', holds = '', colleague = false, pass = true, facing = 'right' } = {}) {
    if (!POSES[pose]) throw new Error(`person: no pose "${pose}"`);
    if (holds && !HELD[holds]) throw new Error(`person: cannot hold "${holds}"`);
    const { near, far } = POSES[holds && pose === 'calm' ? 'work' : pose];
    const coat = colleague ? 'dark' : 'side';
    const arm = (pen, shoulder, [elbow, hand]) => pen.limb(coat, shoulder, elbow, 6.5) + pen.limb(coat, elbow, hand, 6);
    const figure = iso.figure(at, {
      ...PERSON, size, side: facing === 'left' ? -1 : 1,
      draw: pen => [
        pen.oval('shadow', 2, -2, 31, 8),
        pen.path(colleague ? 'shade' : 'dark-side', 'M-17 -44L-15 -5L-3 -5L0 -36L3 -5L15 -5L17 -44Z'),
        pen.path('dark', 'M-16 -8L-3 -8L-3 0L-20 0Q-20 -6 -16 -8Z'), pen.path('dark', 'M3 -8L16 -8Q20 -6 20 0L3 0Z'),
        arm(pen, [-17, -84], far), pen.oval('paper', ...far[1], 5.2),
        pen.path(coat, 'M-10 -93Q-23 -90 -23 -76L-20 -38Q0 -33 20 -38L23 -76Q23 -90 10 -93Z'),
        pen.path('hatch', 'M3 -36.5L21 -54.5M10 -37L20.500 -47.5M-3 -37L21.500 -61.5'),
        pen.path('paper', 'M-8 -96L-8 -92Q0 -84 8 -92L8 -96Z'),
        pass ? pen.path('line bold', 'M-9 -92L0 -73L9 -92') + badge(pen, 0, -74) : '',
        pen.path('paper', 'M-14 -123L14 -123L14 -106Q14 -91 0 -91Q-14 -91 -14 -106Z'),
        pen.oval('ink bare', 0, -109, 1.9), pen.oval('ink bare', 9, -109, 1.9),
        pen.path('line', 'M1 -101Q5 -97 9 -101'),
        pen.path(colleague ? 'shade' : 'dark', 'M-15 -103Q-21 -114 -17 -125Q-12 -138 3 -137Q19 -136 17 -119L14.5 -110Q14 -117 9 -120Q0 -113 -10 -113.5Q-11 -108 -12 -103Z'),
        holds ? HELD[holds](pen, near[1][0] + 2, near[1][1]) : '',
        arm(pen, [17, -84], near), pen.oval('paper', ...near[1], 5.2),
        pose === 'write' ? writing(pen) : ''
      ].join('')
    });
    if (pose !== 'write') return figure;
    const reach = (facing === 'left' ? -0.16 : 0.16) * size; // the pencil sticks out
    return { ...figure, flat: () => [...figure.flat(), ...figure.flat().map(([x, y]) => [x + reach, y])] };
  };
})(globalThis.Course = globalThis.Course || {});
