// A way in four parts: you write the answers down, the agent changes the script, you check it, and then, behind a wall
// where the agent may not go, you run the script yourself.
// props: { parts: ['До агента', 'Правка агента', 'Ваша проверка', 'Запуск без агента'], answers, script }
//   parts: captions in order; answers, script: words on the notebook and on the page
(function (Course) {
  'use strict';

  const TOP = 0.22; // of a platform

  function draw({ parts, answers, script }, { iso, narrow }) {
    if (parts.length !== 4) throw new Error(`journey: ${parts.length} parts, 4 are needed`);
    const { props } = Course;
    return iso.drawing({
      title: `Четыре части: ${parts.join(', ')}`,
      desc: 'Человек записывает ответы в блокнот, робот правит скрипт, человек проверяет его по списку, потом за стеной сам запускает скрипт на файле, который роботу показывать нельзя',
      art: narrow ? 400 : 0,
      items() {
        const size = narrow ? [2.7, 2.7] : [2.9, 2.9];
        const way = narrow ? 1.1 : 1.3; // between the platforms
        const step = size[0] + way;
        const beyond = way + 1.5; // the way through the wall is longer
        // A wide stage goes down, up and down from left to right; on a narrow one the way turns back.
        const spots = narrow
          ? [[0, 0], [step, 0], [step + 1.7, step + 3.3], [step + 1.7 + size[0] + beyond, step + 2.3]]
          : [[0, 0], [step, 0], [step, -step], [step + size[0] + beyond, -step - 1]];
        const [one, two, three, four] = spots;
        const platform = ([x, y], i) => iso.prism({
          at: [x, y, 0], size: [...size, TOP], radius: 0.12, tone: 'dark', hatch: false,
          face: (pen, w, h) => pen.oval('paper', w * 0.85, h * 0.85, 13) + pen.text(String(i + 1), w * 0.85, h * 0.85, { strong: true })
        });
        const on = ([x, y], dx, dy) => [x + dx, y + dy, TOP];
        const lane = 1.45;
        const roads = [
          iso.path([[one[0] + size[0] + 0.12, lane, 0], [two[0] - 0.25, lane, 0]]),
          narrow
            ? iso.path([[two[0] + 1.2, size[1] + 0.12, 0], [two[0] + 1.2, three[1] - 0.25, 0]])
            : iso.path([[two[0] + lane, -0.3, 0], [two[0] + lane, three[1] + size[1] + 0.15, 0]]),
          iso.path([[three[0] + size[0] + 0.12, three[1] + 0.9, 0], [four[0] - 0.25, three[1] + 0.9, 0]])
        ];
        // The wall with a door that is open for you.
        const door = { width: 1.25, height: 2.95 };
        const wallX = four[0] - 1.35;
        const doorY = three[1] + 0.3;
        const tall = door.height + 0.16;
        const long = narrow ? 2.1 : 2.4; // the blind part of the wall, with the sign
        return [
          spots.map(platform), roads,
          props.notebook(iso, on(one, narrow ? 1.6 : 1.8, 0.1), { axis: 'x', rows: [answers], size: [iso.onFace(iso.measure(answers, { strong: true }) + 18), iso.onFace(iso.lineHeight() * 0.92 + 32)] }), props.person(iso, on(one, 1, 2.05), { holds: 'pencil' }),
          props.page(iso, on(two, narrow ? 1.75 : 2, 0.1), { axis: 'x', title: script, lines: 5, size: [Math.max(1.4, iso.onFace(iso.measure(script, { strong: true }) + 22)), 1.2] }), props.robot(iso, on(two, 1, 2.1), { state: 'work', size: 2.5 }),
          props.checklist(iso, on(three, 1.9, 0.2)), props.person(iso, on(three, 1, 2.05), { holds: 'lens' }),
          props.door(iso, [wallX, doorY, 0], { ...door, state: 'open' }),
          props.wall(iso, [wallX - 0.05, doorY - 0.14 - long, 0], { length: long, height: tall, thick: 0.3 }),
          props.wall(iso, [wallX - 0.05, doorY + door.width + 0.14, 0], { length: 0.35, height: tall, thick: 0.3 }),
          props.noRobots(iso, [wallX + 0.25, doorY - long, 1.4], { size: 1.45 }),
          props.laptop(iso, on(four, 1.2, 0.2), { screen: 'logs' }), props.person(iso, on(four, 1.4, 2.1)),
          iso.callout({ to: [one[0] + 1, one[1] + 2.05, 3.1], text: parts[0], side: 'top' }),
          iso.callout(narrow ? { to: [two[0] + 1, two[1] + 2.1, 2.7], text: parts[1], side: 'top' } : { to: [two[0] + 1.45, two[1] + size[1], 0.1], text: parts[1], side: 'bottom' }),
          iso.callout(narrow ? { to: [three[0] + 1, three[1] + size[1], 0.1], text: parts[2], side: 'bottom' } : { to: [three[0] + 1, three[1] + 2.05, 3.1], text: parts[2], side: 'top' }),
          iso.callout({ to: [four[0] + 1.45, four[1] + size[1], 0.1], text: parts[3], side: 'bottom', accent: true })
        ];
      }
    });
  }

  Course.scene.register('journey', draw);
})(globalThis.Course = globalThis.Course || {});
