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
      const sheet = [Math.max(1.4, iso.onFace(widest + 14)), 1.5];
      const lane = { there: 0.3, home: 0.3 + sheet[0] + 0.55 };
      const desk = { at: [0, sheet[0] * 0.5, 0], size: [1.7, 2.9] };
      const near = desk.at[1] + desk.size[1] + 0.75; // where the person stands
      // Arrows go from thing to thing. A sheet hides the ground right behind it, so an arrow ends before that.
      const hidden = sheet[0] / 2 + 0.12;
      const LONG = 0.95; // of an arrow
      const xs = sent.map((_, i) => desk.size[0] + 0.08 + (i + 1) * (LONG + hidden) + i * 0.1);
      const rack = { at: [xs.at(-1) + 1.75, 0, 0], size: [1.7, 1.8, 3.7] };
      const laptop = [0.2, desk.at[1] + 0.45, props.deskTop];
      const page = (title, x, y) => props.page(iso, [x, y, 0.02], { axis: 'x', title, lines: 5, size: sheet });
      const middle = y => y + sheet[0] / 2;
      const [there, home] = [middle(lane.there), middle(lane.home)];
      const person = props.person(iso, [0.35, near, 0], { size: 3.1, pose: 'think' });
      const cloud = props.cloud(iso, [0.35, near, 3.1], { lines: mind, shift: 0, lift: 16 });
      const reply = xs[0] + 0.05; // a bit to the left of the first sheet, so that they do not touch
      const chain = [...xs.flatMap(x => [x - hidden, x + 0.1]).slice(1), rack.at[0] - (rack.size[1] - there) - 0.12];
      const keys = [1.6, laptop[1] + 1, props.deskTop + 0.12]; // the edge of the computer next to the reader
      return [
        iso.box({ at: [-0.5, -0.4, 0], size: [rack.at[0] + rack.size[0] + 0.8, Math.max(near + 0.9, home + 0.9), 0], tone: 'floor' }),
        props.desk(iso, desk.at, { size: desk.size }),
        props.laptop(iso, laptop, { width: 2, screen: 'code' }),
        person, cloud, props.server(iso, rack.at, { size: rack.size, units: 6 }),
        iso.hop([keys[0], keys[1] - 0.75, keys[2]], [xs[0], lane.there + sheet[0] + 0.12, 1], { rise: 0.3 }),
        xs.map((_, i) => iso.path([[chain[2 * i], there, 0], [chain[2 * i + 1], there, 0]])),
        iso.path([[rack.at[0] + 0.9, rack.size[1] + 0.12, 0], [rack.at[0] + 0.9, home, 0], [reply + 0.1, home, 0]]),
        iso.hop([reply, home + 0.2, sheet[1] + 0.12], [keys[0], keys[1] + 0.45, keys[2]], { rise: 0.1 }),
        sent.map((title, i) => page(title, xs[i], lane.there)),
        page(back, reply, lane.home),
        note('model', [rack.at[0] + 0.4, rack.at[1] + 0.4, rack.size[2]], 'top'),
        note('mind', cloud.tip, 'top')
      ];
    }

    // The way goes up the picture: the computer below, the server above. The person with the thought stands to the left.
    // Arrows go from thing to thing, and the sheets stand between them.
    function tall() {
      const px = iso.grid;
      const at = (...place) => iso.spot(...place);
      const HIGH = 38;
      const sheet = [iso.onFace(widest + 12), px(HIGH)];
      const half = sheet[0] / px(1) * 0.433; // of a sheet, as the reader sees it
      const [there, home] = [WING - 3 * half - 18, WING - half - 2]; // the middles of the ways
      const page = (title, right, down) => { const [x, y] = at(right, down); return props.page(iso, [x, y - sheet[0] / 2, 0], { axis: 'x', title, lines: 1, size: sheet, thick: px(2) }); };
      const between = (there + home) / 2;
      const rack = at(between, 4);
      const [w, d, h] = [px(58), px(58), px(98)];
      const [top, low] = [26, 210]; // where the ways begin and end: under the server and over the computer
      const computer = at(between - 6, low + 62);
      const feet = 142;
      const mine = -WING + 40;
      const cloud = props.cloud(iso, at(mine, feet, 104), { lines: mind, shift: props.cloudHalf(iso, mind) - WING - mine, lift: 8 });
      const ARROW = (low - top - sent.length * HIGH) / (sent.length + 1); // between the sheets that go up
      const lows = sent.map((_, i) => low - (i + 1) * ARROW - i * HIGH); // where the sheets stand
      const mid = (low + top + HIGH) / 2 + 8;
      const arrow = (right, from, till) => iso.path([at(right, from), at(right, till)]);
      return [
        iso.sheet([at(between, -38), at(WING, 8), at(WING, low + 44), at(between - 6, low + 104), at(-WING, 166), at(-WING, 112)], 'iso__ground'),
        props.server(iso, [rack[0] - w / 2, rack[1] - d / 2, 0], { size: [w, d, h] }),
        lows.map(y => arrow(there, y + ARROW - 3, y + 4)), arrow(there, lows.at(-1) - HIGH - 3, top),
        arrow(home, top, mid - HIGH - 4), arrow(home, mid + 4, low + 24),
        sent.map((title, i) => page(title, there, lows[i])),
        page(back, home, mid),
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
      art: narrow ? 446 : 500
    });
  }

  Course.scene.register('exchange', draw);
})(globalThis.Course = globalThis.Course || {});
