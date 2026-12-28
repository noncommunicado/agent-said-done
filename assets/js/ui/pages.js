// Pages by view name: Course.pages[view](el, ctx). Later tasks replace the placeholders.
(function (Course) {
  'use strict';

  const { esc, badge, progressBar, confirm } = Course.ui;
  const shell = Course.shell;

  function count(number, forms) {
    return `${number} ${forms[new Intl.PluralRules('ru').select(number)]}`;
  }

  const CHAPTERS = { one: 'глава', few: 'главы', many: 'глав', other: 'главы' };

  // ---------- Home ----------

  function mapRow(row) {
    const inner = `${badge(row)}
      <span class="map__text"><span class="map__title">${esc(row.title)}</span><span class="map__question">${esc(row.question)}</span></span>
      <span class="map__status map__status--${row.status}">${row.label}</span>`;
    return `<li class="map__row">${row.href
      ? `<a class="map__item" href="${row.href}">${inner}</a>`
      : `<div class="map__item">${inner}</div>`}</li>`;
  }

  function home(el, ctx) {
    const state = ctx.store.get();
    const rows = shell.rows(state, ctx.chapters);
    const sum = shell.courseSummary(state);
    const action = shell.primaryAction(state, ctx.chapters);
    const skipped = rows.filter(row => row.status === 'skipped').map(row => row.number);

    el.innerHTML = `<div class="home">
      <section class="home__intro card" aria-labelledby="case-title">
        <h1 class="title title--hero" id="case-title">Дело № 1: NetPult</h1>
        <p class="lead">Вы научитесь проверять работу <span class="keep">ИИ-агента</span> на вымышленных логах и обоснованно решать, принять её или вернуть. Уметь программировать для этого не нужно.</p>
        ${action
          ? `<a class="button button--primary button--large" href="${action.href}"><span>${esc(action.label)}${action.title ? ` <span class="keep">${esc(action.title)}</span>` : ''}</span></a>`
          : '<p class="callout">Следующие главы готовятся.</p>'}
        <div class="home__progress">
          <p class="split"><span>${sum.done} из ${sum.total} глав</span><span>${sum.percent} %</span></p>
          ${progressBar(sum)}
          ${skipped.length ? `<p class="muted">${skipped.length === 1 ? 'Пропущена глава' : 'Пропущены главы'}: ${skipped.join(', ')}</p>` : ''}
        </div>
      </section>
      <section class="home__map card" aria-labelledby="map-title">
        <h2 class="title" id="map-title">Главы</h2>
        <ol class="map">${rows.map(mapRow).join('')}</ol>
      </section>
      <section class="home__data card" aria-labelledby="data-title">
        <h2 class="title" id="data-title">Ваш прогресс</h2>
        <p class="muted">Он хранится только в этом браузере. Файл поможет перенести его на другой компьютер.</p>
        <div class="actions actions--grid">
          <button class="button" type="button" data-save>Сохранить прогресс в файл</button>
          <button class="button" type="button" data-load>Загрузить</button>
          <button class="button" type="button" data-reset>Начать заново</button>
          <input type="file" accept=".json,application/json" data-file hidden>
        </div>
        <p class="message" tabindex="-1" data-message></p>
      </section>
    </div>`;

    el.querySelector('[data-save]').addEventListener('click', () => {
      saveFile(ctx.store.export());
      showMessage(el, 'ok', 'Файл с прогрессом передан браузеру. Обычно он попадает в папку «Загрузки».');
    });
    const file = el.querySelector('[data-file]');
    el.querySelector('[data-load]').addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      if (file.files[0]) loadFile(el, ctx, file.files[0]);
      file.value = ''; // the same file can be chosen again
    });
    el.querySelector('[data-reset]').addEventListener('click', () => reset(el, ctx));
  }

  // Focus moves to the message, so a screen reader reads it even after the page is redrawn.
  function showMessage(el, kind, text) {
    const message = el.querySelector('[data-message]');
    message.className = `message message--${kind}`;
    message.textContent = text;
    message.focus();
  }

  function saveFile(text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `agent-said-done-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadFile(el, ctx, file) {
    let text;
    try {
      text = await file.text();
    } catch (error) {
      showMessage(el, 'bad', 'Не удалось прочитать файл. Текущий прогресс не изменён.');
      return;
    }
    // Try the file on a store without storage first: a wrong file must not reach the question below.
    const trial = Course.createStore(undefined);
    const result = trial.import(text);
    if (!result.ok) {
      showMessage(el, 'bad', result.error);
      return;
    }

    const apply = () => {
      ctx.store.import(text);
      ctx.refresh();
      showMessage(el, 'ok', `Прогресс загружен. Выполнено: ${count(shell.courseSummary(ctx.store.get()).done, CHAPTERS)}.`);
    };
    if (!Object.keys(ctx.store.get().chapters).length) {
      apply();
      return;
    }
    confirm({
      title: 'Заменить текущий прогресс?',
      text: `В файле: ${count(shell.courseSummary(trial.get()).done, CHAPTERS)}. Сейчас: ${count(shell.courseSummary(ctx.store.get()).done, CHAPTERS)}. Прогресс из браузера будет удалён.`,
      action: 'Заменить'
    }, apply);
  }

  function reset(el, ctx) {
    confirm({
      title: 'Начать курс заново?',
      text: 'Отметки о главах и черновики ответов будут удалены из этого браузера. Если они ещё понадобятся, сначала сохраните прогресс в файл.',
      action: 'Начать заново'
    }, () => {
      const { theme, agent } = ctx.store.get();
      ctx.store.reset();
      ctx.store.update(state => { Object.assign(state, { theme, agent }); }); // settings are not progress
      ctx.refresh();
      showMessage(el, 'ok', 'Прогресс удалён. Можно начинать с первой главы.');
    });
  }

  // ---------- Placeholders ----------

  function placeholder(title, text) {
    return function (el) {
      el.innerHTML = `<section class="page card">
        <h1 class="title title--page">${title}</h1>
        <p>${text}</p>
        <p class="muted">Раздел готовится.</p>
        <div class="actions"><a class="button" href="#/">К карте глав</a></div>
      </section>`;
    };
  }

  function step(el, ctx) {
    const chapter = ctx.chapters.find(item => item.number === ctx.route.chapter);
    const slots = shell.lesson(el, ctx);
    slots.stage.innerHTML = '<p class="muted">Схема готовится.</p>';
    slots.step.innerHTML = `<h2 class="title" tabindex="-1" data-focus>${esc(chapter.steps[ctx.route.step - 1].title)}</h2><p>Текст шага готовится.</p>`;
  }

  Course.pages = {
    home,
    step,
    glossary: placeholder('Словарь', 'Здесь будут термины курса: короткое объяснение и пример к каждому.'),
    memos: placeholder('Памятки', 'Здесь будут памятки, которые можно распечатать и держать под рукой.'),
    links: placeholder('Ссылки', 'Здесь будет список того, что почитать дальше, с пояснением, зачем открывать каждую ссылку.'),
    prepare: placeholder('Подготовка к итоговому делу', 'Здесь будет сказано, что понадобится для главы 11 и как это проверить.'),
    finish: placeholder('Итоги курса', 'Здесь будет то, что вы научились делать, и что попробовать дальше.')
  };
})(globalThis.Course = globalThis.Course || {});
