// The way of a text from a computer to the server of the model and back.
// props: {
//   from, to              captions of the computer and of the server
//   file                  a sheet beside the computer; its copy arrives at the server
//   sent, back            captions of both ways; back is optional
//   accent: 'sent' (default) | 'copy'   the way or the copy on the server; 'copy' needs a file
// }
(function (Course) {
  'use strict';

  function draw({ from = 'Ваш компьютер', to = 'Сервер модели', file = '', sent = '', back = '', accent = 'sent' }, { iso, narrow }) {
    if (!['sent', 'copy'].includes(accent)) throw new Error(`route: accent "${accent}", "sent" or "copy" is possible`);
    if (!(accent === 'copy' ? file : sent)) throw new Error(`route: accent "${accent}" needs ${accent === 'copy' ? 'a file' : 'the caption sent'}`);
    const way = narrow ? 3.6 : 4.2;
    const server = 3.4 + way;
    const sheet = narrow ? 2.1 : 1.5;
    const rackWidth = narrow ? 2.6 : 2;
    const depth = 2.6; // of the server
    const { screen, items: computer } = Course.sceneParts.computer(iso, [0.2, 0.2]);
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
        there, home, computer, rack, local, copy,
        iso.callout({ to: screen, text: from, side: 'top' }),
        sent && iso.callout({ to: [middle, lane, 0], text: sent, side: 'top', accent: accent === 'sent' }),
        iso.callout({ to: copy && narrow ? [server + rackWidth, depth / 2, 1] : copy || rack[2], text: to, side: 'top', accent: accent === 'copy' }),
        back && iso.callout({ to: [middle, lower, 0], text: back, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('route', draw);
})(globalThis.Course = globalThis.Course || {});
