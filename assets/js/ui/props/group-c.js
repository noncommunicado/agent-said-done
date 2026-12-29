// Things of chapters 7 to 9: a fold for the sheep, a cloud with a picture in it, a ruler of versions, spoiled drafts, a stamp.
// at is the lower corner nearest to the back, axis: where the front looks, as in the other files of this folder.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble } = props;

  // ---------- A fold with a gate in its right side ----------

  // size: of the square; door: from where to where along y; open: the gate is turned out on its post at the back.
  props.fold = function fold(iso, { size = 5, door = [1.6, 3.2], open = false } = {}) {
    const [near, far] = door;
    const POST = iso.least(0.15, 5);
    const RAIL = iso.least(0.1, 3.4);
    const post = (x, y) => iso.prism({ at: [x - POST / 2, y - POST / 2, 0], size: [POST, POST, 1], radius: 0.03, hatch: false });
    const bar = (from, till, z, thick, tone) => iso.prism({
      at: [Math.min(from[0], till[0]) - thick / 4, Math.min(from[1], till[1]) - thick / 4, z],
      size: [Math.abs(till[0] - from[0]) + thick / 2, Math.abs(till[1] - from[1]) + thick / 2, thick], tone, hatch: false
    });
    const side = points => points.flatMap((point, i) => [post(...point), i ? [0.3, 0.68].map(z => bar(points[i - 1], point, z, RAIL, 'paper')) : []]);

    // The gate is higher than the fence, hangs on dark posts and has a slanting plank, so it does not look like one more part of it.
    const wide = far - near;
    const till = open ? [size + wide, near] : [size, far];
    const place = share => [size + (till[0] - size) * share, near + (till[1] - near) * share];
    const pillar = (x, y) => iso.prism({ at: [x - POST * 0.8, y - POST * 0.8, 0], size: [POST * 1.6, POST * 1.6, 1.45], radius: 0.04, tone: 'dark', hatch: false });
    const stile = share => {
      const [x, y] = place(share);
      return iso.prism({ at: [x - RAIL / 2, y - RAIL / 2, 0.14], size: [RAIL, RAIL, 1.06], hatch: false });
    };
    const slant = [[0.12, 0.96], [0.88, 0.26], [0.88, 0.4], [0.12, 1.1]].map(([share, z]) => [...place(share), z]);
    const leaf = iso.group(
      [0.2, 0.62, 1.04].map(z => bar(place(0.08), place(0.92), z, RAIL * 1.2, 'paper')),
      [0.1, 0.9].map(stile), iso.sheet(slant, 'iso__plank')
    );
    const M = size / 2;
    return [
      side([[0, 0], [M, 0], [size, 0]]), side([[0, 0], [0, M], [0, size], [M, size], [size, size]]).slice(1),
      [[0, near], [far, size]].map(([from, end]) => [0.3, 0.68].map(z => bar([size, from], [size, end], z, RAIL, 'paper'))),
      pillar(size, near), pillar(size, far), leaf
    ];
  };

  // ---------- A cloud of thought with a picture ----------

  // at: the head; the cloud hangs up and to the side ('right' or 'left'). size: its width in steps of the grid.
  // rise: how much higher it hangs, with more bubbles on the way.
  // draw(pen, x, y, scale): the picture around (x, y), the middle of the cloud. pen works in units of the design, 120 by 84,
  // from that middle; x, y and scale (units of the drawing in one of the design) are for pictures that do not use the pen.
  props.cloud = function cloud(iso, at, { size = 3, side = 'right', rise = 0, draw }) {
    const turn = side === 'left' ? -1 : 1;
    const { project, pen } = Course.solids;
    const [WIDE, TALL] = [120, 84];
    const outline = [[-46, 26], [-62, 22, -58, 2], [-58, -16, -42, -17], [-38, -40, -16, -34], [2, -50, 20, -35], [46, -40, 46, -16], [62, -12, 58, 6], [56, 24, 38, 24], [22, 36, 4, 27], [-14, 38, -30, 27], [-40, 32, -46, 26]];
    return {
      min: [...at],
      max: [at[0] + 0.1, at[1] + 0.1, at[2] + rise + size * TALL / WIDE],
      flat() {
        const [x, y] = project(at);
        return [[x, y], [x + turn * size, y - rise - size * TALL / WIDE]];
      },
      draw(to, unit) {
        const [x, y] = to([at[0], at[1], at[2] + rise]);
        const scale = size * unit / WIDE;
        const middle = [x + turn * 60 * scale, y - 46 * scale];
        const own = pen({ x: middle[0], y: middle[1], scale, baseline: iso.TO_BASELINE });
        const [start, ...rest] = outline;
        const way = rise * unit / scale;
        const count = Math.min(5, Math.floor(way / 14));
        const bubbles = Array.from({ length: count }, (_, i) => own.oval('paper', turn * -58, 46 + (i + 0.6) * way / count, 3.6 - i * 0.4)).join('');
        return `<g class="ink">${bubbles + own.oval('paper', turn * -57, 43, 2.6) + own.oval('paper', turn * -48, 35, 4.6)
          + own.path('paper', `M${start.join(' ')}${rest.map(points => `Q${points.join(' ')}`).join('')}Z`) + draw(own, ...middle, scale)}</g>`;
      }
    };
  };

  // ---------- Papers that went wrong ----------

  // A sheet that lies on a desk: title, plain writing. struck: it did not work and is crossed out. size: [along x, along y].
  props.draft = function draft(iso, at, { title = '', size, struck = false, accent = false } = {}) {
    return iso.prism({
      at, size: [...size, 0.05], tone: accent ? 'accent' : 'paper', hatch: false,
      face(pen, w, h) {
        const row = iso.lineHeight();
        const top = row / 2 + 4;
        return [
          struck ? pen.path(iso.narrow ? 'cross' : 'strike', `M9 9L${w - 9} ${h - 9}M${w - 9} 9L9 ${h - 9}`) : '',
          pen.text(title, w / 2, top, { strong: true }),
          scribble(pen, 10, top + row / 2 + 6, w - 20, Math.floor((h - top - row / 2 - 8) / 8), 8)
        ].join('');
      }
    });
  };

  // A ball of crumpled paper on the ground or on a desk.
  props.crumple = (iso, at, { size = 0.5, side = 1 } = {}) => iso.figure(at, {
    tall: 40, wide: 46, size, side,
    draw: pen => pen.oval('shadow', 2, -3, 23, 6)
      + pen.path('side', 'M-19 -9L-21 -22L-12 -33L2 -38L15 -33L21 -20L18 -7L6 -1L-9 -2Z')
      + pen.path('paper bare', 'M-20 -21L-12 -32L2 -37L14 -32L4 -22L-8 -24Z')
      + pen.path('line', 'M-19 -9L-21 -22L-12 -33L2 -38L15 -33L21 -20L18 -7L6 -1L-9 -2ZM-21 -22L-8 -24L4 -22L15 -33M-8 -24L-4 -11L-9 -2M4 -22L-4 -11L9 -10L21 -20M9 -10L6 -1M-12 -33L-8 -24')
  });

  // ---------- A board on two legs with a sheet: a plan to agree with, a list of checks ----------

  // rows: [{ text, done }]: a box with the number of the row, or with a tick; text '' is plain writing.
  // foot: a line under them, { text } with a ticked box on the right, or { text, lost: true }: only a dashed place for a stamp.
  // boardSize gives { width, height } of the board without its legs.
  const LEG = 0.62; // from the ground to the board
  const boardRow = iso => iso.lineHeight() * (iso.narrow ? 1.05 : 1.15);
  props.boardSize = (iso, { title = '', rows = [], foot = null }) => {
    const row = boardRow(iso);
    const wide = Math.max(iso.measure(title, { strong: true }), ...rows.map(({ text }) => iso.measure(text) + 28), foot ? iso.measure(foot.text, { strong: true }) + 34 : 0, 84);
    return { width: iso.onFace(wide + (iso.narrow ? 24 : 30)), height: iso.onFace((title ? row : 0) + rows.length * row + (foot ? row + 16 : 0) + 30) };
  };
  props.board = function board(iso, [x, y, z], { axis = 'x', title = '', rows = [], foot = null } = {}) {
    const { width, height } = props.boardSize(iso, { title, rows, foot });
    const row = boardRow(iso);
    const post = iso.least(0.13, 5);
    const put = (deep, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + deep, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + deep, z + up], size: [wide, thick, tall] });
    const half = iso.narrow ? 8 : 9; // of the box for a tick
    const tick = (pen, left, middle) => pen.path('tick', `M${left + 3} ${middle}L${left + 8} ${middle + 5}L${left + 19} ${middle - 10}`);
    const box = (pen, left, middle, words, done) => pen.rect(done ? 'ok' : 'paper', left, middle - half, 18, 2 * half, 3) + (done ? pen.path('sign', `M${left + 4} ${middle}L${left + 8} ${middle + 4}L${left + 14} ${middle - 5}`) : pen.text(words, left + 9, middle));
    return iso.group(
      iso.shadow(axis === 'x' ? [x - 0.05, y + 0.05, z] : [x + 0.05, y - 0.05, z], axis === 'x' ? [0.55, width] : [width, 0.55], 0.1),
      [0.16, 0.84].map(share => iso.prism({ ...put(0, post, width * share - post / 2, post, 0, LEG + 0.1), tone: 'dark', hatch: false })),
      iso.prism({
        ...put(0, 0.12, 0, width, LEG, height), axis, radius: 0.08, tone: 'dark', hatch: false,
        face(pen, w, h) {
          // Every line of words lies on its own plate, so the audit checks its place on the slanting sheet.
          const words = (text, x, middle, { strong = false, centred = true } = {}) => {
            const width = iso.measure(text, { strong }) + 4;
            const left = centred ? x - width / 2 : x - 2;
            return `<g>${pen.plate('none bare', left, middle - row / 2, width, row)}${pen.text(text, left + width / 2, middle, { strong })}</g>`;
          };
          const first = 14 + row / 2 + (title ? row : 0);
          const last = first + rows.length * row + 12; // the middle of the foot
          return [
            pen.rect('paper', 7, 7, w - 14, h - 14, 3),
            title ? words(title, w / 2, 13 + row / 2, { strong: true }) : '',
            rows.map(({ text, done = false }, i) => {
              const middle = first + i * row;
              if (!text) return pen.text(`${i + 1}`, 21, middle) + scribble(pen, 34, middle, (w - 52) * [1, 0.78, 0.9][i % 3], 1, 7, 'line');
              return box(pen, 14, middle, `${i + 1}`, done) + words(text, 40, middle, { centred: false });
            }).join(''),
            !foot ? '' : foot.lost ? pen.rect('gap', 16, last - row / 2 - 3, w - 32, row + 6, 5) + words(foot.text, w / 2, last, { strong: true })
              : pen.rect('accent', 14, last - row / 2 - 3, w - 28, row + 6, 5) + words(foot.text, iso.narrow ? 18 : 21, last, { strong: true, centred: false })
                + pen.rect('paper', w - 38, last - half, 18, 2 * half, 3) + tick(pen, w - 38, last)
          ].join('');
        }
      })
    );
  };
  props.boardLeg = LEG;

  // ---------- A person who writes on a board: the pencil points at it ----------

  props.writer = function writer(iso, at, { size = 3.4, facing = 'left', ...options } = {}) {
    const person = props.person(iso, at, { ...options, size, facing, pose: 'show' });
    const pencil = iso.figure(at, {
      tall: 138, wide: 76, size, side: facing === 'left' ? -1 : 1,
      draw: pen => pen.path('accent', 'M28 -99L55 -79L61 -87L34 -107Z') + pen.path('paper', 'M55 -79L69 -74L61 -87Z') + pen.path('ink bare', 'M64 -75.8L69 -74L66.2 -78.5Z')
        + pen.path('dark', 'M28 -99L34 -107L29 -110.5L23 -102.5Z') + pen.oval('paper', 44, -88, 5.6)
    });
    return { ...person, flat: () => [...person.flat(), ...person.flat().map(([x, y]) => [x + (facing === 'left' ? -0.32 : 0.32) * size / 2, y])], draw: (to, unit) => person.draw(to, unit) + pencil.draw(to, unit) };
  };

  // ---------- A rubber stamp ----------

  props.stamp = function stamp(iso, [x, y, z], { size = 1 } = {}) {
    const s = size;
    return iso.group(
      iso.shadow([x + 0.04, y + 0.04, z], [0.9 * s, 0.7 * s], 0.1),
      iso.prism({ at: [x, y, z], size: [0.8 * s, 0.6 * s, 0.12 * s], radius: 0.06 * s, tone: 'accent', hatch: false }),
      iso.prism({ at: [x, y, z + 0.12 * s], size: [0.8 * s, 0.6 * s, 0.2 * s], radius: 0.06 * s, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + 0.29 * s, y + 0.19 * s, z + 0.32 * s], size: [0.22 * s, 0.22 * s, 0.4 * s], radius: 0.11 * s, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + 0.18 * s, y + 0.08 * s, z + 0.72 * s], size: [0.44 * s, 0.44 * s, 0.2 * s], radius: 0.22 * s, tone: 'dark', hatch: false })
    );
  };
})(globalThis.Course = globalThis.Course || {});
