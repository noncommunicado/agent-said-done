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

  // Commands for the other system
  for (const chapter of Course.chapters) {
    chapter.steps.forEach(({ scene }, index) => {
      if (scene?.type !== 'guide') return;
      Course.auditStates.push({
        route: `#/${chapter.number}/${index + 1}`,
        name: 'macos',
        async run() {
          await pause();
          set(need('[name=os][value=macos]'), true);
        }
      });
    });
  }

  // The page «Итоги курса»: nothing done (the page without a state), a part, everything but one chapter, everything.
  for (const [name, isDone] of Object.entries({ 'a part': index => index < 4, 'one skipped': index => index !== 4, 'chapter 9 skipped': index => index !== 8, everything: () => true })) {
    Course.auditStates.push({
      route: '#/finish',
      name,
      async run() {
        const state = JSON.parse(localStorage.getItem(KEY));
        state.chapters = Object.fromEntries(Course.outline.filter((item, index) => isDone(index)).map(({ id }) => [id, { done: true }]));
        localStorage.setItem(KEY, JSON.stringify(state));
        window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
        window.location.hash = '#/';
        await pause();
        window.location.hash = '#/finish';
        await pause();
        need('.finish__skills');
      }
    });
  }

  // The home page with the way to the results
  Course.auditStates.push({
    route: '#/',
    name: 'one skipped',
    async run() {
      const state = JSON.parse(localStorage.getItem(KEY));
      state.chapters = Object.fromEntries(Course.outline.filter((item, index) => index !== 4).map(({ id }) => [id, { done: true }]));
      localStorage.setItem(KEY, JSON.stringify(state));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
      await pause();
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
})(globalThis.Course);
