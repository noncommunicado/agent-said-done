// Things of chapters 4 to 6: the project folder as it is on a photo, a camera seen from behind, a turnstile, a pile of coins.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble } = props;

  // ---------- The project folder: its files stand side by side, like on props.photo ----------

  // files: [{ name, accent }]   the first one is on the left, as the reader sees it.
  const FILE = { side: 7, tall: 62, pocket: 34 }; // units: beside the name, a file, the pocket in front of the files
  props.projectSize = (iso, files, { side = iso.narrow ? 4 : FILE.side } = {}) => {
    const file = iso.onFace(Math.max(26, ...files.map(({ name }) => iso.measure(name, { strong: true }))) + 2 * side);
    const gap = iso.onFace(iso.narrow ? 3 : 5);
    return { file, gap, width: files.length * (file + gap) + gap, height: iso.onFace(FILE.tall + 8), deep: iso.grid(iso.narrow ? 16 : 26) };
  };
  props.project = function project(iso, at, { axis = 'x', files } = {}) {
    const [x, y, z] = at;
    const { file, gap, width, height, deep } = props.projectSize(iso, files);
    const put = (from, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + from, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + from, z + up], size: [wide, thick, tall] });
    const place = i => gap + (axis === 'x' ? files.length - 1 - i : i) * (file + gap);
    const tab = width * 0.4;
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [deep + 0.2, width] : [width + 0.2, deep]),
      iso.prism({ ...put(0, deep * 0.14, axis === 'x' ? width - tab : 0, tab, 0, height * 0.98), axis, radius: 0.08, tone: 'dark', hatch: false }),
      iso.prism({ ...put(deep * 0.14, deep * 0.14, 0, width, 0, height * 0.82), axis, radius: 0.06, tone: 'dark', hatch: false }),
      files.map(({ name, accent = false }, i) => iso.prism({
        ...put(deep * 0.44, deep * 0.1, place(i), file, 0.04, iso.onFace(FILE.tall)), axis, tone: accent ? 'accent' : 'paper', front: 'top', hatch: false,
        face: (pen, w) => pen.text(name, w / 2, 13, { strong: true })
      })),
      iso.prism({ ...put(deep * 0.82, deep * 0.18, 0, width, 0, iso.onFace(FILE.pocket)), axis, radius: 0.08, tone: 'dark', hatch: false })
    );
  };

  // The same folder as a flat picture, w by h units. Names are written only if there is room for them.
  function projectView(iso, pen, w, h, files, isNamed) {
    const [left, width] = isNamed ? [w * 0.05, w * 0.9] : [w * 0.08, w * 0.84];
    const step = width / files.length;
    const top = h * 0.16;
    const pocket = h * 0.56;
    const low = h * 0.93;
    return [
      pen.path('dark-side', `M${left - 3} ${low}L${left - 3} ${top - 2}Q${left - 3} ${top - 6} ${left + 1} ${top - 6}L${left + width * 0.32} ${top - 6}L${left + width * 0.38} ${top + 3}L${left + width + 3} ${top + 3}L${left + width + 3} ${low}Z`),
      files.map(({ name }, i) => pen.rect('paper', left + i * step + 1, top + 1, step - 2, pocket - top + 6, 1)
        + (isNamed ? pen.text(name, left + (i + 0.5) * step, top + (pocket - top) / 2 + 1, { strong: true }) : scribble(pen, left + i * step + step * 0.25, top + (pocket - top) * 0.35, step * 0.5, 2, (pocket - top) * 0.3))).join(''),
      pen.path('dark', `M${left - 7} ${pocket + 1}L${left + width + 7} ${pocket + 1}L${left + width + 3} ${low}L${left - 3} ${low}Z`)
    ].join('');
  }

  // A large photo of the folder: the same files with the same names. tall: units of the picture.
  props.print = function print(iso, [x, y, z], { files, tall = 74, foot = 14 } = {}) {
    const { width } = props.projectSize(iso, files);
    const high = iso.onFace(tall + foot + 6);
    return iso.prism({
      at: [x, y, z], size: [iso.grid(4), width, high], axis: 'x', radius: iso.grid(3), tone: 'accent', front: 'top', hatch: false,
      face: (pen, w) => pen.rect('paper', 6, 6, w - 12, tall, 2)
        + projectView(iso, Course.solids.pen({ x: 6, y: 6, baseline: iso.TO_BASELINE }), w - 12, tall, files, true)
    });
  };

  // ---------- The camera of Git from behind: what it sees is on its screen ----------

  // It looks along x to the back, at what stands there, so the reader sees the picture before it is printed.
  props.cameraBack = function cameraBack(iso, [x, y, z], { size = 1.5, height = 1.2 } = {}) {
    const top = z + height;
    const [deep, wide, tall] = [0.42 * size, 1.24 * size, 0.86 * size];
    const middle = [x + deep / 2, y + wide / 2, top];
    return iso.group(
      iso.shadow([middle[0] - 0.42 * size, middle[1] - 0.4 * size, z], [0.86 * size, 0.86 * size], 0.4 * size),
      [[-0.34, 0], [0.26, -0.34], [0.32, 0.34]].map(([dx, dy]) => iso.cable([middle, [middle[0] + dx * size, middle[1] + dy * size, z]])),
      iso.prism({ at: [x - 0.42 * size, y + wide * 0.26, top + tall * 0.14], size: [0.42 * size, tall * 0.7, tall * 0.7], axis: 'x', radius: tall * 0.35 }),
      iso.prism({
        at: [x, y, top], size: [deep, wide, tall], axis: 'x', radius: 0.12, tone: 'dark', hatch: false,
        face: (pen, w, h) => [
          pen.rect('paper', w * 0.07, h * 0.13, w * 0.73, h * 0.74, 3),
          projectView(iso, Course.solids.pen({ x: w * 0.07, y: h * 0.13, baseline: iso.TO_BASELINE }), w * 0.73, h * 0.74, [{}, {}, {}], false),
          pen.oval('side', w * 0.9, h * 0.34, w * 0.05), pen.oval('side', w * 0.9, h * 0.62, w * 0.05)
        ].join('')
      }),
      iso.prism({ at: [x + deep * 0.2, y + wide * 0.3, top + tall], size: [deep * 0.6, wide * 0.4, tall * 0.17], axis: 'x', radius: 0.05, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + deep * 0.3, y + wide * 0.08, top + tall], size: [deep * 0.45, deep * 0.45, 0.1], radius: deep * 0.22, tone: 'accent', hatch: false })
    );
  };

  // ---------- A turnstile across a way along x ----------

  // at: its case, beside the way; the arms reach over the way, towards larger y. size: the height of the case.
  // open: a green tick is on, closed: a red cross.
  props.turnstile = function turnstile(iso, [x, y, z], { size = 1.25, open = false } = {}) {
    const [long, deep] = [size * 0.8, size * 0.36];
    const hub = [x + long / 2, y + deep, z + size * 0.76];
    const r = Math.max(size * 0.05, iso.grid(2.6));
    const disc = size * 0.17;
    const out = hub[1] + disc * 0.6;
    const arm = side => iso.cable([[hub[0], out, hub[2]], [hub[0] + side * size * 0.5, out + size * 0.36, hub[2] - size * 0.44]], { tone: 'paper' });
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], [long + size * 0.12, deep]),
      iso.prism({
        at: [x, y, z], size: [long, deep, size], axis: 'y', radius: [0, 0, size * 0.14, size * 0.14],
        face: (pen, w, h) => pen.path('hatch', [0, 1, 2].map(i => `M${w * 0.3} ${h * (0.68 + i * 0.07)}L${w * 0.7} ${h * (0.68 + i * 0.07)}`).join(''))
      }),
      // The lamp looks along the way, at the one who goes out.
      iso.prism({ at: [x + long, y + deep * 0.16, z + size * 0.5], size: [0.02, deep * 0.68, size * 0.36], axis: 'x', radius: size * 0.05, tone: 'dark', hatch: false, face: (pen, w, h) => signs[open ? 'ok' : 'bad'](pen, w / 2, h / 2, Math.min(w, h) * 0.34) }),
      iso.prism({ at: [hub[0] - disc, hub[1], hub[2] - disc], size: [2 * disc, disc * 0.6, 2 * disc], axis: 'y', radius: disc, tone: 'dark', hatch: false }),
      arm(-1), arm(1),
      iso.prism({ at: [hub[0] - r, out, hub[2] - r], size: [2 * r, size * 0.8, 2 * r], axis: 'y', radius: r, hatch: false })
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
