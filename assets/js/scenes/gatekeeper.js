// A shepherd at the gate of a fold: what he expects before the gate opens, and whether he notices that a sheep is gone.
// props: {
//   sheep:    [{ mark }]     seven; mark: a tag on the ear
//   gate:     'closed'       the shepherd stands at the gate and thinks of the sheep with a mark: they have to come out
//             'open'         somebody holds the gate and lets the last sheep out, the shepherd counts the others
//   plate:    ['Только', 'с меткой']   a plate on the closed gate: who may go out
//   captions: { shepherd, mark, out }   accent: the caption to stress
// }
(function (Course) {
  'use strict';

  const FOLD = 5.4;
  const DOOR = [1.5, 3.3];
  const WIDE_DOOR = [0.9, 4.3]; // there is room for a plate on it
  // Rows on the screen: two, three and two sheep.
  const PLACES = [[2.7, 0.9], [0.9, 2.7], [4.5, 1.2], [2.8, 2.8], [1.3, 4.5], [4.5, 3], [3, 4.6]];
  const FACING = ['left', 'right', 'left', 'right', 'left', 'left', 'left']; // the heads are away from the gate and its plate
  const OUTSIDE = [7.5, 3.7];

  // The tag hangs on the ear. It is larger than life: the whole step is about it.
  const TAG = { x: 65, y: -58 };
  function tag(x, y, scale, side) {
    const at = (dx, dy) => `${(x + side * (TAG.x + dx) * scale).toFixed(1)} ${(y + (TAG.y + dy) * scale).toFixed(1)}`;
    return `<path class="sheep__tag" d="M${at(-9, -12)}L${at(0, -17)}L${at(9, -12)}L${at(9, 16)}L${at(-9, 16)}Z"/>`;
  }

  // A sheep as wide as width units at a point of the drawing.
  function animal(x, y, width, { mark = false, facing = 'right' }) {
    const scale = width / 120;
    return Course.sheep(x, y, { size: width, facing }) + (mark ? `<g class="sheep">${tag(x, y, scale, facing === 'left' ? -1 : 1)}</g>` : '');
  }

  function draw({ sheep, gate = 'closed', plate = null, captions = {}, accent = '' }, { iso, narrow }) {
    if (sheep.length !== PLACES.length) throw new Error(`gatekeeper: ${sheep.length} sheep, the fold is for ${PLACES.length}`);
    const { props } = Course;
    const isOpen = gate === 'open';
    const size = narrow ? 2.2 : 2;
    const inside = isOpen ? sheep.slice(0, -1) : sheep;
    const label = (name, to, side) => captions[name] && iso.callout({ to, text: captions[name], side, accent: accent === name });
    const place = ([x, y], item) => iso.sprite([x, y, 0], { width: size, height: size * Course.sheep.ratio, draw: (left, top, width) => animal(left, top, width, item) });
    const flock = inside.map((item, i) => place(PLACES[i], { facing: FACING[i], ...item }));
    const marked = sheep.map((item, i) => ({ ...item, i })).filter(({ mark }) => mark);
    if (!isOpen && !marked.length) throw new Error('gatekeeper: no sheep with a mark');
    const shepherd = (at, worried) => props.shepherd(iso, [...at, 0], { worried });

    // The middle of the tag of a sheep, for a caption.
    const tagOf = ([x, y], side) => {
      const along = side * TAG.x / 120 * size / (2 * Course.solids.SLOPE);
      return [x + along, y - along, -(TAG.y - 12) / 120 * size];
    };

    function closed() {
      const at = [6.5, -0.2];
      const door = (WIDE_DOOR[0] + WIDE_DOOR[1]) / 2;
      const board = plate && props.signSize(iso, plate);
      return [
        plate && iso.prism({
          at: [FOLD + 0.2, door - board.width / 2, 0.12], size: [0.08, board.width, board.height], axis: 'x', radius: 0.08, front: 'top', hatch: false,
          face: (pen, w, h) => pen.plate('line', 3, 3, w - 6, h - 6, 4) + pen.words(plate.map((text, i) => [text, w / 2, h / 2 + (i - (plate.length - 1) / 2) * iso.lineHeight() * 0.94, true]))
        }),
        shepherd(at, false),
        props.cloud(iso, [at[0], at[1], 3.5], {
          size: narrow ? 4.4 : 4, side: 'left',
          draw: (pen, x, y, scale) => marked.map((_, k) => animal(x + ((k - 0.5) * 51 - 5) * scale, y + 17 * scale, 48 * scale, { mark: true })).join('')
        }),
        label('mark', tagOf(PLACES[marked[0].i], FACING[marked[0].i] === 'left' ? -1 : 1), 'top'),
        label('shepherd', [...at, 0], 'bottom')
      ];
    }

    function opened() {
      const at = narrow ? [1.6, 7] : [1.2, 6.9];
      const words = `${inside.length} из ${sheep.length}!`;
      return [
        shepherd(at, true),
        props.cloud(iso, [at[0], at[1], 3.5], { lines: [words], shift: narrow ? 8 : 20, lift: 12 }),
        place(OUTSIDE, { facing: 'right' }),
        props.person(iso, [narrow ? 7.3 : 7.7, 1.2, 0], { pose: 'show', size: 3.2, facing: 'left' }),
        label('shepherd', [...at, 0], 'bottom'),
        label('out', [...OUTSIDE, 0], 'bottom')
      ];
    }

    return iso.drawing({
      title: isOpen ? 'Пастух считает овец, одну выпустили' : 'Пастух у закрытой калитки уже знает, какие овцы выйдут',
      desc: `Овец в загоне: ${inside.length}, калитка ${isOpen ? 'открыта' : 'закрыта'}`,
      art: narrow ? 300 : 0,
      items: () => [
        iso.box({ size: [FOLD, FOLD, 0], tone: 'floor' }),
        props.fold(iso, { size: FOLD, door: plate ? WIDE_DOOR : DOOR, open: isOpen }), flock, isOpen ? opened() : closed()
      ]
    });
  }

  Course.scene.register('gatekeeper', draw);
})(globalThis.Course = globalThis.Course || {});
