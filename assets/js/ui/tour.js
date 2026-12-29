// A short guide to the site: it opens by itself at the first visit, later from the home page and from the menu.
// Every card has a small map of the page (or the real switch of the agent), a title and a few words.
(function (Course) {
  'use strict';

  const { esc, showEdges } = Course.ui;

  // ---------- Maps of the page: 320 × 150 units, colours in components.css ----------

  const box = (x, y, width, height, look = '') => `<rect class="tour__box${look ? ` tour__box--${look}` : ''}" x="${x}" y="${y}" width="${width}" height="${height}" rx="5"/>`;
  const line = (x, y, width, look = '') => `<path class="tour__line${look ? ` tour__line--${look}` : ''}" d="M${x} ${y}h${width}"/>`;
  const sign = (x, y, name, look = '') => `<g class="tour__sign${look ? ` tour__sign--${look}` : ''}" transform="translate(${x} ${y}) scale(0.7)">${Course.ui.drawings[name]}</g>`;
  const number = (x, y, text) => `<circle class="tour__dot" cx="${x}" cy="${y}" r="12"/><text class="tour__number" x="${x}" y="${y}" dy="0.35em">${text}</text>`;
  const map = (label, content) => `<svg class="tour__map" viewBox="0 0 320 150" role="img" aria-label="${esc(label)}">${box(1, 1, 318, 148, 'page')}${content}</svg>`;

  const chaptersMap = () => map('Главная страница: слева кнопка «Начать», справа список глав со значками', [
    box(12, 12, 108, 126), line(24, 32, 70, 'strong'), line(24, 46, 84), line(24, 57, 60), box(24, 74, 84, 20, 'accent'), line(24, 112, 84), line(24, 112, 30, 'accent'),
    box(130, 12, 178, 126, 'on'),
    ...['done', 'done', 'started', 'new', 'new'].flatMap((name, i) => [line(144, 32 + i * 22, [90, 74, 104, 82, 96][i], 'strong'), sign(282, 23.6 + i * 22, name, name)])
  ].join(''));

  const stepMap = () => map('Страница шага: слева схема, справа пояснение, под ними шаги и кнопка «Далее»', [
    box(12, 12, 176, 96, 'on'), box(34, 38, 50, 30, 'paper'), box(116, 38, 50, 30, 'accent'), '<path class="tour__line" d="M88 53h22m-5 -5l5 5l-5 5"/>',
    box(198, 12, 110, 96), line(210, 30, 56, 'strong'), line(210, 46, 84), line(210, 58, 76), line(210, 70, 84), line(210, 82, 50),
    ...[0, 1, 2, 3, 4].map(i => `<circle class="tour__step${i === 1 ? ' tour__step--now' : ''}" cx="${36 + i * 32}" cy="127" r="6"/>`),
    box(198, 114, 34, 26), box(238, 114, 70, 26, 'accent'),
    number(174, 26, 1), number(294, 26, 2), number(288, 127, 3)
  ].join(''));

  const taskMap = () => map('Задание: варианты ответа, один отмечен, под ними кнопка «Проверить»', [
    box(12, 12, 296, 126, 'on'), line(28, 32, 90, 'strong'),
    ...[0, 1, 2].flatMap(i => [box(28, 44 + i * 21, 264, 16), `<rect class="tour__check${i === 1 ? ' tour__check--on' : ''}" x="34" y="${48 + i * 21}" width="8" height="8" rx="2"/>`, line(52, 52 + i * 21, [150, 190, 120][i])]),
    box(216, 112, 76, 18, 'accent'), sign(28, 112, 'done', 'done'), line(52, 121, 90)
  ].join(''));

  // ---------- The cards ----------

  const CARDS = [
    {
      title: 'Как пользоваться сайтом',
      picture: chaptersMap,
      text: () => `<p>В курсе ${Course.outline.length} глав. Идите по порядку: каждая следующая опирается на предыдущие.</p>
        <p>Значок справа от главы показывает, как далеко вы продвинулись: пустой круг, половина или <strong>галочка</strong>, когда глава пройдена.</p>`
    },
    {
      title: 'Глава состоит из шагов',
      picture: stepMap,
      text: () => `<ol class="tour__list"><li><strong>Схема.</strong> На некоторых схемах есть кнопки, их можно нажимать.</li>
        <li><strong>Пояснение.</strong> Нажмите на слово с пунктиром, и появится определение.</li>
        <li><strong>«Назад» и «Далее»</strong> листают шаги. То же делают стрелки на клавиатуре.</li></ol>`
    },
    {
      title: 'В каждой главе есть задание',
      picture: taskMap,
      text: () => `<p>Ищите его на шаге «Проверьте себя». Решили задание — <strong>глава пройдена</strong>.</p>
        <p>Ошибаться можно. Сайт объяснит, что не так, и предложит попробовать ещё раз.</p>`
    },
    {
      title: 'Каким агентом вы пользуетесь?',
      picture: () => `<div class="tour__agent">${Course.agentSwitch.html('agent-tour')}
        <div class="tour__sample"><p class="tag">Например: где посмотреть, что изменил агент</p><p>${Course.agentSwitch.sample('diff')}</p></div></div>`,
      text: () => `<p>У Codex и Claude Code кнопки и настройки называются по-разному. Сайт покажет подсказки для того агента, которого вы выбрали.</p>
        <p>Ещё не решили? Оставьте как есть: выбор можно сменить <strong>в любой момент</strong>.</p>`
    },
    {
      title: 'Что пригодится по пути',
      picture: () => `<dl class="tour__kit">${[
        ['Памятки', 'готовые команды и запросы для агента'], ['Словарь', 'все термины курса с примерами'],
        ['Поиск', 'клавиша <kbd>/</kbd> или поле вверху'], ['Прогресс', 'хранится только в этом браузере, его можно сохранить в файл']
      ].map(([name, about]) => `<div><dt>${name}</dt><dd>${about}</dd></div>`).join('')}</dl>`,
      text: () => '<p>Захотите посмотреть это ещё раз? Нажмите «Как пользоваться сайтом» на странице «Главы».</p>'
    }
  ];

  function cardHtml(index) {
    const { title, picture, text } = CARDS[index];
    const isLast = index === CARDS.length - 1;
    return `<div class="tour__picture">${picture()}</div>
      <div class="tour__words"><p class="tag">${index + 1} из ${CARDS.length}</p>
        <h2 class="title" id="tour-title" tabindex="-1">${title}</h2>${text()}</div>
      <div class="tour__foot">
        ${isLast ? '<span></span>' : '<button class="button button--quiet" type="button" data-tour="close">Пропустить</button>'}
        <div class="actions">${index ? `<button class="button" type="button" data-tour="${index - 1}">Назад</button>` : ''}
          <button class="button button--primary" type="button" data-tour="${isLast ? 'close' : index + 1}">${isLast ? 'Понятно' : 'Далее'}</button></div>
      </div>`;
  }

  // store: remembers that the guide was seen. It is not shown by itself again, whatever closed it.
  function open(store, root = document.body) {
    if (root.querySelector('.tour')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog tour';
    dialog.setAttribute('aria-labelledby', 'tour-title');
    dialog.innerHTML = '<div class="dialog__body"></div>';
    const body = dialog.firstElementChild;
    const show = index => {
      body.innerHTML = cardHtml(index);
      body.scrollTop = 0;
      dialog.querySelector('h2').focus();
    };
    dialog.addEventListener('click', event => {
      const button = event.target.closest('[data-tour]');
      if (button) button.dataset.tour === 'close' ? dialog.close() : show(Number(button.dataset.tour));
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      store.update(state => { state.tour = true; });
    });
    root.append(dialog);
    dialog.showModal();
    show(0);
    showEdges(body); // with large text the card is higher than the window
  }

  // The first visit: nothing is done yet and the guide was not closed before.
  const isFirstVisit = state => !state.tour && !Object.keys(state.chapters).length;

  Course.tour = { open, isFirstVisit, cards: CARDS, cardHtml };
})(globalThis.Course = globalThis.Course || {});
