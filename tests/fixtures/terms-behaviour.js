// How the popover on a term and the search behave in a real browser. Loaded after demo-chapter.js by terms-page.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const TASK = '#/99/8';
  const { frames, go, until } = window.auditWait;
  const pause = ms => new Promise(resolve => { setTimeout(resolve, ms); }); // only to see that nothing happens meanwhile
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

  async function openTask(saved) {
    const state = JSON.parse(localStorage.getItem(KEY));
    state.chapters.demo = { step: 8, ...saved };
    state.began = (state.began || 0) + 1; // like a loaded file: it wins over what the page remembers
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
    await frames();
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
    await until(shown, `${place}: the mouse opens it`);
    send(shown(), 'pointerover', 'mouse');
    await pause(300);
    ok(shown(), `${place}: it stays while the mouse is on it`);
    send(document.body, 'pointerover', 'mouse');
    await until(() => !shown(), `${place}: it closes when the mouse leaves`);

    send(term, 'pointerover', 'mouse');
    await until(shown, `${place}: open again`);
    send(term, 'pointerout', 'mouse');
    ok(!shown(), `${place}: it closes when the mouse leaves the window`);
    send(term, 'pointerover', 'mouse');
    send(term, 'pointerout', 'mouse');
    await pause(250);
    ok(!shown(), `${place}: it does not open after the mouse has left the window`);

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
      await frames();
      await works('[data-hint-text]');
    },
    async 'a term in a solution'() {
      await openTask({ variant: 0, attempts: 3, ...answered });
      find('[data-solution]').click();
      await frames();
      await works('.review');
      // The list is drawn again under an open popover.
      tap(find('.review a[data-term]'));
      ok(shown(), 'open again');
      find('.review').remove();
      await frames();
      ok(!shown(), 'it closes when its word is gone');
    },
    async 'another page closes it'() {
      await go('#/99/1');
      tap(find('.lesson__side a[data-term]'));
      ok(shown(), 'open');
      await go('#/99/2');
      ok(!shown(), 'closed on another step');
    },
    async 'Back returns to the filtered glossary, a new visit starts without a filter'() {
      const names = () => [...document.querySelectorAll('.entry h3')].map(item => item.textContent).join();
      await go('#/glossary');
      const all = names();
      const filter = find('[data-filter]');
      filter.focus();
      filter.value = 'скрипт';
      filter.dispatchEvent(new Event('input', { bubbles: true }));
      filter.dispatchEvent(new Event('change', { bubbles: true })); // the browser sends it when the field loses the focus
      const filtered = names();
      ok(filtered !== all && filtered.includes('Скрипт'), 'a shorter list');
      find('.entry a[href]').click();
      await until(() => find('.lesson'), 'the chapter');
      window.history.back();
      await until(() => find('[data-filter]'), 'the glossary again');
      ok(find('[data-filter]').value === 'скрипт' && names() === filtered, 'the same list after Back');
      await go('#/99/9');
      await go('#/glossary');
      ok(find('[data-filter]').value === '' && names() === all, 'the whole list on a new visit');
    },
    async 'a filter never hides the term of the address'() {
      const type = text => {
        find('[data-filter]').value = text;
        find('[data-filter]').dispatchEvent(new Event('input', { bubbles: true }));
        find('[data-filter]').dispatchEvent(new Event('change', { bubbles: true }));
      };
      await go('#/99/9');
      await go('#/glossary/branch');
      type('скрипт');
      ok(!find('.entry[aria-current]'), 'a filter that is being typed hides what it has to');
      const field = [...document.querySelectorAll('[data-search] input')].find(input => input.checkVisibility()) || find('[data-search] input');
      field.value = 'ветка';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.form.requestSubmit(); // the same address, so the page is only drawn again
      await frames();
      ok(window.location.hash === '#/glossary/branch', 'the same address');
      ok(find('.entry[aria-current]') && find('[data-filter]').value === '', 'the term is shown again');
      ok(!(window.history.state && window.history.state.filter), 'the filter is forgotten');
    },
    async 'a filter stays in its own entry of the history'() {
      await go('#/99/9');
      await go('#/glossary');
      await go('#/glossary/demo-term');
      const filter = find('[data-filter]');
      filter.focus();
      document.execCommand('insertText', false, 'условие'); // as typed: the browser sends its own change when the field loses the focus
      ok(filter.value === 'условие', 'typed');
      const isLeft = () => !filter.isConnected; // the page is drawn anew
      window.history.back();
      await until(isLeft, 'another page');
      ok(window.location.hash === '#/glossary', 'the page before');
      ok(find('[data-filter]').value === '' && !(window.history.state && window.history.state.filter), 'the page before has no filter');
      window.history.forward();
      await until(() => find('.entry[aria-current]'), 'the page after');
      ok(window.location.hash === '#/glossary/demo-term', 'its address');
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
      await until(() => !shown(), 'closed');
      tall.remove();
    }
  };

  Course.auditStates ||= [];
  for (const [name, run] of Object.entries(CHECKS)) Course.auditStates.push({ route: '#/99/9', name: `check: ${name}`, run });
})(globalThis.Course);
