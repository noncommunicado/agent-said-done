// The frame around every page: header, course tree, drawer, warnings, and the three-zone lesson layout.
(function (Course) {
  'use strict';

  const href = route => Course.router.href(route);

  // ---------- Small building blocks shared by all pages ----------

  const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(text) {
    return String(text).replace(/[&<>"']/g, char => ENTITIES[char]);
  }

  // A title inside «…» takes „…“ for its own quotes.
  function quote(title) {
    return `«${title.replace(/«/g, '„').replace(/»/g, '“')}»`;
  }

  const ICONS = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m6 12.5 4 4 8-9"/>',
    back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
    next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
    agent: '<path d="m6 7 5 5-5 5m7.5 0H19"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11.5v4.5M12 8v.01"/>',
    cross: '<path d="m7 7 10 10M17 7 7 17"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
    // How far a chapter is: one circle that fills up, and two arrows for a chapter that was passed by.
    done: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 3 3 5-6"/>',
    started: '<circle cx="12" cy="12" r="8.5"/><path class="icon__fill" d="M12 3.5a8.5 8.5 0 0 1 0 17Z"/>',
    skipped: '<path d="m6 7 5 5-5 5m6.5-10 5 5-5 5"/>',
    new: '<circle cx="12" cy="12" r="8.5"/>',
    soon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    // A speech bubble with a tick. The same drawing as assets/img/favicon.svg, on a square of 24.
    logo: '<path class="brand__bubble" d="M5 2.5h14a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-6.5L7 22.5V18H5a3 3 0 0 1-3-3V5.5a3 3 0 0 1 3-3Z"/><path class="brand__check" d="m7.5 10.5 3.25 3.25L16.5 7"/>'
  };

  function icon(name) {
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
  }

  const BLOCKS = /<(p|pre|ul|ol|dl|div|table|section|article|aside|figure|blockquote|details|h[1-6]|hr)\b/i;

  // A text without blocks is one paragraph.
  const paragraphs = html => (BLOCKS.test(html) ? html : `<p>${html}</p>`);

  const CONTROLS = ['button', 'input', 'select', 'textarea'].map(name => `${name}:not(:disabled)`).join() + ', a[href], [tabindex]';
  const keyOf = el => el.dataset.key || el.dataset.term || el.id || (el.name && `${el.name} ${el.matches('[type=radio], [type=checkbox]') ? el.value : ''}`);

  // Terms of the glossary are written without an address: <a data-term="diff">. Their explanations are in ui/terms.js.
  function linkTerms(root) {
    for (const term of root.querySelectorAll('a[data-term]:not([href])')) {
      term.href = href({ view: 'glossary', id: term.dataset.term });
      term.setAttribute('aria-describedby', `about-${term.dataset.term}`);
    }
  }

  // Replaces a part of the page and gives the focus back to the same control. redraw() returns the new part.
  // A control is recognised by data-key, id or name; if it is gone, the focus moves to the one in its place.
  function keepFocus(before, redraw) {
    const active = before && before.contains(document.activeElement) ? document.activeElement : null;
    if (!active) return redraw();
    const key = keyOf(active);
    const place = [...before.querySelectorAll(CONTROLS)].indexOf(active);
    const caret = active.matches('input, textarea') ? [active.selectionStart, active.selectionEnd] : [null];
    const after = redraw();
    linkTerms(after); // a link without an address cannot take the focus
    const controls = [...after.querySelectorAll(CONTROLS)];
    const target = (key && controls.find(el => keyOf(el) === key)) || controls[Math.min(Math.max(place, 0), controls.length - 1)];
    if (target) {
      target.focus({ preventScroll: true });
      if (caret[0] !== null && target.matches('input, textarea') && target.selectionStart !== null) target.setSelectionRange(...caret);
    }
    return after;
  }

  // Fades the edge of a scrolling box behind which there is more. The look is in components.css.
  // The height of the contents has no event of its own, so everything that can change it is watched:
  // the size of the box and of its children, new contents at any depth, and the end of an animation that moves them.
  function showEdges(box) {
    box.classList.add('edges');
    const update = () => {
      const canScroll = ['auto', 'scroll'].includes(getComputedStyle(box).overflowY); // on a phone the page scrolls instead
      box.toggleAttribute('data-above', canScroll && box.scrollTop > 1);
      box.toggleAttribute('data-below', canScroll && box.scrollTop + box.clientHeight < box.scrollHeight - 1);
    };
    for (const event of ['scroll', 'animationend', 'transitionend']) box.addEventListener(event, update, { passive: true });
    box.addEventListener('toggle', update, true); // a <details> inside; the event does not bubble
    const sizes = new ResizeObserver(() => {
      if (box.isConnected) update();
      else sizes.disconnect();
    });
    const watch = () => { for (const el of [box, ...box.children]) sizes.observe(el); };
    // A scene can grow inside itself without a change of its own size, and an observed element is not reported again.
    new MutationObserver(() => {
      watch();
      update();
    }).observe(box, { childList: true, subtree: true });
    watch();
    update();
  }

  function progressBar(sum) {
    return `<progress class="progress" max="${sum.total}" value="${sum.done}" aria-label="Пройдено глав">${sum.percent} %</progress>`;
  }

  // One record of the log in a row of a task. A record is described in core/sim.js.
  function recordHtml({ host, name, version, status }) {
    return `<span class="record"><code>${esc(host)}</code> <span>${esc(name)}\u00a0${version === null ? 'без версии' : esc(version)}</span>
      <span class="record__status">${Course.sim.isInstalled(status) ? 'установка: успешно' : `установка: ошибка, код\u00a0${esc(status)}`}</span></span>`;
  }

  // A framed box with a head: every scene made of text looks like this.
  // title, note, pill: plain text (note under the title, pill at the right); aside: HTML at the right; label: another accessible name.
  function panel({ title, note = '', pill = '', aside = '', look = '', label = title }, content) {
    return `<section class="panel${look ? ` ${look}` : ''}" aria-label="${esc(label)}">
      <header class="panel__head"><div><p class="title title--small">${esc(title)}</p>${note ? `<p class="muted">${esc(note)}</p>` : ''}</div>${
        pill ? `<p class="pill">${esc(pill)}</p>` : ''}${aside}</header>
      ${content}</section>`;
  }

  // Native confirmation. Esc and «Отмена» change nothing; focus returns to the button that opened it.
  function confirm({ title, text, action }, onConfirm) {
    const dialog = document.createElement('dialog');
    dialog.className = 'dialog';
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.innerHTML = `<form method="dialog" class="dialog__body">
      <h2 class="title" id="confirm-title">${esc(title)}</h2>
      <p>${esc(text)}</p>
      <div class="actions actions--end">
        <button class="button" value="cancel" autofocus>Отмена</button>
        <button class="button button--primary" value="confirm">${esc(action)}</button>
      </div>
    </form>`;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (dialog.returnValue === 'confirm') onConfirm();
    });
    document.body.append(dialog);
    dialog.showModal();
    showEdges(dialog.firstElementChild); // with large text a phone is too low for it
  }

  // ---------- Where the reader is (no DOM) ----------

  const LABELS = { done: 'пройдена', started: 'начата', skipped: 'пропущена', new: 'не начата', soon: 'готовится' };

  function savedStep(state, id) {
    const saved = state.chapters[id];
    return Math.max(1, (saved && !saved.done && saved.step) || 1);
  }

  // One row per chapter of the outline. A row without content has no href.
  function rows(state, chapters) {
    const statuses = Course.outline.map(item => Course.progress.status(state, item.id));
    const lastTouched = statuses.findLastIndex(status => status !== 'new');
    return Course.outline.map((item, index) => {
      const ready = chapters.some(chapter => chapter.id === item.id && chapter.steps.length);
      let status = statuses[index];
      if (status === 'new' && index < lastTouched) status = 'skipped';
      if (!ready) status = 'soon';
      return {
        ...item,
        status,
        label: LABELS[status],
        href: ready ? href({ view: 'step', chapter: item.number, step: savedStep(state, item.id) }) : null
      };
    });
  }

  function courseSummary(state) {
    return Course.progress.summary(state, Course.outline.map(item => item.id));
  }

  // The main button of the home page, or null when there is nothing ready to open.
  function primaryAction(state, chapters) {
    const sum = courseSummary(state);
    if (sum.done === sum.total) return { label: 'К итогам курса', href: href({ view: 'finish' }) };
    const ready = rows(state, chapters).filter(row => row.href);
    const id = Course.progress.next(state, ready.map(row => row.id));
    if (!id) return null;
    const row = ready.find(item => item.id === id);
    const isFresh = !state.last && !Object.keys(state.chapters).length;
    if (isFresh) return { label: 'Начать', href: row.href };
    return { label: `Продолжить: глава ${row.number},`, title: quote(row.title), href: row.href };
  }

  function neighbours(chapters, route) {
    const index = chapters.findIndex(chapter => chapter.number === route.chapter);
    const at = (chapter, step) => ({ view: 'step', chapter: chapter.number, step });
    const chapter = chapters[index];
    const previous = chapters[index - 1];
    const following = chapters[index + 1];
    const home = { view: 'home' };
    const end = chapter.id === Course.outline.at(-1).id ? { view: 'finish' } : home;
    return {
      back: route.step > 1 ? at(chapter, route.step - 1) : previous ? at(previous, previous.steps.length) : home,
      next: route.step < chapter.steps.length ? at(chapter, route.step + 1) : following ? at(following, 1) : end
    };
  }

  // ---------- Header, tree and drawer ----------

  const NAV = [['home', 'Главы'], ['memos', 'Памятки'], ['glossary', 'Словарь'], ['links', 'Ссылки']];

  let ctx;
  let els;

  function navHtml(view) {
    const current = item => (item === view ? ' aria-current="page"' : item === 'home' && view === 'step' ? ' aria-current="true"' : '');
    return NAV.map(([item, label]) => `<li><a class="nav__link" href="${href({ view: item })}"${current(item)}>${label}</a></li>`).join('');
  }

  function badge(row) {
    return `<span class="badge badge--${row.status}" aria-hidden="true">${row.status === 'done' ? icon('check') : row.number}</span>`;
  }

  function treeHtml(state) {
    const items = rows(state, ctx.chapters).map(row => {
      const inner = `${badge(row)}<span class="tree__title">${esc(row.title)}</span><span class="sr-only">Глава ${row.number}, ${row.label}</span>`;
      const isCurrent = ctx.route.view === 'step' && ctx.route.chapter === row.number;
      return `<li>${row.href
        ? `<a class="tree__item" href="${row.href}"${isCurrent ? ' aria-current="true"' : ''}>${inner}</a>`
        : `<span class="tree__item">${inner}</span>`}</li>`;
    });
    const sum = courseSummary(state);
    return `<nav class="tree__nav" aria-label="Главы курса"><ol class="tree__list">${items.join('')}</ol></nav>
      <div class="tree__total">
        <p class="split"><span>${sum.done} из ${sum.total} глав</span><span>${sum.percent} %</span></p>
        ${progressBar(sum)}
      </div>`;
  }

  // Scrolls only the given box, and only as far as the current chapter needs to stand clear of the fades.
  // At the very start and end the list cannot scroll further, and there is no fade there.
  function showCurrent(box) {
    const current = box.querySelector('.tree__item[aria-current]');
    if (!current) return;
    const item = current.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    const fade = parseFloat(getComputedStyle(box).scrollPaddingTop) || 0;
    const above = frame.top + fade - item.top;
    const below = item.bottom - (frame.bottom - fade);
    if (above > 0) box.scrollTop -= above;
    else if (below > 0) box.scrollTop += below;
  }

  function redrawTree(tree, state) {
    const before = tree.querySelector('.tree__nav');
    const scrollTop = before ? before.scrollTop : 0;
    tree.innerHTML = treeHtml(state);
    const list = tree.querySelector('.tree__nav');
    list.scrollTop = scrollTop;
    showEdges(list); // first: the height of the fade comes with it
    showCurrent(list);
  }

  // What it does is in ui/terms.js.
  function searchHtml(place, placeholder) {
    return `<form class="search" role="search" data-search>
      ${icon('search')}
      <input class="field" type="search" name="q" maxlength="60" autocomplete="off" spellcheck="false" placeholder="${placeholder}" aria-label="Поиск по курсу"
        role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="found-${place}" aria-keyshortcuts="/">
      <p class="sr-only" role="status"></p>
      <div class="search__panel" data-panel${place === 'drawer' ? ' hidden' : ''}>
        <ul class="search__list" role="listbox" id="found-${place}" aria-label="Результаты поиска"></ul>
        <p class="search__empty" data-empty>По запросу <span data-query></span> ничего не нашлось. Попробуйте другое слово, <span class="keep">по-русски</span> или <span class="keep">по-английски.</span></p>
      </div>
    </form>`;
  }

  function mount(root, context) {
    ctx = context;
    root.innerHTML = `<div class="app">
      <a class="skip-link" href="#main" data-skip>Сразу к тексту</a>
      <header class="header">
        <a class="brand" href="#/">${icon('logo')}<span>Агент сказал «Готово»</span></a>
        <nav class="header__nav" aria-label="Разделы"><ul class="nav" data-nav></ul></nav>
        <div class="header__tools">
          ${Course.agentSwitch.pickHtml('agent-header')}
          ${searchHtml('header', 'Поиск: клавиша /')}
          <button class="button button--icon" type="button" data-theme-toggle></button>
          <button class="button button--icon header__menu" type="button" data-menu aria-haspopup="dialog" aria-label="Открыть содержание">${icon('menu')}</button>
        </div>
      </header>
      <p class="notice" role="status" data-notice></p>
      <div class="workspace">
        <aside class="sidebar tree" aria-label="Содержание" data-tree></aside>
        <main class="main" id="main" tabindex="-1"></main>
      </div>
      <dialog class="drawer" aria-label="Содержание" data-drawer>
        <div class="drawer__head">
          <p class="title">Содержание</p>
          <button class="button button--icon" type="button" data-close aria-label="Закрыть содержание">${icon('close')}</button>
        </div>
        <div class="drawer__body" data-drawer-body>
          ${searchHtml('drawer', 'Поиск')}
          <div class="drawer__agent">${Course.agentSwitch.pickHtml('agent-drawer', 'В шагах вы увидите кнопки и настройки этого агента.')}</div>
          <nav class="drawer__nav" aria-label="Разделы"><ul class="nav" data-nav></ul></nav>
          <div class="tree" data-tree></div>
        </div>
      </dialog>
    </div>`;

    const find = selector => root.querySelector(selector);
    els = { root, main: find('#main'), notice: find('[data-notice]'), theme: find('[data-theme-toggle]'), drawer: find('[data-drawer]') };

    find('[data-skip]').addEventListener('click', event => {
      event.preventDefault(); // the address belongs to the router
      els.main.focus();
    });
    els.theme.addEventListener('click', () => {
      ctx.store.update(state => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; });
      sync();
    });
    root.addEventListener('change', event => {
      if (!event.target.matches('[data-agent-option]')) return;
      ctx.store.update(state => { state.agent = event.target.value; });
      sync();
    });
    find('[data-menu]').addEventListener('click', () => {
      els.drawer.showModal();
      showCurrent(find('[data-drawer-body]'));
    });
    showEdges(find('[data-drawer-body]'));
    root.addEventListener('click', event => {
      if (event.target.closest('[data-open-tour]')) Course.tour.open(ctx.store, root);
    });
    els.drawer.addEventListener('click', event => {
      if (event.target === els.drawer || event.target.closest('a, [data-close]')) els.drawer.close();
    });
    window.matchMedia('(min-width: 68.75em)').addEventListener('change', event => {
      if (event.matches) els.drawer.close();
    });
    Course.terms.mount(root);
    return els.main;
  }

  // Repaints everything around the page from the store and the current route.
  // Call it after a change of progress; the page itself is not touched.
  function sync() {
    const state = ctx.store.get();
    const page = document.documentElement;
    page.dataset.theme = state.theme;
    page.dataset.view = ctx.route.view;
    page.toggleAttribute('data-unsaved', !ctx.store.persistent);
    Course.agentSwitch.show(state.agent, els.root);

    els.notice.textContent = ctx.store.persistent ? '' : 'Браузер не сохраняет прогресс: он пропадёт, когда вы закроете вкладку. Перед этим сохраните его в файл на странице «Главы».';
    els.theme.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon');
    els.theme.setAttribute('aria-label', state.theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
    for (const nav of els.root.querySelectorAll('[data-nav]')) nav.innerHTML = navHtml(ctx.route.view);
    for (const tree of els.root.querySelectorAll('[data-tree]')) redrawTree(tree, state);
  }

  // ---------- Lesson layout ----------

  const MINUTES = { one: 'минута', few: 'минуты', many: 'минут', other: 'минуты' };

  // Draws the chapter title, the step rail and Back/Next, and returns empty slots for the rest:
  // stage (the drawing or the task), step (the step card), side (code or facts; the card hides while it is empty).
  function lesson(el, { chapters, route }) {
    const chapter = chapters.find(item => item.number === route.chapter);
    const total = chapter.steps.length;
    const { tag, task } = chapter.steps[route.step - 1];
    const { back, next } = neighbours(chapters, route);
    const nextLabel = next.view === 'home' ? 'К списку глав' : next.view === 'finish' ? 'К итогам курса' : next.chapter === route.chapter ? 'Далее' : `К главе ${next.chapter}`;
    const backLabel = back.view === 'home' ? 'К списку глав' : 'Назад';

    const rail = chapter.steps.map((step, index) => {
      const number = index + 1;
      const state = number === route.step ? ' aria-current="step"' : number < route.step ? ' data-passed' : '';
      return `<li class="rail__item"><a class="rail__link" href="${href({ ...route, step: number })}"${state}>
        <span class="rail__dot" aria-hidden="true">${number}</span><span class="sr-only">Шаг ${number}: ${esc(step.title)}</span></a></li>`;
    });

    const time = chapter.minutes ? `<span class="lesson__time"> · ${chapter.minutes} ${MINUTES[new Intl.PluralRules('ru').select(chapter.minutes)]}</span>` : '';
    const stage = `<section class="lesson__stage card" aria-label="${task ? 'Задание' : 'Схема'}" data-slot="stage"></section>`;

    // A task is answered after its text is read, so there the stage follows the step card.
    el.innerHTML = `<div class="lesson${task ? ' lesson--task' : ''}">
      <header class="lesson__head">
        <h1 class="title title--page">${esc(chapter.title)}</h1>
        <p class="muted">Глава ${chapter.number}${time}</p>
      </header>
      ${task ? '' : stage}
      <nav class="lesson__rail" aria-label="Шаги главы"><ol class="rail">${rail.join('')}</ol></nav>
      <div class="lesson__side">
        <article class="card">
          <p class="tag">Шаг ${route.step} из ${total}${tag ? ` · ${esc(tag)}` : ''}</p>
          <div class="flow" data-slot="step"></div>
        </article>
        <section class="card lesson__extra" aria-label="Подробности" data-slot="side"></section>
      </div>
      ${task ? stage : ''}
      <nav class="lesson__move" aria-label="Соседние шаги">
        <a class="button button--large" href="${href(back)}" rel="prev">${icon('back')}<span>${backLabel}</span></a>
        <a class="button button--large button--primary" href="${href(next)}" rel="next" data-next><span>${nextLabel}</span>${icon('next')}</a>
      </nav>
    </div>`;

    const slot = name => el.querySelector(`[data-slot="${name}"]`);
    return { stage: slot('stage'), step: slot('step'), side: slot('side'), next: el.querySelector('[data-next]') };
  }

  Course.ui = { esc, quote, icon, drawings: ICONS, badge, paragraphs, linkTerms, keepFocus, showEdges, progressBar, recordHtml, panel, confirm };
  Course.shell = { mount, sync, lesson, rows, courseSummary, primaryAction, neighbours };
})(globalThis.Course = globalThis.Course || {});
