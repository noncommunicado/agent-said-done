// ELK, where the real logs are kept: a filing cabinet, and a small one for a narrow place.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble } = props;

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
    const records = contents.slice(0, 4);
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

  // ---------- ELK for a narrow place ----------

  // A cabinet with its name on the upper drawer and the lock of real records on its side: a third narrower than props.cabinet.
  const SMALL = { title: '', drawers: ['ELK', ''] };
  props.smallCabinetSize = iso => props.cabinetSize(iso, SMALL).size;
  props.smallCabinet = function smallCabinet(iso, [x, y, z], { open = false } = {}) {
    const [w, d, h] = props.smallCabinetSize(iso);
    return iso.group(
      props.cabinet(iso, [x, y, z], { ...SMALL, state: open ? 'open' : 'closed' }),
      iso.prism({ at: [x + w * 0.2, y + d, z + h * 0.34], size: [w * 0.6, 0, h * 0.5], axis: 'y', tone: 'none', hatch: false, face: (pen, a, b) => signs.lock(pen, a / 2, b * 0.6, 1.5) })
    );
  };
})(globalThis.Course = globalThis.Course || {});
