// How the builder of records (chapter 7) and the draft of a request (chapter 6) behave in a real browser.
// Loaded by catch.test.js. Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const { go } = window.auditWait;
  const find = selector => document.querySelector(selector);
  const count = selector => document.querySelectorAll(selector).length;
  const saved = () => JSON.parse(localStorage.getItem(KEY));
  const equal = (actual, expected, what) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  };
  const routeOf = (id, step) => {
    const { number, steps } = Course.chapters.find(chapter => chapter.id === id);
    return `#/${number}/${steps.findIndex(item => item.id === step) + 1}`;
  };

  async function reopen(route) {
    await go('#/');
    await go(route);
  }

  const press = key => find(`[data-key="${key}"]`).click();
  const send = () => find('.task button[type=submit]').click();
  function choose(field, index, value) {
    const select = find(`[data-key="${field}-${index}"]`);
    select.value = value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const fill = (index, version, status, expected) => Object.entries({ version, status, expected }).forEach(([field, value]) => choose(field, index, value));
  const states = () => [...document.querySelectorAll('.catch__state')].map(el => el.textContent.trim());

  const TASK = routeOf('ch07', 'task');
  const DRAFT = routeOf('ch06', 'own');
  const check = (route, name, run) => (Course.auditStates ||= []).push({ route, name, async run() { await reopen(route); await run(); } });

  check(TASK, 'adding and removing records keeps the focus and the draft', async () => {
    equal([count('[data-record]'), find('[data-key="remove-0"]').disabled], [1, true], 'one record that cannot be removed');
    choose('version', 0, '5.1');
    press('add');
    equal(document.activeElement.dataset.key, 'version-1', 'focus after adding');
    choose('version', 1, '6.0');
    press('remove-0');
    equal([count('[data-record]'), find('[data-key="version-0"]').value, document.activeElement.dataset.key], [1, '6.0', 'version-0'], 'after removing');
    for (let i = 0; i < 7; i += 1) press('add');
    equal([count('[data-record]'), find('[data-key="add"]').disabled], [8, true], 'eight records at most');
    await reopen(TASK);
    equal([count('[data-record]'), find('[data-key="version-0"]').value], [8, '6.0'], 'the draft after coming back');
  });

  check(TASK, 'an unfinished record is named and is not an attempt', () => {
    choose('version', 0, 'none');
    send();
    equal(find('[data-pending]').textContent, 'Запись\u00a01: запишите ожидание', 'message');
    equal(saved().chapters.ch07.attempts || 0, 0, 'attempts');
  });

  check(TASK, 'Enter in a list or on a mark does not send the answer', () => {
    fill(0, '5.10', '0', 'silent');
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    find('[data-key="expected-0"]').dispatchEvent(event);
    equal(event.defaultPrevented, true, 'the browser is told not to send the form');
    const other = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    find('[data-key="add"]').dispatchEvent(other);
    equal(other.defaultPrevented, false, 'buttons still work');
  });

  check(TASK, 'the feedback names the record itself, and the mark stays with it', () => {
    fill(0, '5.1', '0', 'report');
    press('add');
    fill(1, '5.10', '0', 'report');
    send();
    equal(find('.result__named strong').textContent, 'NetPult\u00a05.10, успешно', 'the named record');
    const marked = () => [...document.querySelectorAll('[data-record]')].flatMap((row, index) => (row.matches('.is-wrong') ? [index] : []));
    equal(marked(), [1], 'marked row');
    press('add');
    equal(marked(), [1], 'after adding');
    press('remove-0');
    equal([marked(), find('.is-wrong [data-field="version"]').value, count('.result__named')], [[0], '5.10', 1], 'after removing the row above');
    press('remove-0');
    equal([marked(), count('.mark'), count('.result__named'), count('.result--bad')], [[], 0, 0, 1], 'after removing the marked row');
  });

  for (const next of ['add', 'remove-0']) {
    check(TASK, `the message about a changed record goes away with the next change of the set: ${next}`, () => {
      fill(0, '5.1', '0', 'report');
      press('add');
      fill(1, '5.10', '0', 'report');
      send();
      choose('version', 1, '6.0');
      equal([count('.mark'), count('.result__named')], [0, 1], 'while the record is being changed');
      press(next);
      equal([count('.mark'), count('.result__named'), count('.result--bad')], [0, 0, 1], 'after the next change');
    });
  }

  check(TASK, 'three steps forward are not three errors', () => {
    fill(0, '5.10', '0', 'silent');
    send();
    press('add');
    fill(1, '4.9', '1603', 'silent');
    send();
    equal([saved().chapters.ch07.attempts, count('[data-hint]')], [0, 0], 'no errors after two steps');
    press('add');
    fill(2, '5.2', '0', 'silent');
    send();
    equal(saved().chapters.ch07.done, true, 'credit');
  });

  check(TASK, 'the third error says what is wrong and offers the solution beside it', () => {
    for (const version of ['5.1', '4.9', '5.1.3']) {
      fill(0, version, '0', 'silent');
      send();
    }
    equal([count('.result .result__named'), count('.mark'), count('.result [data-solution]')], [1, 0, 1], 'closed');
    find('.result [data-solution]').click();
    equal(count('.review') > 0, true, 'the solution');
  });

  check(TASK, 'states of the scripts belong to the checked set', () => {
    fill(0, '5.10', '0', 'silent');
    send();
    equal(states(), ['пойман', 'не пойман', 'не пойман'], 'states after checking');
    equal(find('.catch__evidence').textContent, 'NetPult\u00a05.10, успешно: ожидание «молчать», факт «сообщить».', 'evidence');
    send();
    equal(saved().chapters.ch07.attempts, 0, 'the same set again');
    choose('version', 0, '5.12');
    equal([...new Set(states()), count('.catch .is-wrong')], ['ещё не проверен', 0], 'states after a change');
    choose('expected', 0, 'report');
    send();
    equal([...new Set(states())], ['ещё не проверен'], 'no states with a wrong expectation');
    equal(count('[data-record].is-wrong .mark'), 1, 'the record is marked');
  });

  check(TASK, 'a solved task shows how every script gave itself away', () => {
    [['5.10', '0'], ['4.9', '1603'], ['5.2', '0']].forEach(([version, status], index) => {
      if (index) press('add');
      fill(index, version, status, 'silent');
    });
    send();
    equal([count('.result--ok'), count('.review__item'), saved().chapters.ch07.done], [1, 3, true], 'solved');
  });

  check(DRAFT, 'the draft of a request is kept and does not touch the credit', async () => {
    const text = find('#draft-text');
    text.value = '\nИсправь <b>скрипт</b> </textarea>';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    find('[name="draft-check"][value="goal"]').click();
    await reopen(DRAFT);
    equal(find('#draft-text').value, '\nИсправь <b>скрипт</b> </textarea>', 'text');
    equal([...document.querySelectorAll('[name="draft-check"]:checked')].map(({ value }) => value), ['goal'], 'ticks');
    equal(saved().notes.ch06.checks, ['goal'], 'saved note');
    equal([saved().chapters.ch06.done, saved().chapters.ch06.draft], [undefined, undefined], 'credit and answer');
  });
})(globalThis.Course);
