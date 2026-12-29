// Git: a photo of a folder, a rope with photos in the order of time, the project folder with its files, a camera.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs, scribble } = props;

  const ROOM = 5; // units of the drawing: the white edge of a photo

  // What was in the folder when the picture was taken, w by h units: a folder with its files.
  // named: { name, accent }: the first file is wider than the others and has its name on it.
  const NAMED = { x: -28, y: -20, width: 32, tall: 24 };
  function view(pen, w, h, { broken = false, files = 3, named = null }) {
    const [x, y, s] = [w / 2, h / 2 + 3, Math.min(w / 62, h / 44)];
    const at = (dx, dy) => `${x + dx * s} ${y + dy * s}`;
    const sheet = (left, top, width) => pen.path('paper', `M${at(left, 6)}L${at(left, top)}L${at(left + width, top)}L${at(left + width, 6)}Z`)
      + pen.path('hatch', `M${at(left + 3, top + 5)}L${at(left + width - 3, top + 5)}M${at(left + 3, top + 9)}L${at(left + width - 3, top + 9)}`);
    const { x: left, y: top, width } = NAMED;
    return [
      pen.path('dark-side', `M${at(-24, 17)}L${at(-24, -14)}L${at(-8, -14)}L${at(-4, -9)}L${at(24, -9)}L${at(24, 17)}Z`),
      named
        ? sheet(6, -14, 11) + sheet(17, -12, 10) + pen.path(named.accent ? 'accent' : 'paper', `M${at(left, 6)}L${at(left, top)}L${at(left + width, top)}L${at(left + width, 6)}Z`)
          + pen.text(named.name, x + (left + width / 2) * s, y + (top + 9.5) * s, { strong: true })
        : Array.from({ length: files }, (_, i) => sheet(-19 + i * 13, -18 + i * 2, 12)).join(''),
      pen.path('dark', `M${at(-28, 18)}L${at(-24, -1)}L${at(28, -1)}L${at(24, 18)}Z`),
      broken && !named ? signs.bad(pen, x, y + 8 * s, 9) : ''
    ].join('');
  }

  // Lines of the caption at most `max` units wide.
  const captionLines = (iso, caption, max) => (caption ? iso.wrap(caption, max) : []);

  // Captions are strong only on a wide stage: a row of photos has to fit a narrow one.
  // One size for the photos of a picture: { width, height, picture, rows }.
  props.photoSize = function photoSize(iso, photos, { picture = [66, 50] } = {}) {
    const max = Math.max(picture[0], ...photos.flatMap(({ caption = '' }) => caption.split(' ').map(word => iso.measure(word, { strong: !iso.narrow }) + 2)));
    const rows = Math.max(0, ...photos.map(({ caption = '' }) => captionLines(iso, caption, max).length));
    const row = iso.lineHeight() * 0.9;
    const number = photos.some(({ id }) => id) ? row : 0;
    return { picture: [max, picture[1]], rows, width: iso.onFace(max + 2 * ROOM), height: iso.onFace(picture[1] + rows * row + number + 2 * ROOM + 4), max, row };
  };

  // at: the lower back corner of the photo. caption: what the reader looks for; id: the number, small on the margin.
  // named: { name, accent }, the first file with its name. broken: the script on it does not work; empty: a dashed place, the photo is not taken yet. accent: what the step is about.
  props.photo = function photo(iso, [x, y, z], { size = null, axis = 'y', caption = '', id = '', accent = false, broken = false, empty = false, files = 3, named = null, mark = '' } = {}) {
    const { width, height, picture, max, row } = size || props.photoSize(iso, [{ caption, id }]);
    const thick = empty ? 0 : iso.grid(3);
    return iso.prism({
      at: [x, y, z], size: axis === 'x' ? [thick, width, height] : [width, thick, height], axis, radius: iso.grid(3), tone: empty ? 'none' : accent ? 'accent' : 'paper', front: empty ? '' : 'top', hatch: false,
      face(pen, w, h) {
        const first = ROOM + picture[1] + 2 + row / 2;
        const lines = captionLines(iso, caption, max);
        return [
          empty ? pen.rect('lost', 0, 0, w, h, 3) : pen.rect(accent ? 'paper' : 'side', ROOM, ROOM, w - 2 * ROOM, picture[1], 2),
          empty ? '' : view(Course.solids.pen({ x: ROOM, y: ROOM, baseline: iso.TO_BASELINE }), w - 2 * ROOM, picture[1], { broken, files, named }),
          lines.map((text, i) => pen.text(text, w / 2, first + i * row, { strong: !iso.narrow, tone: empty ? 'text' : 'ink' })).join(''),
          id ? pen.text(id, w / 2, h - ROOM - row / 2 + 1, { tone: empty ? 'text' : 'ink' }) : '',
          mark ? signs[mark](pen, w - 4, 4, 10) : ''
        ].join('');
      }
    });
  };

  // A rope along x between two posts, with photos on pegs. at: the ground under the first post; photos: options of props.photo.
  // gap: between the photos; under: from the ground to their lower edge. Returns { items, photos, length, top }.
  props.photoRope = function photoRope(iso, [x, y, z], { photos, size = null, gap = 0.35, under = 0.7, ends = 0.4 }) {
    const shape = size || props.photoSize(iso, photos);
    const top = z + under + shape.height + 0.12;
    const place = i => x + ends + i * (shape.width + gap);
    const length = 2 * ends + photos.length * shape.width + (photos.length - 1) * gap;
    const thin = iso.least(0.14, 6);
    const post = px => [
      iso.shadow([px - 0.12, y - 0.12, z], [0.5, 0.4], 0.2),
      iso.prism({ at: [px - thin / 2, y - thin / 2, z], size: [thin, thin, top - z + 0.18], radius: thin / 3, tone: 'dark', hatch: false })
    ];
    const hung = photos.map((photo, i) => props.photo(iso, [place(i), y + 0.06, z + under], { ...photo, size: shape }));
    const size3 = iso.grid(3); // of a photo
    // The rope sags between the pegs.
    const pegs = photos.flatMap((_, i) => [place(i) + shape.width * 0.2, place(i) + shape.width * 0.8]);
    const rope = iso.cable([x, ...pegs, x + length].map(px => [px, y + 0.03, top - (px === x || px === x + length ? 0 : 0.08)]), { sag: 0.05, tone: 'paper' });
    const clip = iso.least(0.09, 5);
    const peg = px => iso.prism({ at: [px - clip / 2, y + 0.06 + size3, top - 2.6 * clip], size: [clip, clip * 0.6, 3 * clip], axis: 'y', radius: clip / 3, tone: 'dark', hatch: false });
    return { items: [post(x), post(x + length), rope, hung, pegs.map(peg)], photos: hung, length, top, size: shape };
  };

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
  props.camera = function camera(iso, [x, y, z], { size = 1.5, height = 1.2 } = {}) {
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
})(globalThis.Course = globalThis.Course || {});
