// A road with four stops: you write the answers down, the agent changes the script, you check it, and then, behind a wall
// where the agent may not go, you run the script yourself.
// props: { parts: ['Записываете ответы', 'Агент правит', 'Проверяете сами', 'Запускаете без агента'], answers, script }
//   parts: captions in order; answers, script: words on the notebook and on the page
(function (Course) {
  'use strict';

  function draw({ parts, answers, script }, { iso, narrow }) {
    if (parts.length !== 4) throw new Error(`journey: ${parts.length} parts, 4 are needed`);
    const { props } = Course;
    return iso.drawing({
      title: `Дорога из четырёх частей: ${parts.join(', ')}`,
      desc: 'Дорога с четырьмя остановками. Человек записывает ответы в блокнот, робот правит скрипт, человек проверяет его по списку, потом проходит в дверь и сам запускает скрипт на файле, который роботу показывать нельзя',
      art: narrow ? 400 : 450,
      items() {
        // A wide stage goes down, up and down from left to right; on a narrow one the way goes from the top to the bottom.
        const spots = narrow
          ? [[0, 0], [3.5, 0], [3.5, 6.4], [7.9, 6.4]]
          : [[0, 0], [3.5, 0], [3.5, -3.5], [7.9, -3.5]];
        const [one, two, three, four] = spots;
        const on = ([x, y], dx, dy, dz = 0) => [x + dx, y + dy, dz];
        // The first three stand behind the road, so nothing hides it, the last one where it ends.
        // beside: the floor under them and under the wall, one with the floor of the road.
        const beside = narrow
          ? [[on(one, -2.2, -2.3), on(two, -0.8, -0.4)], [on(three, -2.1, -2.6), on(three, 2.8, -0.4)], [on(two, -2.2, -0.4), three]]
          : [[[one[0] - 2.1, three[1] - 2.3], on(two, 0, -0.5)], [on(three, 0, -2.6), on(three, 3, 0)]];
        // The wall with a door that is open for you, and the road goes through it.
        const door = { width: 1.3, height: 2.95 };
        const wallX = three[0] + 1.9;
        const doorY = three[1] - door.width / 2;
        const tall = door.height + 0.16;
        const long = narrow ? 1.9 : 2.3; // the blind part of the wall, with the sign
        const page = [Math.max(1.4, iso.onFace(iso.measure(script, { strong: true }) + 22)), 1.2];
        const book = [iso.onFace(iso.measure(answers, { strong: true }) + 18), iso.onFace(iso.lineHeight() * 0.92 + 32)];
        return [
          props.road(iso, spots, { beside, square: 2.6 }),
          spots.map((spot, i) => props.stopNumber(iso, i < 3 ? spot : on(spot, 0.8, 0.8), i + 1)),
          props.notebook(iso, on(one, -0.95, -2.6), { axis: 'x', rows: [answers], size: book }), props.person(iso, on(one, narrow ? -2 : -1.7, narrow ? -0.35 : -0.75), { holds: 'pencil' }),
          props.page(iso, on(two, -0.85, -2.6), { axis: 'x', title: script, lines: 5, size: page }), props.robot(iso, on(two, -1.75, -0.75), { state: 'work', size: 2.5 }),
          props.clipboard(iso, on(three, -1.05, -2.5), { size: [1.5, 1.9], rows: 3 }), props.person(iso, on(three, -1.85, -0.75), { holds: 'lens' }),
          props.door(iso, [wallX, doorY, 0], { ...door, state: 'open' }),
          props.wall(iso, [wallX - 0.05, doorY - 0.14 - long, 0], { length: long, height: tall, thick: 0.3 }),
          props.wall(iso, [wallX - 0.05, doorY + door.width + 0.14, 0], { length: 0.35, height: tall, thick: 0.3 }),
          props.noRobots(iso, [wallX + 0.25, doorY - long, 1.4], { size: 1.45 }),
          props.laptop(iso, on(four, 0, -1.45), { screen: 'logs' }), props.person(iso, on(four, -0.6, 0.4)),
          iso.callout({ to: on(one, narrow ? -2 : -1.7, narrow ? -0.35 : -0.75, 3), text: parts[0], side: 'top' }),
          iso.callout(narrow ? { to: on(two, -1.75, -0.75, 2.6), text: parts[1], side: 'top' } : { to: on(two, 0.5, 0.5), text: parts[1], side: 'bottom' }),
          iso.callout(narrow ? { to: on(three, -0.45, 0.5), text: parts[2], side: 'bottom' } : { to: on(three, -1.85, -0.75, 3), text: parts[2], side: 'top' }),
          iso.callout({ to: on(four, -0.1, 1.3), text: parts[3], side: 'bottom', accent: true })
        ];
      }
    });
  }

  Course.scene.register('journey', draw);
})(globalThis.Course = globalThis.Course || {});
