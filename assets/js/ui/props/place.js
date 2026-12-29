// Places and what stands in the way: trays and boxes, a sign on a post, a wall, a door, a barrier, a desk, a cloud of thought.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs } = props;

  // ---------- An open box: a tray for the report, a crate for what fell off the belt ----------

  // size: [along x, along y, height] outside. label: words on the side that looks to labelOn ('x' or 'y').
  // What lies in the box is a separate item of the scene with z of props.trayFloor.
  props.trayFloor = 0.06;
  props.tray = function tray(iso, [x, y, z], { size: [w, d, h] = [1.6, 1.6, 0.5], tone = 'dark', label = '', labelOn = 'y', mark = '' } = {}) {
    const T = iso.least(0.08, 4);
    const words = side => (label && labelOn === side ? (pen, width, height) => pen.text(label, width / 2 - (mark ? 13 : 0), height / 2, { strong: true, tone: tone === 'dark' ? 'paper' : 'ink' })
      + (mark ? signs[mark](pen, width / 2 + iso.measure(label, { strong: true }) / 2 + 5, height / 2, 10) : '') : null);
    const wall = (at, size, axis, side) => iso.prism({ at, size, axis, tone, hatch: !words(side), face: words(side) });
    return [
      iso.shadow([x + 0.05, y + 0.05, z], [w + 0.2, d], 0.05),
      iso.prism({ at: [x, y, z], size: [w, d, props.trayFloor - 0.01], tone, hatch: false }),
      wall([x, y, z], [T, d, h], 'x', ''), wall([x + T, y, z], [w - T, T, h], 'y', ''),
      wall([x + w - T, y + T, z], [T, d - T, h], 'x', 'x'), wall([x + T, y + d - T, z], [w - 2 * T, T, h], 'y', 'y')
    ];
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

  // width: of the way between its two posts. open: the sign on the near post is a tick, not a cross.
  props.turnstile = function turnstile(iso, [x, y, z], { width = 1.2, open = false } = {}) {
    const [long, thick, high] = [1, 0.34, 1.25];
    const post = (side, face) => [
      iso.shadow([x + 0.05, side + 0.05, z], [long + 0.12, thick]),
      iso.prism({ at: [x, side, z], size: [long, thick, high - 0.12], axis: 'y', hatch: false, face }),
      iso.prism({ at: [x - 0.04, side - 0.04, z + high - 0.12], size: [long + 0.08, thick + 0.08, 0.12], radius: 0.06, tone: 'dark', hatch: false })
    ];
    // Three arms on a hub: one across the way, two down.
    const hub = [x + long * 0.55, y + thick, z + high * 0.66];
    const arm = (dx, dy, dz) => iso.cable([hub, [hub[0] + dx, hub[1] + dy, hub[2] + dz]], { tone: 'paper' });
    return [
      post(y), post(y + thick + width, (pen, w, h) => signs[open ? 'ok' : 'bad'](pen, w / 2, h * 0.36, Math.min(12, w * 0.3))),
      iso.group(arm(0, width * 0.86, 0), arm(-0.3, 0.42, -0.5), arm(0.3, 0.42, -0.5))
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

  // ---------- A cloud of thought over a head ----------

  // at: the head; the cloud hangs up and to the side ('right' or 'left'). text: a short word in it.
  props.thought = function thought(iso, at, { text = '?', size = 1.4, side = 'right' } = {}) {
    return iso.figure(at, {
      tall: 74, wide: 96, size, side: side === 'left' ? -1 : 1,
      draw: pen => [
        pen.oval('paper', 4, -4, 3.5), pen.oval('paper', 12, -14, 5.5),
        pen.path('paper', 'M16 -28Q6 -30 8 -41Q8 -52 20 -52Q24 -66 40 -63Q54 -72 64 -60Q80 -60 79 -46Q84 -32 69 -28Q60 -20 48 -25Q34 -18 26 -26Q20 -26 16 -28Z'),
        pen.text(text, 44, -44, { strong: true })
      ].join('')
    });
  };
})(globalThis.Course = globalThis.Course || {});
