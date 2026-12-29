// Things of the way of a log: the journal of a machine, the collector that sends copies of it, the drawer of the cabinet with
// as many records as there are, one large record with its fields.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { scribble } = props;

  const rowOf = iso => iso.lineHeight() * 0.92;
  const widest = (iso, texts, options) => Math.max(0, ...texts.map(text => iso.measure(text, options)));
  // A piece of a thing: how far from its back, how thick, how far from its side, how wide, how far from the floor, how high.
  const putter = ([x, y, z], axis) => (from, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + from, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + from, z + up], size: [wide, thick, tall] });

  // A sheet with one line of words at its upper edge, so that it can be read while other sheets stand in front of it.
  // gone: it was erased, only the outline of the part that the next sheet leaves free is there; free: the height of this part.
  function sheet(iso, place, axis, { text = '', gone = false, accent = false, free = 0 }) {
    const row = rowOf(iso);
    return iso.prism({
      ...place, axis, radius: iso.grid(4), tone: gone ? 'none' : accent ? 'accent' : 'paper', front: gone ? '' : 'top', hatch: false,
      face: (pen, w, h) => (gone
        ? pen.path('lost', `M0 ${free}L0 5Q0 0 5 0L${w - 5} 0Q${w} 0 ${w} 5L${w} ${free}`)
        : (text ? pen.text(text, w / 2, 3 + row / 2) : '') + scribble(pen, 8, row + 9, w - 16, Math.floor((h - row - 10) / 7)))
    });
  }

  // ---------- The journal of a machine ----------

  // sheets: from the oldest at the back to the newest in front: { text, gone, accent }; gone: erased.
  // title: lines on the back of the journal, the dark board in front; [] for a board without words.
  // room: how many sheets it has a place for; width: at least this wide. Give both, and it stays the same when its sheets change.
  // The sheets stand like steps: the words of every one can be read. props.journalSize gives { width, deep, height, size }.
  const STEP = 11; // units between the sheets
  props.journalSize = function journalSize(iso, { axis = 'x', sheets, title = [], width = 0, room = sheets.length }) {
    const row = rowOf(iso);
    const rise = iso.onFace(row + 5) - iso.grid(STEP); // with the step this is one line of words
    const wide = Math.max(width, iso.onFace(widest(iso, sheets.map(({ text = '' }) => text)) + 16), iso.onFace(widest(iso, title, { strong: true }) + 18));
    const board = title.length ? iso.onFace(title.length * row + 10) : iso.grid(15);
    const deep = iso.grid(room * STEP + 14);
    const height = board + rise * (room - 1) + iso.onFace(row + 4);
    return { width: wide, deep, height, board, rise, size: axis === 'x' ? [deep, wide, height] : [wide, deep, height] };
  };
  props.journal = function journal(iso, at, { axis = 'x', sheets, title = [], width = 0, room = sheets.length } = {}) {
    const { width: wide, deep, board, rise, height, size } = props.journalSize(iso, { axis, sheets, title, width, room });
    const put = putter(at, axis);
    const row = rowOf(iso);
    const inset = iso.grid(4);
    return iso.group(
      iso.shadow([at[0] + 0.05, at[1] + 0.05, at[2]], [size[0] + 0.15, size[1]], 0.1),
      iso.prism({ ...put(0, deep, 0, wide, 0, iso.grid(6)), tone: 'dark', hatch: false }),
      sheets.map((item, i) => sheet(iso, put(iso.grid(4 + i * STEP), iso.grid(item.gone ? 0 : 3), inset, wide - 2 * inset, iso.grid(6), height - i * rise - iso.grid(6)), axis, { ...item, free: row + 2 })),
      iso.prism({
        ...put(deep - iso.grid(6), iso.grid(6), 0, wide, 0, board), axis, radius: iso.grid(3), tone: 'dark', hatch: false,
        face: (pen, w, h) => title.map((text, i) => pen.text(text, w / 2, h / 2 + (i - (title.length - 1) / 2) * row, { strong: true, tone: 'paper' })).join('')
      })
    );
  };

  // ---------- The collector: a tray with copies ready to go ----------

  // label: a word on its front, the tray is as wide as it. props.collectorSize gives [x, y, z] of the tray.
  props.collectorSize = function collectorSize(iso, { axis = 'x', label = '', deep = 1.2 } = {}) {
    const width = Math.max(1.5, label ? iso.onFace(iso.measure(label, { strong: true }) + 14) : 0);
    const height = label ? iso.onFace(iso.lineHeight() + 4) : 0.45;
    return axis === 'x' ? [deep, width, height] : [width, deep, height];
  };
  props.collector = function collector(iso, at, { axis = 'x', label = '', deep = 1.2, copies = 3 } = {}) {
    const put = putter(at, axis);
    const size = props.collectorSize(iso, { axis, label, deep });
    const width = axis === 'x' ? size[1] : size[0];
    const gap = (deep - 0.3) / copies;
    return iso.group(
      props.tray(iso, at, { size, label, labelOn: axis }),
      Array.from({ length: copies }, (_, i) => iso.prism({
        ...put(0.18 + i * gap, iso.grid(3), 0.16, width - 0.32, props.trayFloor, size[2] + 0.35), axis, radius: iso.grid(4), front: 'top', hatch: false,
        face: (pen, w) => scribble(pen, 7, 9, w - 14, 2, 7, 'line')
      }))
    );
  };

  // ---------- The cabinet of ELK with every record in its drawer ----------

  // props.cabinet shows up to three records. This is the same cabinet for any number of them: they stand closer to each other,
  // and their words are at the upper edge, like in the journal. One drawer is out, its front is as wide as the records.
  // records: { text, accent } from the oldest at the back; room: how many of them the drawer has a place for.
  // out: which drawer, from 1; drawers: how many there are. accent: the drawer is what the step is about.
  // props.archiveSize gives { size, breadth, reach (of the drawer), top (of the drawer) }.
  props.archiveSize = function archiveSize(iso, { axis = 'x', records, room = records.length, drawers = 3, out = 1, deep = 1.2, title = 'ELK' }) {
    const breadth = Math.max(1.5, iso.onFace(widest(iso, records.map(({ text }) => text)) + 20), iso.onFace(iso.measure(title, { strong: true }) + 38));
    const step = Math.max(0.6, iso.grid(31));
    // The records of the upper drawer rise over it, so the name of the cabinet stands higher.
    const head = iso.onFace(iso.lineHeight() + 6) + (out === 1 ? iso.grid(18) : 0);
    const height = head + drawers * step + 0.08;
    const pace = iso.onFace(rowOf(iso) + 2.5);
    const top = height - head - out * step + 0.62 * step;
    return { breadth, step, head, height, pace, top, reach: room * pace + iso.grid(10), size: axis === 'x' ? [deep, breadth, height] : [breadth, deep, height] };
  };
  props.archive = function archive(iso, at, { axis = 'x', records, room = records.length, drawers = 3, out = 1, deep = 1.2, title = 'ELK', real = true, accent = false } = {}) {
    const { breadth, step, head, height, pace, top, reach, size } = props.archiveSize(iso, { axis, records, room, drawers, out, deep, title });
    const put = putter(at, axis);
    const FRONT = 0.08;
    const tone = accent ? 'accent' : 'paper';
    const front = (i, from) => iso.prism({
      ...put(from, FRONT, iso.grid(2), breadth - iso.grid(4), height - head - (i + 1) * step + 0.03, step - 0.06), axis, radius: 0.05, tone: from > deep ? tone : 'paper', front: from > deep && accent ? '' : 'left', hatch: false,
      face: (pen, w, h) => pen.rect('paper', w / 2 - 14, h * 0.2, 28, 8, 1) + pen.limb('dark', [w / 2 - 12, h - 8], [w / 2 + 12, h - 8], 2.4)
    });
    const lock = real ? 11 : 0;
    const tall = iso.onFace(rowOf(iso) + 12);
    return iso.group(
      iso.shadow([at[0] + 0.05, at[1] + 0.05, at[2]], axis === 'x' ? [deep + reach + 0.2, breadth] : [breadth + 0.2, deep + reach]),
      iso.prism({
        at, size, axis, radius: 0.05,
        face: (pen, w) => pen.text(title, w / 2 - lock, iso.lineHeight() / 2 + 5, { strong: true })
          + (real ? props.signs.lock(pen, w / 2 + iso.measure(title, { strong: true }) / 2 + 5, iso.lineHeight() / 2 + 6, 0.85) : '')
      }),
      Array.from({ length: drawers }, (_, i) => (i === out - 1
        // The dark place behind the drawer that is out.
        ? iso.prism({ ...put(deep, 0, iso.grid(2), breadth - iso.grid(4), height - head - out * step + 0.03, step - 0.06), axis, tone: 'dark', hatch: false })
        : front(i, deep))),
      iso.prism({ ...put(deep, reach, iso.grid(4), breadth - iso.grid(8), height - head - out * step + 0.06, 0.62 * step - 0.06), tone, axis: 'z' }),
      records.map((item, i) => sheet(iso, put(deep + iso.grid(5) + i * pace, iso.grid(3), iso.grid(5), breadth - iso.grid(10), top, tall), axis, item)),
      front(out - 1, deep + reach)
    );
  };

  // ---------- One record, large, with its fields ----------

  // rows: { text, accent } or a text; accent: the field the step is about. props.recordSize gives [x, y, z].
  const recordWords = rows => rows.map(item => (typeof item === 'string' ? { text: item } : item));
  props.recordSize = function recordSize(iso, { axis = 'x', rows }) {
    const width = iso.onFace(widest(iso, recordWords(rows).map(({ text }) => text), { strong: true }) + 44);
    const height = iso.onFace(rows.length * (iso.lineHeight() + 6) + 18);
    return axis === 'x' ? [iso.grid(5), width, height] : [width, iso.grid(5), height];
  };
  props.record = function record(iso, at, { axis = 'x', rows } = {}) {
    const row = iso.lineHeight() + 6;
    const list = recordWords(rows);
    const size = props.recordSize(iso, { axis, rows });
    return iso.group(
      iso.shadow([at[0], at[1] + (axis === 'x' ? 0.05 : 0), at[2]], [size[0] + 0.3, size[1]], 0.05),
      iso.prism({
        at, size, axis, radius: iso.grid(7), front: 'top', hatch: false,
        face: (pen, w, h) => pen.plate('none bare', 0, 0, w, h, 7) + list.map(({ text, accent = false }, i) => {
          const y = 9 + (i + 0.5) * row;
          const above = i && !accent && !list[i - 1].accent;
          return (accent ? pen.rect('accent', 7, y - row / 2 + 1, w - 14, row - 2, 4) : '')
            + (above ? pen.path('hatch', `M12 ${y - row / 2}L${w - 12} ${y - row / 2}`) : '') + pen.text(text, w / 2, y, { strong: true });
        }).join('')
      })
    );
  };
})(globalThis.Course = globalThis.Course || {});
