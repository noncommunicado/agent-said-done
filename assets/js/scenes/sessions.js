// Sessions of the agent as desks: every desk has its own robot and only the papers of its task.
// props: {
//   title
//   desks: [{ text, accent, state, thought, sheets: [{ title, struck, accent }], litter }]   two of them
//          text: the caption; state: of the robot; thought: a word in a cloud over it;
//          sheets: up to three papers on the desk, struck: crossed out; litter: crumpled drafts lie around the desk
// }
(function (Course) {
  'use strict';

  // Places of the crumpled drafts on the floor, in shares of the desk.
  const LITTER = { wide: [[0.92, 1.14], [0.2, 1.18], [0.6, 1.42], [1.22, 0.8]], narrow: [[0.34, 1.12], [0.66, 1.14], [0.52, 1.44]] };

  function draw({ title, desks }, { iso, narrow }) {
    if (desks.length !== 2) throw new Error(`sessions: ${desks.length} desks instead of 2`);
    if (desks.some(({ litter = 0 }) => litter > LITTER.wide.length)) throw new Error(`sessions: at most ${LITTER.wide.length} crumpled drafts`);
    const { props } = Course;
    const px = iso.grid;

    function items() {
      const names = desks.flatMap(({ sheets }) => sheets.map(sheet => sheet.title));
      const most = Math.max(...desks.map(({ sheets }) => sheets.length));
      // The papers lie one over another so that every title is seen.
      const paper = [iso.onFace(Math.max(...names.map(name => iso.measure(name, { strong: true }))) + (narrow ? 14 : 26)), px(narrow ? 38 : 76)];
      const shift = [px(narrow ? 5 : 9), iso.onFace(iso.lineHeight() + 6)];
      const EDGE = 0.16;
      const pad = [paper[0] + (most - 1) * shift[0] + 2 * EDGE, paper[1] + (most - 1) * shift[1] + 2 * EDGE];
      const size = [pad[0] + 2 * EDGE, pad[1] + 2 * EDGE];
      const apart = (size[0] + size[1]) / 2 + 0.35;
      const step = narrow ? [size[0] + 0.3, size[1] * 0.42] : [apart, -apart];
      const TALL = 2.9;

      return desks.map(({ text, accent = false, state = 'calm', thought = '', sheets, litter = 0 }, index) => {
        const [x, y] = [index * step[0], index * step[1]];
        const head = [x + size[0] * 0.45, y - 0.5];
        const top = props.deskTop + 0.03;
        return [
          props.desk(iso, [x, y, 0], { size }), props.robot(iso, [...head, 0], { state, size: TALL }),
          iso.prism({ at: [x + EDGE, y + EDGE, props.deskTop], size: [...pad, 0.03], radius: 0.06, tone: 'dark', hatch: false }),
          thought && props.cloud(iso, [head[0], head[1], TALL + 0.05], { lines: [thought], shift: 34, lift: 12 }),
          sheets.map((sheet, i) => props.page(iso, [x + 2 * EDGE + i * shift[0], y + 2 * EDGE + i * shift[1], top + i * 0.05], { ...sheet, size: paper, lines: 9 })),
          LITTER[narrow ? 'narrow' : 'wide'].slice(0, litter).map(([along, across], i) => props.crumple(iso, [x + size[0] * along, y + size[1] * across, 0], { size: Math.max(0.62, px(17)), side: i % 2 ? 1 : -1 })),
          iso.callout({ to: narrow && !index ? [head[0], head[1], TALL] : [x + size[0] * 0.5, y + size[1], props.deskTop - 0.06], text, side: narrow && !index ? 'top' : 'bottom', accent })
        ];
      });
    }

    return iso.drawing({ title, desc: desks.map(({ text, sheets }) => `${text}: ${sheets.map(sheet => sheet.title).join(', ')}`).join('; '), items, art: narrow ? 330 : 0 });
  }

  Course.scene.register('sessions', draw);
})(globalThis.Course = globalThis.Course || {});
