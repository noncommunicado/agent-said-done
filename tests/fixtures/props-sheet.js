// The sheet of things: Course.propSheet is a list of [name, items(iso, props)], drawn by props.html and checked by tests/props.test.js.
(function (Course) {
  'use strict';

  const MIDDLE = [2, 2, 0]; // of the ground
  // Three cards one behind another, like on the belt.
  const row = (iso, p, cards) => {
    const size = p.cardSize(iso, cards);
    return cards.map((card, i) => p.card(iso, [0.5 + i * 1.3, 2 - size.width / 2, 0], { ...card, size }));
  };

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

    ['Карточка: версия, успех, сбой', (iso, p) => row(iso, p, [{ version: '5.1' }, { version: '5.1', outcome: 'ok' }, { version: '4.9', outcome: 'failed' }])],
    ['Карточка: нет версии, короткий текст', (iso, p) => row(iso, p, [{ version: null }, { text: '4625' }, { name: '7-Zip', version: '21.0' }])],
    ['Карточка: лишняя, потерянная, проверенная', (iso, p) => row(iso, p, [{ version: '5.10', state: 'struck' }, { version: '5.0.7', state: 'lost' }, { version: '5.1', mark: 'ok' }])],
    ['Карточка: под акцентом и неверная', (iso, p) => row(iso, p, [{ version: '5.2', accent: true }, { version: '5.2', mark: 'bad' }])],
    ['Карточка смотрит влево', (iso, p) => p.card(iso, [1.2, 2, 0], { version: '5.2', axis: 'y' })],
    ['Страница лежит', (iso, p) => p.page(iso, [1.2, 1, 0], { title: 'Файл' })],
    ['Страница стоит, записи реальные', (iso, p) => p.page(iso, [2, 1, 0], { axis: 'x', title: 'Скрипт', real: true })],
    ['Логи: вымышленные и реальные', (iso, p) => [p.stack(iso, [0.4, 2, 0], { size: [1.4, 1.6], title: 'Логи' }), p.stack(iso, [2.2, 0.3, 0], { size: [1.4, 1.6], real: true, height: 0.8 })]],
    ['Папка проекта', (iso, p) => p.folder(iso, [1.6, 1, 0], { label: 'Проект', width: 2.2, height: 1.6 })],
    ['Отчёт на планшете', (iso, p) => p.clipboard(iso, [2, 1, 0], { title: 'Отчёт', lines: 4 })],
    ['Осмотр по списку', (iso, p) => p.clipboard(iso, [2, 0.6, 0], { rows: [{ text: 'Примеры', done: true }, { text: 'Diff', done: true }, { text: 'Поломка', done: false }], mark: 'ok' })],
    ['Блокнот лежит и стоит', (iso, p) => [p.notebook(iso, [0, 2, 0], { rows: ['PC-011', 'PC-017'] }), p.notebook(iso, [3.4, 0, 0], { axis: 'x', title: 'Жду', rows: ['PC-011'] })]],
    ['Запечатанный конверт', (iso, p) => p.envelope(iso, [2, 1, 0], { rows: ['PC-011', 'PC-017'] })],

    ['Ноутбук: код и логи', (iso, p) => [p.laptop(iso, [0.6, 2.2, 0]), p.laptop(iso, [2.4, 0.4, 0], { screen: 'logs' })]],
    ['Ноутбук: папка, выключен, смотрит влево', (iso, p) => [p.laptop(iso, [0.4, 0.4, 0], { axis: 'y', screen: 'folder' }), p.laptop(iso, [2.3, 2.3, 0], { axis: 'y', screen: 'off' })]],
    ['Сервер модели: включён и выключен', (iso, p) => [p.server(iso, [0.4, 2.2, 0]), p.server(iso, [2.2, 0.4, 0], { on: false })]],
    ['Картотека ELK: закрыта', (iso, p) => p.cabinet(iso, [1.2, 1.1, 0])],
    ['Картотека ELK: открыта', (iso, p) => p.cabinet(iso, [1.2, 1.1, 0], { state: 'open', real: false })],
    ['Картотека ELK: ящик выдвинут', (iso, p) => p.cabinet(iso, [1, 1.1, 0], { state: 'drawer', out: 2 })],
    ['Картотека: ящики с подписями, в одном карточки', (iso, p) => p.cabinet(iso, [0.6, 0.6, 0], { state: 'drawer', out: 1, drawers: ['Безопасность', 'Приложения'], contents: [{ text: '4624' }, { text: '4625' }, { text: '4634' }] })],
    ['Картотека: выдвинут нижний, смотрит влево', (iso, p) => p.cabinet(iso, [0.6, 0.6, 0], { axis: 'y', state: 'drawer', out: 2, drawers: ['Безопасность', 'Приложения'], contents: [{ text: '1033' }, { text: '11707' }] })],
    ['Лента и рамка с вопросом', (iso, p) => {
      const card = p.cardSize(iso, [{ version: '5.1' }]);
      const span = card.width + iso.grid(60);
      return [
        p.belt(iso, [0, 1.4, 0], { length: 4, width: 0.8, height: 1.2 }), p.card(iso, [1 + iso.grid(12), 2.05, 1.2], { version: '5.1', axis: 'y' }),
        p.frame(iso, [1, 1.4, 0], { width: 0.8, span, under: 1.75 + card.height, lines: ['Ниже', '5.2?'], accent: true }).items
      ];
    }],
    ['Рамка без акцента', (iso, p) => [p.belt(iso, [0, 1.4, 0], { length: 4, width: 0.8, height: 1.2 }), p.frame(iso, [1.2, 1.4, 0], { width: 0.8, under: 2.4, lines: ['Это', 'NetPult?'] }).items]],
    ['Место, где рамки нет', (iso, p) => [p.belt(iso, [0, 1.4, 0], { length: 4, width: 0.8, height: 1.2 }), p.frame(iso, [1.2, 1.4, 0], { width: 0.8, under: 2.4, lines: ['Успешно?'], off: true }).items]],
    ['Скрипт выключен', (iso, p) => p.machine(iso, [1, 1.2, 0])],
    ['Скрипт работает', (iso, p) => p.machine(iso, [1, 1.2, 0], { on: true })],
    ['Скрипт с кнопкой', (iso, p) => p.machine(iso, [1, 1.2, 0], { button: 'Пуск' })],
    ['Хаб, вилка вынута и вставлена', (iso, p) => {
      const hub = [0.6, 0.6, 0];
      const plugs = [[0, 0.9], [2, 0]].map(([i, away]) => { const at = p.socket(hub, i); return [at[0] + away - (away ? 0 : 0.2), at[1], at[2]]; });
      return [p.hub(iso, hub), plugs.map(at => p.plug(iso, at)), plugs.map(at => { const end = p.plugEnd(at); return iso.cable([end, [end[0] + 0.4, end[1], 0.15], [end[0] + 0.9, end[1] + 0.3, 0]]); })];
    }],

    ['Лоток «Отчёт» с карточкой', (iso, p) => [p.tray(iso, [1, 1, 0], { size: [1.6, 2, 0.5], label: 'Отчёт', labelOn: 'x' }), p.card(iso, [1.7, 1.2, 0.3], { version: '5.1' })]],
    ['Ящик «Не в отчёте»', (iso, p) => [p.tray(iso, [0.3, 0.6, 0], { size: [3.4, 2.4, 0.6], label: 'Не в отчёте', tone: 'paper' }), p.card(iso, [0.9, 0.8, 0.3], { name: '7-Zip', version: '21.0' }), p.card(iso, [2.7, 0.8, 0.3], { version: '6.0' })]],
    ['Табличка', (iso, p) => p.sign(iso, [2, 0.7, 0], { lines: ['Не читай', 'реальные логи'] })],
    ['Стена', (iso, p) => p.wall(iso, [2, 0, 0])],
    ['Дверь: открыта и заперта', (iso, p) => [p.door(iso, [0.6, 2.4, 0], { state: 'open' }), p.door(iso, [2.8, 0.4, 0], { state: 'locked' })]],
    ['Дверь с надписью: закрыта', (iso, p) => p.door(iso, [1.8, 1.2, 0], { label: 'Банк' })],
    ['Шлагбаум: закрыт и открыт', (iso, p) => [p.barrier(iso, [0.4, 1, 0]), p.barrier(iso, [2.6, 1, 0], { up: true })]],
    ['Турникет: закрыт', (iso, p) => p.turnstile(iso, [1.4, 0.8, 0])],
    ['Турникет: открыт, вы с пропуском', (iso, p) => [p.turnstile(iso, [1.8, 0.8, 0], { open: true }), p.person(iso, [0.8, 1.8, 0], { holds: 'pass', pass: false })]],
    ['Стол с ноутбуком', (iso, p) => [p.desk(iso, [0.8, 0.8, 0], { size: [1.6, 2.4] }), p.laptop(iso, [1, 1.2, p.deskTop])]],

    ['Снимок папки', (iso, p) => p.photo(iso, [1, 1.4, 0], { caption: 'работает', id: '4a79' })],
    ['Снимок сломанной папки, под акцентом', (iso, p) => p.photo(iso, [1, 1.4, 0], { caption: 'после агента', id: '0e52', broken: true, accent: true })],
    ['Снимок, на котором назван первый файл', (iso, p) => p.photo(iso, [1, 1.4, 0], { caption: 'до агента', named: { name: '.py', accent: true }, mark: 'ok' })],
    ['Снимка ещё нет', (iso, p) => p.photo(iso, [1, 1.4, 0], { caption: 'новый', empty: true })],
    ['Верёвка со снимками', (iso, p) => p.photoRope(iso, [0, 1.6, 0], { photos: [{ caption: 'работает' }, { caption: 'сломан', broken: true }] }).items],

    ['Папка с тремя файлами, один под акцентом', (iso, p) => p.project(iso, [1.6, 0.6, 0], { files: [{ name: '.py', accent: true }, { name: '.md' }, { name: '.txt' }] })],
    ['Папка с файлами смотрит влево', (iso, p) => p.project(iso, [0.6, 1.6, 0], { axis: 'y', files: [{ name: '.py' }, { name: '.md' }, { name: '.txt' }] })],
    ['Большой снимок папки', (iso, p) => p.print(iso, [1.8, 0.6, 0], { files: [{ name: '.py' }, { name: '.md' }, { name: '.txt' }] })],
    ['Фотоаппарат сзади', (iso, p) => p.camera(iso, [1.6, 1, 0], { size: 1.5, height: 0.9 })],
    ['Стопки монет: 5 и 10', (iso, p) => [p.coins(iso, [0.6, 2, 0]), p.coins(iso, [2, 0.6, 0], { count: 10, accent: true })]],
    ['Реплики', (iso, p) => [p.person(iso, [0.8, 2.4, 0]), p.bubble(iso, [0.8, 2.4, 2.8], { lines: ['Все', 'на месте?'] }), p.person(iso, [2.8, 0.8, 0], { colleague: true, facing: 'left' }), p.bubble(iso, [2.8, 0.8, 2.8], { lines: ['Да!'], shift: 12 })]],
    ['Мысль словами', (iso, p) => [p.robot(iso, MIDDLE, { state: 'think' }), p.cloud(iso, [2.3, 1.7, 2], { lines: ['Наверное,', '5.10 < 5.2'], mark: 'bad' })]],
    ['Имя под предметом', (iso, p) => [p.robot(iso, MIDDLE), p.nameplate(iso, [2.5, 2.5, 0], { text: 'Читает' })]],
    ['Корзина: смятые листы, выброшенный файл', (iso, p) => [p.bin(iso, [1, 2.8, 0], { beside: true }), p.bin(iso, [2.8, 1, 0], { sheet: true })]],
    ['Пастух спокоен и встревожен', (iso, p) => [p.shepherd(iso, [1, 3, 0]), p.shepherd(iso, [3, 1, 0], { worried: true })]],
    ['Загон с калиткой', (iso, p) => p.fold(iso, { size: 4, door: [1.2, 2.8] })],
    ['Загон, калитка открыта', (iso, p) => p.fold(iso, { size: 3, door: [0.8, 2], open: true })],
    ['Облачко с рисунком', (iso, p) => [p.robot(iso, [2.6, 1.6, 0]), p.cloud(iso, [2.6, 1.6, 2.3], { side: 'left', size: 2.4, draw: pen => p.signs.ok(pen, 0, 0, 14) })]],
    ['Неудачная правка и черновики', (iso, p) => [p.page(iso, [1, 0.8, 0], { title: 'Правка', size: [2.2, 1.8], struck: true }), p.crumple(iso, [1, 3.2, 0]), p.crumple(iso, [1.8, 3.4, 0], { side: -1 })]],
    ['Доска со списком проверок', (iso, p) => p.board(iso, [1, 0.6, 0], { title: 'Проверки', rows: [{ text: 'Первая', done: true }, { text: 'Вторая' }], foot: { text: 'Принято', lost: true } })],
    ['Вы отмечаете пункт, штамп ждёт', (iso, p) => [p.person(iso, [2.4, 1, 0], { pose: 'write', facing: 'left' }), p.stamp(iso, [1.6, 2.8, 0])]],
    ['Сайт на мониторе', (iso, p) => p.monitor(iso, [1.6, 1, 0], { title: 'Сайт', width: 2 })],
    ['Программа, в которой работает агент', (iso, p) => [p.program(iso, [0.4, 0.3, 0]), p.robot(iso, [1.7, 2, 0.2])]],
    ['MCP-сервер: ящик с инструментами', (iso, p) => [p.toolBox(iso, [0.2, 2.2, 0], { tool: 'page' }), p.toolBox(iso, [2, 0.6, 0], { accent: true })]],
    ['Пропуск', (iso, p) => p.pass(iso, [2, 1.6, 0], { size: 1.6 })],
    ['Выключатель: нет и да', (iso, p) => [p.toggle(iso, [1, 2.2, 0]), p.toggle(iso, [2.2, 1, 0], { on: true })]],
    ['Дорога с остановками', (iso, p) => [p.road(iso, [[0, 0.6], [3.6, 0.6], [3.6, 4]]), p.stopNumber(iso, [0, 0.6], 1), p.stopNumber(iso, [3.6, 0.6], 2)]],
    ['Робот с вашим пропуском', (iso, p) => p.robot(iso, MIDDLE, { pass: 'accent' })],
    ['Роботу нельзя', (iso, p) => [p.wall(iso, [1.6, 0.6, 0], { length: 2.4, height: 2.4 }), p.noRobots(iso, [1.95, 1.05, 0.6], { size: 1.5 })]],
    ['Проверено по списку', (iso, p) => p.clipboard(iso, [2, 1.2, 0], { size: [1.5, 1.9], rows: 3 })],
    ['Узкая картотека ELK: закрыта и открыта', (iso, p) => [p.smallCabinet(iso, [0.3, 2, 0]), p.smallCabinet(iso, [2, 0, 0], { open: true })]],
    ['Что вернул инструмент: код, страница сайта, реальные записи', (iso, p) => ['code', 'site', 'real'].map((kind, i) => p.arrived(iso, [2, 2.8 - i * 1.2, 0], { kind }))],

    ['Сервер компании', (iso, p) => p.tower(iso, [1.2, 1.4, 0], { label: 'SRV-02' })],
    ['Сервер компании и сервер модели', (iso, p) => [p.tower(iso, [0.4, 2.4, 0], { axis: 'y' }), p.server(iso, [2.2, 0.4, 0])]],
    ['Журнал машины', (iso, p) => p.journal(iso, [1.4, 0.4, 0], { sheets: ['Неудачный вход', 'Неудачный вход', 'Вход'].map(text => ({ text })) })],
    ['Журнал с подписью: записи стёрты', (iso, p) => p.journal(iso, [1.4, 0.4, 0], { title: ['Журнал', 'безопасности'], sheets: [{ gone: true }, { gone: true }, { gone: true }, { text: 'Журнал очищен' }] })],
    ['Журнал смотрит влево', (iso, p) => p.journal(iso, [0.4, 1.4, 0], { axis: 'y', sheets: [{ gone: true }, { text: 'Вход', accent: true }] })],
    ['Сборщик логов', (iso, p) => p.collector(iso, [1.2, 1.2, 0])],
    ['Картотека: записи стоят тесно', (iso, p) => p.archive(iso, [0, 0.4, 0], { records: ['Неудачный вход', 'Неудачный вход', 'Вход', 'Журнал очищен'].map(text => ({ text })) })],
    ['Картотека: ящик под акцентом, место для новой записи', (iso, p) => p.archive(iso, [0, 0.4, 0], { records: ['Неудачный вход', 'Вход'].map(text => ({ text })), room: 3, out: 2, accent: true })],
    ['Экран поиска', (iso, p) => p.searchScreen(iso, [1.6, 0.6, 0])],
    ['Экран поиска крупнее, смотрит влево', (iso, p) => p.searchScreen(iso, [0.6, 1.6, 0], { axis: 'y', width: 2.8 })],
    ['Одна запись с полями', (iso, p) => p.record(iso, [1.8, 0.4, 0], { rows: ['03.03 02:41', 'SRV-02', { text: '4624', accent: true }, 'farm-admin'] })]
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
