// The computer with the agent and another place, with a wall between them.
// props: {
//   inside:  { text, caption }     a file on the computer and the caption of the computer
//   sign:    'AGENTS.md: просьба'  caption of the sign beside the computer
//   wall:    caption of the wall
//   outside: { text, caption }     what is kept behind the wall
// }
(function (Course) {
  'use strict';

  function check({ inside, sign, wall, outside }) {
    const given = { 'inside.text': inside?.text, 'inside.caption': inside?.caption, sign, wall, 'outside.text': outside?.text, 'outside.caption': outside?.caption };
    for (const [name, value] of Object.entries(given)) if (!value) throw new Error(`zones: no ${name}`);
  }

  function draw(props, { iso, narrow }) {
    check(props);
    const { inside, sign, wall, outside } = props;
    const sheet = narrow ? 2.7 : 1.8; // the file on the computer
    const rack = 2; // what is behind the wall
    const depth = 2.7 + sheet;
    const yard = narrow ? 4.2 : 3.8; // from the edge of the ground to the wall
    const beyond = yard + 1.2;
    const { screen, items: computer } = Course.sceneParts.computer(iso, [0.1, 0]);
    const file = iso.box({ at: [0.1, 2.7, 0], size: [sheet, sheet, 0.3], label: inside.text });
    const post = iso.box({ at: [2.7, 0.5, 0], size: [0.12, 0.12, 0.8], tone: 'dark', hatch: false });
    const board = iso.box({ at: [2.68, 0, 0.8], size: [0.16, 1.1, 0.65], hatch: false });
    const barrier = iso.box({ at: [yard, -0.2, 0], size: [0.4, depth + 0.4, 1.1], tone: 'accent' });
    const store = iso.box({ at: [beyond, (depth - rack) / 2, 0], size: [rack, rack, 1.4], tone: 'dark', label: outside.text });

    return iso.drawing({
      title: `${inside.caption} и ${outside.caption} разделены стеной`,
      desc: `${inside.caption}: ${inside.text}. За стеной: ${outside.text}`,
      items: [
        iso.box({ at: [-0.2, -0.2, 0], size: [yard + 0.2, depth + 0.4, 0], tone: 'floor' }),
        iso.box({ at: [beyond - 0.3, (depth - rack) / 2 - 0.3, 0], size: [rack + 0.6, rack + 0.6, 0], tone: 'floor' }),
        computer, file, post, board, barrier, store,
        iso.callout({ to: board, text: sign, side: 'top' }),
        iso.callout({ to: barrier, text: wall, side: narrow ? 'bottom' : 'top', accent: true }),
        // On a narrow stage the file fills the ground in front of the computer, so the caption comes from above,
        // and the caption of the wall goes down to leave room for it.
        iso.callout(narrow ? { to: screen, text: inside.caption, side: 'top' } : { to: [0.1 + sheet / 2, depth + 0.1, 0], text: inside.caption, side: 'bottom' }),
        iso.callout({ to: store, text: outside.caption, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('zones', draw);
})(globalThis.Course = globalThis.Course || {});
