// A page, the signs of the check that are drawn on things, and the size of a plate with words.
// at is the lower corner nearest to the back (the least x, y, z). axis says how a sheet stands: 'x' looks right,
// 'y' looks left, 'z' lies on the ground. Sheets are as large as their words, so scenes call them inside items().
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;

  const PAD = 5; // units of the drawing around the words of a sheet

  // Width along the ground, height and thickness of a sheet, in the order of the axes.
  const stand = (axis, width, height, thick) => ({ x: [thick, width, height], y: [width, thick, height], z: [width, height, thick] }[axis]);
  // One line of text on a thing: a bit closer than in a plate.
  const rowOf = iso => iso.lineHeight() * 0.92;
  const longest = (iso, texts, options) => Math.max(0, ...texts.map(text => iso.measure(text, options)));

  // ---------- Signs: the same everywhere ----------

  const signs = {
    // The answer is right or wrong. Colour never stands without the sign.
    ok: (pen, x, y, r = 9) => pen.oval('ok', x, y, r) + pen.path('sign', `M${x - r * 0.45} ${y}L${x - r * 0.1} ${y + r * 0.4}L${x + r * 0.5} ${y - r * 0.4}`),
    bad: (pen, x, y, r = 9) => pen.oval('bad', x, y, r) + pen.path('sign', `M${x - r * 0.4} ${y - r * 0.4}L${x + r * 0.4} ${y + r * 0.4}M${x + r * 0.4} ${y - r * 0.4}L${x - r * 0.4} ${y + r * 0.4}`),
    ask: (pen, x, y, r = 11) => pen.oval('paper', x, y, r) + pen.text('?', x, y, { strong: true }),
    // Real records are always under this lock.
    lock: (pen, x, y, s = 1) => pen.path('line bold', `M${x - 5 * s} ${y - 2 * s}L${x - 5 * s} ${y - 7 * s}Q${x - 5 * s} ${y - 13 * s} ${x} ${y - 13 * s}Q${x + 5 * s} ${y - 13 * s} ${x + 5 * s} ${y - 7 * s}L${x + 5 * s} ${y - 2 * s}`)
      + pen.rect('paper', x - 9 * s, y - 3 * s, 18 * s, 14 * s, 3 * s) + pen.oval('ink bare', x, y + 2.5 * s, 2 * s) + pen.path('line bold', `M${x} ${y + 3 * s}L${x} ${y + 6.5 * s}`),
    // An installation that went well: a plain tick on a record.
    tick: (pen, x, y) => pen.path('line bold', `M${x - 5} ${y}L${x - 1.5} ${y + 4}L${x + 5} ${y - 5}`)
  };
  props.signs = signs;

  // Lines of writing that nobody has to read.
  const scribble = (pen, left, top, width, count, step = 7, name = 'hatch') => (count > 0
    ? pen.path(name, Array.from({ length: count }, (_, i) => `M${left} ${top + i * step}L${left + width * [1, 0.8, 0.92, 0.6, 0.86][i % 5]} ${top + i * step}`).join('')) : '');

  // ---------- Pages ----------

  // A page with a turned corner. title and rows: what is written on it, for a standing page; lines: how many lines of plain writing.
  // real: a lock, the records are real. struck: it did not work and is crossed out. size: [width, height] in steps of the grid, or as large as the words.
  props.page = function page(iso, at, { axis = 'z', title = '', rows = [], lines = rows.length ? 0 : 3, real = false, struck = false, accent = false, size = null, thick = 0.05 } = {}) {
    const row = rowOf(iso);
    const inner = Math.max(longest(iso, rows), iso.measure(title, { strong: true }) + 12, 34) + 2 * PAD;
    const tall = (title ? row : 0) + rows.length * row + lines * 7 + (real ? 26 : 0) + 3 * PAD;
    const [width, height] = size || [iso.onFace(inner), iso.onFace(tall)];
    return iso.prism({
      at, size: stand(axis, width, height, thick), axis, tone: accent ? 'accent' : 'paper', front: 'top', hatch: false,
      face(pen, w, h) {
        const words = [...(title ? [[title, true]] : []), ...rows.map(text => [text, false])];
        const first = PAD + row / 2 + 1;
        const under = words.length ? first + (words.length - 0.5) * row + 5 : PAD + 5;
        const room = h - under - (real ? 28 : 3);
        const fold = axis === 'z' ? 0 : Math.min(11, w * 0.24); // on a lying sheet a turned corner looks like a sign of its own
        return [
          struck ? pen.path(iso.narrow ? 'cross' : 'strike', `M9 9L${w - 9} ${h - 9}M${w - 9} 9L9 ${h - 9}`) : '',
          fold ? pen.path('side', `M${w - fold} 0L${w - fold} ${fold}L${w} ${fold}Z`) : '',
          words.map(([text, strong], i) => pen.text(text, w / 2 - (i || !fold ? 0 : 4), first + i * row, { strong })).join(''),
          scribble(pen, PAD + 3, under, w - 2 * PAD - 16, Math.min(lines, Math.floor(room / 7))),
          real ? signs.lock(pen, w / 2, h - 15) : ''
        ].join('');
      }
    });
  };

  // A plate with words: as wide as they are, in steps of the grid.
  props.signSize = (iso, lines, strong = true) => ({
    width: iso.onFace(Math.max(...lines.map(text => iso.measure(text, { strong }))) + 16),
    height: iso.onFace(lines.length * iso.lineHeight() * 0.94 + 10)
  });
})(globalThis.Course = globalThis.Course || {});
