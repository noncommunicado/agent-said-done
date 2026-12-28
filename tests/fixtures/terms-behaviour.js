// How the popover on a term and the search behave in a real browser. Loaded after demo-chapter.js by terms-page.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const TASK = '#/99/8';
  const pause = (ms = 60) => new Promise(resolve => { setTimeout(resolve, ms); });
  const find = selector => document.querySelector(selector);
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}`); };
  const shown = () => find('.popover:popover-open');

  Course.scene.register('demo-term-scene', () => '<p>На весах стоит <a data-term="demo-term">условие</a>.</p>');

  const send = (el, type, pointerType, Kind = PointerEvent) => {
    const { left, top } = el.getBoundingClientRect();
    return el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, pointerType, clientX: left + 1, clientY: top + 1 }));
  };
  const tap = el => { send(el, 'pointerdown', 'touch'); return send(el, 'click', 'touch'); };
  const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  async function go(route) {
    window.location.hash = route;
    await pause();
  }

  async function openTask(saved) {
    const state = JSON.parse(localStorage.getItem(KEY));
    state.chapters.demo = { step: 8, ...saved };
    localStorage.setItem(KEY, JSON.stringify(state));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    await go('#/');
    await go(TASK);
  }

  // Opens the popover on a term in the given place in all three ways.
  async function works(place) {
    const term = find(`${place} a[data-term]`);
    ok(term, `a term in ${place}`);
    term.scrollIntoView({ block: 'center' });
    await pause();
    ok(document.getElementById(term.getAttribute('aria-describedby')).textContent.startsWith('Правило'), `${place}: a description for screen readers`);

    term.focus();
    ok(shown() && shown().textContent.includes('Правило с ответом'), `${place}: the focus opens it`);
    ok(!shown().querySelector('a'), `${place}: no button that the keyboard cannot reach`);
    press('Escape');
    ok(!shown() && document.activeElement === term, `${place}: Esc closes it and leaves the focus`);
    term.blur();
    term.focus();
    term.blur();
    ok(!shown(), `${place}: it closes with the focus gone`);

    send(term, 'pointerover', 'mouse');
    ok(!shown(), `${place}: not at once under the mouse`);
    await pause(250);
    ok(shown(), `${place}: the mouse opens it`);
    send(shown(), 'pointerover', 'mouse');
    await pause(300);
    ok(shown(), `${place}: it stays while the mouse is on it`);
    send(document.body, 'pointerover', 'mouse');
    await pause(300);
    ok(!shown(), `${place}: it closes when the mouse leaves`);

    ok(!tap(term) && shown(), `${place}: the first tap opens it and does not follow the link`);
    ok(shown().querySelector('a').getAttribute('href') === '#/glossary/demo-term', `${place}: a button to the glossary`);
    send(find('h1'), 'pointerdown', 'touch');
    ok(!shown(), `${place}: a tap outside closes it`);
  }

  const answered = { draft: [['edge']], lastAnswer: [['edge']] };
  const CHECKS = {
    async 'a term in a scene'() {
      Course.chapters.find(({ id }) => id === 'demo').steps[1].scene = { type: 'demo-term-scene' };
      await go('#/99/2');
      await works('.scene');
    },
    async 'a term in a hint'() {
      await openTask({ variant: 0, attempts: 2, ...answered });
      find('[data-hint]').click();
      await pause();
      await works('[data-hint-text]');
    },
    async 'a term in a solution'() {
      await openTask({ variant: 0, attempts: 3, ...answered });
      find('[data-solution]').click();
      await pause();
      await works('.review');
      // The list is drawn again under an open popover.
      tap(find('.review a[data-term]'));
      ok(shown(), 'open again');
      find('.review').remove();
      await pause();
      ok(!shown(), 'it closes when its word is gone');
    },
    async 'another page closes it'() {
      await go('#/99/1');
      tap(find('.lesson__side a[data-term]'));
      ok(shown(), 'open');
      await go('#/99/2');
      ok(!shown(), 'closed on another step');
    },
    async 'a page scrolled away closes it'() {
      await go('#/99/1');
      const term = find('.lesson__side a[data-term]');
      const tall = document.createElement('div');
      tall.style.cssText = 'height: 3000px; flex: none';
      find('.app').append(tall);
      tap(term);
      ok(shown(), 'open');
      window.scrollTo(0, 2000);
      await pause(120);
      ok(!shown(), 'closed');
      tall.remove();
    }
  };

  Course.auditStates ||= [];
  for (const [name, run] of Object.entries(CHECKS)) Course.auditStates.push({ route: '#/99/9', name: `check: ${name}`, run });
})(globalThis.Course);
