// How the search screen and the task «search» behave in a real browser. Loaded by search.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const { go, frames } = window.auditWait;
  const find = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const text = selector => find(selector).textContent.replace(/[\s\u00a0]+/g, ' ').trim();
  const saved = () => JSON.parse(localStorage.getItem(KEY)).chapters.elk;
  const equal = (actual, expected, what) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  };

  const check = (step, name, run) => (Course.auditStates ||= []).push({
    route: Course.stepHref('elk', step), name: `check: ${name}`,
    async run() {
      await go('#/');
      await go(Course.stepHref('elk', step));
      await Promise.all(document.getAnimations().map(({ finished }) => finished)); // the scene comes in from above
      await run();
    }
  });
  const press = key => find(`[data-key="${key}"]`).click();
  const send = () => find('.task button[type=submit]').click();
  function choose(key, value) {
    const list = find(`[data-key="${key}"]`);
    list.focus();
    list.value = value;
    list.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const add = (index, field, value, not = '') => { press('add'); choose(`field-${index}`, field); choose(`not-${index}`, not); choose(`value-${index}`, value); };
  const hits = (box = '[data-list]') => all(`${box} [data-hit]`).map(({ dataset }) => dataset.hit);
  const inWindow = () => matchMedia('(min-width: 56.25em) and (min-height: 30em)').matches; // the task and the scene scroll inside themselves
  // What an element is called: its own label, or the words of the <label> or the <legend> around it.
  const nameOf = el => {
    const label = el.closest('label');
    const words = el.getAttribute('aria-label') || (label ? [...label.childNodes].filter(node => !node.contains(el)).map(node => node.textContent).join(' ') : el.textContent);
    return words.replace(/[\s\u00a0]+/g, ' ').trim();
  };
  // How often the browser would read a line aloud: every change of a region with role="status".
  function listen(selector) {
    const el = find(selector);
    equal([el?.getAttribute('role'), el?.getAttribute('aria-live')], ['status', null], `the role of ${selector}`);
    const seen = [];
    new MutationObserver(() => seen.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
    return { el, async read() { await frames(); return [document.contains(el), seen.splice(0).length]; } };
  }
  const heightOf = selector => Math.round(find(selector).getBoundingClientRect().height);
  const isWide = () => matchMedia('(min-width: 56.25em)').matches;

  // ---------- The scene ----------

  check('time', 'a period changes the number and moves nothing', async () => {
    const line = find('[data-status]');
    const height = heightOf('.panel');
    for (const [period, words] of [['night', 'Найдено: 9'], ['24h', 'Найдено: 11'], ['7d', 'Найдено: 12'], ['15m', 'Найдено: 0']]) {
      const input = find(`[name="finder-period"][value="${period}"]`);
      input.focus();
      input.click();
      await frames();
      equal(text('[data-status] strong'), words, period);
      equal(all('[data-period]').filter(view => view.checkVisibility({ visibilityProperty: true })).map(({ dataset }) => dataset.period), [period], 'the visible view');
      // On a phone the words of a longer period may take one line more.
      if (isWide()) equal(heightOf('.panel'), height, `the height for ${period}`);
    }
    equal([find('[data-status]') === line, document.activeElement.value], [true, '15m'], 'the line that is read aloud and the focus stay');
  });

  check('narrow', 'conditions are switched in any order, and the last one has the accent', async () => {
    const height = heightOf('.panel');
    const { top } = find('.panel').getBoundingClientRect();
    const accent = () => find('[data-live] .finder__accent')?.textContent || '';
    for (const [id, count, last] of [['login', 3, 'event.code: "4624"'], ['host', 2, 'host.name: "SRV-02"'], ['backup', 1, 'not user.name: "svc-backup"'], ['backup', 2, 'host.name: "SRV-02"'], ['login', 9, 'host.name: "SRV-02"'], ['host', 11, '']]) {
      find(`[name="finder-switch"][value="${id}"]`).click();
      await frames();
      equal([text('[data-status]'), hits('[data-live]').length, accent()], [`Найдено: ${count} из 11`, count, last], id);
      equal(find('.panel').getBoundingClientRect().top, top, 'the panel stays in its place');
      if (isWide() && window.innerHeight >= 760) equal(heightOf('.panel'), height, 'the height');
    }
  });

  check('narrow', 'the server without the backups: all eight records are in sight', async () => {
    if (!inWindow()) return;
    for (const id of ['host', 'backup']) find(`[name="finder-switch"][value="${id}"]`).click();
    await frames();
    const box = find('.lesson__scroll');
    equal([hits('[data-live]').length, box.scrollTop, box.hasAttribute('data-below')], [8, 0, false], 'nothing is left below');
  });

  check('empty', 'the known record stays in the query when the query changes', () => {
    const status = find('[data-words]');
    const look = () => [text('[data-count]'), text('[data-kql] [data-live]'), hits()];
    press('known');
    equal(look(), ['Найдено: 0', 'package.name: "netpult" and host.name: "PC-074"', []], 'the query of the agent');
    find('[name="finder-query"][value="fixed"]').click();
    equal([...look(), text('[data-key="known"]')], ['Найдено: 1', 'package.name: "NetPult" and host.name: "PC-074"', ['r07'], 'Искать на всех компьютерах'], 'the repaired one');
    equal(find('[data-words] [data-reply]') !== null, true, 'the reply to the agent');
    press('known');
    equal([...look(), text('[data-key="known"]')], ['Найдено: 4', 'package.name: "NetPult"', ['r05', 'r06', 'r07', 'r18'], 'Проверить на PC-074'], 'all computers');
    equal([find('[data-words]') === status, status.getAttribute('role'), document.querySelectorAll('[data-words] [data-reply]').length], [true, 'status', 0], 'the words are in the same place');
  });

  // ---------- Read aloud ----------

  check('time', 'the number and the period are read once after every choice', async () => {
    const status = listen('[data-status]');
    find('[name="finder-period"][value="night"]').click();
    equal([await status.read(), text('[data-status]')], [[true, 1], 'Найдено: 9 3 марта, 02:00–04:00'], 'the night');
    equal(all('[name="finder-period"]').map(nameOf), ['15 минут', 'Ночь, 02:00\u2060–\u206004:00', '24 часа', '7 дней'], 'the names of the periods');
    equal([find('fieldset legend').textContent, find('.finder__bars').closest('[aria-hidden="true"]') !== null], ['Период', true], 'the group, and the bars are silent');
  });

  check('narrow', 'the number is read once after every switch, the same number is not', async () => {
    const status = listen('[data-status]');
    const flip = id => find(`[name="finder-switch"][value="${id}"]`).click();
    flip('backup');
    equal([await status.read(), text('[data-status]')], [[true, 1], 'Найдено: 9 из 11'], 'without the backups');
    flip('login');
    equal(await status.read(), [true, 1], 'one record');
    flip('host');
    equal([await status.read(), text('[data-status]')], [[true, 0], 'Найдено: 1 из 11'], 'still one record');
    equal([find('fieldset legend').textContent, ...all('[name="finder-switch"]').map(nameOf)], ['Условия', 'Только сервер SRV-02', 'Без svc-backup', 'Только успешные входы'], 'the names of the switches');
  });

  check('empty', 'the number and the words are read once, and only when they change', async () => {
    const [count, words] = [listen('[data-count]'), listen('[data-words]')];
    press('known');
    equal([await count.read(), await words.read()], [[true, 0], [true, 1]], 'still nothing, but other words');
    find('[name="finder-query"][value="fixed"]').click();
    equal([await count.read(), await words.read()], [[true, 1], [true, 1]], 'the record is found');
    equal(find('fieldset legend').textContent, 'Запрос', 'the group');
  });

  check('task', 'every control of the task has a name, and the number is read aloud', async () => {
    const status = listen('.finder__status');
    add(0, 'host.name', 'SRV-05');
    add(1, 'event.code', '4625');
    await status.read();
    equal(all('.task select').map(nameOf), ['Период', ...Array(2).fill(['Поле', 'Равно или не равно', 'Значение']).flat()], 'the lists');
    equal(all('[data-remove]').map(nameOf), ['Убрать условие 1', 'Убрать условие 2'], 'the buttons');
    equal(all('[data-condition] > [role="group"]').map(nameOf), ['Условие 1', 'Условие 2'], 'the groups');
    equal(all('ol > :not(li), li[role]').length, 0, 'a list holds only items');
    choose('period', 'office');
    equal([await status.read(), text('.finder__status')], [[true, 1], 'Найдено: 4'], 'the number');
    choose('value-1', '4625');
    equal(await status.read(), [true, 0], 'the same number');
  });

  // ---------- The task ----------

  check('task', 'the query is put together while the reader chooses', () => {
    equal([text('[data-status]'), text('[data-kql]'), hits()], ['Найдено: 1', 'Условий нет', ['a16']], 'at the start');
    const [status, period] = [find('[data-status]'), find('[data-key="period"]')];
    choose('period', 'office');
    equal([find('[data-key="period"]') === period, document.activeElement === period], [true, true], 'the list stays while it is used');
    press('add');
    equal([document.activeElement.dataset.key, find('[data-key="value-0"]').disabled, text('[data-status]')], ['field-0', true, 'Найдено: 10'], 'an empty condition changes nothing');
    choose('field-0', 'event.code');
    equal(all('[data-key="value-0"] option').map(option => option.textContent), ['выберите значение', '4624, успешный вход', '4625, неудачный вход', '1033, установка', '1102, журнал очищен'], 'the values of the field');
    choose('value-0', '4625');
    choose('not-0', 'not');
    equal([text('[data-kql]'), hits(), find('[data-status]') === status], ['not event.code: "4625"', ['a04', 'a11', 'a13'], true], '«not equal»');
    choose('field-0', 'host.name');
    equal([find('[data-key="value-0"]').value, text('[data-kql]')], ['', 'Условий нет'], 'another field has other values');
  });

  check('task', 'conditions come and go with the focus, and the draft is kept', async () => {
    add(0, 'host.name', 'SRV-05');
    add(1, 'event.code', '4625');
    add(2, 'user.name', 'admin', 'not');
    equal(find('[data-key="add"]').disabled, true, 'three conditions at most');
    press('remove-1');
    equal([document.activeElement.dataset.key, find('[data-key="value-1"]').value, find('[data-key="add"]').disabled], ['field-1', 'admin', false], 'after removing the middle one');
    const query = text('[data-kql]');
    await go('#/');
    await go(Course.stepHref('elk', 'task'));
    equal([text('[data-kql]'), find('[data-key="not-1"]').value], [query, 'not'], 'the draft after coming back');
    press('remove-1');
    press('remove-0');
    equal([document.activeElement.dataset.key, all('[data-condition]').length, saved().draft[0].conditions], ['add', 0, []], 'after removing the last one');
  });

  check('task', 'an unfinished answer is not an attempt', () => {
    send();
    equal(text('[data-pending]'), 'Добавьте хотя бы одно условие', 'no conditions');
    press('add');
    send();
    equal(text('[data-pending]'), 'Условие 1: выберите поле', 'no field');
    choose('field-0', 'host.name');
    equal(find('[data-pending]').textContent, '', 'the words go away with a change');
    send();
    equal([text('[data-pending]'), saved().attempts || 0], ['Условие 1: выберите значение', 0], 'no value');
  });

  check('task', 'one wrong record is named and marked until the query changes', () => {
    choose('period', 'office');
    add(0, 'event.code', '4625');
    send();
    equal([text('.result__named strong').replace(/[@\w.]+: /g, ''), all('.is-wrong').map(({ dataset }) => dataset.hit), document.querySelectorAll('.mark').length], ['05.03 01:15 · SRV-06 4625, неудачный вход · admin', ['a07'], 1], 'the record');
    equal([saved().attempts, text('.is-wrong .mark')], [1, 'Эта запись с SRV-06. В задании названа другая машина.'], 'attempts, and the reason stands under the record');
    equal(find('.result__named').getBoundingClientRect().width > 1, !inWindow(), 'the message repeats the reason only where the page scrolls');
    add(1, 'host.name', 'SRV-05');
    equal([hits(), document.querySelectorAll('.is-wrong, .mark').length], [['a05', 'a06', 'a08', 'a10'], 0], 'no mark on the changed list');
    send();
    equal([document.querySelectorAll('.result--ok').length, saved().done, document.querySelectorAll('.review__item').length], [1, true, 4], 'the credit');
  });

  for (const [name, period, fields, record] of [['the first record', '24h', [['host.name', 'SRV-05']], 'a01'], ['a record further down', 'office', [['user.name', 'svc-backup', 'not']], 'a07']]) {
    check('task', `after an error the reason and the number are in sight: ${name}`, async () => {
      if (!inWindow()) return;
      choose('period', period);
      fields.forEach(([field, value, not], index) => add(index, field, value, not));
      send();
      await frames();
      const { top, bottom } = find('.task__scroll').getBoundingClientRect();
      const fade = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;
      const seen = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= top - 1 && r.bottom <= bottom - fade + 1; };
      equal([find('.is-wrong').dataset.hit, seen(find('.is-wrong .mark')), seen(find('.finder__count')), seen(find('[data-key="period"]'))], [record, true, true, true], 'the reason, the number and the period');
      equal(document.activeElement.matches('.result'), true, 'the message has the focus');
    });
  }

  check('task', 'nothing found: the query is marked', () => {
    add(0, 'host.name', 'SRV-05');
    add(1, 'host.name', 'SRV-06');
    send();
    equal([text('.result__named > p:last-child'), find('.result__named').getBoundingClientRect().width > 1, document.querySelectorAll('.finder__asked.is-wrong .mark').length], ['Одно поле не может быть равно двум значениям сразу.', true, 1], 'the reason');
    press('remove-1');
    equal(document.querySelectorAll('.is-wrong').length, 0, 'the mark goes away');
  });

  check('task', 'another query with the same records earns the credit', () => {
    choose('period', 'office');
    add(0, 'host.name', 'SRV-05');
    add(1, 'event.code', '4624', 'not');
    add(2, 'event.code', '1033', 'not');
    send();
    equal([saved().done, text('.review__item strong')], [true, 'Ваш запрос'], 'solved');
  });

  check('task', 'the third error closes the variant, the next one is another task', () => {
    add(0, 'host.name', 'SRV-05');
    for (const period of ['24h', 'as-is', 'office']) { choose('period', period); send(); }
    equal([saved().attempts, find('[data-parts]').disabled, document.querySelectorAll('.mark').length, hits().length], [3, true, 0, 6], 'closed, with the last answer in sight');
    find('.task__result [data-solution]').click();
    equal(all('.review__item strong').map(el => el.textContent), ['Период', 'Компьютер', 'Событие', 'Нужные записи'], 'the solution');
    find('[data-actions] button').click();
    equal([text('.finder__goal p:last-child').startsWith('Успешные входы на сервер SRV-08'), text('[data-kql]')], [true, 'Условий нет'], 'the second variant');
  });

  check('task', 'the conditions and what they find are in sight together', async () => {
    if (!isWide()) return;
    choose('period', '24h');
    add(0, 'event.code', '1102', 'not');
    const box = find('.task__scroll');
    box.scrollTop = box.scrollHeight;
    await frames();
    const { top, bottom } = box.getBoundingClientRect();
    const inSight = el => { const r = el.getBoundingClientRect(); return r.bottom > top && r.top < bottom; };
    equal([inSight(find('[data-key="period"]')), inSight(find('.finder__count')), inSight(all('[data-hit]').at(-1))], [true, true, true], 'the period, the number and the last record');
    box.scrollTop = 60;
    await frames();
    equal([box.matches('[data-above][data-below]'), getComputedStyle(box).maskImage.startsWith('linear-gradient(to top')], [true, true], 'the head is not washed out in the middle of the scroll');
  });
})(globalThis.Course);
