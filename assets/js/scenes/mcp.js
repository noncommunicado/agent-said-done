// The program with the agent and the servers plugged into it.
// props: {
//   host:    { text, caption, accent }       the program with the agent; caption and accent are optional
//   client:  { caption, accent }             the sockets, one for each server; the caption points at the first one
//   servers: [{ text, caption, accent, off }]   two or three; off: not connected
// }
(function (Course) {
  'use strict';

  function picture({ host, client = {}, servers }, { iso, narrow }) {
    if (servers.length < 2 || servers.length > 3) throw new Error(`mcp: ${servers.length} servers, 2 or 3 are possible`);
    const block = narrow ? 2.4 : 2.2; // a server
    const step = block + 0.5;
    const width = narrow ? 2.2 : 2.4; // of the host
    const length = step * (servers.length - 1) + block;
    const socket = narrow ? 0.5 : 0.6;
    const far = width + socket + (narrow ? 2.1 : 2.4);

    const body = iso.box({ at: [0, 0, 0], size: [width, length, 0.9], tone: 'dark', label: host.text });
    const sockets = servers.map((_, i) => iso.box({ at: [width, i * step + block / 2 - 0.45, 0], size: [socket, 0.9, 0.5], tone: client.accent ? 'accent' : 'paper', hatch: false }));
    const blocks = servers.map(({ text, accent = false, off = false }, i) => iso.box({
      at: [far, i * step, 0], size: [block, block, 0.4], tone: off ? 'ghost' : accent ? 'accent' : 'paper', label: text
    }));
    // The nearest server is lower in the picture, so its caption goes down, and the caption of the farthest one goes up.
    const sideOf = i => (i === 0 ? 'top' : 'bottom');
    return iso.drawing({
      title: `${host.text}: ${servers.map(({ text }) => text).join(', ')}`,
      desc: servers.map(({ text, off }) => `${text}: ${off ? 'не подключено' : 'подключено'}`).join('; '),
      items: [
        iso.box({ at: [-0.3, -0.3, 0], size: [far + block + 0.6, length + 0.6, 0], tone: 'floor' }),
        servers.map(({ off = false }, i) => iso.link(sockets[i], blocks[i], { dashed: off, accent: !off })),
        body, sockets, blocks,
        host.caption && iso.callout({ to: body, text: host.caption, side: 'bottom', accent: host.accent }),
        client.caption && iso.callout({ to: sockets[0], text: client.caption, side: 'top', accent: client.accent }),
        servers.map(({ caption, accent = false }, i) => caption && iso.callout({ to: blocks[i], text: caption, side: sideOf(i), accent }))
      ]
    });
  }

  Course.scene.register('mcp', picture);
})(globalThis.Course = globalThis.Course || {});
