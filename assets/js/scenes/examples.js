// Examples for a request: made-up records in three trays, the right answer is written on each tray.
// props: {
//   title
//   trays: [{ label, records: [{ name, version, outcome, wide, note }], accent }]   three trays, up to 4 records in one;
//                                  wide: only where there is room; note: a caption of the record;
//                                  accent: the tray that waits for a person, who stands by it where there is room
// }
(function (Course) {
  'use strict';

  function draw({ title, trays }, { iso, narrow }) {
    if (trays.length !== 3) throw new Error(`examples: ${trays.length} trays, 3 are needed`);
    for (const { label, records } of trays) if (!records.length || records.length > 4) throw new Error(`examples: "${label}" has ${records.length} records, 1 to 4 are possible`);
    const { props } = Course;
    const shown = trays.map(tray => ({ ...tray, records: tray.records.filter(({ wide }) => !(narrow && wide)) }));
    const nameOf = ({ name = 'NetPult', version, outcome }) => `${name} ${version === null ? 'без версии' : version}${outcome === 'failed' ? ', сбой' : ''}`;
    return iso.drawing({
      title,
      desc: trays.map(({ label, records }) => `${label}: ${records.map(nameOf).join(', ')}`).join('; '),
      art: narrow ? 330 : 0,
      items() {
        const px = iso.grid;
        const card = props.cardSize(iso, shown.flatMap(({ records }) => records));
        const wall = iso.onFace(iso.lineHeight() + (narrow ? 7 : 12));
        const lift = wall * 0.72; // the words of a record are over the wall
        const step = card.height + px(narrow ? 0 : 4);
        const before = px(narrow ? 5 : 9); // from the back wall to the first record
        const width = shown.map(({ label }) => Math.max(card.width + px(12), iso.onFace(iso.measure(label, { strong: true }) + (narrow ? 12 : 18))));
        const long = shown.map(({ records }) => before + records.length * step + px(narrow ? 0 : 4));
        const longest = Math.max(...long);
        const gap = px(narrow ? 2 : 6);
        const E = px(narrow ? 0 : 8);

        // The first tray is on the left, and their fronts with the words stand in one line.
        // On a narrow stage the third tray stands before the other two.
        const front = narrow ? [Math.max(long[0], long[1]), Math.max(long[0], long[1]), Math.max(long[0], long[1]) + px(66) + long[2]] : [longest, longest, longest];
        const lane = narrow ? [width[1] + gap, 0, width[1] * 1.42] : [width[2] + width[1] + 2 * gap, width[2] + gap, 0];
        const at = shown.map((_, i) => [front[i] - long[i], lane[i], 0]);
        const records = shown.map((tray, i) => tray.records.map((record, k) => props.card(iso, [at[i][0] + before + k * step, at[i][1] + (width[i] - card.width) / 2, lift], { ...record, size: card })));
        const asked = shown.findIndex(({ accent }) => accent);
        const floor = (x, y, w, d) => iso.box({ at: [x - E, y - E, 0], size: [w + 2 * E, d + 2 * E, 0], tone: 'floor' });
        return [
          narrow ? null : floor(0, -px(20), longest + px(32), lane[0] + width[0] + px(20)),
          shown.map(({ accent = false }, i) => props.tray(iso, at[i], { size: [long[i], width[i], wall], tone: accent ? 'accent' : 'dark' })),
          // The answer is on a paper plate: words on the shaded side of an accent tray would be hard to read.
          shown.map(({ label }, i) => iso.prism({
            at: [front[i], at[i][1] + px(3), px(3)], size: [px(2), width[i] - px(6), wall - px(6)], axis: 'x', radius: px(3), front: 'top', hatch: false,
            face: (pen, w, h) => pen.plate('none bare', 0, 0, w, h) + pen.text(label, w / 2, h / 2, { strong: true })
          })),
          records,
          asked >= 0 && !narrow && props.person(iso, [front[asked] + px(20), lane[asked] - px(16), 0], { size: px(150), holds: 'lens', facing: 'left' }),
          // On a narrow stage the tray in front gets its caption from below, or the line would cross the others.
          shown.map((tray, i) => tray.records.map(({ note }, k) => note && iso.callout(narrow && i === 2
            ? { to: [front[i] + px(9), lane[i] + width[i] / 2, 0], text: note, side: 'bottom', accent: tray.accent }
            : { to: [records[i][k].max[0], lane[i] + width[i] / 2, records[i][k].max[2]], text: note, side: 'top', accent: tray.accent })))
        ];
      }
    });
  }

  Course.scene.register('examples', draw);
})(globalThis.Course = globalThis.Course || {});
