// The way of a file that the agent has read: the robot carries its text to a server of somebody else,
// the file on the computer is thrown away, the copy on the server stays.
// props: { file: 'Лог', notes: { bin, robot, copy } }   notes: captions, all optional: { text, accent }
(function (Course) {
  'use strict';

  function draw({ file, notes = {} }, { iso, narrow }) {
    if (!file) throw new Error('copyStays: no file');
    const { props } = Course;
    const note = (name, to, side) => notes[name] && iso.callout({ to, side, ...notes[name] });
    const word = iso.measure(file, { strong: true });

    function wide() {
      const rack = { at: [7, 0, 0], size: [1.8, 2, 2.7] };
      const sheet = [Math.max(1.35, iso.onFace(word + 26)), 1.3];
      const lane = 1.1;
      const robot = props.robot(iso, [3.7, lane, 0], { size: 2.6, holds: 'sheet' });
      const bin = props.bin(iso, [1.7, 3.9, 0], { size: 1.9, sheet: true });
      const copy = [rack.at[0] + 0.85, (rack.size[1] - sheet[0]) / 2, rack.size[2]];
      return [
        iso.box({ at: [-0.5, -0.4, 0], size: [9.7, 4.8, 0], tone: 'floor' }),
        props.desk(iso, [0, 0, 0], { size: [1.7, 2.5] }),
        props.laptop(iso, [0.2, 0.3, props.deskTop], { width: 1.8, screen: 'folder' }),
        props.person(iso, [0.35, 4.1, 0], { size: 3.1, pose: 'work' }), bin,
        robot, props.server(iso, rack.at, { size: rack.size, units: 4 }),
        iso.hop([4.55, lane - 0.85, 1.55], [copy[0], copy[1] + sheet[0] + 0.12, copy[2] + sheet[1] * 0.6], { rise: 0.55 }), // from the sheet in the hand to its copy
        props.page(iso, copy, { axis: 'x', title: file, lines: 5, size: sheet, accent: true, thick: 0.07 }),
        note('bin', [1.7, 3.9, 0.15], 'bottom'),
        note('robot', [3.72, lane, 2.55], 'top'),
        note('copy', [rack.at[0] + 0.9, 0.35 + (rack.size[1] - sheet[0]) / 2, rack.size[2] + sheet[1]], 'top')
      ];
    }

    // The way goes up the picture: the computer and the bin below, the server above.
    function tall() {
      const px = iso.grid;
      const at = (...place) => iso.spot(...place);
      const rack = at(72, 0);
      const [w, d, h] = [px(64), px(64), px(76)];
      const sheet = [Math.max(px(48), iso.onFace(word + 16)), px(46)];
      const laptop = at(-62, 164);
      const top = [rack[0], rack[1], h];
      return [
        iso.sheet([at(72, -44), at(136, -6), at(136, 158), at(20, 222), at(-137, 156), at(-137, 80)], 'iso__ground'),
        props.server(iso, [rack[0] - w / 2, rack[1] - d / 2, 0], { size: [w, d, h], units: 4 }),
        props.page(iso, [rack[0], rack[1] - sheet[0] / 2, h], { axis: 'x', title: file, lines: 2, size: sheet, accent: true, thick: px(3) }),
        iso.hop(at(6, 74, 52), [rack[0], rack[1] + sheet[0] / 2 + px(5), h + sheet[1] * 0.6], { rise: px(12) }),
        props.robot(iso, at(-46, 74), { size: px(88), holds: 'sheet' }),
        props.laptop(iso, [laptop[0] - px(30), laptop[1] - px(45), 0], { width: px(90), screen: 'folder' }),
        props.bin(iso, at(60, 180), { size: px(74), sheet: true }),
        note('bin', at(60, 180, 6), 'bottom'),
        note('robot', at(-45, 74, 80), 'top'),
        note('copy', [top[0], top[1] - sheet[0] * 0.2, top[2] + sheet[1]], 'top')
      ];
    }

    return iso.drawing({
      title: 'Файл удалили, а копия осталась на чужом сервере',
      desc: `Робот несёт текст файла «${file}» с компьютера на сервер; сам файл лежит в корзине, копия стоит на сервере`,
      items: narrow ? tall : wide,
      art: narrow ? 420 : 500
    });
  }

  Course.scene.register('copyStays', draw);
})(globalThis.Course = globalThis.Course || {});
