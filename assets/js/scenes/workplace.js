// The agent at its desk: the sheets on the dark pad are what it sees now, its context.
// props: {
//   sheets:  [{ title, accent, missing }]   up to four on the pad; missing: an empty place, nobody has given this sheet
//   robot:   { state, holds }               options of props.robot
//   thought: ['Версия 5.10', 'старее 5.2']  what the agent has made up; wrong: a red cross on it
//   wrong:   true | false
//   pushed:  true | false                   an old sheet slides off the full desk, others are on the floor
//   bin:     true | false                   a waste bin with yesterday's sheets
//   notes:   { desk, sheet, missing, thought, pushed, bin }   captions, all optional: { text, accent, side }
// }
(function (Course) {
  'use strict';

  const PLACES = 4;
  const STAGE = 274; // units: what a narrow drawing has for the picture
  const SLOPE = 0.866;

  function draw({ sheets, robot = {}, thought = null, wrong = false, pushed = false, bin = false, notes = {} }, { iso, narrow }) {
    if (!sheets.length || sheets.length > PLACES) throw new Error(`workplace: ${sheets.length} sheets, 1 to ${PLACES} are possible`);
    const { props } = Course;

    function items() {
      const px = iso.grid;
      const longest = Math.max(...sheets.map(({ title }) => iso.measure(title, { strong: true })));
      const wide = Math.max(narrow ? 0 : 1.75, iso.onFace(longest + (narrow ? 8 : 14)));
      const deep = narrow ? px(30) : Math.max(1.55, px(56));
      const gap = px(narrow ? 4 : 9);
      const edge = narrow ? px(5) : 0.26;
      // Two by two, on a phone one under another: the words need the width.
      const [across, along] = narrow ? [1, PLACES] : [2, 2];
      const pad = [across * wide + (across + 1) * gap, along * deep + (along + 1) * gap];
      const size = [pad[0] + 2 * edge, pad[1] + 2 * edge];
      const ground = narrow ? px(6) : 0.5;

      // On a phone the words set the scale, so everything else is measured in units too. k is one step: as large as the words let it be.
      const beyond = 0.7 + (pushed ? 1.2 : 0) + (bin ? 1.1 : 0);
      const room = STAGE - (size[0] + size[1] + 4 * ground) / px(1) * SLOPE;
      const k = narrow ? px(Math.max(16, Math.min(40, room / beyond / SLOPE))) : 1;
      const top = props.deskTop * k;
      const place = i => [edge + gap + (i % across) * (wide + gap), edge + gap + Math.floor(i / across) * (deep + gap), top + 0.05 * k];
      const on = sheets.map(({ title, accent = false, missing = false }, i) => (missing
        ? iso.prism({ at: place(i), size: [wide, deep, 0], tone: 'none', hatch: false, face: (pen, w, h) => pen.plate('slot', 0, 0, w, h, 3) + pen.text(title, w / 2, h / 2, { strong: true, tone: 'paper' }) })
        : props.page(iso, place(i), { title, accent, lines: narrow ? 0 : 4, size: [wide, deep], thick: 0.05 * k })));

      const tall = narrow ? px(118) : 3;
      const agent = props.robot(iso, narrow ? [-px(23), size[1] * 0.42, 0] : [size[0] * 0.44, -0.6, 0], { size: tall, ...robot });
      const head = [(agent.min[0] + agent.max[0]) / 2 + tall * 0.17, (agent.min[1] + agent.max[1]) / 2 - tall * 0.17, tall * (narrow ? 0.98 : 0.86)];
      const cloud = thought && props.cloud(iso, head, { lines: thought, shift: narrow ? 26 : 74, lift: narrow ? 14 : 20, mark: wrong ? 'bad' : '' });

      // An old sheet: one part of it still lies on the edge, the other one hangs down. Two more are on the floor.
      const [slip, end] = [size[0] * (narrow ? 0.12 : 0.3), size[1]];
      const fallen = [wide * 0.85, narrow ? k : deep * 0.8];
      const old = pushed ? [
        iso.group(
          iso.prism({ at: [slip, end - edge * 0.9, top], size: [wide * 0.8, edge * 0.9 + 0.05 * k, 0.03 * k], hatch: false }),
          iso.prism({ at: [slip, end + 0.02 * k, top - 0.72 * k], size: [wide * 0.8, 0.03 * k, 0.75 * k], axis: 'y', front: 'top', hatch: false, face: (pen, w, h) => props.scribble(pen, 8, 9, w - 16, Math.min(5, Math.floor((h - 8) / 7))) })
        ),
        (narrow ? [[-0.1, 0.3]] : [[-0.5, 0.6], [0.4, 0.85]]).map(([x, y], i) => props.page(iso, [slip + x * k, end + y * k, i * 0.04 * k], { lines: 5, size: fallen, thick: 0.05 * k }))
      ] : [];

      const basket = bin ? props.bin(iso, [size[0] + (narrow ? 0.65 : 0.9) * k, size[1] * 0.62, 0], { size: narrow ? px(66) : 1.7, beside: !narrow }) : null;

      const back = narrow ? [0.7 * k, 0] : [0, 0.7];
      const far = { x: size[0] + (bin ? 1.1 * k : 0), y: end + (pushed ? (narrow ? 1.2 * k : 0.85 + fallen[1]) : 0) };
      const note = (name, to, side) => notes[name] && to && iso.callout({ to, side, ...notes[name] });
      const last = place(sheets.length - 1);
      return [
        iso.box({ at: [-ground - back[0], -ground - back[1], 0], size: [far.x + 2 * ground + back[0], far.y + 2 * ground + back[1], 0], tone: 'floor' }),
        props.desk(iso, [0, 0, 0], { size, height: top }),
        iso.prism({ at: [edge, edge, top], size: [...pad, 0.04 * k], radius: 0.08 * k, tone: 'dark', hatch: false }),
        on, agent, cloud, old, basket,
        note('desk', narrow ? [size[0] * 0.8, 0.02 * k, top] : [0.1, size[1] * 0.25, top], 'top'),
        note('sheet', narrow ? [place(0)[0] + wide * 0.6, place(0)[1], top + 0.1 * k] : [place(0)[0] + 0.05, place(0)[1] + deep * 0.6, top + 0.1], 'top'),
        note('thought', cloud && cloud.tip, 'top'),
        note('missing', sheets.at(-1).missing && [last[0] + wide / 2, last[1] + deep * (narrow ? 1 : 0.92), top + 0.05 * k], 'bottom'),
        note('pushed', pushed && [slip + (narrow ? 0 : 0.4) + fallen[0], end + (narrow ? 0.3 * k : 0.85) + fallen[1] * 0.85, 0.05 * k], 'bottom'),
        note('bin', basket && [basket.min[0] + (basket.max[0] - basket.min[0]) / 2, (basket.min[1] + basket.max[1]) / 2, 0.2 * k], 'bottom')
      ];
    }

    const names = list => list.map(({ title }) => title).join(', ');
    const missing = sheets.filter(sheet => sheet.missing);
    return iso.drawing({
      title: 'Робот-агент за своим столом',
      desc: [
        `на столе: ${names(sheets.filter(sheet => !sheet.missing))}`,
        missing.length ? `пустые места: ${names(missing)}` : '',
        thought ? `робот думает: «${thought.join(' ')}»` : '',
        pushed ? 'старый лист сползает на пол' : '', bin ? 'рядом корзина с прежними листами' : ''
      ].filter(Boolean).join('; '),
      items,
      art: narrow ? 380 : 470
    });
  }

  Course.scene.register('workplace', draw);
})(globalThis.Course = globalThis.Course || {});
