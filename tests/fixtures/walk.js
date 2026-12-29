// Two readers for tests/walk.test.js: one answers right, the other one clicks without thinking.
// Runs in the page after tools/audit_wait.js and tools/audit_states.js, which knows how to fill in every kind of task.
(function (Course) {
  'use strict';

  const { frames, until } = window.auditWait;
  const { ANSWERS, open } = Course.auditTools;
  const find = selector => document.querySelector(selector);
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}, at ${window.location.hash}`); };
  const state = () => JSON.parse(localStorage.getItem('agent-said-done:v1'));
  const chapterOf = number => Course.chapters.find(chapter => chapter.number === number);
  const saved = number => state().chapters[chapterOf(number).id];
  const taskOf = number => chapterOf(number).steps.find(step => step.task).task;
  const boxOf = index => find(`[data-part="${index}"]`);
  const send = () => find('.task button[type=submit]').click();

  async function press(selector) {
    const { hash } = window.location;
    const { href } = find(selector);
    find(selector).click();
    await until(() => window.location.hash !== hash && window.location.href === href, `the way to ${href}`);
    await frames();
  }

  // ---------- The careful reader ----------

  const partsOf = number => taskOf(number).variants[(saved(number).variant || 0) % taskOf(number).variants.length].parts;
  const answersOf = number => partsOf(number).map((part, index) => Course.tasks.view(part.kind).read(boxOf(index).querySelector('[data-fields]'), part));

  // A right answer that is only begun.
  const HALF = {
    select: answer => answer.slice(0, 1),
    assign: answer => Object.fromEntries(Object.entries(answer).slice(0, 2)),
    catch: answer => answer.slice(0, 1),
    search: answer => ({ ...answer, conditions: answer.conditions.slice(0, 1) }),
    dialog: answer => Object.fromEntries(Object.entries(answer).slice(0, 2)),
    verdict: answer => ({ ...answer, proof: {} }),
    final: answer => ({ ...answer, ticks: 2 })
  };

  function put(number, change = (kind, answer) => answer) {
    partsOf(number).forEach((part, index) => ANSWERS[part.kind].put(boxOf(index), part, change(part.kind, ANSWERS[part.kind].right(part), part)));
  }

  const reader = {
    // Reads on with the button «Далее» until the task or the page «Итоги курса». Returns the addresses it has passed.
    async read() {
      const passed = [];
      do {
        await press('[data-next]');
        passed.push(window.location.hash);
        ok(find('main h1') && !find('.scene__failed'), 'a page that is drawn');
      } while (!find('.task') && find('[data-next]'));
      return passed;
    },
    begin: number => { put(number, (kind, answer) => HALF[kind](answer)); return JSON.stringify(answersOf(number)); },
    draft: number => JSON.stringify(answersOf(number)),
    // The right answer, not sent yet; or a wrong one, the first or the second of the two.
    fill: (number, wrong) => put(number, wrong === undefined ? undefined : (kind, answer, part) => ANSWERS[kind].wrong(part)[wrong]),
    solve(number) {
      put(number);
      send();
      ok(find('.result--ok'), 'the credit');
      ok(find('[data-next]').matches('.button--primary'), 'the main button leads on');
      return { done: saved(number).done, attempts: saved(number).attempts || 0 };
    },
    total: () => find('.split').textContent
  };

  // ---------- The careless reader ----------

  // How each kind is answered without thinking (everything marked, the first or the last option everywhere),
  // and how the feedback is followed without thinking: only the item with «Начните с этого» gets another answer.
  const setField = (record, key, option) => {
    const select = record.querySelector(`[data-field="${key}"]`);
    select.selectedIndex = option;
    select.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const nextOf = (inputs, by = 1) => inputs[(inputs.findIndex(input => input.checked) + by) % inputs.length];
  const all = (el, selector) => [...el.querySelectorAll(selector)];

  const CARELESS = {
    select: {
      start(el, part, manner) {
        const inputs = all(el, 'input');
        for (const input of manner === 'everything' ? inputs : [manner === 'first' ? inputs[0] : inputs.at(-1)]) input.click();
      },
      // Nothing named or nothing left: something is missing, so the next line gets a mark.
      follow(wrong, part, el) {
        const inputs = all(el, 'input');
        const from = wrong ? inputs.indexOf(wrong.querySelector('input')) : inputs.findLastIndex(input => input.checked);
        if (wrong) inputs[from].click();
        if (!wrong || !inputs.some(input => input.checked)) [...inputs.slice(from + 1), ...inputs].find(input => !input.checked).click();
      }
    },
    assign: {
      start(el, part, manner) {
        for (const row of all(el, '[data-id]')) all(row, 'input').at(manner === 'last' ? -1 : 0).click();
      },
      follow: wrong => nextOf(all(wrong, 'input')).click()
    },
    catch: {
      start(el, part, manner) {
        const count = manner === 'everything' ? 8 : 1;
        for (let i = 1; i < count; i += 1) find('[data-key=add]').click();
        all(boxOf(0), '[data-record]').forEach((record, index) => {
          setField(record, 'version', manner === 'last' ? record.querySelector('[data-field=version]').length - 1 : index + 1);
          setField(record, 'expected', manner === 'last' ? 3 : 1);
        });
      },
      follow(wrong) {
        if (wrong.matches('[data-record]')) {
          setField(wrong, 'expected', wrong.querySelector('[data-field=expected]').selectedIndex % 3 + 1);
          return;
        }
        if (find('[data-key=add]').disabled) return;
        find('[data-key=add]').click();
        const records = all(boxOf(0), '[data-record]');
        setField(records.at(-1), 'version', records.length);
        setField(records.at(-1), 'expected', 1);
      }
    },
    search: {
      // The first or the last of everything; or the longest period with the first computer.
      start(el, part, manner) {
        const place = manner === 'last' ? -1 : 0;
        const [field, values] = Object.entries(part.values).at(place);
        ANSWERS.search.put(el, part, { period: Course.search.idOf(part.periods.at(manner === 'first' ? 0 : -1)), conditions: [{ field, value: values.at(place) }] });
      },
      // The next period; after the last one the next value too.
      follow(wrong, part, el) {
        const { period, conditions: [{ field, value }] } = Course.tasks.view('search').read(el);
        const ids = part.periods.map(Course.search.idOf);
        const values = part.values[field];
        const next = ids[(ids.indexOf(period) + 1) % ids.length];
        ANSWERS.search.put(el, part, { period: next, conditions: [{ field, value: next === ids[0] ? values[(values.indexOf(value) + 1) % values.length] : value }] });
      }
    },
    dialog: {
      start(el, part, manner) {
        while (find('[data-option]')) all(document, '[data-option]').at(manner === 'last' ? -1 : 0).click();
      },
      follow(wrong, part) {
        const { fork } = wrong.dataset;
        const answer = Object.fromEntries(all(document, '[data-choice]').map(({ dataset }) => [dataset.fork, dataset.choice]));
        const ids = part.forks.find(({ id }) => id === fork).options.map(({ id }) => id);
        ANSWERS.dialog.put(boxOf(0), part, { ...answer, [fork]: ids[(ids.indexOf(answer[fork]) + 1) % ids.length] });
      }
    },
    verdict: {
      start(el, part, manner) {
        const place = manner === 'last' ? -1 : 0;
        all(el, '[data-accept]').at(place).click();
        for (const panel of all(el, '[data-panel]')) all(panel, '[data-proof]').at(place).click();
      },
      follow(wrong) {
        const panel = wrong.closest('[data-panel]');
        if (wrong.querySelector('[data-proof]')) {
          nextOf(all(panel, '[data-proof]')).click();
          return;
        }
        nextOf(all(document, '[data-accept]')).click();
        all(panel, '[data-proof]')[0].click();
      }
    },
    // Nothing is marked here; the site only counts. So the reader ticks everything and pastes something.
    final: {
      start(el, part, manner) {
        ANSWERS.final.put(el, part, { output: { everything: 'Готово', first: 'REPORT\nCHECK MANUALLY', last: 'REPORT\nADM-01\nCHECK MANUALLY' }[manner], ticks: part.checklist.length });
      },
      follow: null
    }
  };

  // Answers one variant in one manner and follows the feedback until the variant is closed. Returns what came out.
  async function careless(number, variant, manner) {
    const chapter = chapterOf(number);
    const { parts } = taskOf(number).variants[variant];
    await open(chapter, `#/${number}/${chapter.steps.findIndex(step => step.task) + 1}`, variant);
    if (manner !== 'nothing') parts.forEach((part, index) => CARELESS[part.kind].start(boxOf(index), part, manner));
    let sent = 0;
    const isClosed = () => Boolean(find('[data-actions] [data-solution]'));
    while (sent < 12 && !isClosed() && !saved(number).done && !find('[data-pending]').textContent) {
      send();
      sent += 1;
      if (saved(number).done || isClosed() || find('[data-pending]').textContent) continue;
      const wrong = find('.is-wrong');
      const index = parts.findIndex((part, i) => (wrong ? boxOf(i).contains(wrong) : part.kind === 'select' && !Course.grading.check(part, answersOf(number)[i]).ok));
      if (index < 0) break;
      CARELESS[parts[index].kind].follow(wrong, parts[index], boxOf(index));
    }
    const { done = false, attempts = 0 } = saved(number);
    return { done, attempts, sent, isClosed: isClosed(), asksForMore: find('[data-pending]').textContent !== '' };
  }

  window.walk = { ...reader, careless, press, state };
})(globalThis.Course);
