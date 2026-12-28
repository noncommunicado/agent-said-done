// A folder the agent can reach and a place behind a wall that it cannot.
// props: {
//   inside:  { text, caption }     a file in the folder and the caption of the folder
//   sign:    'AGENTS.md: просьба'  caption of the sign in the folder
//   wall:    caption of the wall
//   outside: { text, caption }     a file behind the wall
// }
(function (Course) {
  'use strict';

  function draw({ inside, sign, wall, outside }, { iso, narrow }) {
    const sheet = narrow ? 2.7 : 1.8;
    const depth = sheet + 2;
    const yard = sheet + 1.9; // from the edge of the folder to the wall
    const beyond = yard + 1.2;
    const file = iso.box({ at: [0.3, depth - sheet - 0.2, 0], size: [sheet, sheet, 0.5], label: inside.text });
    const post = iso.box({ at: [0.9, 0.5, 0], size: [0.12, 0.12, 0.8], tone: 'dark', hatch: false });
    const board = iso.box({ at: [0.88, 0, 0.8], size: [0.16, 1.1, 0.65], hatch: false });
    const barrier = iso.box({ at: [yard, -0.2, 0], size: [0.4, depth + 0.4, 1.5], tone: 'accent' });
    const closed = iso.box({ at: [beyond, depth - sheet - 0.2, 0], size: [sheet, sheet, 0.5], tone: 'dark', label: outside.text });

    return iso.drawing({
      title: 'Папка проекта и реальные данные разделены стеной',
      desc: `В папке: ${inside.text}. За стеной: ${outside.text}`,
      items: [
        iso.box({ at: [-0.2, -0.2, 0], size: [yard + 0.2, depth + 0.4, 0], tone: 'floor' }),
        iso.box({ at: [yard + 0.4, -0.2, 0], size: [sheet + 1.1, depth + 0.4, 0], tone: 'floor' }),
        file, post, board, barrier, closed,
        iso.callout({ to: board, text: sign, side: 'top' }),
        iso.callout({ to: barrier, text: wall, side: 'top', accent: true }),
        iso.callout({ to: file, text: inside.caption, side: 'bottom' }),
        iso.callout({ to: closed, text: outside.caption, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('zones', draw);
})(globalThis.Course = globalThis.Course || {});
