// Host, client and server of MCP: the program with the agent, a plug of its own for each line, and at the other end
// of the line a small program that gives the tools of a site or of ELK.
// props: { host, client, server }   captions; { site, logs }   words on the things
(function (Course) {
  'use strict';

  function draw({ host, client, server, site: siteName }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title: 'Программа с агентом и два сервера',
      desc: 'Робот стоит в окне программы. От неё идут два провода: к серверу сайта и к серверу ELK',
      art: narrow ? 330 : 0,
      items() {
        const cabinet = narrow ? props.smallCabinetSize(iso) : props.cabinetSize(iso).size;
        const monitor = props.monitorSize(iso, { title: siteName });
        const size = narrow ? [1.9, 2.9, 2.6] : [2.6, 4, 3];
        const box = narrow ? [1.6, 0.95, 0.5] : [1.8, 1.05, 0.55];
        const far = size[0] + (narrow ? 1.7 : 2); // of the servers
        // The lines leave the program side by side and run apart, so that nothing at their ends hides anything.
        const lines = [
          { from: size[1] * 0.25, till: narrow ? 2.1 : 0.7, thing: cabinet, tool: 'lens', away: [far + box[0] + 0.45, narrow ? 1 : -0.4] },
          { from: size[1] * 0.76, till: narrow ? 6.5 : 4.4, thing: monitor, tool: 'page', away: [far + box[0] + (narrow ? 0.9 : 1.1), narrow ? 6 : 4.4] }
        ].map(line => ({ ...line, at: [line.away[0], line.away[1] - line.thing[1] / 2, 0], box: [far, line.till - box[1] / 2, 0] }));
        const clients = lines.map(({ from }) => iso.prism({ at: [size[0], from - 0.35, 0.1], size: [0.45, 0.7, 0.6], axis: 'x', radius: 0.12, hatch: false }));
        const [elk, web] = lines;
        const edge = Math.max(web.at[1] + monitor[1], web.till + box[1] / 2) + 0.3;
        return [
          iso.sheet([[-0.3, -0.3], [size[0] + 0.7, -0.3], [size[0] + 0.7, elk.at[1] - 0.3], [elk.at[0] + cabinet[0] + 0.3, elk.at[1] - 0.3], [elk.at[0] + cabinet[0] + 0.3, edge], [far - 0.3, edge], [far - 0.3, size[1] + 0.3], [-0.3, size[1] + 0.3]].map(point => [...point, 0]), 'iso__ground'),
          props.program(iso, [0, 0, 0], { size }),
          props.robot(iso, [size[0] * 0.55, size[1] / 2, 0.2]),
          clients,
          lines.map(line => [
            props.toolBox(iso, line.box, { size: box, tool: line.tool, accent: true }),
            iso.cable([[size[0] + 0.45, line.from, 0.4], [size[0] + 0.9, line.from + (line.till - line.from) * 0.2, 0.08], [far - 0.4, line.till, 0.08], [far, line.till, 0.3]]),
            iso.cable([[far + box[0], line.till, 0.3], [line.at[0], line.away[1] + (narrow ? 0.4 : 0.3), 0.15]])
          ]),
          (narrow ? props.smallCabinet : props.cabinet)(iso, elk.at),
          props.monitor(iso, web.at, { title: siteName }),
          iso.callout({ to: [0, size[1] * 0.6, size[2]], text: host, side: 'top' }),
          iso.callout({ to: [size[0] + 0.2, elk.from, 0.7], text: client, side: 'top' }),
          iso.callout({ to: [far + box[0] / 2, web.till + box[1] / 2, 0.4], text: server, side: 'bottom', accent: true })
        ];
      }
    });
  }

  Course.scene.register('host', draw);
})(globalThis.Course = globalThis.Course || {});
