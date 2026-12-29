// Start: connects the store, the router, the shell and the pages.
(function (Course) {
  'use strict';

  const SITE = 'Агент сказал «Готово»';

  // Reading window.localStorage itself can throw when the browser blocks site data.
  function browserStorage() {
    try {
      return window.localStorage;
    } catch (error) {
      return undefined;
    }
  }

  const store = Course.createStore(browserStorage());
  const chapters = [...(Course.chapters || [])].sort((a, b) => a.number - b.number);
  const ctx = {
    store,
    chapters,
    route: { view: 'home' },
    go(route) { window.location.hash = Course.router.href(route); },
    refresh: render
  };
  const main = Course.shell.mount(document.body, ctx);
  Course.system.mount(document, store);
  Course.once.mount(document);

  // The place to continue from. A finished chapter stays finished.
  function remember({ chapter: number, step }) {
    const { id } = chapters.find(chapter => chapter.number === number);
    store.update(state => {
      state.last = { chapter: id, step };
      state.chapters[id] = { ...state.chapters[id], step };
    });
  }

  function render() {
    ctx.route = Course.router.parse(window.location.hash, chapters);
    if (ctx.route.view === 'step') remember(ctx.route);
    Course.shell.sync();
    Course.system.show(store.get().os);
    Course.pages[ctx.route.view](main, ctx);
    const heading = main.querySelector('h1');
    document.title = ctx.route.view === 'home' || !heading ? SITE : `${heading.textContent} · ${SITE}`;
  }

  function navigate() {
    const { hash } = window.location;
    const route = Course.router.parse(hash, chapters);
    const exact = Course.router.href(route);
    // Show the address of the page that really opened, without an extra entry in the history.
    if (['home', 'step'].includes(route.view) && hash && hash !== exact) {
      window.location.replace(exact);
      return; // hashchange follows
    }
    render();
  }

  window.addEventListener('hashchange', () => {
    navigate();
    window.scrollTo(0, 0);
    (main.querySelector('[data-focus]') || main).focus({ preventScroll: true });
  });

  // Left and right arrows turn the steps.
  document.addEventListener('keydown', event => {
    const route = Course.lesson.turn(event, ctx);
    if (route) ctx.go(route);
  });

  // Another tab changed the progress. An open step is left alone: it may hold an unsent answer.
  window.addEventListener('storage', () => {
    const before = JSON.stringify(store.get());
    store.reload();
    if (JSON.stringify(store.get()) === before) return;
    if (ctx.route.view === 'home') render();
    else Course.shell.sync();
  });

  const isFirstVisit = Course.tour.isFirstVisit(store.get()); // an open step already counts as progress
  navigate();
  if (isFirstVisit && ['home', 'step'].includes(ctx.route.view)) Course.tour.open(store);
})(globalThis.Course = globalThis.Course || {});
