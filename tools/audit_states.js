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
    dialog: {
      right: part => Object.fromEntries(part.forks.map(fork => [fork.id, fork.options.find(option => option.correct).id])),
      wrong: part => [1, 2].map(place => Object.fromEntries(part.forks.map(fork => [fork.id, fork.options.filter(option => !option.correct)[place - 1].id]))),
      put(el, part, answer) {
        const restart = el.querySelector('[data-restart]');
        if (restart) restart.click();
        for (const fork of part.forks) if (answer[fork.id]) el.querySelector(`[data-option="${answer[fork.id]}"]`).click();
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
        'tab 3, accepted'(el) {
          el.querySelectorAll('[data-tab]')[2].click();
          el.querySelectorAll('[data-accept]')[2].click();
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
      for (const [name, run] of [...Object.entries(STATES), ...more]) {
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
})(globalThis.Course);
