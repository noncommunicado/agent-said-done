// Task kind «verdict»: several solutions of one job. The reader accepts one and proves with a line why the others go back.
// part: {
//   kind: 'verdict',
//   solutions: [{ id, accept, evidence, why, doubt }],   accept: true for exactly one; evidence: id or ids of the lines that prove the error;
//                                                        why: for the explained solution; doubt: said when it is accepted by mistake
//   evidence: [{ id, solution, why, … }]                 the lines of all solutions in the order to show, of two kinds:
//     a row of results: { record, expected, fact }       record: HTML; expected and fact: plain words
//     a change:         { list, code }                   code: lines of a diff or of an output, joined with \n;
//                                                        list: HTML, the heading over the changes that belong together
// }
// The answer is { accepted: solutionId, proof: { solutionId: evidenceId } }.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const linesOf = (part, solution) => part.evidence.filter(line => line.solution === solution.id);
  const isProof = ({ evidence = [] }, id) => [evidence].flat().includes(id);
  const lineOf = (part, id) => part.evidence.find(line => line.id === id);

  Course.grading.register('verdict', (part, { accepted, proof }) => {
    const chosen = part.solutions.find(({ id }) => id === accepted);
    const others = part.solutions.filter(solution => solution !== chosen);
    const wrong = [
      ...(chosen && !chosen.accept ? [{ id: `accept/${chosen.id}`, why: chosen.doubt }] : []),
      ...others.filter(solution => proof[solution.id] && !isProof(solution, proof[solution.id]))
        .map(solution => ({ id: proof[solution.id], why: lineOf(part, proof[solution.id]).why }))
    ];
    // Without an accepted solution one proof is not needed yet, so the missing solution stands for it.
    const missed = (chosen ? 0 : 1) + others.filter(({ id }) => !proof[id]).length;
    return { ok: Boolean(chosen) && !wrong.length && !missed, wrong, missed };
  }, {
    // The accepted solution needs no proof, so its proof is dropped.
    clean(value, part) {
      const { accepted, proof } = typeof value === 'object' && value !== null ? value : {};
      const known = part.solutions.some(({ id }) => id === accepted) ? accepted : null;
      const given = typeof proof === 'object' && proof !== null ? proof : {};
      const proofs = part.solutions.filter(solution => solution.id !== known && Object.hasOwn(given, solution.id)
        && linesOf(part, solution).some(({ id }) => id === given[solution.id]));
      return { accepted: known, proof: Object.fromEntries(proofs.map(({ id }) => [id, given[id]])) };
    }
  });

  // ---------- Look ----------

  const DIFF = { '+': 'added', '-': 'removed' };
  const MARK = `<p class="mark">${icon('cross')}<span>Начните с этого</span></p>`;

  const codeHtml = code => `<code class="proofs__code">${code.split('\n').map(line => `<span class="code__line--${DIFF[line[0]] || 'same'}">${esc(line)}</span>`).join('')}</code>`;
  const resultHtml = ({ record, expected, fact }) => `<span class="proofs__result"><span>${record}</span>
    <span><span class="proofs__label">Ожидание: </span>${esc(expected)}</span><span><span class="proofs__label">Факт: </span>${esc(fact)}</span></span>`;
  const lineHtml = line => (line.code ? codeHtml(line.code) : resultHtml(line));

  function listHtml(lines, solution, answer, { name, named }) {
    return `<ul class="proofs__list">${lines.map(line => `<li class="proofs__item${named === line.id ? ' is-wrong' : ''}">
      <label class="proofs__line"><input class="check" type="radio" name="${name}-proof-${solution.id}" value="${esc(line.id)}" data-proof${answer.proof[solution.id] === line.id ? ' checked' : ''}>
        ${lineHtml(line)}</label>${named === line.id ? MARK : ''}</li>`).join('')}</ul>`;
  }

  function panelHtml(part, solution, answer, { name, named, isOpen }) {
    const lines = linesOf(part, solution);
    const lists = [...new Set(lines.filter(({ code }) => code).map(({ list }) => list))];
    const isNamed = named === `accept/${solution.id}`;
    return `<section class="verdict__panel" role="tabpanel" id="${name}-panel-${solution.id}" aria-labelledby="${name}-tab-${solution.id}" data-panel="${solution.id}"${isOpen ? '' : ' hidden'}>
      <div class="choices"><div class="choice${isNamed ? ' is-wrong' : ''}">
        <label class="choice__label"><input class="check" type="radio" name="${name}-accepted" value="${solution.id}" data-accept${answer.accepted === solution.id ? ' checked' : ''}>
          <span>Принять решение ${esc(solution.id)}</span></label>${isNamed ? MARK : ''}</div></div>
      <p class="muted" data-advice></p>
      <div class="proofs">
        <h5 class="proofs__title">Результаты на примерах</h5>
        <p class="proofs__head" aria-hidden="true"><span>Запись</span><span>Ожидание</span><span>Факт</span></p>
        ${listHtml(lines.filter(({ code }) => !code), solution, answer, { name, named })}
        ${lists.map(list => `<h5 class="proofs__title">${list}</h5>
          ${listHtml(lines.filter(line => line.list === list), solution, answer, { name, named })}`).join('')}
      </div></section>`;
  }

  function fields(part, answer, { name, named }) {
    const withError = part.solutions.find(solution => named === `accept/${solution.id}` || linesOf(part, solution).some(({ id }) => id === named));
    const open = withError || part.solutions[0];
    // Not buttons: a closed variant locks its buttons, but the solutions must stay readable.
    return `<div class="verdict">
      <div class="verdict__tabs" role="tablist" aria-label="Решения">${part.solutions.map(solution => `<div class="verdict__tab" role="tab" id="${name}-tab-${solution.id}"
        aria-controls="${name}-panel-${solution.id}" aria-selected="${solution === open}" tabindex="${solution === open ? 0 : -1}" data-tab="${solution.id}">
        <span class="verdict__name">Решение ${esc(solution.id)}</span><span class="verdict__state" data-state></span></div>`).join('')}</div>
      ${part.solutions.map(solution => panelHtml(part, solution, answer, { name, named, isOpen: solution === open })).join('')}</div>`;
  }

  function read(el) {
    const accepted = el.querySelector('[data-accept]:checked');
    const proofs = [...el.querySelectorAll('[data-proof]:checked')].map(input => [input.closest('[data-panel]').dataset.panel, input.value]);
    return { accepted: accepted ? accepted.value : null, proof: Object.fromEntries(proofs) };
  }

  // Brings the marks under the tabs and the locks of the lines in line with the answer.
  function refresh(el) {
    const { accepted, proof } = read(el);
    for (const panel of el.querySelectorAll('[data-panel]')) {
      const id = panel.dataset.panel;
      const isAccepted = id === accepted;
      for (const input of panel.querySelectorAll('[data-proof]')) {
        input.disabled = isAccepted;
        if (isAccepted) input.checked = false;
      }
      panel.querySelector('[data-advice]').textContent = isAccepted
        ? 'Вы принимаете это решение. Доказательство для него не нужно.'
        : 'Или отметьте строку, которая доказывает, что работу нужно вернуть.';
      el.querySelector(`[data-tab="${id}"] [data-state]`).textContent = isAccepted ? 'принять' : proof[id] ? 'вернуть' : 'не решено';
    }
  }

  function openTab(el, id, hasFocus = false) {
    for (const tab of el.querySelectorAll('[data-tab]')) {
      const isOpen = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', isOpen);
      tab.tabIndex = isOpen ? 0 : -1;
      if (isOpen && hasFocus) tab.focus({ preventScroll: true }); // the same place of the next solution stays on the screen
    }
    for (const panel of el.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== id;
  }

  function onKey(event, el, part) {
    const tab = event.target.closest('[data-tab]');
    if (!tab || event.altKey || event.ctrlKey || event.metaKey) return;
    const ids = part.solutions.map(({ id }) => id);
    const at = ids.indexOf(tab.dataset.tab);
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault(); // otherwise the arrow would turn the step
    openTab(el, ids[(next + ids.length) % ids.length], true);
  }

  Course.tasks.register('verdict', {
    fields,
    read,
    pending(part, { accepted, proof }) {
      if (!accepted) return 'Выберите решение, которое принимаете';
      const left = part.solutions.filter(({ id }) => id !== accepted && !proof[id]).map(({ id }) => id);
      return left.length ? `Отметьте доказательство: решение ${left.join(' и ')}` : '';
    },
    summary: ({ wrong }, part) => `Ошибок:\u00a0${wrong.length} из\u00a0${part.solutions.length}.`,
    label(part, id) {
      if (id.startsWith('accept/')) return `Принять решение ${esc(id.slice('accept/'.length))}`;
      const line = lineOf(part, id);
      return `Решение ${esc(line.solution)}: ${lineHtml(line)}`;
    },
    review: part => part.solutions.map(solution => {
      const [first] = [solution.evidence || []].flat();
      return `<li class="review__item"><p class="title title--small">Решение ${esc(solution.id)}</p>
        <p class="review__verdict${solution.accept ? ' review__verdict--good' : ''}">${icon(solution.accept ? 'check' : 'cross')}<span>${solution.accept ? 'Принять' : 'Вернуть'}</span></p>
        ${first ? `<div class="review__text">${lineHtml(lineOf(part, first))}</div>` : ''}<p class="review__why">${solution.why}</p></li>`;
    }).join(''),
    bind(el, part) {
      refresh(el);
      // Before the engine reads the answer: it listens on the form.
      el.addEventListener('input', event => {
        const scope = event.target.matches('[data-accept]') ? el : event.target.closest('[data-panel]');
        for (const item of scope.querySelectorAll('.is-wrong')) {
          item.classList.remove('is-wrong');
          item.querySelector('.mark').remove();
        }
        refresh(el);
      });
      el.addEventListener('click', event => {
        const tab = event.target.closest('[data-tab]');
        if (tab) openTab(el, tab.dataset.tab, true);
      });
      el.addEventListener('keydown', event => onKey(event, el, part));
    }
  });
})(globalThis.Course = globalThis.Course || {});
