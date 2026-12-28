// Addresses: #/ is the home page, #/7/3 is a step, #/glossary/diff is a page with an optional id.
(function (Course) {
  'use strict';

  const PAGES = ['glossary', 'memos', 'links', 'prepare', 'finish'];
  const views = ['home', 'step', ...PAGES];

  function decode(text) {
    try {
      return decodeURIComponent(text || '');
    } catch (error) {
      return '';
    }
  }

  // An old or mistyped address opens the nearest existing step, or the home page.
  function parse(hash, chapters) {
    const [root, first, second] = String(hash).split('/');
    if (root !== '#') return { view: 'home' };

    if (PAGES.includes(first)) {
      const id = decode(second);
      return id ? { view: first, id } : { view: first };
    }

    const chapter = (chapters || []).find(item => String(item.number) === first);
    if (!chapter || !chapter.steps.length) return { view: 'home' };
    const wanted = /^\d+$/.test(second) ? Number(second) : 1;
    const step = Math.min(Math.max(wanted, 1), chapter.steps.length);
    return { view: 'step', chapter: chapter.number, step };
  }

  function href(route) {
    if (route.view === 'home') return '#/';
    if (route.view === 'step') return `#/${route.chapter}/${route.step}`;
    return `#/${route.view}` + (route.id ? `/${encodeURIComponent(route.id)}` : '');
  }

  Course.router = { views, parse, href };
})(globalThis.Course = globalThis.Course || {});
