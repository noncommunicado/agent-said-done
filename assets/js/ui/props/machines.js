// Machines: a computer, a site on a monitor, the server of the model, the sorting line, the script as one machine.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { scribble } = props;

  // ---------- A laptop ----------

  // What is on the screen, w by h units.
  const SCREENS = {
    off: () => '',
    code: (pen, w, h) => pen.rect('dark-shade', 0, 0, w, h, 2) + Array.from({ length: Math.max(1, Math.floor((h - 5) / 7)) }, (_, i) => {
      const left = 6 + [0, 7, 14, 14, 7, 0][i % 6];
      return pen.path(i % 3 === 1 ? 'light-accent' : 'light', `M${left} ${7 + i * 7}L${left + (w - 26) * [0.7, 0.5, 0.75, 0.4, 0.6, 0.3][i % 6]} ${7 + i * 7}`);
    }).join(''),
    logs: (pen, w, h) => pen.rect('paper', 0, 0, w, h, 2) + scribble(pen, 6, 8, w - 12, Math.floor((h - 5) / 7), 7, 'line'),
    folder(pen, w, h) {
      const s = Math.min(w / 40, h / 34);
      const at = (dx, dy) => `${w / 2 + dx * s} ${h / 2 + dy * s}`;
      return pen.rect('paper', 0, 0, w, h, 2) + pen.path('dark', `M${at(-15, -12)}L${at(-4, -12)}L${at(0, -8)}L${at(15, -8)}L${at(15, 12)}L${at(-15, 12)}Z`);
    }
  };

  // options: axis, width (of the screen), screen: off, code, logs, folder.
  props.laptop = function laptop(iso, [x, y, z], { axis = 'x', width = 1.5, screen = 'code' } = {}) {
    if (!SCREENS[screen]) throw new Error(`laptop: no screen "${screen}"`);
    const deep = width * 0.66;
    const put = (from, thick, up, tall) => (axis === 'x' ? { at: [x + from, y, z + up], size: [thick, width, tall] } : { at: [x, y + from, z + up], size: [width, thick, tall] });
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [deep + 0.15, width] : [width + 0.15, deep], 0.15),
      iso.prism({
        ...put(0, deep, 0, 0.09), radius: 0.08, hatch: false,
        face(pen, w, h) {
          // Keys in three rows along the screen, then a pad.
          const [along, across] = axis === 'x' ? [h, w] : [w, h];
          const part = (name, a, b, long, wide, radius) => (axis === 'x' ? pen.rect(name, b * across, a * along, wide * across, long * along, radius) : pen.rect(name, a * along, b * across, long * along, wide * across, radius));
          const keys = [0, 1, 2].flatMap(row => Array.from({ length: 7 }, (_, key) => part('shade bare', 0.1 + key * 0.116, 0.2 + row * 0.16, 0.09, 0.11, 1)));
          return keys.join('') + part('side', 0.36, 0.72, 0.28, 0.2, 2);
        }
      }),
      iso.prism({
        ...put(0, 0.08, 0.09, width * 0.66), axis, radius: [0.02, 0.02, 0.08, 0.08], tone: 'dark', hatch: false,
        face: (pen, w, h) => SCREENS[screen](Course.solids.pen({ x: 5, y: 5, baseline: iso.TO_BASELINE }), w - 10, h - 10)
      })
    );
  };

  // ---------- A site: a page of the web on a monitor ----------

  // It is as wide as its title. props.monitorSize gives the size before it is drawn: [along x, along y, height].
  const LEG = 0.45;
  const DEEP = 0.7; // of the foot
  props.monitorSize = function monitorSize(iso, { axis = 'x', title = 'Сайт', width = 0 } = {}) {
    const wide = Math.max(width, 1.5, iso.onFace(iso.measure(title, { strong: true }) + 26));
    const high = LEG + Math.max(wide * 0.68, iso.onFace(iso.lineHeight() + 46));
    return axis === 'x' ? [DEEP, wide, high] : [wide, DEEP, high];
  };
  props.monitor = function monitor(iso, [x, y, z], { axis = 'x', title = 'Сайт', width = 0 } = {}) {
    const size = props.monitorSize(iso, { axis, title, width });
    const wide = axis === 'x' ? size[1] : size[0];
    const put = (deep, thick, side, long, up, tall) => (axis === 'x' ? { at: [x + deep, y + side, z + up], size: [thick, long, tall] } : { at: [x + side, y + deep, z + up], size: [long, thick, tall] });
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [DEEP + 0.1, wide] : [wide + 0.1, DEEP]),
      iso.prism({ ...put(0, DEEP, wide * 0.25, wide * 0.5, 0, 0.08), radius: 0.12, tone: 'dark', hatch: false }),
      iso.prism({ ...put(0.18, 0.14, wide * 0.42, wide * 0.16, 0.08, LEG), tone: 'dark', hatch: false }),
      iso.prism({
        ...put(0.32, 0.12, 0, wide, LEG, size[2] - LEG), axis, radius: 0.09, tone: 'dark', hatch: false,
        face(pen, w, h) {
          const row = iso.lineHeight();
          const under = 21 + row;
          return [
            pen.rect('paper', 5, 5, w - 10, h - 10, 3), props.windowBar(pen, 5, 5, w - 10, 12), pen.plate('none bare', 5, 19, w - 10, row),
            pen.text(title, w / 2, 19 + row / 2, { strong: true }),
            props.scribble(pen, 12, under + 3, w - 24, Math.max(1, Math.floor((h - under - 10) / 7)), 7, 'line')
          ].join('');
        }
      })
    );
  };

  // ---------- The server of the model: a rack with lamps ----------

  props.server = function server(iso, at, { axis = 'x', size = [1.4, 1.4, 2.9], units = 5, on = true } = {}) {
    const [x, y, z] = at;
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], [size[0] + 0.25, size[1]]),
      iso.prism({
        at, size, axis, radius: 0.06, tone: 'dark', hatch: false,
        face(pen, w, h) {
          const step = (h - 12) / units;
          return Array.from({ length: units }, (_, i) => {
            const middle = 8 + (i + 0.5) * step - 2;
            return pen.rect('dark-shade', 6, middle - step / 2 + 2, w - 12, step - 4, 3)
              + pen.oval(on ? 'paper' : 'dark', 15, middle, 3.4) + pen.oval(on && i % 2 ? 'paper' : 'dark', 25, middle, 3.4)
              + pen.path('light', `M${Math.max(34, w * 0.52)} ${middle - 3}L${w - 12} ${middle - 3}M${Math.max(34, w * 0.52)} ${middle + 3}L${w - 12} ${middle + 3}`);
          }).join('');
        }
      })
    );
  };

  // ---------- The sorting line ----------

  // A belt along x, records ride on its top at z + height.
  props.belt = function belt(iso, [x, y, z], { length = 6, width = 1.4, height = 0.6 } = {}) {
    const thick = Math.min(iso.least(0.32, 11), height);
    const leg = iso.least(0.14, 5);
    const legs = height - thick > 0.05 ? [0.4, length - 0.4 - leg].flatMap(from => [0.05, width - 0.05 - leg].map(side => iso.prism({ at: [x + from, y + side, z], size: [leg, leg, height - thick], tone: 'dark', hatch: false }))) : [];
    const gap = iso.least(0.4, 14); // between the ribs
    const ribs = Array.from({ length: Math.floor((length - gap) / gap) + 1 }, (_, i) => x + gap / 2 + i * gap);
    return iso.group(
      iso.shadow([x + 0.1, y + 0.1, z], [length, width]),
      legs,
      iso.prism({
        at: [x, y, z + height - thick], size: [length, width, thick], axis: 'y', radius: thick / 2, tone: 'dark', hatch: false,
        face(pen, w, h) {
          const count = Math.max(2, Math.round(w / 30));
          return Array.from({ length: count }, (_, i) => {
            const cx = h / 2 + i * (w - h) / (count - 1);
            return pen.oval('shade', cx, h / 2, Math.max(2, h / 2 - 2.5)) + pen.oval('ink bare', cx, h / 2, 1.4);
          }).join('');
        }
      }),
      ribs.map(rib => iso.sheet([[rib, y, z + height], [rib, y + width, z + height]], 'iso__rib'))
    );
  };

  // A frame over the belt with a question on its board. The board looks along the belt, like the records under it.
  // width: of the belt; under: from the floor of the frame to the board; lines: the words.
  // off: the frame was taken away, only the outline of its board and the feet of its posts are left.
  // Returns the parts: sign (for a caption), and items for the drawing.
  const boardRow = iso => iso.lineHeight() * 0.94;
  props.frameSize = (iso, lines) => ({
    width: iso.onFace(Math.max(...lines.map(text => iso.measure(text, { strong: true }))) + 14),
    height: iso.onFace(lines.length * boardRow(iso) + 8)
  });
  props.frame = function frame(iso, [x, y, z], { width = 1.4, under = 1.2, lines = [], accent = false, off = false } = {}) {
    const words = props.frameSize(iso, lines);
    const POST = iso.least(0.15, 6);
    const board = { ...words, width: Math.max(words.width, width + 2 * POST + 0.06) }; // it lies on both posts
    const thick = off ? 0 : iso.least(0.2, 8);
    const left = y + width / 2 - board.width / 2;
    const sign = iso.prism({
      at: [x, left, z + under], size: [thick, board.width, board.height], axis: 'x', radius: 0.07, tone: off ? 'none' : accent ? 'accent' : 'paper', front: off ? '' : 'top', hatch: false,
      face: (pen, w, h) => pen.plate(off ? 'lost' : 'none bare', 0, 0, w, h, 4)
        + pen.words(lines.map((text, i) => [text, w / 2, h / 2 + (i - (lines.length - 1) / 2) * boardRow(iso), true]), { tone: off ? 'text' : 'ink' })
    });
    const posts = [y - POST - 0.03, y + width + 0.03].flatMap(side => [
      iso.prism({ at: [x + 0.03, side, z], size: [POST, POST, off ? 0.08 : under], tone: 'dark', hatch: false }),
      off && iso.sheet([[x, side + POST / 2, z + 0.1], [x, side + POST / 2, z + under]], 'iso__gone')
    ]);
    const beam = accent && !off ? iso.sheet([[x + 0.1, y, z + under], [x + 0.1, y + width, z + under], [x + 0.1, y + width, z], [x + 0.1, y, z]], 'iso__beam') : null;
    return { sign, items: [posts, beam, sign] };
  };

  // ---------- The script as one machine: in on the left, out on the right ----------

  // on: the lamp on the roof shines. button: a word on its big key; pressed while the machine is on.
  props.machine = function machine(iso, at, { size = null, label = 'Скрипт', on = false, button = '' } = {}) {
    const [x, y, z] = at;
    const row = iso.lineHeight();
    const plate = iso.measure(label, { strong: true }) + 14;
    const lamp = iso.least(0.44, 16);
    const [w, d, h] = size || [Math.max(1.7, iso.onFace(plate + 24)), 1.5, Math.max(1.4, iso.onFace(row * (button ? 2 : 1) + (button ? 46 : 36)))];
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], [w + 0.25, d]),
      iso.prism({
        at, size: [w, d, h], axis: 'y', radius: [0.05, 0.05, 0.2, 0.2],
        face: (pen, width, height) => [
          `<g>${pen.plate('dark', width / 2 - plate / 2, 9, plate, row + 2, 3)}${pen.text(label, width / 2, 10 + row / 2, { strong: true, tone: 'paper' })}</g>`,
          button ? key(iso, pen, width / 2, (row + 11 + height) / 2, button, on) : pen.path('hatch', [0, 1, 2].map(i => `M${width / 2 - 16} ${row + 22 + i * 6}L${width / 2 + 16} ${row + 22 + i * 6}`).join(''))
        ].join('')
      }),
      iso.prism({ at: [x + w, y + 0.2, z + 0.25], size: [0.07, d - 0.4, 0.42], axis: 'x', radius: 0.06, tone: 'dark', hatch: false, face: (pen, a, b) => pen.rect('ink bare', a * 0.12, b * 0.3, a * 0.76, b * 0.4, 2) }),
      iso.prism({ at: [x + w / 2 - lamp / 2, y + d / 2 - lamp / 2, z + h], size: [lamp, lamp, lamp * 0.23], radius: lamp / 2, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + w / 2 - lamp / 3, y + d / 2 - lamp / 3, z + h + lamp * 0.23], size: [lamp / 1.5, lamp / 1.5, lamp * 0.6], radius: lamp / 3, tone: on ? 'accent' : 'dark', hatch: false })
    );
  };

  // A big key with a word. Until it is pressed it stands out of the machine.
  function key(iso, pen, x, y, word, pressed) {
    const width = iso.measure(word, { strong: true }) + 20;
    const height = iso.lineHeight() + 6;
    return `<g>${pressed ? '' : pen.rect('accent-side', x - width / 2, y - height / 2 + 5, width, height, 8)}${
      pen.plate('accent', x - width / 2, y - height / 2, width, height, 8)}${pen.text(word, x, y, { strong: true })}</g>`;
  }
})(globalThis.Course = globalThis.Course || {});
