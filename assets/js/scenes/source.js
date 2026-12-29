// The same script with another source: the cable of ELK is pulled out, a file with made-up records is put in instead.
// props: { file, notes: { elk, file, script } }   file: words on the page that goes into the script; notes: captions, all optional
(function (Course) {
  'use strict';

  function draw({ file, notes = {} }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title: 'Скрипт отключён от ELK и читает файл с вымышленными записями',
      desc: `Провод ELK вынут из скрипта и лежит на полу. В скрипт вставлен ${file}`,
      art: narrow ? 330 : 415,
      items() {
        const px = iso.grid;
        const cabinet = props.cabinet(iso, [0, 0, 0], { axis: 'y', deep: px(narrow ? 52 : 84) });
        const size = [px(narrow ? 90 : 146), px(narrow ? 54 : 92), px(narrow ? 76 : 112)];
        const at = [cabinet.max[0] + px(narrow ? 3 : 44), 0, 0];
        const machine = props.machine(iso, at, { size, on: true });
        // The file stands in a slot on the roof, a bit in front of the lamp.
        const page = props.page(iso, [0, 0, 0], { axis: 'y', title: file, lines: 4, accent: true });
        const wide = page.max[0];
        const slot = [at[0] + (size[0] - wide) / 2, size[1] * 0.72, size[2]];
        const sheet = props.page(iso, slot, { axis: 'y', title: file, lines: 4, accent: true });
        // The socket on the front of the script is empty, the plug lies before it.
        const box = { axis: 'y', sockets: 1, length: px(narrow ? 34 : 54), deep: px(narrow ? 5 : 12), height: px(narrow ? 34 : 54) };
        const hub = [at[0] + size[0] * 0.12, size[1], px(narrow ? 4 : 10)];
        const plug = { axis: 'y', size: px(narrow ? 18 : 28) };
        const tip = [hub[0] + box.length / 2, size[1] + px(narrow ? 18 : 40), plug.size / 2];
        const end = props.plugEnd(tip, plug);
        const from = [cabinet.max[0] - px(20), cabinet.max[1], px(narrow ? 8 : 12)];
        const cable = iso.cable([end, [end[0], end[1] + px(narrow ? 5 : 9), 0.04], [end[0] - px(narrow ? 50 : 100), end[1] + px(narrow ? 2 : 4), 0.02], [from[0], from[1] + px(narrow ? 18 : 40), 0.02], from]);
        const E = px(narrow ? 1 : 6);
        const right = at[0] + size[0] + px(narrow ? 1 : 6);
        const front = end[1] + px(narrow ? 3 : 10);
        return [
          iso.box({ at: [-E, -E, 0], size: [right + 2 * E, front + 2 * E, 0], tone: 'floor' }),
          cabinet, machine, sheet, props.hub(iso, hub, box), props.plug(iso, tip, plug), cable,
          notes.elk && iso.callout({ to: [cabinet.max[0] / 2, 0, cabinet.max[2]], text: notes.elk, side: 'top' }),
          notes.file && iso.callout({ to: [slot[0] + wide / 2, slot[1], sheet.max[2]], text: notes.file, side: 'top', accent: true }),
          notes.plug && iso.callout({ to: [tip[0] + plug.size / 2, end[1] - px(6), 0], text: notes.plug, side: 'bottom' })
        ];
      }
    });
  }

  Course.scene.register('source', draw);
})(globalThis.Course = globalThis.Course || {});
