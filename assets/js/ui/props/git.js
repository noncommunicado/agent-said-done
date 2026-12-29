// Git: a photo of a folder and a rope with photos in the order of time.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs } = props;

  const ROOM = 5; // units of the drawing: the white edge of a photo

  // What was in the folder when the picture was taken, w by h units: a folder with its files.
  function view(pen, w, h, { broken = false, files = 3 }) {
    const [x, y, s] = [w / 2, h / 2 + 3, Math.min(w / 62, h / 44)];
    const at = (dx, dy) => `${x + dx * s} ${y + dy * s}`;
    return [
      pen.path('dark-side', `M${at(-24, 17)}L${at(-24, -14)}L${at(-8, -14)}L${at(-4, -9)}L${at(24, -9)}L${at(24, 17)}Z`),
      Array.from({ length: files }, (_, i) => pen.path('paper', `M${at(-19 + i * 13, 6)}L${at(-19 + i * 13, -18 + i * 2)}L${at(-7 + i * 13, -18 + i * 2)}L${at(-7 + i * 13, 6)}Z`)
        + pen.path('hatch', `M${at(-16 + i * 13, -13 + i * 2)}L${at(-10 + i * 13, -13 + i * 2)}M${at(-16 + i * 13, -9 + i * 2)}L${at(-10 + i * 13, -9 + i * 2)}`)).join(''),
      pen.path('dark', `M${at(-28, 18)}L${at(-24, -1)}L${at(28, -1)}L${at(24, 18)}Z`),
      broken ? signs.bad(pen, x, y + 8 * s, 9) : ''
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
  // broken: the script on it does not work; empty: a dashed place, the photo is not taken yet. accent: what the step is about.
  props.photo = function photo(iso, [x, y, z], { size = null, axis = 'y', caption = '', id = '', accent = false, broken = false, empty = false, files = 3, mark = '' } = {}) {
    const { width, height, picture, max, row } = size || props.photoSize(iso, [{ caption, id }]);
    const thick = empty ? 0 : iso.grid(3);
    return iso.prism({
      at: [x, y, z], size: axis === 'x' ? [thick, width, height] : [width, thick, height], axis, radius: iso.grid(3), tone: empty ? 'none' : accent ? 'accent' : 'paper', front: empty ? '' : 'top', hatch: false,
      face(pen, w, h) {
        const first = ROOM + picture[1] + 2 + row / 2;
        const lines = captionLines(iso, caption, max);
        return [
          empty ? pen.rect('lost', 0, 0, w, h, 3) : pen.rect(accent ? 'paper' : 'side', ROOM, ROOM, w - 2 * ROOM, picture[1], 2),
          empty ? '' : view(Course.solids.pen({ x: ROOM, y: ROOM, baseline: iso.TO_BASELINE }), w - 2 * ROOM, picture[1], { broken, files }),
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
})(globalThis.Course = globalThis.Course || {});
