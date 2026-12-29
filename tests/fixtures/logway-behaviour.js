// How the button of the scene «logway» behaves in a real browser. Injected by logway.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const { frames, until } = window.auditWait;
  const find = selector => document.querySelector(selector);
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}`); };
  const [WAY, DRAWER] = ['path', 'records'].map(id => Course.stepHref('elk', id));
  const { button: names, status } = Course.chapters.find(({ id }) => id === 'elk').steps.find(({ id }) => id === 'path').scene.props;
  const button = () => find('[data-logway-switch]');
  const outlines = () => document.querySelectorAll('.logway .ink__lost').length;

  function shows(state) {
    ok(button().textContent === names[state], `the button «${names[state]}», got «${button().textContent}»`);
    ok(find('.logway [role=status]').textContent === status[state], `the words of state ${state}`);
    ok(outlines() === (state ? 3 : 0), `outlines in state ${state}, got ${outlines()}`);
  }

  // A click of a mouse: detail says which one of a pair it is.
  const click = detail => button().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail, clientX: 100, clientY: 100 }));

  // Both ends of every arrow are at the things it joins, and the head is not hidden.
  const NEAR = 9; // units of the drawing
  function arrowsTouch() {
    const svg = find('.scene .art');
    const point = (x, y) => Object.assign(svg.createSVGPoint(), { x, y });
    const touches = (name, { x, y }) => [...svg.querySelectorAll(`[data-thing="${name}"] .iso path`)].some(shape => [0, NEAR / 2, NEAR].some(radius =>
      Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).some(turn => shape.isPointInFill(point(x + radius * Math.cos(turn), y + radius * Math.sin(turn))))));
    const arrows = [...svg.querySelectorAll('[data-from]')];
    ok(arrows.length, 'arrows');
    for (const el of arrows) {
      const { from, to } = el.dataset;
      const line = el.querySelector('path:not(.iso__halo)');
      const length = line.getTotalLength();
      ok(length > 30, `the arrow from ${from} is long enough to be seen, got ${length.toFixed()}`);
      ok(touches(from, line.getPointAtLength(0)), `the arrow begins at ${from}`);
      ok(touches(to, line.getPointAtLength(length)), `the arrow from ${from} ends at ${to}`);
      ok(!el.nextElementSibling?.matches('g:not([data-from]):has(.iso)'), 'nothing is drawn over the arrow');
    }
  }

  Course.auditStates ||= [];
  Course.auditStates.push(
    { route: WAY, name: 'check: arrows', run: arrowsTouch },
    { route: WAY, name: 'check: arrows, journal erased', run() { button().click(); arrowsTouch(); } },
    { route: DRAWER, name: 'check: arrows', run: arrowsTouch }
  );
  Course.auditStates.push(
    {
      route: WAY,
      name: 'check: the button',
      run() {
        const first = button();
        const line = find('.logway [role=status]');
        shows(0);
        first.focus();
        first.click();
        shows(1);
        ok(button() === first && document.activeElement === first, 'the same button has the focus');
        ok(find('.logway [role=status]') === line, 'the line of the state stays on the page, so it is read aloud');
        ok(!find('.logway').getAnimations({ subtree: true }).length, 'nothing moves');
        first.click();
        shows(0);
        click(1);
        click(2);
        shows(1);
        // The picture, the button and the words are in sight together.
        const { height } = window.visualViewport;
        const [picture, words] = [find('.logway .art').getBoundingClientRect(), line.getBoundingClientRect()];
        ok(window.innerWidth < 900 || (picture.top >= 0 && words.bottom <= height), `everything is in sight: ${picture.top} to ${words.bottom} of ${height}`);
      }
    },
    {
      route: WAY,
      name: 'check: another stage',
      async run() {
        const isNarrow = () => Boolean(find('.logway--narrow'));
        const before = isNarrow();
        button().click();
        button().focus();
        const place = find('.scene').parentNode;
        place.style.width = before ? '700px' : '300px';
        await until(() => isNarrow() !== before, 'the other form of the picture');
        shows(1);
        ok(document.activeElement === button(), 'the focus is on the new button');
        place.style.width = '';
        await until(() => isNarrow() === before, 'the first form again');
        await frames();
        shows(1);
      }
    }
  );
})(globalThis.Course);
