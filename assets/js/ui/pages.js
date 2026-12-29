// Pages by view name: Course.pages[view](el, ctx). The step page is in lesson.js, «Подготовка» in prepare.js,
// «Итоги курса» in finish.js.
(function (Course) {
  'use strict';

  const { esc, quote, icon, badge, progressBar, confirm } = Course.ui;
  const shell = Course.shell;

  function count(number, forms) {
    return `${number} ${forms[new Intl.PluralRules('ru').select(number)]}`;
  }

  const CHAPTERS = { one: 'глава', few: 'главы', many: 'глав', other: 'главы' };
  const TERMS = { one: 'термин', few: 'термина', many: 'терминов', other: 'термина' };

  // ---------- Home ----------

  // The number stands at the left, how far the chapter is at the right: an icon, its name is for the tooltip and for a screen reader.
  function mapRow(row) {
    const inner = `${badge({ number: row.number, status: 'new' })}
      <span class="map__text"><span class="map__title">${esc(row.title)}</span><span class="map__question">${esc(row.question)}</span></span>
      <span class="map__status map__status--${row.status}" role="img" aria-label="${row.label}" title="${row.label}">${icon(row.status)}</span>`;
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
    const isEnd = Course.progress.status(state, Course.outline.at(-1).id) === 'done';

    el.innerHTML = `<div class="home">
      <section class="home__intro card" aria-labelledby="case-title">
        <h1 class="title title--hero" id="case-title">Как проверить работу ИИ-агента</h1>
        <p class="lead">На вымышленных логах вы научитесь находить ошибки в его работе и обоснованно решать, принять её или вернуть. Уметь программировать для этого не нужно.</p>
        ${action
          ? `<a class="button button--primary button--large" href="${action.href}"><span>${esc(action.label)}${action.title ? ` <span class="keep">${esc(action.title)}</span>` : ''}</span></a>`
          : '<p class="callout">Следующие главы готовятся.</p>'}
        <p><button class="link" type="button" data-open-tour>Как пользоваться сайтом</button></p>
        <div class="home__progress">
          <p class="split"><span>${sum.done} из ${sum.total} глав</span><span>${sum.percent} %</span></p>
          ${progressBar(sum)}
          ${ctx.store.damaged ? '<p class="callout">Прежний прогресс повреждён, сайт не смог его прочитать. Если вы сохраняли прогресс в файл, загрузите этот файл.</p>' : ''}
          ${skipped.length ? `<p class="muted">${skipped.length === 1 ? 'Пропущена глава' : 'Пропущены главы'}: ${skipped.join(', ')}</p>` : ''}
          ${isEnd && sum.done < sum.total ? '<p><a href="#/finish">Итоги курса</a></p>' : ''}
        </div>
      </section>
      <section class="home__map card" aria-labelledby="map-title">
        <h2 class="title" id="map-title">Главы</h2>
        <ol class="map">${rows.map(mapRow).join('')}</ol>
        <p class="muted home__prepare">Для главы\u00a0${Course.chapterNumber('ch11')} понадобятся Git, Python и агент. Разрешение на установку лучше получить заранее. <a href="#/prepare">Как подготовиться</a></p>
      </section>
      <section class="home__data card" aria-labelledby="data-title">
        <h2 class="title" id="data-title">Ваш прогресс</h2>
        <p class="muted">Прогресс хранится только в этом браузере. Перенести его на другой компьютер можно через файл.</p>
        <div class="actions actions--grid">
          <button class="button" type="button" data-save>Сохранить прогресс в файл</button>
          <button class="button" type="button" data-load>Загрузить файл</button>
          <button class="button" type="button" data-once data-reset>Начать заново</button>
          <input type="file" accept=".json,application/json" data-file hidden>
        </div>
        <p class="message" tabindex="-1" data-message></p>
      </section>
    </div>`;

    el.querySelector('[data-save]').addEventListener('click', () => {
      saveFile(ctx.store.export());
      showMessage(el, 'ok', 'Браузер скачивает файл с прогрессом. Обычно он попадает в папку «Загрузки».');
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
      showMessage(el, 'ok', `Прогресс загружен. Пройдено: ${count(shell.courseSummary(ctx.store.get()).done, CHAPTERS)}.`);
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
      text: 'Отметки о пройденных главах и черновики ответов будут удалены из этого браузера. Если они ещё понадобятся, сначала сохраните прогресс в файл.',
      action: 'Начать заново'
    }, () => {
      const { theme, agent, os, prepared } = ctx.store.get();
      ctx.store.reset();
      ctx.store.update(state => { Object.assign(state, { theme, agent, os, prepared }); }); // settings are not progress
      ctx.refresh();
      showMessage(el, 'ok', 'Прогресс удалён. Можно начинать с первой главы.');
    });
  }

  // ---------- Glossary ----------

  function termHtml(term, { chapters, route }) {
    const { label, href } = Course.terms.explainedIn(term, chapters);
    const isAsked = term.id === route.id;
    return `<li class="entry"${isAsked ? ' aria-current="true" tabindex="-1" data-focus' : ''}>
      <h3 class="title title--small">${esc(Course.terms.capital(term.ru))}${Course.terms.hasTwoNames(term) ? ` <span class="entry__english" lang="en">${esc(term.en)}</span>` : ''}</h3>
      <p>${term.text}</p>
      <p class="muted">Пример. ${term.example}</p>${term.json ? Course.lesson.jsonHtml(term.json) : ''}
      <p class="muted">${href ? `<a href="${href}">${esc(label)}</a>` : `${esc(label)}, готовится`}</p>
    </li>`;
  }

  function noTermsHtml(query) {
    return `<div class="empty">
      <svg class="art empty__art" viewBox="0 0 132 114" aria-hidden="true">${Course.sheep(64, 104, { size: 116 })}</svg>
      <p class="title">Такого термина в словаре нет</p>
      <p class="empty__text">Запрос: ${esc(quote(query))}. Попробуйте другое слово, <span class="keep">по-русски</span> или <span class="keep">по-английски.</span></p>
      <button class="button" type="button" data-all>Показать все термины</button>
    </div>`;
  }

  // An address with a term (#/glossary/diff) opens the page at this term.
  // The filter is kept in the entry of the browser history, so Back returns to the same list.
  function glossary(el, ctx) {
    const { id } = ctx.route;
    const isUnknown = id && !Course.glossary.some(term => term.id === id);
    el.innerHTML = `<section class="page card glossary">
      <h1 class="title title--page">Словарь</h1>
      <p>У каждого термина есть короткое объяснение, пример и ссылка на главу.</p>
      ${isUnknown ? '<p class="callout">Термин по этой ссылке не нашёлся. Поищите его по названию.</p>' : ''}
      <div class="search">${icon('search')}<input class="field" type="search" maxlength="60" autocomplete="off" spellcheck="false" aria-label="Найти в словаре" placeholder="Найти в словаре" data-filter></div>
      <p class="muted" role="status" data-count></p>
      <div class="glossary__list" data-list></div>
    </section>`;

    const filter = el.querySelector('[data-filter]');
    const list = el.querySelector('[data-list]');
    function draw() {
      const terms = Course.terms.find(filter.value);
      el.querySelector('[data-count]').textContent = terms.length ? count(terms.length, TERMS) : 'Ничего не нашлось';
      list.innerHTML = terms.length ? Course.terms.groups(terms).map(({ letter, terms: group }) => `<section class="glossary__group">
        <h2 class="glossary__letter">${letter}</h2><ul class="glossary__terms">${group.map(term => termHtml(term, ctx)).join('')}</ul></section>`).join('')
        : noTermsHtml(filter.value.trim());
    }
    // The browser reports a change also when Back has already left this address, and then the entry is not ours any more.
    const { hash } = window.location;
    const remember = () => { if (window.location.hash === hash) window.history.replaceState({ filter: filter.value }, ''); };
    const saved = (window.history.state && window.history.state.filter) || '';
    const hidesAsked = id && !isUnknown && !Course.terms.find(saved).some(term => term.id === id);
    filter.value = hidesAsked ? '' : saved;
    if (hidesAsked) remember();
    filter.addEventListener('input', draw);
    filter.addEventListener('change', remember); // before any click on the page, and once for a word
    list.addEventListener('click', event => {
      if (!event.target.closest('[data-all]')) return;
      filter.value = '';
      remember();
      draw();
      filter.focus();
    });
    draw();

    showAsked(list);
  }

  // Moves to the entry of the address, after the rest of the navigation: app.js moves to the top of a new page.
  function showAsked(el) {
    const asked = el.querySelector('[data-focus]');
    if (asked) queueMicrotask(() => {
      asked.focus({ preventScroll: true });
      asked.scrollIntoView({ block: 'start' });
    });
  }

  // ---------- Memos ----------

  // A chapter as a link, or as words while it has no content.
  function chapterHtml(id, chapters) {
    const { number, title } = Course.outline.find(item => item.id === id);
    const name = `Глава\u00a0${number}, ${esc(quote(title))}`;
    return chapters.some(chapter => chapter.id === id) ? `<a href="${Course.router.href({ view: 'step', chapter: number, step: 1 })}">${name}</a>` : name;
  }

  function memoListHtml(isUnknown) {
    return `<section class="page card">
      <h1 class="title title--page">Памятки</h1>
      <p>Короткие правила из глав курса. Каждая памятка помещается на один лист A4, её можно распечатать.</p>
      ${isUnknown ? '<p class="callout">Такой памятки нет. Выберите нужную в списке.</p>' : ''}
      <ul>${Course.memos.map(({ id, title, about }) => `<li class="entry">
        <h2 class="title title--small"><a href="${Course.router.href({ view: 'memos', id })}">${esc(title)}</a></h2>
        <p class="muted">${esc(about)}</p></li>`).join('')}</ul>
    </section>`;
  }

  function memos(el, ctx) {
    const { id } = ctx.route;
    const memo = Course.memos.find(item => item.id === id);
    if (!memo) {
      el.innerHTML = memoListHtml(Boolean(id));
      return;
    }
    el.innerHTML = `<article class="page card memo">
      <p class="memo__back"><a href="${Course.router.href({ view: 'memos' })}">Все памятки</a></p>
      <h1 class="title title--page">${esc(memo.title)}</h1>
      <div class="actions memo__actions">
        ${memo.copy ? '<button class="button button--primary" type="button" data-copy>Скопировать шаблон</button>' : ''}
        <button class="button" type="button" data-print>Распечатать</button>
      </div>
      <p class="message" role="status" data-message></p>
      ${memo.html}
      <p class="muted memo__foot">Подробнее в курсе «Агент сказал „Готово“». ${memo.chapters.map(chapter => chapterHtml(chapter, ctx.chapters)).join('. ')}.</p>
    </article>`;

    el.querySelector('[data-print]').addEventListener('click', () => window.print());
    if (memo.requests) mountRequests(el.firstElementChild, memo.requests);
    const button = el.querySelector('[data-copy]');
    if (button) button.addEventListener('click', async () => {
      const message = el.querySelector('[data-message]');
      message.textContent = ''; // the same words again are read again
      const isCopied = await Course.copy.write(memo.copy);
      if (!isCopied) window.getSelection().selectAllChildren(el.querySelector('[data-template]')); // then Ctrl+C is enough
      message.className = `message message--${isCopied ? 'ok' : 'bad'}`;
      message.textContent = isCopied ? 'Шаблон скопирован. Вставьте его в поле запроса или в документ.' : 'Браузер запретил копирование. Текст выделен: нажмите Ctrl+C, в macOS — Cmd+C.';
    });
  }

  // Several requests in one memo: every button copies the text above it and answers under itself.
  function mountRequests(el, requests) {
    el.addEventListener('click', async ({ target }) => {
      const button = target.closest('[data-copy-request]');
      if (!button) return;
      const box = button.closest('[data-request]');
      for (const other of el.querySelectorAll('[data-request-message]')) other.textContent = ''; // one answer at a time
      const isCopied = await Course.copy.write(requests[box.dataset.request].text);
      if (!isCopied) window.getSelection().selectAllChildren(box.querySelector('[data-request-text]')); // then Ctrl+C is enough
      const message = box.querySelector('[data-request-message]');
      message.className = `message message--${isCopied ? 'ok' : 'bad'}`;
      message.textContent = isCopied ? 'Запрос скопирован. Вставьте его в поле запроса и замените текст в квадратных скобках.' : 'Браузер запретил копирование. Текст выделен: нажмите Ctrl+C, в macOS — Cmd+C.';
    });
  }

  // ---------- Links ----------

  const LANGUAGES = { ru: 'На русском', en: 'На английском' };

  // An address with a link (#/links/pro-git) opens the page at this entry, the search leads here.
  function links(el, ctx) {
    const { id } = ctx.route;
    const isUnknown = id && !Course.links.some(link => link.id === id);
    const entry = link => {
      const isAsked = link.id === id;
      return `<li class="entry"${isAsked ? ' aria-current="true" tabindex="-1" data-focus' : ''}>
        <h3 class="title title--small"><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer"${link.lang === 'en' ? ' lang="en"' : ''}>${esc(link.title)}</a></h3>
        <p class="tag">${LANGUAGES[link.lang]}, уровень ${esc(link.level)}</p>
        <p>${link.why}</p></li>`;
    };
    const group = (title, chapter) => {
      const own = Course.links.filter(link => link.chapter === chapter);
      return own.length ? `<section class="links__group"><h2 class="title">${title}</h2><ul>${own.map(entry).join('')}</ul></section>` : '';
    };
    el.innerHTML = `<section class="page card">
      <h1 class="title title--page">Ссылки</h1>
      <p>Что почитать дальше и зачем. Страницы откроются в новой вкладке.</p>
      ${isUnknown ? '<p class="callout">Такой ссылки в списке нет. Посмотрите остальные.</p>' : ''}
      <p class="muted">Это сторонние сайты: страницу могут изменить или удалить. Последний раз мы проверяли адреса ${esc(Course.linksCheckedOn)}.</p>
      ${Course.outline.map(({ id: chapter, number, title }) => group(`Глава ${number}. ${esc(title)}`, chapter)).join('')}
      ${group('Общие материалы', 'general')}
    </section>`;
    showAsked(el);
  }

  Course.pages = {
    home,
    glossary,
    memos,
    links
  };
})(globalThis.Course = globalThis.Course || {});
