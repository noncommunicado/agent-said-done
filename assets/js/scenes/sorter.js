// The sorting line: records ride on a belt through frames with questions. An arrow with «да» or «нет» leads from a frame
// to the place of the record: along the belt into the report, or down into the box in front of the belt.
// Everything looks left ('y') and stands along the belt, so no record hides the words of another one.
// props: {
//   records: [{ name, version, outcome, stop, state, mark, lost, note }]
//            name ('NetPult' by default), version (null: there is none), outcome: ok, failed;
//            stop: the number of the frame that stops the record; none: it gets into the report;
//            state 'struck': it must not be there, 'quiet': paler than the others; mark: ok, bad: a sign of the check;
//            lost: { text, accent } it had to get into the report, its dashed outline stays there with this caption;
//            note: { text, accent }: a caption of the record
//   frames:  [{ lines, accent, off, wide, falls, note }]   lines: the question in one or two lines; off: nobody has put the frame there;
//            wide: on a narrow stage there is no room for it and for the records it stops;
//            falls: the answer that takes a record out of the report, 'нет' by default; note: a caption of the frame
//   report, aside, asideMark                  words on the tray and on the box, aside is a list: lines for a box too short for one line on a narrow stage;
//                                             asideMark 'ask': the box waits for a person
//   list:    { title, rows }                  the list that the last frame looks into, screwed to its board
//   expected: { title, rows }                 the answer written before the run: a notebook on a table, a person writes in it
// }
(function (Course) {
  'use strict';

  const MAX_FRAMES = 3;
  const HEIGHT = { narrow: 420, wide: 540 }; // units: words keep their size, so the picture grows upwards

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

  function draw({ records: allRecords, frames: allFrames, report = 'Отчёт', aside = ['Не в', 'отчёте'], asideMark = '', list = null, expected = null }, { iso, narrow }) {
    check(allRecords, allFrames);
    const { props } = Course;
    // On a narrow stage there is no room for three frames: those marked wide stay out, with the records they stop.
    const isShown = index => !(narrow && allFrames[index].wide);
    const frames = allFrames.filter((_, i) => isShown(i));
    const records = allRecords.filter(({ stop }) => stop === undefined || isShown(stop - 1))
      .map(({ stop, ...record }) => ({ ...record, stop: stop === undefined ? undefined : frames.indexOf(allFrames[stop - 1]) }));
    const passed = records.filter(({ stop }) => stop === undefined);
    const stopped = records.filter(({ stop }) => stop !== undefined);
    const other = answer => (answer === 'нет' ? 'да' : 'нет');

    function items() {
      const px = iso.grid;
      const label = (note, to, side) => note && iso.callout({ side, ...note, to });
      const sizeOf = record => props.cardSize(iso, [record]);
      const { height: tall, thick } = sizeOf(records[0]);
      const depth = px(narrow ? 20 : 42); // of the belt
      const roll = px(narrow ? 13 : 18); // thickness of the belt
      const wall = iso.onFace(iso.lineHeight() + 5); // of the tray: as high as its word
      const pad = px(narrow ? 3 : 10);
      const sum = list => list.reduce((all, size) => all + size, 0);
      const wordsOf = lines => iso.onFace(Math.max(...lines.map(text => iso.measure(text, { strong: true }))) + (asideMark ? 34 : 0) + 16);
      const oneLine = [aside.join(' ')];
      const asideLines = narrow && wordsOf(oneLine) > sum(stopped.map(record => sizeOf(record).width + pad)) + pad ? aside : oneLine;
      const asideWords = wordsOf(asideLines);
      const boxWall = asideLines.length * wall;
      const rest = props.trayFloor + wall * 0.75; // records stand on a rack, or the wall would hide their second line
      const boxRest = rest + boxWall - wall;

      // Along the belt: its beginning with the logs, the frames, the end, and then the tray. The beginning takes the room that is left.
      const boards = frames.map(({ lines }) => props.frameSize(iso, lines));
      const spans = boards.map(board => Math.max(board.span, px(narrow ? 50 : 84)));
      const between = px(narrow ? 4 : frames.length > 2 ? 10 : 20);
      const kept = [...passed, ...stopped.filter(({ lost }) => lost).map(({ lost, ...record }) => ({ ...record, state: 'lost', mark: '', note: lost }))];
      const trayLong = Math.max(iso.onFace(iso.measure(report, { strong: true }) + 12), pad + sum(kept.map(record => sizeOf(record).width + pad)));
      const gap = px(narrow ? 4 : 12);
      const free = px(narrow ? 301 : 640) - (sum(spans) + between * (spans.length - 1) + gap + trayLong + depth); // for both ends of the belt
      const logs = iso.onFace(iso.measure('Логи', { strong: true }) + 10);
      const start = narrow ? Math.min(px(58), Math.max(px(4), free * 0.7)) : logs + px(52);
      const end = narrow ? Math.min(px(26), Math.max(px(11), free * 0.3)) : px(28);
      const from = spans.map((_, i) => start + sum(spans.slice(0, i)) + between * i);
      const middle = i => from[i] + spans[i] / 2;
      const last = from.at(-1) + spans.at(-1);
      const length = last + end;

      // The box stands in front of the belt, so far below it that a record in it leaves the belt and the arrow free.
      const reach = px(narrow ? 16 : 34);
      const inside = px(narrow ? 18 : 28); // depth of the box
      const height = boxRest + tall + roll + px(narrow ? 38 : 40) - (reach + inside * 0.45) / 2;
      const lane = depth * 0.62; // where the records ride
      const page = [px(narrow ? 32 : 50), tall * (narrow ? 0.8 : 0.9)];
      const under = height + page[1] + (depth - lane) / 2 + px(narrow ? 8 : 12);

      const built = frames.map((frame, i) => props.frame(iso, [from[i], 0, height - roll], { width: depth, span: spans[i], under: under - height + roll, ...frame }));
      // A record that nobody has read yet: plain lines instead of words.
      const plain = i => iso.prism({
        at: [middle(i) - page[0] / 2, lane, height], size: [page[0], thick, page[1]], axis: 'y', radius: px(4), front: 'top', hatch: false,
        face: (pen, w, h) => props.scribble(pen, 7, 10, w - 14, Math.floor((h - 8) / 8), 8, 'line')
      });

      // The tray of the report stands behind the end of the belt.
      const line = (list, left, y) => {
        let x = left;
        return list.map(({ stop, lost, note, ...record }) => {
          const size = sizeOf(record);
          const place = [x, y, rest];
          x += size.width + pad;
          return { card: props.card(iso, place, { ...record, axis: 'y', size }), note, middle: place[0] + size.width / 2 };
        });
      };
      const tray = { at: [length + gap, 0, 0], size: [trayLong, depth, wall] };
      const inTray = line(kept, tray.at[0] + (kept.length > 1 ? pad : (trayLong - sum(kept.map(record => sizeOf(record).width))) / 2), depth * 0.45);

      // Every record in the box lies under the frame that stopped it, neighbours move apart to the left.
      const inBox = [];
      for (const { stop, lost, note, ...record } of [...stopped].sort((a, b) => b.stop - a.stop)) {
        const size = sizeOf(record);
        const left = Math.min(middle(stop) - size.width / 2, inBox.length ? inBox[0].card.min[0] - px(4) - size.width : Infinity);
        const y = depth + reach + inside * 0.45;
        inBox.unshift({ card: props.card(iso, [left, y, boxRest], { ...record, axis: 'y', size }), stop, note, middle: left + size.width / 2, y });
      }
      const box = inBox.length ? (() => {
        const [left, right] = [Math.min(...inBox.map(({ card }) => card.min[0])) - pad, inBox.at(-1).middle * 2 - inBox.at(-1).card.min[0] + pad];
        const long = Math.max(right - left, asideWords);
        const free = Math.max(left - (long - right + left) / 2, Math.min(0, length - long)); // words need more room: to both sides, but not out of the picture
        return { at: [Math.min(left, free), depth + reach, 0], size: [long, inside, boxWall] };
      })() : null;

      // An arrow with the answer beside it. right and down: from the beginning of the arrow to the middle of the word's left edge, in units.
      const way = (begin, end, rise, word, [right, down]) => {
        const along = px(right + iso.measure(word, { strong: true }) / 2 + 7) / 1.732;
        const tag = [begin[0] + along, begin[1] - along, begin[2] - px(down - iso.lineHeight() / 2 - 2)];
        return [iso.hop(begin, end, { rise, strong: true }), props.nameplate(iso, tag, { text: word })];
      };
      const ways = [
        ...inBox.map(({ stop, middle: x, y }) => way([middle(stop), depth, height + px(4)], [x, y, boxRest + tall + px(3)], 0, frames[stop].falls || 'нет', narrow ? [5, 42] : [7, 54])),
        kept.some(({ state }) => state !== 'lost') && way([last + px(3), lane, height + page[1] * 0.55], [inTray[0].middle, depth * 0.45, rest + tall + px(4)], px(narrow ? 8 : 12), other(frames.at(-1).falls || 'нет'), narrow ? [22, 14] : [46, 14])
      ];

      // The list hangs over the question on two bars that are screwed to the board.
      const sheet = list && (() => {
        const { max: [wide] } = props.notebook(iso, [0, 0, 0], { axis: 'y', ...list });
        const [left, face, top] = [middle(frames.length - 1) - wide / 2, depth + px(narrow ? 1 : 3), under + boards.at(-1).height];
        const [bar, over] = [px(narrow ? 5 : 7), px(narrow ? 5 : 7)];
        const paper = props.notebook(iso, [left, face, top + px(2)], { axis: 'y', ...list });
        return [paper, [0.05, 0.95].map(share => iso.prism({ at: [left + wide * share - bar / 2, paper.max[1] + px(1), top - over], size: [bar, px(3), 2 * over + px(2)], tone: 'dark', hatch: false }))];
      })();
      // The answer is written before the run: a person with a pencil at a notebook on a table, in front of the belt.
      const TALL = narrow ? 2.3 : 2.95;
      const desk = expected && (() => {
        const { max: [wide, , high] } = props.notebook(iso, [0, 0, 0], { axis: 'y', ...expected });
        const top = TALL * 0.51 - high * 0.6;
        const [left, near] = [px(narrow ? 44 : 30), depth + reach + px(narrow ? 6 : 14)];
        const table = props.desk(iso, [left - px(8), near - px(8), 0], { size: [wide + px(16), px(narrow ? 24 : 36)], height: top });
        // The tip of the pencil is half the height of the person to the right and up: it touches the left edge of the notebook.
        const [u, v] = [left - near + (px(-1) - TALL * 0.5) / 0.866, left + near + 2 * (TALL * 0.536 - top - high * 0.5) + px(6)];
        return { paper: props.notebook(iso, [left, near, top], { axis: 'y', ...expected }), table, person: props.person(iso, [(u + v) / 2, (v - u) / 2, 0], { pose: 'write', size: TALL }) };
      })();

      const E = px(narrow ? 4 : 18); // the edge of the ground
      const right = tray.at[0] + tray.size[0] + E;
      const besides = [box && [box.at[0], box.at[0] + box.size[0], box.at[1] + box.size[1]], desk && [desk.person.min[0], desk.table.max[0], desk.person.max[1]]].filter(Boolean).sort((a, b) => b[0] - a[0]);
      const front = depth + E;
      const ground = [[-E, -E], [right, -E], [right, front], ...besides.flatMap(([a, b, deep]) => [[b + E, front], [b + E, deep + E], [a - E, deep + E], [a - E, front]]), [Math.min(-E, ...besides.map(([a]) => a - E)), front]];

      return [
        iso.sheet(ground.map(([x, y]) => [x, y, 0]), 'iso__ground'),
        props.belt(iso, [0, 0, 0], { length, width: depth, height, thick: roll, leg: px(narrow ? 4 : 7) }),
        start > px(28) && props.stack(iso, [px(narrow ? 3 : 4), depth * 0.1, height], { size: [narrow ? start - px(12) : logs, depth * 0.8], height: px(narrow ? 12 : 22), title: narrow ? '' : 'Логи' }),
        built.map(({ items: parts }) => parts), frames.map((_, i) => plain(i)),
        props.tray(iso, tray.at, { size: tray.size, label: report }), inTray.map(({ card }) => card),
        box && props.tray(iso, box.at, { size: box.size, label: asideLines, tone: 'paper', mark: asideMark }), inBox.map(({ card }) => card), ways,
        sheet, desk && [desk.table, desk.paper, desk.person],
        frames.map(({ note }, i) => label(note, [middle(i), depth + px(4), under + boards[i].height], 'top')),
        inTray.map(({ note, middle: x }) => label(note, [x, depth, 0], 'bottom')),
        inBox.map(({ note, middle: x }) => label(note, [x, box.at[1] + inside, 0], 'bottom'))
      ];
    }

    const names = list => list.map(nameOf).join(', ');
    const questions = frames.filter(({ off }) => !off).map(({ lines }) => lines.join(' '));
    return iso.drawing({
      title: `Записи едут по ленте под рамками: ${questions.join(', ')}`,
      desc: [`${report}: ${names(passed) || 'пусто'}`, stopped.length ? `${aside.join(' ')}: ${names(stopped)}` : ''].filter(Boolean).join('; '),
      items,
      art: HEIGHT[narrow ? 'narrow' : 'wide']
    });
  }

  Course.scene.register('sorter', draw);
})(globalThis.Course = globalThis.Course || {});
