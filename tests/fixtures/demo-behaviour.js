// How a step behaves in a real browser. Loaded after demo-chapter.js by lesson-page.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const TASK = '#/99/8';
  const pause = (ms = 60) => new Promise(resolve => { setTimeout(resolve, ms); });
  const find = selector => document.querySelector(selector);
  const saved = () => JSON.parse(localStorage.getItem(KEY)).chapters.demo;
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}`); };
  const equal = (actual, expected, what) => ok(JSON.stringify(actual) === JSON.stringify(expected), `${what} ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);

  async function go(hash) {
    window.location.hash = hash;
    await pause();
  }

  async function reopen(hash, chapter) {
    if (chapter) {
      const state = JSON.parse(localStorage.getItem(KEY));
      state.chapters.demo = chapter;
      localStorage.setItem(KEY, JSON.stringify(state));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    }
    await go('#/');
    await go(hash);
  }

  const mark = (...ids) => {
    for (const input of document.querySelectorAll('.choice input')) if (input.checked !== ids.includes(input.value)) input.click();
  };
  const send = () => find('.task button[type=submit]').click();
  const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const order = () => [...document.querySelectorAll('.choice input')].map(input => input.value);

  const CHECKS = {
    async 'attempts, focus and help'() {
      send();
      ok(find('[data-pending]').textContent.includes('Отметьте хотя бы одну строку'), 'a message about an empty answer');
      equal(saved().attempts, undefined, 'attempts after an empty answer');
      mark('edge');
      send();
      equal(saved().attempts, 1, 'attempts');
      ok(document.activeElement.matches('.result--bad'), 'the focus on the result');
      ok(find('[data-result][aria-live]').contains(document.activeElement), 'the result inside a live region');
      ok(!find('[data-hint]'), 'no hint after one error');
      const before = order();
      send();
      equal(saved().attempts, 1, 'attempts after the same answer');
      equal(order(), before, 'the order after the same answer');
      ok(find('.is-wrong .why'), 'an explanation under the wrong line');
      ok(!find('.task').textContent.includes('Семь больше пяти'), 'no explanation of a missed line');
      mark('small');
      ok(!find('.why'), 'no explanation under a changed line');
      send();
      ok(find('[data-hint]') && !find('[data-solution]'), 'only the hint after two errors');
      find('[data-hint]').click();
      ok(document.activeElement.textContent.includes('Подсказка'), 'the focus on the hint');
      mark('small', 'edge');
      send();
      ok(find('[data-solution]'), 'the solution after three errors');
      find('[data-solution]').click();
      equal([saved().attempts, saved().variant, saved().done], [0, 1, false], 'attempts, variant, done after the solution');
      equal(document.querySelectorAll('.review__item').length, 5, 'explained lines');
      await reopen(TASK);
      ok(find('.sorting') && !find('.review'), 'the next variant after coming back');
    },
    async 'the draft survives, the same order too'() {
      mark('heavy', 'small');
      const before = order();
      await reopen(TASK);
      equal(order(), before, 'order');
      equal([...document.querySelectorAll('.choice input:checked')].map(input => input.value).sort(), ['heavy', 'small'], 'marks');
      ok(!find('.result'), 'no result for an answer that was not sent');
    },
    async 'credit'() {
      ok(!find('[data-next]').matches('.button--primary'), 'a quiet button «Далее» before the answer');
      mark('heavy', 'big');
      send();
      equal(saved().done, true, 'done');
      ok(find('[data-next]').matches('.button--primary'), 'the main button «Далее»');
      ok(find('.sidebar [aria-current] .badge--done') || window.innerWidth < 1100, 'the tick in the tree');
      await reopen(TASK);
      ok(find('.result--ok'), 'the accepted answer after coming back');
      find('[data-actions] button').click();
      equal([saved().done, saved().variant], [true, 1], 'done and variant of another round');
      await go('#/99/9');
      ok(!find('.lesson__side').textContent.includes('ещё ждёт'), 'no reminder about the task');
    },
    async 'damaged answers'() {
      for (const junk of [null, 5, 'x', {}, [null], [{ a: 1 }], [[{}, 7, 'heavy']], [[['edge']], 1, 2]]) {
        for (const variant of [0, 1, 2, 77]) {
          await reopen(TASK, { step: 8, variant, attempts: 2, draft: junk, lastAnswer: junk });
          ok(find('.task input'), `the task with ${JSON.stringify(junk)}`);
        }
      }
    },
    async 'another tab'() {
      const state = JSON.parse(localStorage.getItem(KEY));
      state.chapters.demo = { ...state.chapters.demo, done: true };
      localStorage.setItem(KEY, JSON.stringify(state));
      mark('edge');
      send();
      equal(saved().done, true, 'the credit from another tab');
    },
    async 'keys'() {
      find('[data-focus]').focus();
      press('ArrowLeft');
      await pause();
      equal(window.location.hash, '#/99/7', 'address after the left arrow');
      ok(document.activeElement.matches('[data-focus]'), 'the focus on the title');
      press('ArrowRight');
      await pause();
      find('.choice input').focus();
      press('ArrowRight');
      await pause();
      equal(window.location.hash, TASK, 'address after an arrow inside a field');
    },
    async 'a broken scene'() {
      const { error } = console;
      const errors = [];
      console.error = item => errors.push(String(item));
      const { scene } = Course.chapters.find(item => item.id === 'demo').steps[0];
      try {
        for (const type of ['demo-broken', 'demo-missing']) {
          Course.scene.register('demo-broken', () => { throw new Error('demo-broken'); });
          Course.chapters.find(item => item.id === 'demo').steps[0].scene = { type };
          await go('#/99/2');
          await go('#/99/1');
          ok(find('.scene').textContent.includes('Схема не открылась'), 'a note instead of the scene');
          ok(find('.prose').textContent.includes('Каждая посылка'), 'the text of the step');
          ok(errors.at(-1).includes(type), 'the error in the console');
        }
      } finally {
        console.error = error;
        Course.chapters.find(item => item.id === 'demo').steps[0].scene = scene;
      }
    },
    async 'narrow and wide'() {
      await go('#/99/1');
      const stage = find('.lesson__stage');
      ok(find('.art') && !find('.art--narrow'), 'the wide drawing');
      stage.style.width = '300px';
      await pause();
      ok(find('.art--narrow'), 'the narrow drawing');
      stage.style.width = '';
      await pause();
      ok(!find('.art--narrow'), 'the wide drawing again');
    },
    async 'every step fits the window'() {
      const fits = what => {
        const { scrollHeight } = document.documentElement;
        ok(scrollHeight <= window.innerHeight, `${what} without scrolling (${scrollHeight} in ${window.innerHeight})`);
      };
      for (let step = 1; step <= 9; step += 1) {
        await go(`#/99/${step}`);
        fits(`step ${step}`);
      }
      for (const variant of [1, 2]) {
        await reopen(TASK, { step: 8, variant });
        fits(`variant ${variant + 1}`);
      }
    }
  };

  Course.auditStates ||= [];
  for (const [name, run] of Object.entries(CHECKS)) Course.auditStates.push({ route: TASK, name: `check: ${name}`, run });
})(globalThis.Course);
