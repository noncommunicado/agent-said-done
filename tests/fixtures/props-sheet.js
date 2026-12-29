// The sheet of things: Course.propSheet is a list of [name, items(iso, props)], drawn by props.html and checked by tests/props.test.js.
(function (Course) {
  'use strict';

  const MIDDLE = [2, 2, 0]; // of the ground

  Course.propSheet = [
    ['Робот: спокоен', (iso, p) => p.robot(iso, MIDDLE)],
    ['Робот: думает', (iso, p) => p.robot(iso, MIDDLE, { state: 'think' })],
    ['Робот: работает', (iso, p) => p.robot(iso, MIDDLE, { state: 'work' })],
    ['Робот: смотрит', (iso, p) => p.robot(iso, MIDDLE, { state: 'look' })],
    ['Робот: с пропуском, смотрит влево', (iso, p) => p.robot(iso, MIDDLE, { pass: true, holds: 'sheet', facing: 'left' })],
    ['Вы', (iso, p) => p.person(iso, MIDDLE)],
    ['Вы: показываете', (iso, p) => p.person(iso, MIDDLE, { pose: 'show' })],
    ['Вы: пишете', (iso, p) => p.person(iso, MIDDLE, { holds: 'pencil' })],
    ['Коллега: думает', (iso, p) => p.person(iso, MIDDLE, { colleague: true, pose: 'think', facing: 'left' })],
    ['Робот, вы и овца рядом', (iso, p) => [p.robot(iso, [1, 3.2, 0]), p.person(iso, [2.2, 2, 0]), iso.sheep([3.4, 1, 0], { size: 1.8, mark: true })]],
    ['Страница лежит', (iso, p) => p.page(iso, [1.2, 1, 0], { size: [2, 1.6], lines: 6 })],
    ['Страница стоит, записи реальные', (iso, p) => p.page(iso, [2, 1, 0], { axis: 'x', title: 'Скрипт', real: true })],
    ['Робот с вашим пропуском', (iso, p) => p.robot(iso, MIDDLE, { pass: 'accent' })],
    ['Реплики', (iso, p) => [p.person(iso, [0.8, 2.4, 0]), p.bubble(iso, [0.8, 2.4, 2.8], { lines: ['Все', 'на месте?'] }), p.person(iso, [2.8, 0.8, 0], { colleague: true, facing: 'left' }), p.bubble(iso, [2.8, 0.8, 2.8], { lines: ['Да!'], shift: 12 })]],
    ['Мысль словами', (iso, p) => [p.robot(iso, MIDDLE, { state: 'think' }), p.cloud(iso, [2.3, 1.7, 2], { lines: ['Наверное,', '5.10 < 5.2'], mark: 'bad' })]],
    ['Облачко с рисунком', (iso, p) => [p.robot(iso, [2.6, 1.6, 0]), p.cloud(iso, [2.6, 1.6, 2.3], { side: 'left', size: 2.4, draw: pen => p.signs.ok(pen, 0, 0, 14) })]],
    ['Пастух спокоен и встревожен', (iso, p) => [p.shepherd(iso, [1, 3, 0]), p.shepherd(iso, [3, 1, 0], { worried: true })]],
    ['Загон с калиткой', (iso, p) => p.fold(iso, { size: 4, door: [1.2, 2.8] })],
    ['Загон, калитка открыта', (iso, p) => p.fold(iso, { size: 3, door: [0.8, 2], open: true })]
  ];

  if (typeof document === 'undefined') return;

  const modes = location.hash.slice(1).split(',');
  const narrow = modes.includes('narrow');
  if (modes.includes('light')) document.documentElement.dataset.theme = 'light';
  document.querySelector('main').classList.toggle('narrow', narrow);
  document.querySelector('main').innerHTML = Course.propSheet.map(([name, items]) => {
    const iso = Course.scene.kit(narrow);
    const picture = iso.drawing({ title: name, items: () => [iso.box({ size: [4, 4, 0], tone: 'floor' }), items(iso, Course.props)] });
    return `<figure>${picture}<figcaption>${Course.ui.esc(name)}</figcaption></figure>`;
  }).join('');
})(globalThis.Course = globalThis.Course || {});
