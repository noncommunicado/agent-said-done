// A request that grows from step to step, in the field of a chat. The reader sends it and sees the answer,
// and beside the chat what the agent does not say: the things it had to decide itself.
// props: {
//   pieces:  [HTML, …]                   the request so far, one text; the last piece is new in this step
//   reply:   { text, code }              what the agent answers to it
//   guesses: [{ text, guess, state }]    text: a question of the agent; guess: how it decides alone;
//                                        state: open, closed (an earlier piece answers it), now (the new piece does)
// }
(function (Course) {
  'use strict';

  const { icon, panel } = Course.ui;

  // 1 догадка, 2 догадки, 5 догадок
  function guessesLeft(count) {
    const [ten, one] = [Math.floor(count / 10) % 10, count % 10];
    if (ten === 1 || one === 0 || one > 4) return `${count}\u00a0догадок`;
    return one === 1 ? `${count}\u00a0догадка` : `${count}\u00a0догадки`;
  }

  // Before the request is sent the questions of the new piece are still open.
  function guessHtml({ text, guess, state }, isSent) {
    const isClosed = state === 'closed' || (isSent && state === 'now');
    return `<li class="guess${isClosed ? ' guess--closed' : ''}${isSent && state === 'now' ? ' guess--now' : ''}">
      <span class="guess__sign" aria-hidden="true">${isClosed ? icon('check') : '?'}</span>
      <span>${text}${isSent && !isClosed ? `<span class="guess__own">Решил сам: ${guess}</span>` : ''}<span class="sr-only">${isClosed ? ' Ответ есть в запросе.' : ' Ответа в запросе нет.'}</span></span></li>`;
  }

  function draw({ pieces, reply, guesses }, { state }) {
    const { messageHtml, fieldHtml, sendButton, typed, html } = Course.chat;
    const isSent = Boolean(state.isSent);
    const open = guesses.filter(({ state: is }) => is === 'open' || (!isSent && is === 'now')).length;
    const [old, fresh] = [pieces.slice(0, -1).join(''), pieces.at(-1)];
    const added = `<div class="${old ? 'composer__new' : ''}">${isSent ? fresh : typed(fresh)}</div>`;
    const chat = isSent
      ? html([
        messageHtml({ from: 'you', text: `${old ? `<details class="chat__more"><summary>${icon('next')}Начало запроса</summary><div class="prose">${old}</div></details>` : ''}<div class="prose">${fresh}</div>` }),
        messageHtml({ from: 'agent', late: true, ...reply })
      ].join(''), { field: fieldHtml({ button: '<button class="button" type="button" data-key="send" data-again>Вернуться к тексту запроса</button>', hint: open ? 'Следующий кусок допишем на следующем шаге.' : 'Запрос готов.' }) })
      : html('', { field: fieldHtml({ text: `${old}${added}`, button: sendButton }), title: 'Новый разговор' });
    const title = !open ? 'За кадром: гадать не о чем' : isSent ? `За кадром: ${guessesLeft(open)}` : `В запросе не хватает: ${open}`;
    return `<div class="builder"><div class="builder__columns">${chat}
      ${panel({ title, label: 'Что агент решает сам' }, `<ul class="guesses">${guesses.map(item => guessHtml(item, isSent)).join('')}</ul>`)}</div></div>`;
  }

  // The new piece is the last one: where the stage scrolls, the reader sees it at once. A page is not moved.
  function showNew(el) {
    const box = el.closest('.lesson__scroll');
    if (box && ['auto', 'scroll'].includes(getComputedStyle(box).overflowY)) box.scrollTop = el.querySelector('.composer').getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + box.scrollTop + 64; // past the fade at the edge
  }

  function mount(el, props, { state }) {
    if (!state.isSent) requestAnimationFrame(() => showNew(el));
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-send], [data-again]');
      if (!button) return;
      state.isSent = 'send' in button.dataset;
      el.innerHTML = draw(props, { state });
      Course.chat.follow(el);
      if (!state.isSent) showNew(el);
    });
  }

  Course.scene.register('builder', draw, { mount });
})(globalThis.Course = globalThis.Course || {});
