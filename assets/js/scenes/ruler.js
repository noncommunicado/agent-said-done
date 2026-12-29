// A ruler of versions with records standing on it. The dark part is for the versions before the border, the light one
// for the border itself and everything after it. Two rulers stand one under another: the same versions in another order.
// props: {
//   title
//   sides:  [['Ниже 5.2', 'сообщить'], ['5.2 и новее', 'молчать']]   lines of words on the dark and on the light part
//   rulers: [{ versions: ['5.1', '5.2'], split: 1, name: ['По частям:', '10 > 2'], mark: { at: '5.10', sign: 'ok' } }]
//            split: how many of them stand on the dark part; name: lines on the block at the beginning of the ruler;
//            mark: ok or bad, a sign at one version
//   accent: the version the step is about
//   notes:  [{ text, at, ruler, side, accent }]   captions at a version of ruler number `ruler` (from 0)
//   person: true: somebody behind the first ruler points at the version of the step
// }
(function (Course) {
  'use strict';

  function draw({ title, sides, rulers, accent = '', notes = [], person = false }, { iso, narrow }) {
    for (const { versions, split } of rulers) if (!(split > 0 && split < versions.length)) throw new Error(`ruler: split ${split} of ${versions.length} versions`);
    const { props } = Course;
    const px = iso.grid;
    const most = Math.max(...rulers.map(ruler => ruler.versions.length));
    const row = iso.lineHeight() * 0.94;

    function items() {
      const record = version => (narrow ? { text: version } : { version }); // on a narrow stage there is no room for the program
      const card = props.cardSize(iso, rulers.flatMap(ruler => ruler.versions).map(record));
      const pad = px(6);
      // A part is as wide as its words, whatever the number of its versions.
      const words = Math.max(...rulers.flatMap(({ versions, split }) => [split, versions.length - split].map((count, i) => (
        iso.onFace(Math.max(...sides[i].map(text => iso.measure(text, { strong: true }))) + 10) / count))));
      const cell = Math.max(card.width + px(narrow ? 5 : rulers.length > 1 ? 12 : 34), words);
      const high = iso.onFace(sides[0].length * row + 22);
      const deep = px(narrow ? 20 : 38);
      const long = most * cell + 2 * pad;
      const drop = high + card.height + px(narrow ? 46 : 64); // how far the second ruler is in front of the first one
      const slide = narrow ? drop : drop * 0.05; // on a phone it stands right under the first one, there is no room at the side

      return rulers.map(({ versions, split, name, mark }, index) => {
        const [x, y] = [index * slide, index * drop];
        const edge = x + pad + split * cell;
        const middle = i => x + pad + (i + 0.5) * cell;
        const part = (from, till, tone, lines) => iso.prism({
          at: [from, y, 0], size: [till - from, deep, high], axis: 'y', tone, hatch: false,
          face(pen, w, h) {
            // Marks of a ruler: a long one under every version, short ones between them.
            const unit = w / (till - from);
            const marks = Array.from({ length: most * 5 }, (_, i) => [(x + pad + (i + 0.5) * cell / 5 - from) * unit, i % 5 === 2 ? 11 : 6]).filter(([along]) => along > 2 && along < w - 2);
            return pen.path(tone === 'dark' ? 'light' : 'line', marks.map(([along, length]) => `M${along} 0L${along} ${length}`).join(''))
              + lines.map((text, i) => pen.text(text, w / 2, h / 2 + 6 + (i - (lines.length - 1) / 2) * row, { strong: i === lines.length - 1, tone: tone === 'dark' ? 'paper' : 'ink' })).join('');
          }
        });
        const top = [y + deep * 0.4, high];
        const cards = versions.map((version, i) => props.card(iso, [middle(i) - card.width / 2, ...top], {
          ...record(version), axis: 'y', size: card, accent: version === accent, mark: mark && mark.at === version ? mark.sign : ''
        }));
        const label = name ? (narrow ? name.flatMap((text, i) => (i ? [text] : text.split(' '))) : name) : [];
        const block = name && iso.onFace(Math.max(...label.map(text => iso.measure(text, { strong: true }))) + (narrow ? 8 : 12));
        const target = versions.indexOf(accent);
        return [
          iso.shadow([x + 0.05 - (block || 0), y + 0.05, 0], [long + 0.15 + (block || 0), deep], 0.05),
          part(x, edge, 'dark', sides[0]), part(edge, x + long, 'paper', sides[1]), cards,
          name && iso.prism({
            at: [x - block, y, 0], size: [block, deep, Math.max(high + card.height * 0.6, iso.onFace(label.length * row + 12))], axis: 'y', radius: [0, 0, 0.08, 0.08], front: 'top', hatch: false,
            face: (pen, w, h) => label.map((text, i) => pen.text(text, w / 2, h / 2 + (i - (label.length - 1) / 2) * row, { strong: true })).join('')
          }),
          person && !index && props.person(iso, [middle(target + 0.8), y - 1, 0], { pose: 'show', facing: 'left' }),
          notes.filter(({ ruler }) => ruler === index).map(note => iso.callout({ side: 'top', ...note, to: note.side === 'bottom' ? [middle(versions.indexOf(note.at)), y + deep, high] : [middle(versions.indexOf(note.at)), top[0], high + card.height] }))
        ];
      });
    }

    const name = side => sides[side].join(' ');
    return iso.drawing({
      title,
      desc: rulers.map(({ versions, split, name: board }) => `${board ? `${board.join(' ')}: ` : ''}${name(0)}: ${versions.slice(0, split).join(', ')}; ${name(1)}: ${versions.slice(split).join(', ')}`).join('. '),
      items,
      art: rulers.length > 1 ? (narrow ? 365 : 440) : 0
    });
  }

  Course.scene.register('ruler', draw);
})(globalThis.Course = globalThis.Course || {});
