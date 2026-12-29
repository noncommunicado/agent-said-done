// Two versions side by side, part against part: every number is a pile of so many coins, so the larger one is seen at once.
// props: { left: [5, 10], right: [5, 2], notes: { left, right, larger } }   the versions, the left one is larger in its second part;
//                                                                                notes: captions
(function (Course) {
  'use strict';

  // Units of the drawing: a coin and its height, from one part to the next, between the versions, the stand, a sign between the parts and the post under it.
  const UNITS = {
    wide: { coin: 78, step: 12, part: 110, apart: 150, plinth: 32, sign: 40, post: 24, margin: 8 },
    narrow: { coin: 42, step: 7.5, part: 57, apart: 92, plinth: 25, sign: 27, post: 18, margin: 1 }
  };

  function draw({ left, right, notes }, { iso, narrow }) {
    for (const parts of [left, right]) if (parts.length !== 2 || parts.some(part => !(Number.isInteger(part) && part >= 1 && part <= 12))) throw new Error(`version-parts: ${parts.join('.')}, two parts from 1 to 12 are possible`);
    const { props } = Course;
    const U = UNITS[narrow ? 'narrow' : 'wide'];
    return iso.drawing({
      title: `Версии ${left.join('.')} и ${right.join('.')} по частям`,
      desc: `Первые части равны: ${left[0]} и ${right[0]}. Вторая часть: ${left[1]} больше ${right[1]}`,
      art: narrow ? 330 : 430,
      items() {
        const px = iso.grid;
        const wide = px(2 * U.part); // of a plinth, along y
        const deep = px(U.coin + 10);
        const high = px(U.plinth);
        // The first part is on the left, as the reader sees it.
        const middle = part => (part === 0 ? 1.5 : 0.5) * px(U.part);
        const version = (parts, x, isLarger) => {
          const plinth = iso.prism({
            at: [x, 0, 0], size: [deep, wide, high], axis: 'x', tone: 'dark', hatch: false,
            face(pen, w, h) {
              const from = part => w * (part === 0 ? 0.25 : 0.75);
              return [
                pen.rect('paper', 6, h / 2 - iso.lineHeight() / 2, w - 12, iso.lineHeight(), 3),
                parts.map((part, i) => pen.text(String(part), from(i), h / 2, { strong: true })).join(''),
                pen.text('.', w / 2, h / 2, { strong: true })
              ].join('');
            }
          });
          const piles = parts.map((count, i) => props.coins(iso, [x + (deep - px(U.coin)) / 2, middle(i) - px(U.coin) / 2, high], { count, size: px(U.coin), step: px(U.step), accent: isLarger && i === 1 }));
          return { plinth, piles };
        };
        const x = deep + px(U.apart);
        const [one, other] = [version(left, 0, true), version(right, x, false)];
        // The signs stand on posts half-way between the piles that are compared, over the coins in front of them.
        const side = px(U.sign);
        const half = deep + px(U.apart) / 2;
        const signs = ['=', '>'].map((text, i) => [
          iso.prism({ at: [half - px(2.5), middle(i) - px(2.5), 0], size: [px(5), px(5), px(U.post) + side / 3], tone: 'dark', hatch: false }),
          iso.prism({
            at: [half + px(2.5), middle(i) - side / 2, px(U.post)], size: [px(U.sign * 0.14), side, side], axis: 'x', radius: side / 2, tone: i ? 'accent' : 'paper', front: 'top', hatch: false,
            face: (pen, w, h) => pen.text(text, w / 2, h / 2, { strong: true })
          })
        ]);
        const E = px(U.margin);
        return [
          iso.box({ at: [-E, -E, 0], size: [x + deep + 2 * E, wide + 2 * E, 0], tone: 'floor' }),
          one.plinth, one.piles, signs, other.plinth, other.piles,
          iso.callout({ to: [deep / 2, middle(1), one.piles[1].max[2]], text: notes.larger, side: 'top', accent: true }),
          iso.callout({ to: [deep / 2, wide, high / 2], text: notes.left, side: 'bottom' }),
          iso.callout({ to: [x + deep + px(narrow ? 4 : 8), wide / 2, 0], text: notes.right, side: 'bottom' })
        ];
      }
    });
  }

  Course.scene.register('version-parts', draw);
})(globalThis.Course = globalThis.Course || {});
