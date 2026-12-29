// The sorting line: records ride on a belt under frames with questions. Those that pass get into the tray of the report,
// the others fall into the box beside the belt, each at the frame that stopped it.
// props: {
//   records: [{ name, version, outcome, stop, state, mark, lost }]
//            name ('NetPult' by default), version (null: there is none), outcome: ok, failed;
//            stop: the number of the frame that stops the record; none: it gets into the report;
//            state 'struck': it must not be there; mark: ok, bad: a sign of the check;
//            lost: it had to get into the report, its dashed outline stays in the tray
//   frames:  [{ lines, accent, off, wide }]   lines: the question in one or two lines; off: a frame that nobody has put there;
//            wide: on a narrow stage there is no room for it and for the records it stops
//   report, aside, asideMark                  words on the tray and on the box; asideMark 'ask': the box waits for a person
//   list:    { title, rows, person }          a notebook with answers written before the run, or a list the script looks into;
//                                             person: somebody stands by it with a pencil
//   notes:   { frame, report, aside, list }   captions, all optional: { text, accent }, for the frame also at: its number
// }
(function (Course) {
  'use strict';

  const MAX_FRAMES = 3;
  const NARROW_HEIGHT = 330; // units: words keep their size there, so the picture grows upwards

  function check(records, frames) {
    const { length } = frames;
    if (length < 1 || length > MAX_FRAMES) throw new Error(`sorter: ${length} frames, 1 to ${MAX_FRAMES} are possible`);
    if (!records.length) throw new Error('sorter: no records');
    for (const { name = 'NetPult', version, stop } of records) {
      if (stop === undefined || (Number.isInteger(stop) && stop >= 1 && stop <= length)) continue;
      throw new Error(`sorter: record "${name} ${version}" has stop ${JSON.stringify(stop)}, 1 to ${length} are possible`);
    }
  }

  const nameOf = ({ name = 'NetPult', version }) => `${name} ${version === null ? 'без версии' : version}`;

  function draw({ records: allRecords, frames: allFrames, report = 'Отчёт', aside = 'Не в отчёте', asideMark = '', list = null, notes = {} }, { iso, narrow }) {
    check(allRecords, allFrames);
    const { props } = Course;
    // On a narrow stage there is no room for three frames: those marked wide stay out, with the records they stop.
    const isShown = index => !(narrow && allFrames[index].wide);
    const frames = allFrames.filter((_, i) => isShown(i));
    const records = allRecords.filter(({ stop }) => stop === undefined || isShown(stop - 1))
      .map(({ stop, ...record }) => ({ ...record, stop: stop === undefined ? undefined : frames.indexOf(allFrames[stop - 1]) }));
    const passed = records.filter(({ stop }) => stop === undefined);
    const stopped = records.filter(({ stop }) => stop !== undefined);

    function items() {
      const px = iso.grid;
      const card = props.cardSize(iso, records);
      const boards = frames.map(({ lines }) => props.frameSize(iso, lines));
      const width = card.width + px(6); // of the belt
      const wall = Math.max(0.42, iso.onFace(iso.lineHeight() + 4)); // of the tray and the box: as high as their words
      const lift = props.trayFloor + wall * 0.5; // records stand on a rack, or the wall would hide their second line
      const thick = iso.least(0.32, 11); // of the belt
      // The box stands a bit under the belt on a narrow stage, so the belt is higher than the records in the box.
      const tuck = narrow ? Math.min(0.3 * width, px(15)) : -0.5;
      const height = narrow ? lift + card.height + thick : 1.15;
      const under = card.height + 0.16;
      // Records and boards look the same way and stand one behind another, so the next one may not hide the one before it.
      const step = Math.max(card.height, ...boards.map(board => board.height)) + px(narrow ? 8 : 14);
      const first = narrow ? step * (frames.length > 1 ? 0.9 : 1.4) : frames[0].off ? 3.3 : 2.5; // the first frame, from the beginning of the belt
      const gate = index => first + index * step;
      const length = gate(frames.length - 1) + 0.55;
      const built = frames.map((frame, i) => props.frame(iso, [gate(i), 0, height], { width, under, ...frame }));

      // The tray of the report stands at the end of the belt.
      const expected = [...passed, ...stopped.filter(({ lost }) => lost).map(record => ({ ...record, state: 'lost', mark: '' }))];
      const count = Math.max(1, expected.length);
      const tray = { at: [length + 0.1, -0.1, 0], size: [(count - 1) * step + px(26) + 0.2, width + 0.2, wall] };
      const inTray = expected.map(({ stop, lost, ...record }, i) => props.card(iso, [tray.at[0] + 0.1 + px(8) + i * step, px(3), lift], { ...record, size: card }));

      // The box beside the belt: a record falls out in front of the frame that stopped it.
      const used = [...new Set(stopped.map(({ stop }) => stop))].sort((a, b) => a - b);
      const fall = index => gate(index) - step * 0.4;
      const words = iso.onFace(iso.measure(aside, { strong: true }) + (asideMark ? 26 : 0) + 14);
      const long = used.length ? fall(used.at(-1)) - fall(used[0]) + px(28) + 0.2 : 0;
      const side = long < words ? 'x' : 'y'; // of the box where its words fit
      const box = used.length ? {
        at: [fall(used[0]) - 0.1 - px(10), width - tuck, 0],
        size: [long, Math.max(card.width + 0.24, side === 'x' ? words : 0), wall]
      } : null;
      const inBox = stopped.map(({ stop, lost, ...record }) => props.card(iso, [fall(stop), box.at[1] + (box.size[1] - card.width) / 2, lift], { ...record, size: card }));
      const ways = narrow ? [] : used.map(index => iso.hop([fall(index), width + 0.05, height - 0.1], [fall(index), box.at[1] + box.size[1] / 2, lift + card.height + 0.12], { rise: 0.25 }));

      // The list stands in front of the beginning of the belt.
      const paper = list && (!narrow || !box) ? props.notebook(iso, [0.1, width + (narrow ? 0.5 : 0.7), 0], { axis: 'x', title: list.title, rows: list.rows }) : null;
      const person = paper && list.person && !narrow ? props.person(iso, [paper.min[0] - 0.2, paper.max[1] + 0.75, 0], { holds: 'pencil' }) : null;

      const E = narrow ? px(4) : 0.4; // the edge of the ground
      const right = tray.at[0] + tray.size[0] + E;
      const back = tray.at[1] - E;
      const front = width + E;
      const besides = [box && [box.at[0], box.at[0] + box.size[0], box.at[1] + box.size[1]], paper && [paper.min[0] - (person ? 0.6 : 0), paper.max[0] + 0.3, paper.max[1] + (person ? 1 : 0)]].filter(Boolean).sort((a, b) => b[0] - a[0]);
      const ground = [[-E, back], [right, back], [right, front], ...besides.flatMap(([from, till, deep]) => [[till + E, front], [till + E, deep + E], [from - E, deep + E], [from - E, front]]), [Math.min(-E, ...besides.map(([from]) => from - E)), front]];

      const note = (name, to, of) => notes[name] && iso.callout({ to, side: of, ...notes[name] });
      return [
        iso.sheet(ground.map(([x, y]) => [x, y, 0]), 'iso__ground'),
        props.belt(iso, [0, 0, 0], { length, width, height }),
        props.stack(iso, [0.2, width * 0.1, height], { size: [narrow ? step * 0.6 : 1.4, width * 0.8], height: 0.45, title: narrow ? '' : 'Логи' }),
        built.map(({ items: parts }) => parts),
        props.tray(iso, tray.at, { size: tray.size, label: report, labelOn: 'x' }), inTray,
        box && props.tray(iso, box.at, { size: box.size, label: aside, tone: 'paper', labelOn: side, mark: asideMark }), inBox, ways,
        paper, person,
        note('frame', built[Math.min(frames.length, notes.frame?.at || 1) - 1].sign, 'top'),
        note('report', [tray.at[0] + tray.size[0] / 2, tray.at[1] + tray.size[1], wall / 2], 'bottom'),
        box && note('aside', side === 'y' ? [box.at[0] + box.size[0], box.at[1] + box.size[1] / 2, wall / 2] : [box.at[0] + box.size[0] / 2, box.at[1] + box.size[1], wall / 2], 'bottom'),
        paper && note('list', [paper.max[0], paper.max[1] - 0.2, 0.1], 'bottom')
      ];
    }

    const names = list => list.map(nameOf).join(', ');
    const questions = frames.filter(({ off }) => !off).map(({ lines }) => lines.join(' '));
    return iso.drawing({
      title: `Записи едут по ленте под рамками: ${questions.join(', ')}`,
      desc: [`${report}: ${names(passed) || 'пусто'}`, stopped.length ? `${aside}: ${names(stopped)}` : ''].filter(Boolean).join('; '),
      items,
      art: narrow ? NARROW_HEIGHT : 0
    });
  }

  Course.scene.register('sorter', draw);
})(globalThis.Course = globalThis.Course || {});
