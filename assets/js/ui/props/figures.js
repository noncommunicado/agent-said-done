// The agent and people: plain signs that stand on the ground. No faces and no clothes: the words of a step say who it is.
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

  // ---------- The agent: a terminal on a stand, a box about 92 by 138 ----------

  const AGENT = { tall: 138, wide: 92 };
  const dots = pen => [-18, 1, 20].map(x => pen.oval('paper bare', x, -79, 5)).join('');
  const prompt = pen => pen.path('paper bare', 'M-22 -100L-12 -100L7 -79L-12 -58L-22 -58L-3 -79Z') + pen.rect('paper bare', 9, -64, 18, 6, 1);

  // What it is busy with stands in a round sign at the corner of the screen.
  const WORK = {
    lens: (pen, x, y) => pen.oval('line bold', x - 2, y - 3, 7) + pen.path('line bold', `M${x + 3} ${y + 2}L${x + 9} ${y + 8}`),
    pencil: (pen, x, y) => pen.path('accent', `M${x - 9} ${y + 4}L${x + 4} ${y - 9}L${x + 9} ${y - 4}L${x - 4} ${y + 9}L${x - 10} ${y + 10}Z`),
    sheet: (pen, x, y) => pen.rect('dark', x - 7, y - 10, 14, 19, 2) + pen.path('light', `M${x - 3} ${y - 4}L${x + 3} ${y - 4}M${x - 3} ${y + 1}L${x + 3} ${y + 1}`),
    pass: (pen, x, y) => pen.rect('accent', x - 7, y - 9, 14, 18, 2) + pen.oval('dark', x, y - 2, 3)
  };

  const largePass = pen => pen.path('line bold', 'M-17 -30L-15 -52M18 -30L15 -52') + pen.rect('accent', -17, -54, 34, 42, 4) + pen.rect('paper', -11, -44, 22, 26, 2)
    + pen.oval('dark', 0, -36, 4.8) + pen.path('dark', 'M-8 -21Q-8 -29 0 -29Q8 -29 8 -21Z');

  // options: size (height), state: calm, think, work, look; holds: lens, pencil, sheet, pass;
  // pass 'accent': your pass, large, the thing to look at. facing is of no use here: it has no face.
  Course.props.robot = function robot(iso, at, { size = 2.2, state = 'calm', holds = state === 'look' ? 'lens' : state === 'work' ? 'pencil' : '', pass = false } = {}) {
    if (!['calm', 'think', 'work', 'look'].includes(state)) throw new Error(`robot: no state "${state}"`);
    if (holds && !WORK[holds]) throw new Error(`robot: cannot hold "${holds}"`);
    return iso.figure(at, {
      ...AGENT, size,
      draw: pen => [
        pen.oval('shadow', 3, -2, 38, 8),
        pen.rect('dark-side', -9, -34, 20, 28), pen.rect('dark', -25, -9, 52, 9, 3),
        pen.rect('side', -44, -132, 90, 102, 10), pen.rect('dark', -37, -125, 76, 88, 6), pen.rect('screen bare', -35, -123, 72, 84, 5),
        state === 'think' ? dots(pen) : prompt(pen),
        pass === 'accent' ? largePass(pen) : '',
        holds ? pen.oval('paper', 40, -36, 17) + WORK[holds](pen, 40, -36) : ''
      ].join('')
    });
  };

  // ---------- A person: a sign of a head and a body, as on a plan ----------

  const PERSON = { tall: 138, wide: 76 };

  // Where the hand is; without a place there is no arm.
  const POSES = { calm: null, think: null, show: [45, -86], work: [40, -64], write: [44, -88] };

  const writing = pen => pen.path('accent', 'M28 -99L55 -79L61 -87L34 -107Z') + pen.path('paper', 'M55 -79L69 -74L61 -87Z') + pen.path('ink bare', 'M64 -75.8L69 -74L66.2 -78.5Z')
    + pen.path('dark', 'M28 -99L34 -107L29 -110.5L23 -102.5Z');

  // options: size (height), pose: calm, show, work, think, write (on a board, the pencil points at it); holds: lens, pencil, sheet, pass; colleague: another person; facing.
  Course.props.person = function person(iso, at, { size = 2.95, pose = 'calm', holds = '', colleague = false, facing = 'right' } = {}) {
    if (!(pose in POSES)) throw new Error(`person: no pose "${pose}"`);
    if (holds && !HELD[holds]) throw new Error(`person: cannot hold "${holds}"`);
    const hand = POSES[holds && !POSES[pose] ? 'work' : pose];
    const [body, head] = colleague ? ['dark', 'shade'] : ['side', 'paper'];
    const figure = iso.figure(at, {
      ...PERSON, size, side: facing === 'left' ? -1 : 1,
      draw: pen => [
        pen.oval('shadow', 2, -2, 34, 8),
        pen.path(body, 'M-25 -7L-25 -62Q-25 -89 0 -89Q25 -89 25 -62L25 -7Q25 0 18 0L-18 0Q-25 0 -25 -7Z'),
        pen.path('hatch', 'M-1 -2L24 -27M8 -2L24 -18M17 -2L24 -9'),
        pen.oval(head, 0, -114, 19),
        holds ? HELD[holds](pen, hand[0] + 2, hand[1]) : '',
        hand ? pen.limb(body, [15, -70], hand, 6.5) : '',
        pose === 'write' ? writing(pen) : ''
      ].join('')
    });
    if (pose !== 'write') return figure;
    const reach = (facing === 'left' ? -0.16 : 0.16) * size; // the pencil sticks out
    return { ...figure, flat: () => [...figure.flat(), ...figure.flat().map(([x, y]) => [x + reach, y])] };
  };
})(globalThis.Course = globalThis.Course || {});
