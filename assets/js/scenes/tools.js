// The robot at a bench with its tools: what each of them has shown to it.
// props: {
//   tools: [{ text, thing, result, accent, off }]   two or three. thing: lens, pencil, start; result: a caption;
//                                                   off: the tool was not used; missing: a word on the sheet that is not there
// }
(function (Course) {
  'use strict';

  const THINGS = ['lens', 'pencil', 'start'];

  function draw({ tools }, { iso, narrow }) {
    if (tools.length < 2 || tools.length > 3) throw new Error(`tools: ${tools.length} tools, 2 or 3 are possible`);
    for (const { thing } of tools) if (!THINGS.includes(thing)) throw new Error(`tools: no thing "${thing}", ${THINGS.join(', ')} are possible`);
    const { props } = Course;

    function items() {
      const px = iso.grid;
      const place = Math.max(narrow ? 1.2 : 2, iso.onFace(Math.max(...tools.map(({ text }) => iso.measure(text, { strong: true }))) + (narrow ? 8 : 12)));
      const part = Math.min(place * (narrow ? 0.52 : 0.56), iso.least(1.2, 44)); // the side of what lies on the bench
      const length = place * tools.length;
      const edge = iso.least(0.25, 7); // of the bench around the things
      const deep = part + 2 * edge;
      const board = Math.max(0.42, iso.onFace(iso.lineHeight() + 6)); // as high as the words on it
      const top = board + (narrow ? 0.6 : 0.7);
      const side = narrow ? px(4) : 0.4; // of the ground around the bench
      const leg = iso.least(0.2, 8);
      const size = iso.least(2.5, narrow ? 96 : 0);
      return [
        iso.box({ at: [-side, -size * 0.36, 0], size: [length + 2 * side, deep + side + size * 0.36, 0], tone: 'floor' }),
        iso.shadow([0.1, 0.1, 0], [length + 0.1, deep]),
        props.robot(iso, [place * 1.05, -size * 0.23, 0], { size }),
        [0.15, length - 0.15 - leg].flatMap(x => [0.15, deep - 0.15 - leg].map(y => iso.prism({ at: [x, y, 0], size: [leg, leg, top - board], tone: 'dark', hatch: false }))),
        iso.prism({
          at: [0, 0, top - board], size: [length, deep, board], axis: 'y', radius: px(3),
          face: (pen, w, h) => tools.map(({ text, off }, i) => pen.text(text, (i + 0.5) * w / tools.length, h / 2 - 2, { strong: !off })).join('')
        }),
        tools.map(({ thing }, i) => {
          const at = [(i + 0.5) * place - part / 2, edge, top];
          return thing === 'start' ? startKey(iso, at, part) : paperWith(iso, at, part, thing);
        }),
        tools.map(({ missing }, i) => missing && noSheet(iso, [(i + 0.5) * place, 0.1, top], missing, part)),
        tools.map(({ result, accent = false }, i) => result && iso.callout({ to: [(i + 0.5) * place, deep, top - board - (narrow ? px(18) : 0)], text: result, accent, side: 'bottom' }))
      ];
    }

    return iso.drawing({
      title: `Инструменты агента: ${tools.map(({ text }) => text).join(', ')}`,
      desc: tools.map(({ text, off }) => `${text}: ${off ? 'не использован' : 'использован'}`).join('; '),
      items, art: narrow ? 300 : 0
    });
  }

  // A sheet on the bench with a lens or a pencil over it.
  function paperWith(iso, [x, y, z], side, thing) {
    return iso.group(
      Course.props.page(iso, [x, y, z], { size: [side, side], lines: 9 }),
      iso.figure([x + side * 0.55, y + side * 0.6, z + 0.06], { tall: 48, wide: 48, size: side, draw: pen => Course.props.held[thing](pen, thing === 'lens' ? 2 : 0, -22) })
    );
  }

  // The outline of a sheet that would have come out: it stands behind the key. x is its middle.
  function noSheet(iso, [x, y, z], word, side) {
    const wide = Math.max(iso.onFace(iso.measure(word, { strong: true }) + 16), side * 1.1);
    const tall = side * 1.35;
    return iso.prism({
      at: [x - wide / 2, y, z], size: [wide, 0, tall], axis: 'y', tone: 'none', hatch: false,
      face: (pen, w, h) => pen.rect('lost', 1, 1, w - 2, h - 2, 4) + pen.plate('none bare', 1, iso.lineHeight() * 0.3, w - 2, iso.lineHeight()) + pen.text(word, w / 2, iso.lineHeight() * 0.8, { strong: true, tone: 'text' })
    });
  }

  // A big round key that nobody has pressed.
  function startKey(iso, [x, y, z], side) {
    const round = side * 0.66;
    return iso.group(
      iso.prism({ at: [x, y, z], size: [side, side, side * 0.18], radius: side * 0.14, tone: 'dark', hatch: false }),
      iso.prism({ at: [x + (side - round) / 2, y + (side - round) / 2, z + side * 0.18], size: [round, round, side * 0.26], radius: round / 2, tone: 'accent', hatch: false })
    );
  }

  Course.scene.register('tools', draw);
})(globalThis.Course = globalThis.Course || {});
