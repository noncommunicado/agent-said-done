// Lists to go through: a clipboard with the report or with checks, a board on two legs with a plan, a stamp to accept the work.
// axis and at are the same as in paper.js.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble, sheet: { PAD, stand, rowOf, longest, withRoom } } = props;

  // ---------- A clipboard: the report, a list to go through ----------

  // rows: texts or { text, done }: with done the row gets a box, ticked or empty. lines: plain writing under them.
  // mark: ok, bad (a sign of the check at the corner).
  // rows: a number: so many ticked rows without words. Such a list can be small, size is needed then.
  props.clipboard = function clipboard(iso, at, { axis = 'x', title = '', rows = [], lines = 0, size = null, accent = false, mark = '' } = {}) {
    if (typeof rows === 'number') return ticked(iso, at, axis, size, rows);
    const row = rowOf(iso);
    const list = rows.map(item => (typeof item === 'string' ? { text: item } : item));
    const box = list.some(item => item.done !== undefined) ? 20 : 0;
    const inner = Math.max(longest(iso, list.map(item => item.text)) + box, iso.measure(title, { strong: true }), 40) + 2 * PAD;
    const tall = (title ? row : 0) + list.length * row + lines * 8 + 2 * PAD;
    const [width, height] = size || [iso.onFace(inner + 12), iso.onFace(tall + 24)];
    const board = iso.prism({
      at, size: stand(axis, width, height, 0.09), axis, radius: 0.08, tone: accent ? 'accent' : 'dark', hatch: false,
      face(pen, w, h) {
        const first = 16 + PAD + row / 2;
        const below = first + (title ? row : 0);
        return [
          pen.plate('paper', 6, 10, w - 12, h - 16, 2),
          pen.rect('side', w / 2 - 15, 3, 30, 12, 4), pen.oval('dark', w / 2, 6, 2.4),
          title ? pen.text(title, w / 2, first, { strong: true }) : '',
          list.map((item, i) => {
            const y = below + i * row;
            return (item.done === undefined ? '' : pen.rect('paper', 6 + PAD, y - 6, 12, 12, 2) + (item.done ? signs.tick(pen, 6 + PAD + 7, y - 1) : ''))
              + pen.text(item.text, box ? 6 + PAD + box : w / 2, y, { anchor: box ? 'start' : 'middle' });
          }).join(''),
          scribble(pen, 14, below + list.length * row - row / 2 + 6, w - 28, lines, 8),
          mark ? signs[mark](pen, w - 2, 2, 11) : ''
        ].join('');
      }
    });
    return mark ? withRoom(iso, board, axis) : board;
  };

  // A list that was gone through, without words. [wide, high]: its size in steps of the grid.
  function ticked(iso, at, axis, [wide, high], rows) {
    return iso.prism({
      at, size: axis === 'x' ? [0.09, wide, high] : [wide, 0.09, high], axis, radius: 0.08, tone: 'dark', hatch: false,
      face(pen, w, h) {
        const top = h * 0.17;
        const step = (h - top - h * 0.1) / rows;
        const s = Math.min(step * 0.3, w * 0.13); // half a box
        return [
          pen.rect('paper', w * 0.08, h * 0.08, w * 0.84, h * 0.86, 2),
          pen.rect('side', w * 0.3, h * 0.03, w * 0.4, h * 0.1, 3), pen.oval('dark', w / 2, h * 0.06, h * 0.018),
          Array.from({ length: rows }, (_, i) => {
            const [cx, cy] = [w * 0.27, top + (i + 0.5) * step];
            return pen.oval('ok', cx, cy, s * 1.15) + pen.path('sign', `M${cx - s * 0.55} ${cy}L${cx - s * 0.12} ${cy + s * 0.45}L${cx + s * 0.6} ${cy - s * 0.45}`)
              + pen.path('line bold', `M${w * 0.47} ${cy}L${w * [0.8, 0.72, 0.8][i % 3]} ${cy}`);
          }).join('')
        ].join('');
      }
    });
  }

  // ---------- A board on two legs with a sheet: a plan to agree with, a list of checks ----------

  // rows: [{ text, done }]: a box with the number of the row, or with a tick; text '' is plain writing.
  // foot: a line under them, { text, done } with a box on the right, ticked or still empty, or { text, lost: true }: only a dashed place for a stamp.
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
    const half = iso.lineHeight() * 0.44; // of the box for a number or a tick: letters of Windows take more height than those of a Mac
    const tick = (pen, left, middle) => pen.path('tick', `M${left + 3} ${middle}L${left + 8} ${middle + 5}L${left + 19} ${middle - 10}`);
    const box = (pen, left, middle, words, done) => pen.rect(done ? 'ok' : 'paper', left - 1, middle - half, 20, 2 * half, 3) + (done ? pen.path('sign', `M${left + 4} ${middle}L${left + 8} ${middle + 4}L${left + 14} ${middle - 5}`) : pen.text(words, left + 9, middle));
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
                + pen.rect('paper', w - 38, last - half, 18, 2 * half, 3) + (foot.done ? tick(pen, w - 38, last) : '')
          ].join('');
        }
      })
    );
  };
  props.boardLeg = LEG;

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
