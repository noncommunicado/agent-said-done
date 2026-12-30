// States of the tasks for the layout audit. The tool loads this file into the page by itself, the site never does.
// Every variant of every chapter task is opened untouched, with errors, with the hint, with the solution and solved.
(function (Course) {
  'use strict';

  // How to answer a task of each kind. A new kind of task needs its own entry here:
  //   right(part)     the correct answer
  //   wrong(part)     two different complete answers with errors
  //   put(el, part, answer)   sets the controls of the part
  const set = (input, checked) => { if (input.checked !== checked) input.click(); };
  const outputOf = ({ report, manual }) => ['REPORT', ...report, 'CHECK MANUALLY', ...manual].join('\n');
  const ANSWERS = {
    select: {
      right: part => part.items.filter(item => item.correct).map(item => item.id),
      wrong: part => [part.items.map(item => item.id), part.items.filter(item => !item.correct).map(item => item.id)],
      put(el, part, answer) {
        for (const input of el.querySelectorAll('input')) set(input, answer.includes(input.value));
      }
    },
    assign: {
      right: part => Object.fromEntries(part.items.map(item => [item.id, item.bucket])),
      wrong(part) {
        const next = bucket => part.buckets[(part.buckets.indexOf(bucket) + 1) % part.buckets.length];
        const all = Object.fromEntries(part.items.map(item => [item.id, next(item.bucket)]));
        return [all, { ...all, [part.items[0].id]: part.items[0].bucket }];
      },
      put(el, part, answer) {
        for (const input of el.querySelectorAll('input')) if (answer[input.closest('[data-id]').dataset.id] === input.value) set(input, true);
      }
    },
    final: {
      right: part => ({ output: outputOf(Course.controlAnswer), ticks: part.checklist.length }),
      wrong: () => [{ output: 'REPORT\nCHECK MANUALLY', ticks: 6 }, { output: 'REPORT\nPC-011\nCHECK MANUALLY', ticks: 2 }],
      put(el, part, { output, ticks }) {
        const field = el.querySelector('[name=output]');
        field.value = output;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        el.querySelectorAll('[name=checklist]').forEach((input, index) => set(input, index < ticks));
      },
      // More looks of this kind: a message instead of an output, a list with gaps, all hints
      more: {
        message(el, part) {
          ANSWERS.final.put(el, part, { output: 'Traceback (most recent call last):\n  File "find_software.py", line 131, in <module>', ticks: 5 });
          need('.task button[type=submit]').click();
          need('.result--note');
        },
        'changed lines'(el, part) {
          ANSWERS.final.put(el, part, { output: 'REPORT\nPC-011 5.1\nCHECK MANUALLY', ticks: 5 });
          need('.task button[type=submit]').click();
          need('.result--note');
        },
        'without ticks'(el, part) {
          ANSWERS.final.put(el, part, { ...ANSWERS.final.right(part), ticks: 0 });
          need('.task button[type=submit]').click();
          need('.final__left');
        },
        'all hints'(el, part) {
          ANSWERS.final.put(el, part, ANSWERS.final.wrong()[0]);
          need('.task button[type=submit]').click();
          for (let i = 0; i < 3; i += 1) need('[data-hint]').click();
          if (document.querySelector('[data-hint]')) throw new Error('a fourth hint is offered');
        }
      }
    },
    catch: {
      // One record for every faulty script of the course, and two sets that miss something: an expectation, a script.
      right: () => [['5.10', 0, 'silent'], ['4.9', 1603, 'silent'], ['5.2', 0, 'silent'], [null, 0, 'manual']],
      wrong: () => [[['5.1', 0, 'report'], ['5.10', 0, 'report'], [null, 0, 'manual'], ['5.3', 1603, 'silent']], [['5.1', 0, 'report'], ['5.3', 1603, 'silent']]],
      put(el, part, answer) {
        const buttons = name => el.querySelectorAll(`[data-key^="${name}"]`);
        while (buttons('remove-').length > 1) buttons('remove-')[0].click();
        while (buttons('remove-').length < answer.length) buttons('add')[0].click();
        answer.forEach(([version, status, expected], index) => {
          for (const [field, value] of Object.entries({ name: 'NetPult', version: version ?? 'none', status, expected })) {
            const select = el.querySelector(`[data-key="${field}-${index}"]`);
            select.value = value;
            select.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      },
      // More looks of this kind: one script is caught, two are not
      more: {
        progress(el, part) {
          ANSWERS.catch.put(el, part, [['5.10', 0, 'silent'], ['5.3', 1603, 'silent']]);
          need('.task button[type=submit]').click();
          need('.catch__evidence');
        }
      }
    },
    search: {
      right: ({ right: { period, conditions } }) => ({ period, conditions }),
      // The last period with only the first condition finds too much, the first period with the whole answer finds nothing.
      wrong: ({ periods, right }) => [
        { period: Course.search.idOf(periods.at(-1)), conditions: right.conditions.slice(0, 1) },
        { period: Course.search.idOf(periods[0]), conditions: right.conditions }
      ],
      put(el, part, { period, conditions }) {
        const choose = (key, value) => {
          const list = el.querySelector(`[data-key="${key}"]`);
          list.value = value;
          list.dispatchEvent(new Event('input', { bubbles: true }));
        };
        while (el.querySelector('[data-remove]')) el.querySelector('[data-remove]').click();
        choose('period', period);
        conditions.forEach(({ field, value, not }, index) => {
          el.querySelector('[data-key="add"]').click();
          choose(`field-${index}`, field);
          choose(`not-${index}`, not ? 'not' : '');
          choose(`value-${index}`, value);
        });
      },
      // More looks of this kind: three conditions with a long list, a condition that is only begun, too few records
      more: {
        'long values'(el, part) {
          ANSWERS.search.put(el, part, { period: Course.search.idOf(part.periods[2]), conditions: [{ field: 'event.code', value: '1033' }, { field: 'package.name', value: 'NetPult', not: true }] });
        },
        'three conditions'(el, part) {
          const conditions = Object.entries(part.values).slice(1).map(([field, values]) => ({ field, value: values.at(-1), not: true }));
          ANSWERS.search.put(el, part, { period: Course.search.idOf(part.periods.at(-1)), conditions });
          if (!el.querySelector('[data-key="add"]').disabled) throw new Error('a fourth condition is offered');
        },
        'half a condition'(el, part) {
          ANSWERS.search.put(el, part, { ...ANSWERS.search.right(part), conditions: [{ field: Object.keys(part.values)[0], value: '' }] });
          need('.task button[type=submit]').click();
          if (!need('[data-pending]').textContent) throw new Error('half a condition was accepted');
        },
        'too few'(el, part) {
          const { period, conditions } = ANSWERS.search.right(part);
          ANSWERS.search.put(el, part, { period, conditions: [...conditions, { field: 'user.name', value: 'farm-admin' }] });
          need('.task button[type=submit]').click();
          need('.finder__asked.is-wrong');
        }
      }
    },
    dialog: {
      right: part => Object.fromEntries(part.forks.map(fork => [fork.id, fork.options.find(option => option.correct).id])),
      wrong: part => [1, 2].map(place => Object.fromEntries(part.forks.map(fork => [fork.id, fork.options.filter(option => !option.correct)[place - 1].id]))),
      put(el, part, answer) {
        const restart = el.querySelector('[data-restart]');
        if (restart) restart.click();
        for (const fork of part.forks) if (answer[fork.id] && !el.querySelector(`[data-fork="${fork.id}"]`)) el.querySelector(`[data-option="${answer[fork.id]}"]`).click();
      },
      // More looks of this kind: a conversation in the middle
      more: { halfway(el, part) { const [first, second] = part.forks; ANSWERS.dialog.put(el, part, { [first.id]: first.options.at(-1).id, [second.id]: second.options[0].id }); } }
    },
    verdict: {
      right: part => ({
        accepted: part.solutions.find(({ accept }) => accept).id,
        proof: Object.fromEntries(part.solutions.filter(({ accept }) => !accept).map(({ id, evidence }) => [id, [evidence].flat()[0]]))
      }),
      wrong(part) {
        const lines = (solution, place) => part.evidence.filter(line => line.solution === solution.id).at(place).id;
        const bad = part.solutions.find(({ accept }) => !accept);
        const good = ANSWERS.verdict.right(part);
        const others = part.solutions.filter(solution => solution !== bad);
        return [
          { accepted: bad.id, proof: Object.fromEntries(others.map(solution => [solution.id, lines(solution, 0)])) },
          { ...good, proof: Object.fromEntries(Object.keys(good.proof).map(id => [id, lines({ id }, 0)])) }
        ];
      },
      put(el, part, { accepted, proof }) {
        el.querySelector(`[data-accept][value="${accepted}"]`).click();
        for (const id of Object.values(proof)) el.querySelector(`[data-proof][value="${id}"]`).click();
      },
      more: {
        'tab 2': el => el.querySelectorAll('[data-tab]')[1].click(),
        'tab 2, changes'(el) {
          ANSWERS.verdict.more['tab 2'](el);
          el.querySelector('[data-panel]:not([hidden]) .proofs__code').scrollIntoView({ block: 'center' });
        },
        'tab 3, accepted'(el) {
          el.querySelectorAll('[data-tab]')[2].click();
          el.querySelectorAll('[data-accept]')[2].click();
        }
      }
    }
  };

  const KEY = 'agent-said-done:v1';
  const { go, until } = window.auditWait;
  const need = selector => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`no ${selector} on the page`);
    return el;
  };

  // Puts other chapters into the storage, as if they came from a file: they win over what the page remembers.
  function putChapters(chapters) {
    const state = JSON.parse(localStorage.getItem(KEY)) || { version: 1 };
    localStorage.setItem(KEY, JSON.stringify({ ...state, chapters, began: (state.began || 0) + 1 }));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
  }
  const chaptersDone = isDone => Object.fromEntries(Course.outline.filter(({ id }, index) => isDone(index, id)).map(({ id }) => [id, { done: true }]));

  // Opens the step again with the given variant, as if the reader came back to it.
  async function open(chapter, route, variant) {
    const { chapters } = JSON.parse(localStorage.getItem(KEY)) || { chapters: {} };
    putChapters({ ...chapters, [chapter.id]: { step: 1, variant } });
    await go('#/');
    await go(route);
  }

  function answer(parts, choose) {
    parts.forEach((part, index) => ANSWERS[part.kind].put(need(`[data-part="${index}"]`), part, choose(ANSWERS[part.kind], part)));
    need('.task button[type=submit]').click();
  }

  const err = (parts, times) => {
    for (let i = 0; i < times; i += 1) answer(parts, (kind, part) => kind.wrong(part)[i % 2]);
    need('.result--bad');
  };

  const STATES = {
    fresh: () => need('.task'),
    unanswered() {
      need('.task button[type=submit]').click();
      if (!need('[data-pending]').textContent) throw new Error('an empty answer was accepted');
    },
    errors: parts => err(parts, 1),
    hint(parts) {
      err(parts, 2);
      need('[data-hint]').click();
      need('[data-hint-text]');
    },
    help: parts => err(parts, 3),
    solution(parts) {
      err(parts, 3);
      need('[data-solution]').click();
      need('.review');
    },
    solved(parts) {
      answer(parts, (kind, part) => kind.right(part));
      need('.result--ok');
    }
  };

  Course.auditTools = { ANSWERS, open }; // also for tests/walk.test.js
  Course.auditStates ||= [];

  // Scenes with switches: everything on, everything off.
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'access') return;
      for (const on of [true, false]) {
        Course.auditStates.push({
          route: `#/${chapter.number}/${index + 1}`,
          name: `tools ${on ? 'on' : 'off'}`,
          run() {
            need('.access');
            for (const input of document.querySelectorAll('.access input')) set(input, on);
          }
        });
      }
    });
  }

  // The search screen: every period, all conditions, every query with and without the known record.
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'search') return;
      const add = (name, run) => Course.auditStates.push({ route: `#/${chapter.number}/${index + 1}`, name, run });
      const choose = (kind, id) => set(need(`[name="finder-${kind}"][value="${id}"]`), true);
      const { periods = [], queries = [], switches } = scene.props;
      for (const id of periods.map(Course.search.idOf)) add(`period ${id}`, () => choose('period', id));
      if (switches) add('all conditions', () => { for (const { id } of switches) choose('switch', id); });
      for (const { id } of queries) {
        add(`query ${id}`, () => choose('query', id));
        add(`query ${id}, known record`, () => { choose('query', id); need('[data-key="known"]').click(); });
      }
    });
  }

  // The scenes with frames: every frame after the first one.
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'flow') return;
      for (let frame = 2; frame <= scene.props.frames.length; frame += 1) {
        Course.auditStates.push({
          route: `#/${chapter.number}/${index + 1}`,
          name: `frame ${frame}`,
          run() {
            for (let i = 1; i < frame; i += 1) need('.frames [data-key="next"]').click();
          }
        });
      }
    });
  }

  // The chats of chapter «Как поставить задачу»: every message sent, every piece of a request.
  const CLICKS = {
    builder: () => ({ sent: ['[data-send]', 1] }),
    chat: ({ live, messages }) => (live ? Object.fromEntries(messages.filter(({ from }) => from === 'you').map((_, i) => [`${i + 1} sent`, ['[data-send]', i + 1]])) : {}),
    passages: ({ pieces }) => Object.fromEntries(pieces.slice(1).map((_, i) => [`piece ${i + 2}`, ['[data-key="next"]', i + 1]])),
    draft: () => ({ sample: ['.draft__sample > summary', 1] })
  };
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      for (const [name, [button, times]] of Object.entries(CLICKS[scene?.type]?.(scene.props) || {})) {
        Course.auditStates.push({ route: `#/${chapter.number}/${index + 1}`, name, run() { for (let i = 0; i < times; i += 1) need(button).click(); } });
      }
    });
  }

  // The scenes about tests: every run, every kind of a test, every case.
  const pressRun = script => { need(`.run input[value="${script}"]`).click(); need('[data-run]').click(); };
  const LOOKS = {
    'tests-run': () => ({ before: () => pressRun('before'), after: () => pressRun('after'), both() { pressRun('before'); pressRun('after'); } }),
    'tests-levels': ({ levels }) => Object.fromEntries(levels.map(({ id }) => [id, () => need(`[name=tests-level][value="${id}"]`).click()])),
    'tests-signs': ({ cases }) => Object.fromEntries(cases.map(({ id }) => [id, () => need(`[data-tab="${id}"]`).click()]))
  };
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      for (const [name, run] of Object.entries(LOOKS[scene?.type]?.(scene.props) || {})) Course.auditStates.push({ route: `#/${chapter.number}/${index + 1}`, name, run });
    });
  }

  // Commands for the other system
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'guide' || !scene.props.rows.some(({ commands = [] }) => commands.some(command => typeof command !== 'string'))) return;
      Course.auditStates.push({
        route: `#/${chapter.number}/${index + 1}`,
        name: 'macos',
        run() {
          set(need('[name=os][value=macos]'), true);
        }
      });
    });
  }

  // The page «Итоги курса»: nothing done (the page without a state), a part, everything but one chapter, everything.
  for (const [name, isDone] of Object.entries({ 'a part': index => index < 4, 'one skipped': index => index !== 4, 'ch09 skipped': (index, id) => id !== 'ch09', everything: () => true })) {
    Course.auditStates.push({
      route: '#/finish',
      name,
      async run() {
        putChapters(chaptersDone(isDone));
        await go('#/');
        await go('#/finish');
        need('.finish__skills');
      }
    });
  }

  // The guide to the site, every card
  Course.tour.cards.forEach((card, index) => Course.auditStates.push({
    route: '#/',
    name: `guide ${index + 1}`,
    run() {
      need('[data-open-tour]').click();
      for (let i = 0; i < index; i += 1) need('.tour .button--primary').click();
      if (need('.tour h2').textContent !== card.title) throw new Error('another card is open');
    }
  }));

  // The home page with the way to the results
  Course.auditStates.push({
    route: '#/',
    name: 'one skipped',
    async run() {
      putChapters(chaptersDone(index => index !== 4));
      need('.home__progress a[href="#/finish"]');
    }
  });

  // The page «Подготовка»: both systems with all help open, and a browser that refuses to copy.
  for (const os of ['windows', 'macos']) {
    Course.auditStates.push({
      route: '#/prepare',
      name: os,
      run() {
        set(need(`[name=os][value=${os}]`), true);
        for (const help of document.querySelectorAll('.help')) help.open = true;
      }
    });
  }
  Course.auditStates.push({
    route: '#/prepare',
    name: 'all ticked',
    run() {
      for (const input of document.querySelectorAll('[name=prepared]')) set(input, true);
      const summaries = [...document.querySelectorAll('[data-summary]')];
      if (summaries.length !== 2 || !summaries.every(el => el.textContent.startsWith('Всё готово'))) throw new Error('the page does not say that all is ready');
      const isReady = Course.chapters.some(({ id }) => id === 'ch11');
      if (summaries.some(el => Boolean(el.querySelector(`a[href="${Course.stepHref('ch11')}"]`)) !== isReady)) throw new Error('the way to ch11 is wrong');
    }
  });
  Course.auditStates.push({
    route: '#/prepare',
    name: 'copy refused',
    async run() {
      const refuse = () => Promise.reject(new Error('refused'));
      const keep = [navigator.clipboard?.writeText, document.execCommand];
      if (navigator.clipboard) navigator.clipboard.writeText = refuse;
      document.execCommand = () => false;
      need('[data-copy]').click();
      await until(() => document.querySelector('.command__status.message--bad'), 'words about the refusal');
      if (navigator.clipboard) navigator.clipboard.writeText = keep[0];
      document.execCommand = keep[1];
      if (window.getSelection().toString().trim() !== 'git --version') throw new Error('the command is not selected');
    }
  });

  for (const chapter of Course.chapters) {
    const index = chapter.steps.findIndex(step => step.task);
    if (index < 0) continue;
    const route = `#/${chapter.number}/${index + 1}`;
    chapter.steps[index].task.variants.forEach(({ parts }, variant) => {
      const unknown = parts.find(part => !ANSWERS[part.kind]);
      if (unknown) {
        Course.auditStates.push({ route, name: `variant ${variant + 1}`, run() { throw new Error(`add "${unknown.kind}" to ANSWERS in tools/audit_states.js`); } });
        return;
      }
      const more = parts.flatMap((part, index) => Object.entries(ANSWERS[part.kind].more || {})
        .map(([name, look]) => [name, () => look(need(`[data-part="${index}"]`), part)]));
      const isSecret = parts.some(part => Course.tasks.view(part.kind).isSecret); // its solution is never offered
      for (const [name, run] of [...Object.entries(STATES).filter(([state]) => !(isSecret && state === 'solution')), ...more]) {
        Course.auditStates.push({
          route,
          name: `variant ${variant + 1} ${name}`,
          async run() {
            await open(chapter, route, variant);
            await run(parts);
          }
        });
      }
    });
  }

  // ---------- Hints for the other agent ----------

  Course.chapters.forEach(({ number, steps }) => steps.forEach(({ scene, facts }, index) => {
    if (!(scene && scene.type === 'where') && !(facts && JSON.stringify(facts).includes('data-for-agent'))) return;
    Course.auditStates.push({
      route: `#/${number}/${index + 1}`,
      name: 'the other agent',
      run() {
        const other = [...document.querySelectorAll('[data-agent-option]')].find(option => !option.checked);
        other.click();
        if (document.documentElement.dataset.agent !== other.value) throw new Error('the switch did not work');
      }
    });
  }));

  // ---------- Popover on a term, glossary and search ----------

  const type = (field, text) => {
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };

  function tap(el) {
    const { left, top } = el.getClientRects()[0];
    const where = { bubbles: true, cancelable: true, pointerType: 'touch', clientX: left + 1, clientY: top + 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', where));
    el.dispatchEvent(new PointerEvent('click', where));
  }

  function needPopover(term) {
    const word = term.getBoundingClientRect();
    const box = need('.popover:popover-open').getBoundingClientRect();
    if (box.top < word.bottom && box.bottom > word.top) throw new Error('the popover covers its word');
  }

  // The term with the longest explanation, pinned to a corner of the window.
  function pinTerm(corner) {
    const { id, ru } = Course.glossary.toSorted((a, b) => b.text.length - a.text.length)[0];
    const place = document.createElement('p');
    place.dataset.overlapOk = 'a term at the edge of the window, only for this audit';
    place.style.cssText = `position: fixed; z-index: 9; ${corner}`;
    place.innerHTML = `<a data-term="${id}" href="#/glossary/${id}">${ru}</a>`;
    document.body.append(place);
    return place.firstElementChild;
  }

  for (const [name, corner] of Object.entries({
    'at the bottom right': 'right: 0; bottom: 0',
    'at the bottom left': 'left: 0; bottom: 0',
    'at the top right': 'right: 0; top: 0',
    'in the middle': 'left: 50%; top: 50%'
  })) {
    Course.auditStates.push({
      route: '#/finish',
      name: `term ${name}`,
      run() {
        const term = pinTerm(corner);
        tap(term);
        needPopover(term);
      }
    });
  }

  // One step with a term is enough: the popover is the same everywhere.
  const hasTerm = ({ body, task }) => body.includes('data-term') && !task;
  const explained = Course.chapters.find(({ steps }) => steps.some(hasTerm));
  if (explained) {
    const route = `#/${explained.number}/${explained.steps.findIndex(hasTerm) + 1}`;
    for (const [name, open] of [['term focused', term => term.focus()], ['term tapped', tap]]) {
      Course.auditStates.push({
        route,
        name,
        run() {
          const term = need('.lesson__side a[data-term]');
          term.scrollIntoView({ block: 'center' });
          open(term);
          needPopover(term);
        }
      });
    }
  }

  // From 1100 px the field is in the header, below that in the drawer.
  function search(text) {
    if (!matchMedia('(min-width: 68.75em)').matches) need('[data-menu]').click();
    const field = [...document.querySelectorAll('[data-search] input')].find(input => input.checkVisibility());
    field.focus();
    type(field, text);
    return field;
  }

  const busyPage = Course.chapters.some(({ id }) => id === 'ch01') ? Course.stepHref('ch01', 'rule') : '#/'; // the list lies over a drawing, a text and buttons
  Course.auditStates.push(
    {
      route: busyPage,
      name: 'search',
      run() {
        const field = search('агент');
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        need('[role=option][aria-selected=true]');
      }
    },
    {
      route: busyPage,
      name: 'search without results',
      run() {
        search('оченьдлинноесловокоторогонигдевкурсенетинебудет');
        if (![...document.querySelectorAll('[data-empty]')].some(item => item.checkVisibility())) throw new Error('no words about the empty result');
      }
    },
    { route: '#/glossary/test', name: 'one term', run: () => need('.entry[aria-current]') },
    { route: '#/glossary/no-such-term', name: 'unknown term', run: () => need('.glossary .callout') },
    { route: '#/glossary', name: 'filtered', run() { type(need('[data-filter]'), 'mcp'); need('.entry'); } },
    { route: '#/glossary', name: 'filtered to nothing', run() { type(need('[data-filter]'), 'оченьдлинноесловокоторогонигдевкурсенетинебудет'); need('.empty'); } }
  );

  // ---------- Memos and links ----------

  // Presses «Скопировать» in a browser that allows it or not, and waits for the words about the result.
  async function copy(isAllowed) {
    navigator.clipboard.writeText = async () => { if (!isAllowed) throw new Error('not allowed'); };
    if (!isAllowed) document.execCommand = () => false;
    need('[data-copy]').click();
    await until(() => document.querySelector(`[data-message].message--${isAllowed ? 'ok' : 'bad'}`), 'words about the result');
  }

  for (const { id } of Course.memos) Course.auditStates.push({ route: `#/memos/${id}`, name: 'memo', run: () => need('.memo [data-print]') });
  Course.auditStates.push(
    { route: '#/memos/request', name: 'copied', run: () => copy(true) },
    { route: '#/memos/request', name: 'copying refused', run: () => copy(false) },
    { route: '#/memos/no-such-memo', name: 'unknown memo', run: () => need('.page .callout') },
    { route: `#/links/${Course.links.at(-1).id}`, name: 'one link', run: () => need('.entry[aria-current]') },
    { route: '#/links/no-such-link', name: 'unknown link', run: () => need('.page .callout') }
  );
})(globalThis.Course);
