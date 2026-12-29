// Host, client and server of MCP as one chain: the program with the agent, a plug in its socket, a wire, a box with tools,
// and behind the box what the tools reach.
// props: { host, client, server, logs }   captions of the three parts; the plate of the cabinet
(function (Course) {
  'use strict';

  function draw({ host, client, server, logs = 'ELK' }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title: `Хост, клиент и сервер: от программы с агентом до ${logs}`,
      desc: 'Робот стоит в окне программы. В розетку программы включена вилка, от неё идёт провод к ящику с инструментами, а от ящика к шкафу с логами',
      art: narrow ? 340 : 0,
      items() {
        const chest = { title: logs, drawers: narrow ? ['', ''] : ['', '', ''] };
        const cabinet = props.cabinetSize(iso, chest).size;
        const size = narrow ? [2, 2.6, 2.8] : [2.5, 3.4, 3.1]; // of the program
        const box = narrow ? [2.1, 1.25, 0.65] : [2.4, 1.4, 0.75];
        const strip = { sockets: 1, length: narrow ? 1.35 : 1.5, deep: 0.4, height: narrow ? 1.35 : 1.5 };
        const hub = [size[0], size[1] - strip.length - 0.25, 0];
        const socket = props.socket(hub, 0, strip);
        const look = { size: narrow ? 0.6 : 0.66, inserted: true, accent: true };
        const end = props.plugEnd(socket, look);
        const tools = narrow ? [size[0] + 1.6, size[1] + 1.3, 0] : [size[0] + 2.9, 1.2, 0];
        const elk = narrow ? [size[0] + 2.9, size[1] - cabinet[1] - 0.5, 0] : [tools[0] + 1.5, tools[1] - cabinet[1] - 1.1, 0];
        const from = [tools[0], tools[1] + box[1] * 0.5, 0.35];
        const edge = tools[1] + box[1] + 0.3;
        const right = Math.max(tools[0] + box[0], elk[0] + cabinet[0]) + 0.3;
        return [
          iso.sheet([[-0.3, -0.3], [size[0] + 0.7, -0.3], [size[0] + 0.7, elk[1] - 0.3], [right, elk[1] - 0.3], [right, edge], [tools[0] - 0.6, edge], [tools[0] - 0.6, size[1] + 0.3], [-0.3, size[1] + 0.3]].map(point => [...point, 0]), 'iso__ground'),
          props.program(iso, [0, 0, 0], { size }),
          props.robot(iso, [size[0] * 0.55, size[1] * 0.38, 0.2], { size: narrow ? 2.1 : 2.3 }),
          props.hub(iso, hub, strip), props.plug(iso, socket, look),
          iso.cable([end, [end[0] + 0.35, end[1] + 0.05, 0.12], [(end[0] + from[0]) / 2 + 0.2, (end[1] + from[1]) / 2, 0.06], [from[0] - 0.35, from[1], 0.12], from]),
          props.toolBox(iso, tools, { size: box, tool: 'lens' }),
          iso.cable([[tools[0] + box[0] * 0.75, tools[1], 0.4], [elk[0] + 0.7, elk[1] + cabinet[1], 0.4]], { sag: 0.3 }),
          props.cabinet(iso, elk, chest),
          iso.callout({ to: [0, size[1] * 0.6, size[2]], text: host, side: 'top' }),
          iso.callout(narrow ? { to: [socket[0] + 0.45, socket[1], socket[2] + look.size / 2], text: client, side: 'top', accent: true } : { to: [socket[0] + 0.45, socket[1] + look.size / 2, socket[2]], text: client, side: 'bottom', accent: true }),
          iso.callout({ to: [tools[0] + box[0] * 0.6, tools[1] + box[1], 0.35], text: server, side: 'bottom' })
        ];
      }
    });
  }

  Course.scene.register('host', draw);
})(globalThis.Course = globalThis.Course || {});
