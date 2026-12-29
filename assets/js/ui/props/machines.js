// Machines: a computer, the server of the model, the cabinet of ELK, the sorting line, the script as one machine, a camera, plugs and a hub.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble } = props;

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

  // ---------- ELK: a filing cabinet with logs ----------

  // drawers: words on the drawers from the top, '' for one without words. title: a plate on the roof line, for example «ELK».
  // state: closed, open (every drawer is pulled a little, the lock is off), drawer (one is out and shows its records).
  // out: which one is out, from 1. contents: records for the drawer that is out ({ name, version } or { text });
  // without them there are plain pages. real: the lock of real records.
  // The front is as wide as its words: props.cabinetSize gives the size before the cabinet is drawn.
  const KNOB = 14; // units under the words of a drawer: the handle

  props.cabinetSize = function cabinetSize(iso, { axis = 'x', drawers = ['', '', ''], title = 'ELK', deep = 1.4 } = {}) {
    const words = Math.max(...drawers.map(text => iso.measure(text)), iso.measure(title, { strong: true }) + 34);
    const breadth = Math.max(1.5, iso.onFace(words + 22));
    const step = Math.max(0.72, iso.onFace((drawers.some(Boolean) ? iso.lineHeight() : 12) + KNOB + 10));
    const head = title ? iso.onFace(iso.lineHeight() + 6) : 0.1;
    return { step, head, breadth, size: axis === 'x' ? [deep, breadth, head + drawers.length * step + 0.08] : [breadth, deep, head + drawers.length * step + 0.08] };
  };

  props.cabinet = function cabinet(iso, at, { axis = 'x', state = 'closed', title = 'ELK', drawers = ['', '', ''], out = 1, contents = [], real = true, deep = 1.4 } = {}) {
    if (!['closed', 'open', 'drawer'].includes(state)) throw new Error(`cabinet: no state "${state}"`);
    if (state === 'drawer' && !(Number.isInteger(out) && out >= 1 && out <= drawers.length)) throw new Error(`cabinet: drawer ${out}, 1 to ${drawers.length} are possible`);
    const [x, y, z] = at;
    const { step, head, breadth, size } = props.cabinetSize(iso, { axis, drawers, title, deep });
    const high = size[2];
    const records = contents.slice(0, 3);
    const card = records.length ? props.cardSize(iso, records) : null;
    // Records in a drawer stand so far from each other that every one can be read.
    const reachOut = card ? Math.max(1.15, 0.4 + records.length * (card.height + iso.grid(5))) : 1.15;
    const pull = i => (state === 'open' ? [0.3, 0.18, 0.1][i % 3] : state === 'drawer' && i === out - 1 ? reachOut : 0);
    // A piece in front of the body: how far from it, from the left side of the back, from the floor.
    const put = (from, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + size[0] + from, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + size[1] + from, z + up], size: [wide, thick, tall] });
    const FRONT = 0.08;

    const body = iso.prism({
      at, size, axis, radius: 0.05,
      face: (pen, w) => [
        title ? pen.text(title, w / 2 - (real ? 11 : 0), iso.lineHeight() / 2 + 5, { strong: true }) : '',
        title && real ? signs.lock(pen, w / 2 + iso.measure(title, { strong: true }) / 2 + 5, iso.lineHeight() / 2 + 6, 0.85) : ''
      ].join('')
    });

    // The drawer that is out hides the words of those right under it.
    const isHidden = i => state === 'drawer' && i >= out && (i - out) * step < 0.5 * reachOut;
    const parts = drawers.flatMap((words, i) => {
      const text = isHidden(i) ? '' : words;
      const from = pull(i);
      const low = high - head - (i + 1) * step + 0.03;
      const tall = step - 0.06;
      const front = iso.prism({
        ...put(from, FRONT, 0.07, breadth - 0.14, low, tall), axis, radius: 0.05, front: 'left', hatch: false,
        face: (pen, w, h) => (text ? pen.text(text, w / 2, 4 + iso.lineHeight() / 2) : pen.rect('paper', w / 2 - 14, h * 0.2, 28, 9, 1)) + pen.limb('dark', [w / 2 - 12, h - 9], [w / 2 + 12, h - 9], 2.4)
      });
      if (!from) return [front];
      const box = iso.prism({ ...put(0, from, 0.15, breadth - 0.3, low + 0.05, tall * 0.62) });
      if (state !== 'drawer') return [box, front];
      // What is in the drawer stands behind its front and looks out over it.
      const top = low + 0.05 + tall * 0.62;
      if (card) {
        const wide = Math.max(card.width, breadth - 0.5);
        return [box, front, records.map((record, k) => {
          const place = put(0.1 + (k + 0.75) * (from - 0.2) / records.length - 0.15, card.thick, (breadth - wide) / 2, wide, top, card.height);
          return props.card(iso, place.at, { ...record, axis, size: { ...card, width: wide } });
        })];
      }
      return [box, front, Array.from({ length: 5 }, (_, k) => iso.prism({
        ...put(0.12 + k * 0.18, 0.03, 0.2, breadth - 0.4, top, tall * (0.5 - k * 0.04)), axis, radius: 0.03, front: 'top', hatch: false,
        face: (pen, w) => scribble(pen, 6, 7, w - 12, 1, 7, 'line')
      }))];
    });
    const reach = Math.max(...drawers.map((_, i) => pull(i)));
    return iso.group(iso.shadow([x + 0.05, y + 0.05, z], [size[0] + 0.2 + (axis === 'x' ? reach : 0), size[1] + (axis === 'y' ? reach : 0)]), body, parts);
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

  // ---------- A camera on three legs: Git takes a picture of a folder ----------

  props.camera = function camera(iso, [x, y, z], { size = 1, height = 1.3 } = {}) {
    const top = z + height;
    const middle = [x + 0.3 * size, y + 0.5 * size, top];
    return iso.group(
      iso.shadow([x - 0.2, y, z], [1.1, 1.1], 0.5),
      [[-0.5, 0], [0.35, -0.5], [0.4, 0.5]].map(([dx, dy]) => iso.cable([middle, [middle[0] + dx, middle[1] + dy, z]])),
      iso.prism({ at: [x, y, top], size: [0.5 * size, 1.05 * size, 0.72 * size], axis: 'x', radius: 0.1, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + 0.1 * size, y + 0.32 * size, top + 0.72 * size], size: [0.3 * size, 0.4 * size, 0.14 * size], axis: 'x', radius: 0.04, tone: 'dark', hatch: false }),
      iso.prism({
        at: [x + 0.5 * size, y + 0.25 * size, top + 0.08 * size], size: [0.3 * size, 0.56 * size, 0.56 * size], axis: 'x', radius: 0.28 * size, hatch: false,
        face: (pen, w) => pen.oval('dark-shade', w / 2, w / 2, w * 0.36) + pen.path('light', `M${w * 0.32} ${w * 0.45}Q${w * 0.34} ${w * 0.32} ${w * 0.47} ${w * 0.3}`)
      })
    );
  };

  // ---------- Plugs, sockets and a hub ----------

  const hole = (pen, x, y, r) => pen.oval('side', x, y, r) + pen.oval('dark-shade', x, y, r * 0.74) + pen.oval('paper bare', x - r * 0.28, y, r * 0.14) + pen.oval('paper bare', x + r * 0.28, y, r * 0.14);

  // A plug in front of a socket. at: the middle of its pins' tips; its body goes away along x (axis 'x') or y (axis 'y').
  props.plug = function plug(iso, [x, y, z], { axis = 'x', size = 0.42, accent = false, inserted = false } = {}) {
    const pins = inserted ? 0 : 0.2; // seen only while the plug is out
    const along = (from, length, side, wide, up, tall) => (axis === 'x' ? { at: [x + from, y + side, z + up], size: [length, wide, tall] } : { at: [x + side, y + from, z + up], size: [wide, length, tall] });
    return iso.group(
      inserted ? null : [-1, 1].map(side => iso.prism({ ...along(0, 0.22, side * size * 0.25 - 0.05, 0.1, -0.05, 0.1), axis, radius: 0.05, hatch: false })),
      iso.prism({ ...along(pins, size * 1.1, -size / 2, size, -size / 2, size), axis, radius: size * 0.3, tone: accent ? 'accent' : 'dark', hatch: false })
    );
  };
  // Where the cable leaves the plug.
  props.plugEnd = ([x, y, z], { axis = 'x', size = 0.42, inserted = false } = {}) => (axis === 'x' ? [x + (inserted ? 0 : 0.2) + size * 1.1, y, z] : [x, y + (inserted ? 0 : 0.2) + size * 1.1, z]);

  // A box with equal sockets in a row on its front.
  props.hub = function hub(iso, [x, y, z], { axis = 'x', sockets = 3, length = 0.8 * sockets, deep = 0.6, height = 0.8, accent = false } = {}) {
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [deep + 0.2, length] : [length + 0.2, deep]),
      iso.prism({
        at: [x, y, z], size: axis === 'x' ? [deep, length, height] : [length, deep, height], axis, radius: 0.12, tone: accent ? 'accent' : 'paper', hatch: false,
        face: (pen, w, h) => Array.from({ length: sockets }, (_, i) => hole(pen, (i + 0.5) * w / sockets, h / 2, Math.min(h * 0.34, w / sockets * 0.4))).join('')
      })
    );
  };
  // The middle of socket number i (from 0) on the front of a hub: the place for a plug.
  props.socket = ([x, y, z], i, { axis = 'x', sockets = 3, length = 0.8 * sockets, deep = 0.6, height = 0.8 } = {}) => {
    const along = (i + 0.5) * length / sockets;
    return axis === 'x' ? [x + deep, y + length - along, z + height / 2] : [x + along, y + deep, z + height / 2];
  };

  // A switch on a small box.
  props.toggle = function toggle(iso, at, { axis = 'x', on = false } = {}) {
    return iso.prism({
      at, size: axis === 'x' ? [0.25, 0.6, 0.95] : [0.6, 0.25, 0.95], axis, radius: 0.08, hatch: false,
      face: (pen, w, h) => pen.rect('dark-shade', w / 2 - 7, h * 0.16, 14, h * 0.68, 7) + pen.oval(on ? 'accent' : 'side', w / 2, h * (on ? 0.32 : 0.68), 6)
    });
  };
})(globalThis.Course = globalThis.Course || {});
