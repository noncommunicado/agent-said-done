// States of the tasks for the layout audit. The tool loads this file into the page by itself, the site never does.
// Every variant of every chapter task is opened untouched, with errors, with the hint, with the solution and solved.
(function (Course) {
  'use strict';

  // How to answer a task of each kind. A new kind of task needs its own entry here:
  //   right(part)     the correct answer
  //   wrong(part)     two different complete answers with errors
  //   put(el, part, answer)   sets the controls of the part
  const set = (input, checked) => { if (input.checked !== checked) input.click(); };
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
    catch: {
      // One record for every faulty script of the course, and two sets that miss something: an expectation, a script.
      right: () => [['5.10', 0, 'silent'], ['4.9', 1603, 'silent'], ['5.2', 0, 'silent'], [null, 0, 'manual']],
      wrong: () => [[['5.1', 0, 'report'], ['5.10', 0, 'report'], [null, 0, 'manual'], ['5.3', 1603, 'silent']], [['5.10', 0, 'silent'], ['5.3', 1603, 'silent']]],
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
      }
    }
  };

  const KEY = 'agent-said-done:v1';
  const pause = () => new Promise(resolve => { setTimeout(resolve, 30); });
  const need = selector => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`no ${selector} on the page`);
    return el;
  };

  // Opens the step again with the given variant, as if the reader came back to it.
  async function open(chapter, route, variant) {
    const state = JSON.parse(localStorage.getItem(KEY));
    state.chapters[chapter.id] = { step: 1, variant };
    localStorage.setItem(KEY, JSON.stringify(state));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    window.location.hash = '#/';
    await pause();
    window.location.hash = route;
    await pause();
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

  Course.auditStates ||= [];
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
      for (const [name, run] of Object.entries(STATES)) {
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
})(globalThis.Course);
