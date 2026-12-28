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

  // Scenes with switches: everything on, everything off.
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'access') return;
      for (const on of [true, false]) {
        Course.auditStates.push({
          route: `#/${chapter.number}/${index + 1}`,
          name: `tools ${on ? 'on' : 'off'}`,
          async run() {
            await pause();
            need('.access');
            for (const input of document.querySelectorAll('.access input')) set(input, on);
          }
        });
      }
    });
  }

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
      const isReady = Course.chapters.some(({ number }) => number === 11);
      if (summaries.some(el => Boolean(el.querySelector('a[href="#/11/1"]')) !== isReady)) throw new Error('the way to chapter 11 is wrong');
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
      await pause();
      if (navigator.clipboard) navigator.clipboard.writeText = keep[0];
      document.execCommand = keep[1];
      need('.command__status.message--bad');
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
