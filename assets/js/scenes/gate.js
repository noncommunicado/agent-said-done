// Records go through one to three conditions. Those that pass get into the report, the others turn aside.
// props: {
//   records:    [{ text, stop }]          stop: the number of the condition that turns the record aside; none: it passes
//   conditions: [{ text, accent, off }]   accent: what the step is about; off: a condition the script does not have
//   input, report, aside                  captions
//   expected                              the answer known in advance, a label at the input
// }
(function (Course) {
  'use strict';

  // card: side of a record; before: from the pile to the first gate; step: from gate to gate; behind: from the last gate
  // to the report; away: from the road to the records beside it; tall: scale of heights.
  // The first is for a wide stage, the others for a narrow one with one, two and three gates.
  const SIZES = [
    { card: 1, before: 1.2, step: 2.2, behind: 1.7, away: 1.2, tall: 1 },
    { card: 1.27, before: 1.1, step: 0, behind: 1.7, away: 1.1, tall: 1 },
    { card: 1.6, before: 1.1, step: 2, behind: 1.3, away: 1.1, tall: 1.25 },
    { card: 3.2, before: 1.1, step: 3.8, behind: 1.4, away: 2.3, tall: 2.1 }
  ];
  const MAX_GATES = SIZES.length - 1;

  function check(records, conditions) {
    const { length } = conditions;
    if (length < 1 || length > MAX_GATES) throw new Error(`gate: ${length} conditions, 1 to ${MAX_GATES} are possible`);
    if (!records.length) throw new Error('gate: no records');
    for (const { text, stop } of records) {
      if (stop === undefined || (Number.isInteger(stop) && stop >= 1 && stop <= length)) continue;
      throw new Error(`gate: record "${text}" has stop ${JSON.stringify(stop)}, 1 to ${length} are possible`);
    }
  }

  function draw({ records, conditions, input = 'Логи', report = 'Отчёт', aside = 'Не в отчёте', expected = '' }, { iso, narrow }) {
    check(records, conditions);
    // On a narrow stage the grid is small. Records grow there with the number of gates, so their labels still fit.
    const { card, before, step, behind, away, tall } = SIZES[narrow ? conditions.length : 0];
    const lane = card / 2; // the middle of the road
    const row = card + 0.3; // from one record of a group to the next
    const start = card + before;
    const low = 0.4 * Math.sqrt(tall); // height of a record
    const thick = 0.4 * tall; // of a gate
    const slab = Math.max(0.3, 0.6 / records.length);
    const gateX = index => start + index * step;
    const turnX = index => gateX(index) - 0.6;
    const asideY = card + away;
    const trayX = gateX(conditions.length - 1) + behind;
    const lengthOf = list => list.length * row - (row - card);

    const passed = records.filter(record => record.stop === undefined);
    const stopped = conditions.map((condition, index) => records.filter(record => record.stop === index + 1));
    const recordBox = (record, x, y, z) => iso.box({ at: [x, y, z], size: [card, card, low], label: record.text });

    const pile = records.map((record, i) => iso.box({
      at: [0, 0, i * slab], size: [card, card, slab], tone: 'dark', label: i === records.length - 1 ? input : ''
    }));

    const gates = conditions.map(({ accent = false, off = false }, index) => {
      const x = gateX(index);
      const tone = off ? 'ghost' : accent ? 'accent' : 'paper';
      const posts = [-0.3, card + 0.05].map(y => iso.box({ at: [x, y, 0], size: [thick, 0.25, 1.1 * tall], tone }));
      return { posts, beam: iso.box({ at: [x, -0.3, 1.1 * tall], size: [thick, card + 0.6, 0.35], tone }) };
    });

    const tray = iso.box({ at: [trayX, 0, 0], size: [card + 0.4, Math.max(card, lengthOf(passed)) + 0.4, 0.2], tone: passed.length ? 'dark' : 'ghost' });
    const accepted = passed.map((record, i) => recordBox(record, trayX + 0.2, 0.2 + i * row, 0.2));

    // Everything that did not pass lies on one platform beside the road, so its label speaks for all of it.
    const turns = stopped.flatMap((list, index) => (list.length ? [index] : []));
    const depthBeside = Math.max(...stopped.map(lengthOf)) + 0.4;
    const beside = turns.length ? iso.box({
      at: [turnX(turns[0]) - card / 2 - 0.2, asideY - 0.2, 0],
      size: [turnX(turns.at(-1)) - turnX(turns[0]) + card + 0.4, depthBeside, 0.12],
      tone: 'floor'
    }) : null;
    const wayEnd = asideY - low - 0.3; // a record hides the ground behind it as far as it is high
    const ways = turns.map(index => iso.path([[turnX(index), lane, 0], [turnX(index), wayEnd, 0]]));
    const rejected = turns.map(index => stopped[index].map((record, i) => recordBox(record, turnX(index) - card / 2, asideY + i * row, 0.12)));

    const roadEnd = passed.length ? trayX - 0.4 : turnX(turns.at(-1));
    const names = list => list.map(({ text }) => text).join(', ');
    return iso.drawing({
      title: `Записи проходят через условия: ${names(conditions)}`,
      desc: [`${report}: ${names(passed) || 'пусто'}`, beside ? `${aside}: ${names(stopped.flat())}` : ''].filter(Boolean).join('; '),
      items: [
        iso.box({ at: [-0.3, -0.5, 0], size: [trayX + card + 1, card + 1, 0], tone: 'floor' }),
        ways, beside, rejected,
        iso.path([[card + 0.12, lane, 0], [roadEnd, lane, 0]], { accent: passed.length > 0, arrow: passed.length > 0 }),
        pile, tray, accepted,
        gates.map(({ posts, beam }) => [posts, beam]),
        expected && iso.callout({ to: pile.at(-1), text: expected, accent: true, side: 'top' }),
        conditions.map(({ text, accent }, index) => iso.callout({ to: gates[index].beam, text, accent, side: 'top' })),
        iso.callout({ to: tray, text: report, side: 'bottom' }),
        beside && iso.callout({ to: beside, text: aside, side: 'bottom' })
      ]
    });
  }

  Course.scene.register('gate', draw);
})(globalThis.Course = globalThis.Course || {});
