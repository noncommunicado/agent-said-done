// Places and what stands in the way: trays and a waste bin, a sign on a post and on a wall, a wall, a door, a barrier, a turnstile, a desk, coins.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs } = props;

  // ---------- An open box: a tray for the report, a crate for what fell off the belt ----------

  // size: [along x, along y, height] outside. label: words on the side that looks to labelOn ('x' or 'y'), one text or a list of lines.
  // What lies in the box is a separate item of the scene with z of props.trayFloor.
  props.trayFloor = 0.06;
  props.tray = function tray(iso, [x, y, z], { size: [w, d, h] = [1.6, 1.6, 0.5], tone = 'dark', label = '', labelOn = 'y', mark = '' } = {}) {
    const T = iso.least(0.08, 4);
    const lines = [label].flat().filter(Boolean);
    const widest = Math.max(0, ...lines.map(text => iso.measure(text, { strong: true })));
    const words = side => (lines.length && labelOn === side ? (pen, width, height) => {
      const middle = width / 2 - (mark ? 13 : 0);
      return lines.map((text, i) => pen.text(text, middle, height / 2 + (i - (lines.length - 1) / 2) * iso.lineHeight(), { strong: true, tone: tone === 'dark' ? 'paper' : 'ink' })).join('')
        + (mark ? signs[mark](pen, middle + widest / 2 + 18, height / 2, 10) : '');
    } : null);
    const wall = (at, size, axis, side) => iso.prism({ at, size, axis, tone, hatch: !words(side), face: words(side) });
    return [
      iso.shadow([x + 0.05, y + 0.05, z], [w + 0.2, d], 0.05),
      iso.prism({ at: [x, y, z], size: [w, d, props.trayFloor - 0.01], tone, hatch: false }),
      wall([x, y, z], [T, d, h], 'x', ''), wall([x + T, y, z], [w - T, T, h], 'y', ''),
      wall([x + w - T, y + T, z], [T, d - T, h], 'x', 'x'), wall([x + T, y + d - T, z], [w - 2 * T, T, h], 'y', 'y')
    ];
  };

  // ---------- A waste bin with crumpled sheets ----------

  // sheet: a word on the page that sticks out of it. It stands on the ground and looks at the reader, like the figures.
  props.bin = function bin(iso, at, { size = 1.5, sheet = '', beside = false } = {}) {
    return iso.figure(at, {
      tall: 100, wide: beside ? 104 : 78, size,
      draw: pen => [
        pen.oval('shadow', 5, -3, 36, 9),
        pen.path('dark-shade', 'M-30 -62Q-30 -72 0 -72Q30 -72 30 -62Q30 -52 0 -52Q-30 -52 -30 -62Z'),
        sheet ? pen.path('paper', 'M-20 -58L-14 -99L20 -94L15 -54Z') + pen.path('hatch', 'M-10 -88L13 -84.5M-11 -80L12 -76.5M-12 -72L7 -69') : props.crumpled(pen, -2, -76, 13),
        props.crumpled(pen, -13, -66, 11), props.crumpled(pen, 13, -65, 11.5),
        pen.path('dark', 'M-30 -62Q-29 -52 0 -52Q29 -52 30 -62L23 -8Q22 0 0 0Q-22 0 -23 -8Z'),
        pen.path('line', 'M-15 -48L-11 -6M0 -46L0 -4M15 -48L11 -6M-27.5 -38Q-22 -30 0 -30Q22 -30 27.5 -38M-25 -20Q-20 -13 0 -13Q20 -13 25 -20'),
        beside ? props.crumpled(pen, 41, -9, 10) : ''
      ].join('')
    });
  };

  // ---------- A sign on a post: a request in words ----------

  // lines: the words. under: from the ground to the board. It is as wide as its words.
  props.signSize = (iso, lines, strong = true) => ({
    width: iso.onFace(Math.max(...lines.map(text => iso.measure(text, { strong }))) + 16),
    height: iso.onFace(lines.length * iso.lineHeight() * 0.94 + 10)
  });
  props.sign = function sign(iso, [x, y, z], { lines, axis = 'x', under = 1.1, accent = false } = {}) {
    const { width, height } = props.signSize(iso, lines);
    const row = iso.lineHeight() * 0.94;
    const post = 0.14;
    const middle = width / 2 - post / 2;
    return iso.group(
      iso.shadow(axis === 'x' ? [x - 0.1, y + middle - 0.15, z] : [x + middle - 0.1, y - 0.1, z], [0.5, 0.45], 0.2),
      iso.prism({ at: axis === 'x' ? [x, y + middle, z] : [x + middle, y, z], size: [post, post, under + height * 0.6], tone: 'dark', hatch: false }),
      iso.prism({
        at: axis === 'x' ? [x + post, y, z + under] : [x, y + post, z + under], size: axis === 'x' ? [0.1, width, height] : [width, 0.1, height], axis, radius: 0.09,
        tone: accent ? 'accent' : 'paper', front: 'top', hatch: false,
        face: (pen, w, h) => pen.plate('line', 3, 3, w - 6, h - 6, 4) + pen.words(lines.map((text, i) => [text, w / 2, h / 2 + (i - (lines.length - 1) / 2) * row, true]))
      })
    );
  };

  // ---------- No robots here: a round sign on a wall ----------

  // at: the lower corner of the square around the sign.
  props.noRobots = function noRobots(iso, at, { axis = 'x', size = 1 } = {}) {
    return iso.prism({
      at, size: axis === 'x' ? [0.06, size, size] : [size, 0.06, size], axis, radius: size / 2, front: 'top', hatch: false,
      face(pen, w) {
        const p = value => w * value;
        return [
          pen.path('line bold', `M${p(0.5)} ${p(0.3)}L${p(0.5)} ${p(0.2)}`), pen.oval('dark', p(0.5), p(0.18), p(0.045)),
          pen.rect('dark', p(0.17), p(0.41), p(0.66), p(0.16), p(0.05)), pen.rect('paper', p(0.23), p(0.28), p(0.54), p(0.42), p(0.11)), pen.rect('screen', p(0.3), p(0.36), p(0.4), p(0.26), p(0.06)),
          pen.oval('paper bare', p(0.41), p(0.49), p(0.05)), pen.oval('paper bare', p(0.59), p(0.49), p(0.05)),
          pen.oval('strike', p(0.5), p(0.5), p(0.45)), pen.path('strike', `M${p(0.18)} ${p(0.18)}L${p(0.82)} ${p(0.82)}`)
        ].join('');
      }
    });
  };

  // ---------- A brick wall: something that cannot be done ----------

  // axis 'x': stands along y; axis 'y': stands along x. length and height in steps of the grid.
  props.wall = function wall(iso, at, { axis = 'x', length = 4, height = 1.9, thick = 0.35, tone = 'paper' } = {}) {
    const size = axis === 'x' ? [thick, length, height] : [length, thick, height];
    return iso.prism({
      at, size, axis, tone, hatch: false,
      face(pen, w, h) {
        const rows = Math.max(3, Math.round(h / 15));
        const row = h / rows;
        const brick = 30;
        const lines = [];
        for (let i = 0; i < rows; i += 1) {
          if (i) lines.push(`M0 ${i * row}L${w} ${i * row}`);
          for (let x = i % 2 ? brick : brick / 2; x < w - 4; x += brick) lines.push(`M${x} ${i * row}L${x} ${(i + 1) * row}`);
        }
        return pen.path('mortar', lines.join(''));
      }
    });
  };

  // ---------- A door in its frame ----------

  // state: open, closed, locked. label: words on a plate over the door. It stands like a wall.
  props.door = function door(iso, [x, y, z], { axis = 'x', width = 1.4, height = 2.6, state = 'closed', label = '', accent = false } = {}) {
    if (!['open', 'closed', 'locked'].includes(state)) throw new Error(`door: no state "${state}"`);
    const T = 0.14;
    const put = (deep, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + deep, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + deep, z + up], size: [wide, thick, tall] });
    const tone = accent ? 'accent' : 'paper';
    const leaf = (pen, w, h) => [
      pen.rect('line', 7, 8, w - 14, h * 0.36, 2), pen.rect('line', 7, h * 0.36 + 16, w - 14, h * 0.64 - 24, 2),
      state === 'locked' ? signs.lock(pen, w - 15, h * 0.52, 1) : pen.oval('dark', w - 11, h * 0.52, 3.2)
    ].join('');
    const over = label ? Math.max(0.36, iso.onFace(iso.lineHeight() + 6)) : 0.16;
    return iso.group(
      iso.prism({ ...put(0, 0.24, -T, T, 0, height), tone: 'dark', hatch: false }),
      iso.prism({ ...put(0, 0.24, width, T, 0, height), tone: 'dark', hatch: false }),
      iso.prism({ ...put(0, 0.24, -T, width + 2 * T, height, over), axis, tone: 'dark', hatch: false, face: label ? (pen, w, h) => pen.text(label, w / 2, h / 2, { strong: true, tone: 'paper' }) : null }),
      state === 'open'
        // Turned on its hinges towards the reader.
        ? iso.prism({ ...(axis === 'x' ? { at: [x + 0.24, y - 0.06, z], size: [width * 0.9, 0.07, height - 0.04], axis: 'y' } : { at: [x - 0.06, y + 0.24, z], size: [0.07, width * 0.9, height - 0.04], axis: 'x' }), tone, hatch: false, face: leaf })
        : iso.prism({ ...put(0.05, 0.08, 0, width, 0, height), axis, tone, hatch: false, face: leaf })
    );
  };

  // ---------- A barrier across a road along x: up or down ----------

  props.barrier = function barrier(iso, [x, y, z], { length = 2.6, up = false } = {}) {
    const stripes = Array.from({ length: 6 }, (_, i) => i);
    const part = length / stripes.length;
    return iso.group(
      iso.shadow([x - 0.05, y - 0.05, z], [0.75, 0.6]),
      iso.prism({ at: [x, y - 0.5, z], size: [0.5, 0.5, 1.05], radius: 0.08, tone: 'dark', hatch: false }),
      stripes.map(i => iso.prism({ at: up ? [x + 0.16, y - 0.34, z + 1.05 + i * part] : [x + 0.16, y + i * part, z + 0.78], size: up ? [0.18, 0.18, part] : [0.18, part, 0.18], tone: i % 2 ? 'paper' : 'dark', hatch: false })),
      up ? null : iso.prism({ at: [x + 0.16, y + length, z], size: [0.18, 0.14, 0.78], tone: 'dark', hatch: false })
    );
  };

  // ---------- A turnstile on a way along x ----------

  // width: of the way between its two posts. open: the sign on the near post is a tick, not a cross, and no arm lies across the way.
  props.turnstile = function turnstile(iso, [x, y, z], { width = 1.2, open = false } = {}) {
    const [long, thick, high] = [1, 0.34, 1.25];
    const post = (side, face) => [
      iso.shadow([x + 0.05, side + 0.05, z], [long + 0.12, thick]),
      iso.prism({ at: [x, side, z], size: [long, thick, high - 0.12], axis: 'y', hatch: false, face }),
      iso.prism({ at: [x - 0.04, side - 0.04, z + high - 0.12], size: [long + 0.08, thick + 0.08, 0.12], radius: 0.06, tone: 'dark', hatch: false })
    ];
    // Arms on a hub: two hang down, the third one closes the way.
    const hub = [x + long * 0.55, y + thick, z + high * 0.66];
    const arm = (dx, dy, dz) => iso.cable([hub, [hub[0] + dx, hub[1] + dy, hub[2] + dz]], { tone: 'paper' });
    return [
      post(y), post(y + thick + width, (pen, w, h) => signs[open ? 'ok' : 'bad'](pen, w / 2, h * 0.36, Math.min(12, w * 0.3))),
      iso.group(open ? null : arm(0, width * 0.86, 0), arm(-0.3, open ? 0.16 : 0.42, -0.5), arm(0.3, open ? 0.16 : 0.42, -0.5))
    ];
  };

  // ---------- A desk ----------

  props.deskTop = 1.05;
  props.desk = function desk(iso, [x, y, z], { size: [w, d] = [2.6, 1.6], height = props.deskTop } = {}) {
    const leg = (dx, dy) => iso.prism({ at: [x + dx, y + dy, z], size: [0.14, 0.14, height - 0.12], tone: 'dark', hatch: false });
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], [w + 0.1, d]),
      leg(0.08, 0.08), leg(w - 0.22, 0.08), leg(0.08, d - 0.22), leg(w - 0.22, d - 0.22),
      iso.prism({ at: [x, y, z + height - 0.12], size: [w, d, 0.12], radius: 0.08 })
    );
  };

  // ---------- A pile of coins: a number that can be counted ----------

  props.coins = function coins(iso, [x, y, z], { count = 5, size = 1, step = 0.2, accent = false } = {}) {
    return iso.group(
      Array.from({ length: count }, (_, i) => iso.prism({
        at: [x + [0, 0.02, -0.02][i % 3] * size, y + [0, -0.02, 0.02][i % 3] * size, z + i * step], size: [size, size, step], radius: size / 2, tone: accent ? 'accent' : 'paper', hatch: false,
        face: i < count - 1 ? null : (pen, w) => pen.oval('line', w / 2, w / 2, w * 0.36)
      }))
    );
  };
})(globalThis.Course = globalThis.Course || {});
