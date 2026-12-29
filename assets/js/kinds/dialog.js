// Task kind «dialog»: a simulated conversation with forks, one after another.
// part: {
//   kind: 'dialog',
//   opening: [message],                      what was said before the first fork, optional
//   forks: [{ id, title, note, agent,        title: a few words, the reader sees them above the fork; note: HTML, what happened before, optional
//     options: [{ id, text, correct, result, why }] }],   text: HTML, the words of the reader; result: the answer of the agent to them
// }
// message, agent and result: a text (HTML) or a message of the scene «chat» without `from`: { text, code, request }.
// note, agent and result may also be functions of the answers so far, { forkId: optionId } (for a result with its own fork):
// what the reader let pass at one fork has to show at the next ones.
// Exactly one of three options is correct. A choice cannot be taken back: the reader sees what follows and goes on to the end.
// The answer is { forkId: optionId }. Build the part with Course.dialogPart(): it lets the engine give every run its own order.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const { START_HERE } = Course.tasks;
  const keyOf = (fork, option) => `${fork.id}.${option.id}`;

  // Tasks.js shuffles `items` with the number of the attempt, so after an error the options stand in another order.
  Course.dialogPart = ({ forks, ...rest }) => ({
    kind: 'dialog', ...rest, forks,
    items: forks.flatMap(fork => fork.options.map(option => ({ id: keyOf(fork, option) })))
  });

  const resolve = (value, answers) => (typeof value === 'function' ? value(answers) : value);
  const optionOf = (fork, id) => fork.options.find(option => option.id === id);

  Course.grading.register('dialog', (part, answer) => {
    const chosen = part.forks.filter(({ id }) => Object.hasOwn(answer, id));
    const wrong = chosen.filter(fork => !optionOf(fork, answer[fork.id]).correct).map(fork => ({ id: fork.id, why: optionOf(fork, answer[fork.id]).why }));
    const missed = part.forks.length - chosen.length;
    return { ok: !wrong.length && !missed, wrong, missed };
  }, {
    // Forks go one after another, so an answer ends at the first fork without a known option.
    clean(value, part) {
      if (typeof value !== 'object' || value === null) return {};
      const end = part.forks.findIndex(fork => !Object.hasOwn(value, fork.id) || !optionOf(fork, value[fork.id]));
      const known = end < 0 ? part.forks : part.forks.slice(0, end);
      return Object.fromEntries(known.map(({ id }) => [id, value[id]]));
    }
  });

  // ---------- The conversation ----------

  const said = (from, value) => Course.chat.messageHtml({ ...(typeof value === 'string' ? { text: value } : value), from });
  const RESTART = 'Начать разговор заново';

  // before: the answers to the forks above this one
  function forkHtml(fork, index, total, before) {
    const note = resolve(fork.note, before);
    return `<li class="chat__event" tabindex="-1" data-turn="${index}"><p class="tag">Развилка ${index + 1} из ${total}. ${esc(fork.title)}</p>${note ? `<p>${note}</p>` : ''}</li>
      ${said('agent', resolve(fork.agent, before))}`;
  }

  function choiceHtml(fork, option, before, { isNamed, isLast }) {
    return `<li class="talk__choice${isNamed ? ' is-wrong' : ''}${isLast ? ' talk__choice--last' : ''}" data-fork="${esc(fork.id)}" data-choice="${esc(option.id)}">
        <ul>${said('you', option.text)}</ul>${isLast ? `<p class="talk__sent">${icon('check')}Вы отправили этот ответ</p>` : ''}${isNamed ? START_HERE : ''}</li>
      ${said('agent', resolve(option.result, { ...before, [fork.id]: option.id }))}`;
  }

  // How far the conversation has come: one mark for every fork.
  const stepsHtml = (forks, done) => `<ol class="talk__steps" aria-label="Ход разговора">${forks.map(({ title }, i) => `<li class="talk__step${i < done ? ' talk__step--done' : i === done ? ' talk__step--now' : ''}"${i === done ? ' aria-current="step"' : ''}>
    <span class="talk__number">${i < done ? icon('check') : i + 1}</span><span>${esc(title)}</span></li>`).join('')}</ol>`;

  // The options of every fork in the order of the shuffled items. By chance the right one could stand at the same place
  // everywhere, and pressing always the last button would earn the credit. So a place is right at half of the forks at most:
  // a list that would be one too many is turned round.
  function inOrder(forks, items) {
    const rank = (fork, option) => items.findIndex(({ id }) => id === keyOf(fork, option));
    const lists = forks.map(fork => [...fork.options].sort((a, b) => rank(fork, a) - rank(fork, b)));
    const used = {};
    for (const list of lists) {
      const place = () => list.findIndex(({ correct }) => correct);
      while ((used[place()] || 0) >= forks.length / 2) list.push(list.shift());
      used[place()] = (used[place()] || 0) + 1;
    }
    return lists;
  }

  function fields(part, answer, { items, named }) {
    const { opening = [], forks } = part;
    const done = Object.keys(answer).length;
    const current = forks[done];
    const turns = [
      opening.map(({ from, ...message }) => said(from, message)).join(''),
      ...forks.slice(0, done).map((fork, index) => {
        const before = Object.fromEntries(forks.slice(0, index).map(({ id }) => [id, answer[id]]));
        const choice = choiceHtml(fork, optionOf(fork, answer[fork.id]), before, { isNamed: named === fork.id, isLast: index === done - 1 && !named });
        return [forkHtml(fork, index, forks.length, before), choice];
      }).flat()
    ];
    // What is behind the last answer is folded, so on the screen stand only: what was sent, the reply, the next question.
    const old = done && !named ? turns.slice(0, -1).join('') : '';
    const fresh = done && !named ? turns.at(-1) : turns.join('');
    const now = current ? forkHtml(current, done, forks.length, answer) : '';
    const reply = current
      ? `<p class="talk__ask" id="talk-reply">Ваш ход. Что ответите агенту?</p>
        <ul class="talk__options" aria-labelledby="talk-reply">${inOrder(forks, items)[done].map(option => `<li>
          <button class="talk__option" type="button" data-once data-key="${esc(keyOf(current, option))}" data-option="${esc(option.id)}"><span>${option.text}</span>${icon('next')}</button></li>`).join('')}</ul>`
      : `<div class="talk__end" tabindex="-1" data-turn="${done}"><p>${named ? `Изменить ответ нельзя. Нажмите «${RESTART}».` : 'Разговор окончен. Нажмите «Проверить».'}</p></div>`;
    // On a phone the main button is far below, so there is one more at the top.
    return `<div class="talk">${named ? `<p class="task__shortcut"><button class="button" type="button" data-once data-restart>${RESTART}</button></p>` : ''}
      ${stepsHtml(forks, done)}
      ${old ? `<details class="talk__old"><summary>${icon('next')}Начало разговора</summary><ul class="chat__list">${old}</ul></details>` : ''}
      ${Course.chat.html(fresh + now)}
      <div class="talk__reply${current ? ' talk__reply--now' : ''}">${reply}</div></div>`;
  }

  // After a choice the reader sees what was sent and the reply to it, so the focus goes there, not to the new buttons.
  function goTo(box, target) {
    const el = box.querySelector(target);
    if (!el) return;
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start' });
  }

  // The reader comes back to a conversation that is not sent yet: the last words are on the screen, not the first ones.
  // Only the box of the task scrolls. On a phone the page scrolls as a whole and opens with the text of the step,
  // so there a button above the conversation leads to the last words (the look: layout.css). It goes with the next choice.
  function resume(box) {
    const last = [...box.querySelectorAll('[data-choice]')].at(-1);
    const scroll = box.closest('.task__scroll');
    if (!last || !scroll || box.querySelector('[data-restart]') || box.closest('fieldset').disabled) return;
    box.querySelector('.talk').insertAdjacentHTML('afterbegin', '<p class="talk__jump"><button class="button" type="button" data-once data-jump>К последнему ответу</button></p>');
    requestAnimationFrame(() => {
      const { scrollPaddingTop } = getComputedStyle(scroll);
      scroll.scrollTop += last.getBoundingClientRect().top - scroll.getBoundingClientRect().top - (parseFloat(scrollPaddingTop) || 0);
    });
  }

  Course.dialogOrder = inOrder;
  Course.tasks.register('dialog', {
    fields,
    restart: RESTART,
    read: el => Object.fromEntries([...el.querySelectorAll('[data-choice]')].map(({ dataset }) => [dataset.fork, dataset.choice])),
    pending(part, answer) {
      const left = part.forks.length - Object.keys(answer).length;
      return left ? `Доведите разговор до конца: осталось развилок\u00a0${left}` : '';
    },
    // The end of the box can look like the end of the conversation.
    note(part, answer) {
      const left = part.forks.length - Object.keys(answer).length;
      return left ? `Разговор не окончен, осталось развилок:\u00a0${left}` : '';
    },
    summary: ({ wrong }, part) => `Ошибок в разговоре:\u00a0${wrong.length} из\u00a0${part.forks.length}.`,
    label: (part, id) => esc(part.forks.find(fork => fork.id === id).title),
    review: part => part.forks.map(fork => {
      const { text, why } = fork.options.find(option => option.correct);
      return `<li class="review__item"><p class="tag">${esc(fork.title)}</p><div>${text}</div>
        <p class="review__verdict review__verdict--good">${icon('check')}<span>Верный ответ</span></p><p class="review__why">${why}</p></li>`;
    }).join(''),
    bind(el, part, change) {
      const box = el.parentElement; // el is replaced after every change
      if (!('opened' in box.dataset)) {
        box.dataset.opened = '';
        resume(box);
      }
      el.addEventListener('click', event => {
        const option = event.target.closest('[data-option]');
        if (option) {
          const answer = Object.fromEntries([...el.querySelectorAll('[data-choice]')].map(({ dataset }) => [dataset.fork, dataset.choice]));
          const fork = part.forks[Object.keys(answer).length];
          change({ ...answer, [fork.id]: option.dataset.option });
          goTo(box, `[data-fork="${fork.id}"]`);
        } else if (event.target.closest('[data-restart]')) {
          change({});
          goTo(box, '.chat');
        } else if (event.target.closest('[data-jump]')) {
          goTo(box, `[data-fork="${[...el.querySelectorAll('[data-choice]')].at(-1).dataset.fork}"]`);
        }
      });
    }
  });
})(globalThis.Course = globalThis.Course || {});
