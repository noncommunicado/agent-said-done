// Things of paper: a record, a page, a stack of logs, crumpled drafts, a folder, a notebook, an envelope, and the signs drawn on them.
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

  // A sign of the check hangs over the upper right corner of a sheet, so the drawing leaves room for it.
  const HANGS = 13; // units
  function withRoom(iso, sheet, axis) {
    const { project, flatOf } = Course.solids;
    const [x, y] = project(axis === 'x' ? [sheet.max[0], sheet.min[1], sheet.max[2]] : [sheet.max[0], sheet.max[1], sheet.max[2]]);
    return { ...sheet, flat: () => [...flatOf(sheet), [x + iso.grid(HANGS), y - iso.grid(HANGS)]] };
  }

  const strike = (pen, width, height) => pen.path('strike', `M8 8L${width - 8} ${height - 8}M${width - 8} 8L8 ${height - 8}`);
  // Lines of writing that nobody has to read.
  const scribble = (pen, left, top, width, count, step = 7, name = 'hatch') => (count > 0
    ? pen.path(name, Array.from({ length: count }, (_, i) => `M${left} ${top + i * step}L${left + width * [1, 0.8, 0.92, 0.6, 0.86][i % 5]} ${top + i * step}`).join('')) : '');
  props.scribble = scribble;

  props.sheet = { PAD, stand, rowOf, longest, withRoom }; // for boards.js

  // A bar of a window with three dots, like in every program and browser.
  const bar = (pen, x, y, w, h) => pen.rect('side', x, y, w, h, 2) + [0, 1, 2].map(i => pen.oval('dark bare', x + 8 + i * 8, y + h / 2, 2.4)).join('');
  props.windowBar = bar;

  // ---------- A record of the log ----------

  const FAILED = 'сбой';
  const SIDE = 8; // units on both sides of the words

  // A record says the program and its version, or one short text, for example the number of an event.
  function cardWords(iso, { name = 'NetPult', version = null, outcome = '', text = '' }) {
    const number = text || (version === null ? '?' : String(version));
    const strong = iso.measure(number, { strong: true });
    const second = strong + (outcome === 'failed' ? iso.measure(FAILED) + 5 : outcome === 'ok' ? 15 : 0);
    return { name: text ? '' : name, number, strong, second, width: Math.max(text ? 0 : iso.measure(name), second) };
  }

  // One size for all cards of a picture, in steps of the grid: { width, height, thick }.
  props.cardSize = (iso, cards) => ({
    width: iso.onFace(Math.max(...cards.map(card => cardWords(iso, card).width)) + 2 * (iso.narrow ? SIDE - 2 : SIDE)),
    height: iso.onFace((cards.some(card => !card.text) ? 2 : 1) * rowOf(iso) + 1.4 * PAD),
    thick: iso.grid(4)
  });

  // options: name and version (null: there is none), or text; outcome: ok, failed;
  // state: paper, lost (a dashed outline where it should be), struck (it must not be here), quiet (paler: not the main thing);
  // mark: ok, bad (a sign of the check at the corner; a struck record has bad); size: from cardSize.
  props.card = function card(iso, at, { size = null, axis = 'x', state = 'paper', mark = state === 'struck' ? 'bad' : '', accent = false, ...record }) {
    if (!['paper', 'lost', 'struck', 'quiet'].includes(state)) throw new Error(`card: no state "${state}"`);
    const { width, height, thick } = size || props.cardSize(iso, [record]);
    const words = cardWords(iso, record);
    const lost = state === 'lost';
    const tone = lost ? 'text' : 'ink';
    const sheet = iso.prism({
      at, size: stand(axis, width, height, lost ? 0 : thick), axis, radius: iso.grid(5), tone: lost ? 'none' : accent ? 'accent' : 'paper', front: state === 'quiet' ? 'left' : 'top', hatch: false,
      face(pen, w, h) {
        const row = rowOf(iso);
        const second = words.name ? h / 2 + row / 2 : h / 2;
        const from = w / 2 - words.second / 2;
        return [
          pen.plate(lost ? 'missing' : 'none bare', 0, 0, w, h, 5),
          state === 'struck' ? strike(pen, w, h) : '',
          pen.words([
            [words.name, w / 2, second - row], [words.number, from + words.strong / 2, second, true],
            [record.outcome === 'failed' ? FAILED : '', from + words.second - iso.measure(FAILED) / 2, second]
          ], { tone }),
          record.outcome === 'ok' ? signs.tick(pen, from + words.second - 6, second) : '',
          mark ? signs[mark](pen, w + 2, -3, 9) : ''
        ].join('');
      }
    });
    return mark ? withRoom(iso, sheet, axis) : sheet;
  };

  // ---------- Pages ----------

  // A page with a turned corner. title and rows: what is written on it; lines: how many lines of plain writing.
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

  // A stack of pages: the logs. size: [along x, along y]. title: on the upper page.
  props.stack = function stack(iso, at, { size = [1.2, 1.5], height = 0.5, title = '', real = false } = {}) {
    const [x, y, z] = at;
    const count = Math.max(2, Math.round(height / 0.075));
    const step = height / count;
    const shift = [0, 0.05, -0.03, 0.04, -0.05, 0.02];
    return iso.group(
      iso.shadow([x + 0.05, y + 0.02, z], [size[0] + 0.16, size[1] + 0.05]),
      Array.from({ length: count }, (_, i) => iso.prism({
        at: [x + shift[i % 6], y + shift[(i + 2) % 6], z + i * step], size: [...size, step], hatch: false,
        face: i < count - 1 ? null : (pen, w, h) => {
          const row = rowOf(iso);
          const top = title ? h / 2 - (real ? 14 : 0) : 0;
          return [
            title ? pen.text(title, w / 2, top, { strong: true }) + scribble(pen, 8, 9, w - 16, Math.floor((top - row / 2 - 4) / 7)) : '',
            real ? signs.lock(pen, w / 2, (title ? top + row / 2 : h / 2) + 14) : scribble(pen, 8, title ? top + row / 2 + 5 : 10, w - 16, Math.floor((h - (title ? top + row / 2 + 5 : 10)) / 7))
          ].join('');
        }
      }))
    );
  };

  // ---------- Paper that went wrong ----------

  // A ball of paper around (x, y), r: its half: sharp corners stick out, the folds are lighter and darker, a piece of the writing
  // is still seen. props.crumple puts one on the ground or on a desk.
  props.crumpled = (pen, x, y, r) => {
    const d = shape => shape.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, dx, dy) => `${x + dx * r} ${y + dy * r}`);
    return pen.path('paper', d('M-1.15 0.1L-0.8 -0.3L-0.95 -0.75L-0.4 -0.7L-0.15 -1.15L0.3 -0.8L0.85 -0.95L0.8 -0.4L1.2 -0.05L0.85 0.35L0.95 0.8L0.4 0.75L0.05 1L-0.45 0.8L-0.9 0.85L-0.75 0.4Z'))
      + pen.path('side bare', d('M0.85 0.35L0.95 0.8L0.4 0.75L0.05 1L-0.45 0.8L-0.9 0.85L-0.75 0.4L-0.2 0.5L0.25 0.2Z'))
      + pen.path('shade bare', d('M0.8 -0.4L1.2 -0.05L0.85 0.35L0.25 0.2Z'))
      + pen.path('line', d('M-1.15 0.1L-0.8 -0.3L-0.95 -0.75L-0.4 -0.7L-0.15 -1.15L0.3 -0.8L0.85 -0.95L0.8 -0.4L1.2 -0.05L0.85 0.35L0.95 0.8L0.4 0.75L0.05 1L-0.45 0.8L-0.9 0.85L-0.75 0.4Z'))
      + pen.path('hatch', d('M-0.4 -0.7L-0.15 -0.25L0.25 0.2M-0.75 0.4L-0.15 -0.25M0.3 -0.8L0.2 -0.3L0.8 -0.4M-0.2 0.5L0.05 1M-0.75 -0.45L-0.4 -0.4M-0.7 -0.2L-0.45 -0.16'));
  };
  props.crumple = (iso, at, { size = 0.5, side = 1 } = {}) => iso.figure(at, {
    tall: 40, wide: 46, size, side,
    draw: pen => pen.oval('shadow', 2, -3, 23, 6) + props.crumpled(pen, 0, -20, 19)
  });

  // ---------- A folder with files, standing ----------

  props.folder = function folder(iso, at, { axis = 'x', width = 1.7, height = 1.25, label = '', files = 3, accent = false } = {}) {
    const [x, y, z] = at;
    const put = (deep, wide, high, thick, from = 0, up = 0) => (axis === 'x' ? { at: [x + deep, y + from, z + up], size: [thick, wide, high] } : { at: [x + from, y + deep, z + up], size: [wide, thick, high] });
    const tone = accent ? 'accent' : 'dark';
    const tabFrom = axis === 'x' ? width * 0.56 : width * 0.05; // on the left, as the reader sees it
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [0.6, width] : [width + 0.2, 0.5]),
      iso.prism({ ...put(0, width * 0.38, height * 1.2, 0.05, tabFrom), axis, radius: 0.07, tone, hatch: false }),
      iso.prism({ ...put(0.05, width, height, 0.05), axis, radius: 0.07, tone, hatch: false }),
      Array.from({ length: files }, (_, i) => iso.prism({
        ...put(0.12 + i * 0.09, width * 0.84, height * (1.04 - i * 0.09), 0.03, width * 0.08), axis, front: 'top', hatch: false,
        face: (pen, w) => scribble(pen, 8, 7, w - 16, 1, 7, 'line')
      })),
      iso.prism({
        ...put(0.16 + files * 0.09, width, height * 0.7, 0.06), axis, radius: 0.08, tone, hatch: false,
        face: (pen, w, h) => (label ? pen.text(label, w / 2, h / 2, { strong: true, tone: accent ? 'ink' : 'paper' }) : '')
      })
    );
  };

  // ---------- A notebook on rings ----------

  props.notebook = function notebook(iso, at, { axis = 'z', title = '', rows = [], accent = false, size = null } = {}) {
    const row = rowOf(iso);
    const inner = Math.max(longest(iso, rows, { strong: true }), iso.measure(title)) + 2 * PAD + 8;
    const [width, height] = size || [iso.onFace(inner), iso.onFace(((title ? 1 : 0) + rows.length) * row + 2 * PAD + 14)];
    return iso.prism({
      at, size: stand(axis, width, height, 0.14), axis, radius: 0.05, tone: accent ? 'accent' : 'dark', hatch: false,
      face(pen, w, h) {
        const first = 12 + PAD + row / 2;
        const rings = Math.floor((w - 12) / 11);
        const ring = i => w / 2 + (i - (rings - 1) / 2) * 11;
        return [
          pen.rect('paper', 3, 5, w - 6, h - 8, 2),
          Array.from({ length: rings }, (_, i) => pen.limb('side', [ring(i), 1], [ring(i), 9], 1.8)).join(''),
          pen.words([[title, w / 2, first], ...rows.map((text, i) => [text, w / 2, first + (i + (title ? 1 : 0)) * row, true])])
        ].join('');
      }
    });
  };

  // ---------- An envelope with a wax seal: the answer written down before the run ----------

  const FLAP = 34; // units of the drawing

  props.envelope = function envelope(iso, at, { axis = 'x', title = '', rows = [], size = null } = {}) {
    const row = rowOf(iso);
    const count = (title ? 1 : 0) + rows.length;
    const inner = Math.max(longest(iso, rows, { strong: true }), iso.measure(title), 60) + 3 * PAD;
    const [width, height] = size || [iso.onFace(inner), iso.onFace(FLAP + 6 + count * row + PAD)];
    return iso.prism({
      at, size: stand(axis, width, height, 0.08), axis, radius: 0.05, tone: 'paper', front: 'top', hatch: false,
      face(pen, w) {
        const first = FLAP + 7 + row / 2;
        return [
          pen.path('side', `M1 1L${w / 2 - 5} ${FLAP - 7}Q${w / 2} ${FLAP - 3} ${w / 2 + 5} ${FLAP - 7}L${w - 1} 1Z`),
          pen.oval('accent', w / 2, FLAP - 10, 10.5), pen.oval('line', w / 2, FLAP - 10, 6),
          title ? pen.text(title, w / 2, first) : '',
          rows.map((text, i) => pen.text(text, w / 2, first + (i + (title ? 1 : 0)) * row, { strong: true })).join('')
        ].join('');
      }
    });
  };

  // ---------- What an agent gets from a tool: a small page without words ----------

  const PAGES = {
    code: (pen, w, h) => pen.path('line', Array.from({ length: Math.max(2, Math.floor((h - 8) / 7)) }, (_, i) => `M${5 + [0, 5, 10, 5][i % 4]} ${8 + i * 7}L${w - [12, 6, 9, 14][i % 4]} ${8 + i * 7}`).join('')),
    site: (pen, w, h) => bar(pen, 0, 0, w, 11) + props.scribble(pen, 5, 19, w - 10, Math.floor((h - 20) / 6), 6, 'line'),
    real: (pen, w, h) => signs.lock(pen, w / 2, h / 2 + 2, 1.15)
  };
  props.arrived = function arrived(iso, at, { kind = 'code', size: [wide, high] = [0.78, 0.92] } = {}) {
    if (!PAGES[kind]) throw new Error(`arrived: no kind "${kind}"`);
    const real = kind === 'real';
    return iso.prism({ at, size: [0.08, wide, high], axis: 'x', radius: 0.05, tone: real ? 'accent' : 'paper', front: 'top', hatch: false, face: PAGES[kind] });
  };

  // ---------- A pass, standing against something or lying ----------

  props.pass = function pass(iso, at, { axis = 'x', size = 1.2, accent = false } = {}) {
    return iso.prism({
      at, size: stand(axis, size * 0.72, size, 0.06), axis, radius: 0.1, tone: accent ? 'accent' : 'paper', front: 'top', hatch: false,
      face: (pen, w, h) => [
        pen.rect('dark', w / 2 - 6, 4, 12, 4, 2),
        pen.oval('dark', w / 2, h * 0.34, w * 0.15), pen.path('dark', `M${w * 0.24} ${h * 0.68}Q${w * 0.24} ${h * 0.51} ${w / 2} ${h * 0.51}Q${w * 0.76} ${h * 0.51} ${w * 0.76} ${h * 0.68}Z`),
        scribble(pen, w * 0.2, h * 0.79, w * 0.6, 2, 6, 'line')
      ].join('')
    });
  };
})(globalThis.Course = globalThis.Course || {});
