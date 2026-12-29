// A post on the way to the agent: before the papers get to the robot, the company decides by its rules.
// props: {
//   question: ['Можно', …]     what the person with the papers asks
//   papers:   'Логи'           the word on the stack
//   rules:    ['Правила', …]   the sign at the barrier
//   notes:    { guard, robot }   captions, all optional: { text, accent }
// }
(function (Course) {
  'use strict';

  function draw({ question, papers, rules, notes = {} }, { iso, narrow }) {
    for (const [name, value] of Object.entries({ question, papers, rules })) if (!value) throw new Error(`checkpoint: no ${name}`);
    const { props } = Course;
    const note = (name, to, side) => notes[name] && iso.callout({ to, side, ...notes[name] });

    function wide() {
      const gate = 4.1; // where the barrier stands
      const road = 3;
      const sign = props.signSize(iso, rules);
      return [
        iso.box({ at: [-0.6, -2.4, 0], size: [8.6, road + 3, 0], tone: 'floor' }),
        props.stack(iso, [1.5, 0.5, 0], { size: [1.6, 1.9], height: 0.7, title: papers }),
        props.person(iso, [0.4, 1.6, 0], { size: 3.1, holds: 'sheet' }),
        props.bubble(iso, [0.4, 1.6, 3.05], { lines: question, shift: -10 }),
        props.barrier(iso, [gate, 0.2, 0], { length: road - 0.2 }),
        props.person(iso, [gate + 0.9, -1.2, 0], { size: 3.1, colleague: true, pose: 'show', facing: 'left' }),
        props.sign(iso, [gate - 1.7, -0.35 - sign.width, 0], { lines: rules, accent: true, under: 1.7 }),
        props.robot(iso, [gate + 3.2, 1.7, 0], { size: 2.6 }),
        note('guard', [gate + 0.9, -1.2, 3.1], 'top'),
        note('robot', [gate + 3.2, 1.7, 0], 'bottom')
      ];
    }

    // The way goes down the picture: the person with the papers above, the robot below, the barrier between them.
    function tall() {
      const px = iso.grid;
      const at = (...place) => props.spot(iso, ...place);
      const sign = props.signSize(iso, rules);
      const [mine, guard, robot] = [[-96, 60], [106, 66], [66, 208]];
      const asked = Math.max(...question.map(text => iso.measure(text, { strong: true }))) / 2 + 13; // half of the bubble: it stays inside of the picture
      const papersAt = at(-32, 80);
      const post = at(52, 96);
      const board = at(4, 14);
      return [
        iso.sheet([at(4, -22), at(137, 55), at(137, 190), at(66, 231), at(-137, 114), at(-137, 60)], 'iso__ground'),
        props.sign(iso, [board[0], board[1] - sign.width / 2, 0], { lines: rules, accent: true, under: px(70) }),
        props.person(iso, at(...mine), { size: px(104), holds: 'sheet' }),
        props.bubble(iso, at(...mine, 102), { lines: question, shift: Math.max(6, asked - 41) }),
        props.stack(iso, [papersAt[0] - px(32), papersAt[1] - px(30), 0], { size: [px(64), px(54)], height: px(24), title: papers }),
        props.barrier(iso, post, { length: px(116) }),
        props.person(iso, at(...guard), { size: px(104), colleague: true, pose: 'show', facing: 'left' }),
        props.robot(iso, at(...robot), { size: px(92) }),
        note('guard', at(...guard, 104), 'top'),
        note('robot', at(...robot), 'bottom')
      ];
    }

    return iso.drawing({
      title: 'Пост охраны на пути к агенту',
      desc: `Человек с логами спрашивает: «${question.join(' ')}»; сотрудник у шлагбаума показывает на табличку «${rules.join(' ')}»; робот ждёт за шлагбаумом`,
      items: narrow ? tall : wide,
      art: narrow ? 420 : 500
    });
  }

  Course.scene.register('checkpoint', draw);
})(globalThis.Course = globalThis.Course || {});
