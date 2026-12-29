// Examples for a request: made-up records in three trays that stand apart, the right answer is written on each tray.
// props: {
//   title
//   trays: [{ label, reason, records: [{ name, version, wide }], accent }]   three trays, 1 or 2 records in each;
//                                  reason: a caption, why these records are here; wide: only where there is room;
//                                  accent: the tray that waits for a person, who stands by it where there is room
// }
(function (Course) {
  'use strict';

  function draw({ title, trays }, { iso, narrow }) {
    if (trays.length !== 3) throw new Error(`examples: ${trays.length} trays, 3 are needed`);
    for (const { label, records } of trays) if (!records.length || records.length > 2) throw new Error(`examples: "${label}" has ${records.length} records, 1 or 2 are possible`);
    const { props } = Course;
    const shown = trays.map(tray => ({ ...tray, records: tray.records.filter(({ wide }) => !(narrow && wide)) }));
    const nameOf = ({ name = 'NetPult', version }) => `${name} ${version === null ? 'без версии' : version}`;
    return iso.drawing({
      title,
      desc: trays.map(({ label, records }) => `${label}: ${records.map(nameOf).join(', ')}`).join('; '),
      art: narrow ? 360 : 0,
      items() {
        const px = iso.grid;
        const card = props.cardSize(iso, shown.flatMap(({ records }) => records));
        const wall = iso.onFace(iso.lineHeight() + (narrow ? 7 : 12));
        const lift = wall * 0.72; // the words of a record are over the wall
        const step = card.height + px(narrow ? 3 : 8);
        const before = px(narrow ? 5 : 12); // from the back wall to the first record
        const width = shown.map(({ label }) => Math.max(card.width + px(12), iso.onFace(iso.measure(label, { strong: true }) + (narrow ? 9 : 18))));
        const long = shown.map(({ records }) => before + records.length * step + px(narrow ? 1 : 8));
        const longest = Math.max(...long);
        const clear = (lift + card.height) * (narrow ? 0.96 : 0.76); // records in a tray do not reach over the tray behind them

        // The first tray is on the left. On a wide stage their fronts with the words stand in one line,
        // on a phone the trays go down the picture: left, right, left.
        const second = [long[0] + clear + px(4), px(58)];
        const at = narrow
          ? [[0, px(18), 0], [...second, 0], [second[0] + px(36), second[1] + width[1] + clear, 0]]
          : [[longest - long[0], width[2] + width[1] + 2 * clear, 0], [longest - long[1], width[2] + clear, 0], [longest - long[2], 0, 0]];
        const front = at.map(([x], i) => x + long[i]);
        const records = shown.map((tray, i) => tray.records.map((record, k) => props.card(iso, [at[i][0] + before + k * step, at[i][1] + (width[i] - card.width) / 2, lift], { ...record, size: card })));
        const E = px(narrow ? 1 : 5);
        const asked = shown.findIndex(({ accent }) => accent);
        return [
          at.map(([x, y], i) => iso.box({ at: [x - E, y - E, 0], size: [long[i] + 2.4 * E, width[i] + 2 * E, 0], tone: 'floor' })),
          shown.map(({ accent = false }, i) => props.tray(iso, at[i], { size: [long[i], width[i], wall], tone: accent ? 'accent' : 'dark' })),
          // The answer is on a paper plate: words on the shaded side of an accent tray would be hard to read.
          shown.map(({ label }, i) => iso.prism({
            at: [front[i], at[i][1] + px(3), px(3)], size: [px(2), width[i] - px(6), wall - px(6)], axis: 'x', radius: px(3), front: 'top', hatch: false,
            face: (pen, w, h) => pen.plate('none bare', 0, 0, w, h) + pen.text(label, w / 2, h / 2, { strong: true })
          })),
          records,
          asked >= 0 && !narrow && props.person(iso, [front[asked] + px(4), at[asked][1] - px(24), 0], { size: px(138), holds: 'lens', facing: 'left' }),
          // On a phone the lines go beside the tray above, so they start at the record on the right, or go down.
          shown.map(({ reason, accent }, i) => reason && iso.callout(narrow && i === 2
            ? { to: [front[i] + px(9), at[i][1] + width[i] / 2, 0], text: reason, side: 'bottom', accent }
            : { to: [records[i].at(narrow ? -1 : 0).max[0], at[i][1] + width[i] / 2, records[i][0].max[2]], text: reason, side: 'top', accent }))
        ];
      }
    });
  }

  Course.scene.register('examples', draw);
})(globalThis.Course = globalThis.Course || {});
