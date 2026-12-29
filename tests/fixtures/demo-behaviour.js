// How a step behaves in a real browser. Loaded after demo-chapter.js by lesson-page.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const TASK = '#/99/8';
  const { frames, go, until } = window.auditWait;
  const find = selector => document.querySelector(selector);
  const saved = () => JSON.parse(localStorage.getItem(KEY)).chapters.demo;
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}`); };
  const equal = (actual, expected, what) => ok(JSON.stringify(actual) === JSON.stringify(expected), `${what} ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);

  const demo = () => Course.chapters.find(item => item.id === 'demo'); // every check has its own page, so it may change the chapter

  // A kind of task whose controls appear and disappear, and a scene with a button.
  Course.grading.register('demo-counter', (part, answer) => ({ ok: answer.count === 3, wrong: [] }), {
    clean: value => ({ count: (value && value.count) || 0, note: 'abc' })
  });
  Course.tasks.register('demo-counter', {
    fields: (part, { count, note }) => `<p data-count>${count}</p>
      <button class="button" type="button" data-key="plus">Добавить</button>
      <input class="field" name="note" aria-label="Заметка" value="${note}">
      ${count < 6 ? '<button class="button" type="button" data-key="remove">Убрать последнюю</button>' : ''}`,
    read: el => ({ count: Number(el.querySelector('[data-count]').textContent) }),
    pending: () => '',
    summary: () => 'Число другое.',
    review: () => '',
    bind(el, part, change) {
      el.addEventListener('click', event => {
        if (event.target.closest('button')) change({ count: Number(el.querySelector('[data-count]').textContent) + 1 });
      });
    }
  });
  Course.scene.register('demo-clicker', (props, { narrow, state }) => `<div class="flow"><p>${narrow ? 'узкая' : 'широкая'} <a data-term="demo-term">условие</a></p>
    <p data-count>${state.count || 0}</p><button class="button" type="button">Добавить</button></div>`, {
    mount(el, props, { state }) {
      el.addEventListener('click', () => {
        state.count = (state.count || 0) + 1;
        el.querySelector('[data-count]').textContent = state.count;
      });
    }
  });

  async function reopen(hash, chapter) {
    if (chapter) {
      const state = JSON.parse(localStorage.getItem(KEY));
      state.chapters.demo = chapter;
      state.began = (state.began || 0) + 1; // like a loaded file: it wins over what the page remembers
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
      ok(find('.is-wrong .mark'), 'a mark on the wrong line');
      ok(find('.result').textContent.includes('Пять не больше пяти'), 'the reason in the result');
      ok(!find('.task').textContent.includes('Семь больше пяти'), 'no explanation of a missed line');
      mark('small');
      ok(!find('.mark'), 'no mark on a changed line');
      send();
      ok(find('[data-hint]') && !find('[data-solution]'), 'only the hint after two errors');
      find('[data-hint]').click();
      ok(document.activeElement.textContent.includes('Подсказка'), 'the focus on the hint');
      mark('small', 'edge');
      send();
      ok(find('[data-solution]') && !find('.task button[type=submit]'), 'only the solution after three errors');
      ok(find('.choice input').matches(':disabled') && !find('.mark'), 'a closed variant without marks');
      await reopen(TASK);
      ok(find('[data-solution]') && find('.choice input').matches(':disabled'), 'the variant still closed after coming back');
      find('[data-solution]').click();
      ok(find('.result').textContent.includes('чтобы глава засчиталась'), 'what to do for the credit');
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
    async 'every variant shows its own facts, also while its solution is read'() {
      const step = demo().steps.find(item => item.task);
      step.facts = { title: 'Для всех', rows: [['а', '1']] };
      step.task.variants[0].facts = { title: 'Только для первого', rows: [['б', '2']] };
      const title = () => find('.lesson__extra .title').textContent;
      await reopen(TASK);
      equal(title(), 'Только для первого', 'facts of the first variant');
      mark('edge');
      send();
      mark('small');
      send();
      mark('small', 'edge');
      send();
      find('[data-solution]').click();
      equal(title(), 'Только для первого', 'facts beside the solution');
      find('[data-actions] button').click();
      equal(title(), 'Для всех', 'facts of a variant without its own');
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
    async 'following the marks gives no credit'() {
      const named = () => find('.is-wrong');
      for (const variant of [0, 1, 2]) {
        await reopen(TASK, { step: 8, variant });
        for (const box of document.querySelectorAll('.choice input')) box.click();
        for (const row of document.querySelectorAll('.segments')) row.querySelector('input').click();
        for (let press = 1; press <= 6 && find('.task button[type=submit]'); press += 1) {
          send();
          equal(document.querySelectorAll('.is-wrong').length, saved().attempts < 3 ? 1 : 0, 'marked items');
          if (!named()) break;
          const other = named().matches('.choice') ? named().querySelector('input') : named().querySelector('input:checked').closest('.segment').nextElementSibling.querySelector('input');
          other.click();
        }
        equal([saved().attempts, saved().done], [3, false], `attempts and done of variant ${variant + 1}`);
      }
    },
    async 'the solution of a finished chapter and of a single variant'() {
      await reopen(TASK, { step: 8, done: true, attempts: 3, variant: 0, lastAnswer: [['edge']] });
      find('[data-solution]').click();
      ok(find('.result').textContent.includes('Глава уже пройдена. Если хотите, решите похожий вариант'), 'no promise of a second credit');
      demo().steps[7].task.variants.length = 1;
      await reopen(TASK, { step: 8, attempts: 3, variant: 0, lastAnswer: [['edge']] });
      ok(find('.task button[type=submit]') && find('.is-wrong'), 'the only variant stays open');
      find('[data-solution]').click();
      ok(find('.result').textContent.includes('решите задание ещё раз'), 'the same task again');
    },
    async 'terms inside a task'() {
      const linked = place => {
        const links = [...document.querySelectorAll(`${place} a[data-term]`)];
        ok(links.length && links.every(link => link.getAttribute('href') === '#/glossary/demo-term'), `a linked term in ${place}`);
      };
      mark('edge');
      send();
      await frames();
      linked('.result');
      mark('small');
      send();
      find('[data-hint]').click();
      await frames();
      linked('[data-hint-text]');
      mark('heavy');
      send();
      find('[data-solution]').click();
      await frames();
      linked('.review');
    },
    async 'a kind that draws itself again'() {
      demo().steps[7].task.variants = [1, 2].map(() => ({ parts: [{ kind: 'demo-counter' }] }));
      await reopen(TASK, { step: 8 });
      for (let click = 1; click <= 4; click += 1) {
        const button = find('[data-key=plus]');
        button.focus();
        button.click();
        equal(find('[data-count]').textContent, String(click), 'one step for one click:');
        equal(document.activeElement.dataset.key, 'plus', 'the focus on the same button:');
      }
      find('[name=note]').focus();
      find('[name=note]').setSelectionRange(1, 2);
      find('[data-key=plus]').click();
      equal([document.activeElement.name, document.activeElement.selectionStart, document.activeElement.selectionEnd], ['note', 1, 2], 'field and caret');
      equal(saved().draft, [{ count: 5, note: 'abc' }], 'draft');
      find('[data-key=remove]').focus();
      find('[data-key=remove]').click();
      ok(find('[data-fields]').contains(document.activeElement), 'the focus near a control that has gone');
    },
    async 'an interactive scene'() {
      demo().steps[0].scene = { type: 'demo-clicker' };
      await go('#/99/1');
      const stage = find('.lesson__stage');
      for (const width of ['300px', '', '300px']) {
        find('.scene button').focus();
        stage.style.width = width;
        await frames();
        ok(document.activeElement === find('.scene button'), 'the focus on the same button');
      }
      ok(find('.scene').textContent.includes('узкая'), 'the narrow scene');
      find('.scene a[data-term]').focus();
      stage.style.width = '';
      await frames();
      ok(document.activeElement === find('.scene a[data-term]'), 'the focus on the same term');
      stage.style.width = '300px';
      await frames();
      find('.scene button').click();
      equal(find('[data-count]').textContent, '1', 'one handler after three changes of the width:');
      stage.style.width = '';
      await frames();
      equal(find('[data-count]').textContent, '1', 'the count kept in the state:');
      ok(find('.scene a[data-term]').getAttribute('href'), 'a linked term in a scene drawn again');
    },
    async 'fades at the edges of a long list'() {
      await reopen(TASK, { step: 8, variant: 2 });
      const list = find('.task__scroll');
      ok(list.matches('[data-below]:not([data-above])'), 'a fade only at the bottom');
      list.scrollTop = list.scrollHeight;
      await frames();
      ok(list.matches('[data-above]:not([data-below])'), 'a fade only at the top');
      await reopen(TASK, { step: 8, variant: 0 });
      ok(!find('.task__scroll').matches('[data-above], [data-below]'), 'no fade when everything is visible');
    },
    async 'the focus stays clear of the fades'() {
      await reopen(TASK, { step: 8, variant: 2 });
      const list = find('.task__scroll');
      const controls = [...list.querySelectorAll('.choice, .segments')].map(row => [row.querySelector('input'), row]);
      const fade = parseFloat(getComputedStyle(list).scrollPaddingTop);
      ok(fade > 0, 'room at the edges');
      for (const [input, row] of [...controls, ...[...controls].reverse()]) {
        input.focus();
        await frames();
        const box = list.getBoundingClientRect();
        const { top, bottom } = row.getBoundingClientRect();
        ok(!list.matches('[data-above]') || top >= box.top + fade - 2, `${input.value} below the upper fade`);
        ok(!list.matches('[data-below]') || bottom <= box.bottom - fade + 2, `${input.value} above the lower fade`);
      }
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
      await until(() => !find('.task'), 'the step before');
      equal(window.location.hash, '#/99/7', 'address after the left arrow');
      await until(() => document.activeElement.matches('[data-focus]'), 'the focus on the title');
      press('ArrowRight');
      await until(() => find('.choice input'), 'the task again');
      await until(() => document.activeElement.matches('[data-focus]'), 'the focus on its title');
      find('.choice input').focus();
      press('ArrowRight');
      await frames();
      equal(window.location.hash, TASK, 'address after an arrow inside a field');
    },
    async 'a broken scene'() {
      const { error } = console;
      const errors = [];
      console.error = item => errors.push(String(item));
      try {
        for (const type of ['demo-broken', 'demo-missing']) {
          Course.scene.register('demo-broken', () => { throw new Error('demo-broken'); });
          demo().steps[0].scene = { type };
          await go('#/99/2');
          await go('#/99/1');
          ok(find('.scene').textContent.includes('Схема не открылась'), 'a note instead of the scene');
          ok(find('.prose').textContent.includes('Каждая посылка'), 'the text of the step');
          ok(errors.at(-1).includes(type), 'the error in the console');
        }
      } finally {
        console.error = error;
      }
    },
    async 'narrow and wide'() {
      await go('#/99/1');
      const stage = find('.lesson__stage');
      ok(find('.art') && !find('.art--narrow'), 'the wide drawing');
      stage.style.width = '300px';
      await frames();
      ok(find('.art--narrow'), 'the narrow drawing');
      stage.style.width = '';
      await frames();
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

  // Runs on a phone as well, and lets the entrance of the scene play to its end.
  Course.auditStates.push({
    route: '#/99/1',
    name: 'check: no fade after the entrance',
    async run() {
      for (const step of [2, 3, 4, 1]) {
        await go(`#/99/${step}`);
        const { animationName, animationDuration } = getComputedStyle(find('.scene'));
        ok(animationName !== 'none' && parseFloat(animationDuration) > 0, 'an entrance that is played');
        await Promise.all(find('.scene').getAnimations().map(animation => animation.finished));
        await frames();
        ok(!find('.lesson__scroll').matches('[data-above], [data-below]'), `step ${step} without a fade`);
      }
      const scroll = find('.lesson__scroll');
      const canScroll = getComputedStyle(scroll).overflowY === 'auto';
      const tall = document.createElement('div');
      tall.style.height = '2000px';
      const deep = tall.cloneNode();
      find('.scene').append(deep); // the scene itself keeps the height of the stage
      await frames();
      equal(scroll.matches('[data-below]'), canScroll, 'a fade when a scene grows inside itself:');
      deep.remove();
      await frames();
      ok(!scroll.matches('[data-below]'), 'no fade when the scene is small again');
      scroll.firstElementChild.replaceWith(tall);
      await frames();
      equal(scroll.matches('[data-below]'), canScroll, 'a fade over new contents that do not fit:');
      tall.remove();
      await frames();
      ok(!scroll.matches('[data-below]'), 'no fade when they are gone');
    }
  });
})(globalThis.Course);
