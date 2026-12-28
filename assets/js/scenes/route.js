// The way of a text from a computer to the server of the model and back.
// props: {
//   from, to              captions of the computer and of the server
//   file                  a sheet beside the computer; its copy arrives at the server
//   sent, back            captions of both ways; back is optional
//   accent: 'sent' | 'copy'
// }
(function (Course) {
  'use strict';

  function draw({ from = 'Ваш компьютер', to = 'Сервер модели', file = '', sent = '', back = '', accent = 'sent' }, { iso, narrow }) {
    const way = narrow ? 3.6 : 4.2;
    const server = 3.4 + way;
    const sheet = narrow ? 2.1 : 1.5;
    const rackWidth = narrow ? 2.6 : 2;
    const depth = 2.6; // of the server
    const base = iso.box({ at: [0.2, 0.2, 0], size: [1.7, 2.2, 0.25], tone: 'dark' });
    const screen = iso.box({ at: [0.5, 0.3, 0.45], size: [0.25, 2, 1.5], tone: 'paper', hatch: false });
    const stand = iso.box({ at: [0.5, 1.1, 0.25], size: [0.25, 0.4, 0.2], tone: 'dark', hatch: false });
    const rack = [0, 1, 2].map(i => iso.box({ at: [server, 0, i * 0.85], size: [rackWidth, depth, 0.8], tone: 'dark' }));
    const local = file && iso.box({ at: [0.3, 3.2, 0], size: [sheet, sheet, 0.3], label: file });
    const copy = file && iso.box({ at: [server + (rackWidth - sheet) / 2, (depth - sheet) / 2, 2.5], size: [sheet, sheet, 0.3], tone: accent === 'copy' ? 'accent' : 'paper', label: file });
    // The server hides the ground behind it: a lane is seen as far as (depth of the server - lane) before it.
    const lane = back ? 1.2 : 1.8;
    const lower = 2.3;
    const till = server - (depth - lane) - 0.1;
    const there = iso.path([[2.1, lane, 0], [till, lane, 0]], { accent: true });
    const home = back && iso.path([[server - 0.4, lower, 0], [2.1, lower, 0]]);
    const middle = (2.1 + till) / 2;

    return iso.drawing({
      title: `${from} и ${to}`,
      desc: file ? `«${file}» есть и на компьютере, и на сервере` : 'Текст уходит на сервер, ответ возвращается',
      items: [
        iso.box({ at: [-0.3, -0.3, 0], size: [2.9, file ? 3.5 + sheet : 3.2, 0], tone: 'floor' }),
        iso.box({ at: [server - 0.3, -0.3, 0], size: [rackWidth + 0.6, depth + 0.6, 0], tone: 'floor' }),
        there, home, base, stand, screen, rack, local, copy,
        iso.callout({ to: screen, text: from, side: 'top' }),
        sent && iso.callout({ to: [middle, lane, 0], text: sent, side: 'top', accent: accent === 'sent' }),
        iso.callout({ to: copy && narrow ? [server + rackWidth, depth / 2, 1] : copy || rack[2], text: to, side: 'top', accent: accent === 'copy' }),
        back && iso.callout({ to: [middle, lower, 0], text: back, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('route', draw);
})(globalThis.Course = globalThis.Course || {});
