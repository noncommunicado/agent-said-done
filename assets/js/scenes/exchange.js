// What gets to the model and what does not: sheets go from the computer to the server, an answer comes back,
// and what the person only has in mind stays there.
// props: {
//   sent: ['Запрос', 'Файл']   one or two sheets on their way to the model
//   back: 'Ответ'              the sheet on its way home
//   mind: ['Просьба', '…']     lines of the cloud over the person
//   notes: { model, mind }   captions, all optional: { text, accent }
// }
(function (Course) {
  'use strict';

  const WING = 137; // units: from the middle of a narrow picture to its edge

  function draw({ sent, back, mind, notes = {} }, { iso, narrow }) {
    if (!sent?.length || sent.length > 2) throw new Error(`exchange: ${sent ? sent.length : 0} sheets are sent, 1 or 2 are possible`);
    if (!back || !mind) throw new Error(`exchange: no ${back ? 'mind' : 'back'}`);
    const { props } = Course;
    const note = (name, to, side) => notes[name] && iso.callout({ to, side, ...notes[name] });
    const widest = Math.max(...[...sent, back].map(text => iso.measure(text, { strong: true })));

    function wide() {
      const sheet = [Math.max(1.4, iso.onFace(widest + 22)), 1.45];
      const lane = { there: 0.35, home: 0.35 + sheet[0] + 0.85 };
      const [start, step] = [2.5, 1.75];
      const rack = { at: [start + step * 2 + 1.1, 0, 0], size: [1.8, 2, 3.7] };
      const page = (title, x, y) => props.page(iso, [x, y, 0.02], { axis: 'x', title, lines: 5, size: sheet });
      const middle = y => y + sheet[0] / 2;
      const home = middle(lane.home);
      const person = props.person(iso, [0.45, 4.25, 0], { size: 3.1, pose: 'think' });
      const cloud = props.cloud(iso, [0.45, 4.25, 3.1], { lines: mind, shift: 4, lift: 16 });
      const floor = [rack.at[0] + rack.size[0] + 0.9, 5.4];
      return [
        iso.box({ at: [-0.5, -0.4, 0], size: [...floor, 0], tone: 'floor' }),
        props.desk(iso, [0, 0.2, 0], { size: [1.7, 2.5] }),
        props.laptop(iso, [0.2, 0.5, props.deskTop], { width: 1.8, screen: 'code' }),
        person, cloud, props.server(iso, rack.at, { size: rack.size, units: 6 }),
        // The server hides the ground behind it, so the arrow ends before that.
        iso.path([[1.9, middle(lane.there), 0], [rack.at[0] - (rack.size[1] - middle(lane.there)) - 0.12, middle(lane.there), 0]]),
        iso.path([[rack.at[0] + 0.9, rack.size[1] + 0.15, 0], [rack.at[0] + 0.9, home, 0], [1.9, home, 0]]),
        sent.map((title, i) => page(title, start + (i + (2 - sent.length) / 2) * step, lane.there)),
        page(back, start + 1.35 * step, lane.home),
        note('model', [rack.at[0] + 0.4, rack.at[1] + 0.4, rack.size[2]], 'top'),
        note('mind', cloud.tip, 'top')
      ];
    }

    // The way goes up the picture: the computer below, the server above. The person with the thought stands to the left.
    function tall() {
      const px = iso.grid;
      const at = (...place) => props.spot(iso, ...place);
      const sheet = [iso.onFace(widest + 12), px(40)];
      const half = sheet[0] / px(1) * 0.433; // of a sheet, as the reader sees it
      const [there, home] = [WING - 3 * half - 10, WING - half - 2]; // the middles of the ways
      const page = (title, right, down) => { const [x, y] = at(right, down); return props.page(iso, [x, y - sheet[0] / 2, 0], { axis: 'x', title, lines: 2, size: sheet, thick: px(2) }); };
      const between = (there + home) / 2;
      const rack = at(between, 4);
      const [w, d, h] = [px(58), px(58), px(102)];
      const computer = at(between - 12, 226);
      const feet = 134;
      const mine = -WING + 40;
      const head = at(mine, feet, 104);
      const cloud = props.cloud(iso, head, { lines: mind, shift: props.cloudHalf(iso, mind) - WING - mine, lift: 8 });
      return [
        iso.sheet([at(between, -38), at(WING, 8), at(WING, 226), at(between - 12, 272), at(-WING, 158), at(-WING, 112)], 'iso__ground'),
        props.server(iso, [rack[0] - w / 2, rack[1] - d / 2, 0], { size: [w, d, h] }),
        props.way(iso, [at(there, 176), at(there, 30)]), props.way(iso, [at(home, 30), at(home, 186)]),
        sent.map((title, i) => page(title, there, 88 + (sent.length - 1 - i) * 54)),
        page(back, home, 118),
        props.laptop(iso, [computer[0] - px(30), computer[1] - px(45), 0], { width: px(90), screen: 'code' }),
        props.person(iso, at(mine, feet), { size: px(104), pose: 'think' }), cloud,
        note('model', [rack[0] - w * 0.3, rack[1] - d * 0.3, h], 'top'),
        note('mind', cloud.tip, 'top')
      ];
    }

    return iso.drawing({
      title: 'Что уходит к модели и что возвращается',
      desc: `С компьютера на сервер едут листы: ${sent.join(', ')}; обратно: ${back}; в голове у человека осталось: «${mind.join(' ')}»`,
      items: narrow ? tall : wide,
      art: narrow ? 420 : 500
    });
  }

  Course.scene.register('exchange', draw);
})(globalThis.Course = globalThis.Course || {});
