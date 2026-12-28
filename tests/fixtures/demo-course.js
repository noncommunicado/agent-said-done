// A full course for tests of the navigation: every chapter of the outline without content gets the steps of the demo chapter.
// Loaded after demo-chapter.js, never by the site.
(function (Course) {
  'use strict';

  const demo = Course.chapters.find(item => item.id === 'demo');
  for (const { id, number, title } of Course.outline) {
    if (!Course.chapters.some(item => item.id === id)) Course.addChapter({ ...demo, id, number, title });
  }

  const pause = () => new Promise(resolve => { setTimeout(resolve, 60); });

  // The current chapter is visible as a whole and lies outside the fades.
  function check(box, what) {
    const { top, bottom } = box.getBoundingClientRect();
    const item = box.querySelector('.tree__item[aria-current]').getBoundingClientRect();
    const fade = parseFloat(getComputedStyle(box).scrollPaddingTop);
    if (!(box.scrollHeight > box.clientHeight + fade)) throw new Error(`${what}: the list is too short for this check`);
    const upper = top + (box.hasAttribute('data-above') ? fade : 0);
    const lower = bottom - (box.hasAttribute('data-below') ? fade : 0);
    if (item.top < upper - 1 || item.bottom > lower + 1) {
      throw new Error(`${what}: the current chapter at ${item.top}-${item.bottom}, clear are ${upper}-${lower}`);
    }
  }

  Course.auditStates ||= [];
  Course.auditStates.push({
    route: '#/99/1',
    name: 'check: the current chapter in a short window',
    async run() {
      const inDrawer = window.innerWidth < 1100;
      const drawer = document.querySelector('[data-drawer]');
      // The audit has windows of its own height, so the boxes are made short instead.
      const { style } = inDrawer ? drawer : document.querySelector('.app');
      Object.assign(style, { height: inDrawer ? '400px' : 'var(--lesson-min)', minHeight: '0' }); // the lowest height of a step on a desktop
      const numbers = Course.outline.map(item => item.number);
      for (const number of [...numbers, ...[...numbers].reverse()]) {
        window.location.hash = `#/${number}/1`;
        await pause();
        if (inDrawer) document.querySelector('[data-menu]').click();
        await pause();
        check(document.querySelector(inDrawer ? '[data-drawer-body]' : '.sidebar .tree__nav'), `chapter ${number}`);
        if (inDrawer) drawer.close();
      }
    }
  });
})(globalThis.Course);
