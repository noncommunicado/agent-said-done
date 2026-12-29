// A conversation with the agent, drawn as in a real chat: your words in a bubble at the right, the answers of the agent as plain text,
// the field for the next message below.
// props: {
//   messages: [{ from: 'you' | 'agent', text, code: { title, lang, lines, … }, request: { action, target, options, chosen }, accent }]
//   live: true     the reader sends the messages: the next one of «you» waits in the field, the answer comes after «Отправить»
// }
// text is HTML; code is the same as in a step; request is a question about a permission.
(function (Course) {
  'use strict';

  const { esc, icon, paragraphs, panel } = Course.ui;
  const AUTHORS = { you: 'Вы', agent: 'Агент' };

  // A path goes on in the next line after a backslash, not inside the name of a file.
  const pathHtml = path => path.split('\\').map(part => `<span class="keep">${esc(part)}</span>`).join('\\<wbr>');

  function requestHtml({ action, target = '', options = ['Разрешить', 'Отклонить'], chosen = '' }) {
    return `<div class="chat__request">
      <p class="tag">Запрос разрешения</p>
      <p>${esc(action)}</p>
      ${target ? `<p><code>${pathHtml(target)}</code></p>` : ''}
      <ul class="chat__options">${options.map(option => `<li class="chat__option${option === chosen ? ' chat__option--chosen' : ''}">${esc(option)}${option === chosen ? '<span class="sr-only"> (выбрано)</span>' : ''}</li>`).join('')}</ul>
    </div>`;
  }

  // The side of a message shows who wrote it; the name is read aloud.
  function messageHtml({ from, text = '', code = null, request = null, accent = false, late = false }) {
    return `<li class="chat__message chat__message--${from}${late ? ' chat__message--late' : ''}">
      ${from === 'agent' ? `<span class="chat__sign">${icon('agent')}</span>` : ''}
      <div class="chat__bubble${accent ? ' chat__bubble--accent' : ''}"><p class="sr-only">${AUTHORS[from]}:</p>
        ${text ? `<div class="prose">${paragraphs(text)}</div>` : ''}
        ${code ? Course.lesson.codeHtml(code) : ''}
        ${request ? requestHtml(request) : ''}
      </div></li>`;
  }

  // Every word of a text comes a bit later than the one before, as if somebody types. The markup inside the text stays as it is.
  function typed(html) {
    let count = 0;
    return html.split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part
      : part.replace(/[^ \n]+/g, word => `<span class="typed" style="--word: ${count++}">${word}</span>`))).join('');
  }

  // The field for a message. text: HTML of what is written in it; button: HTML of its button; without a text it is only a picture of a field.
  function fieldHtml({ text = '', button = '', hint = 'Напишите агенту…' } = {}) {
    if (!text && !button) return `<div class="composer composer--idle" aria-hidden="true"><p>${hint}</p><span class="composer__arrow">${icon('send')}</span></div>`;
    return `<div class="composer"><div class="composer__text prose">${text || `<p class="muted">${hint}</p>`}</div><div class="composer__bar">${button}</div></div>`;
  }
  const sendButton = `<button class="button button--primary composer__send" type="button" data-key="send" data-send>Отправить${icon('send')}</button>`;

  // items: list items, usually from messageHtml; field: HTML of the field, '' for none
  const html = (items, { field = '', title = 'Разговор с агентом' } = {}) => panel({ title, label: 'Имитация разговора с агентом', pill: 'Имитация', look: 'chat' },
    `${items ? `<ol class="chat__list">${items}</ol>` : ''}${field}`);

  // Where every message of the reader stands: it is sent together with the answers to it.
  const turnsOf = messages => messages.map(({ from }, i) => (from === 'you' ? i : -1)).filter(i => i >= 0);

  function draw({ messages, live = false }, { state }) {
    if (!live) return html(messages.map(messageHtml).join(''), { field: fieldHtml() });
    const turns = turnsOf(messages);
    if (turns[0] !== 0) throw new Error('chat: a live conversation begins with a message of «you»');
    const sent = state.sent || 0;
    const [from, till] = [turns[sent - 1] ?? 0, sent < turns.length ? turns[sent] : messages.length];
    const shown = messages.slice(0, till).map((message, i) => messageHtml({ ...message, late: i > from }));
    const field = sent < turns.length
      ? fieldHtml({ text: typed(paragraphs(messages[turns[sent]].text)), button: sendButton })
      : fieldHtml({ hint: 'Разговор закончен.', button: '<button class="button" type="button" data-key="again" data-again>Сначала</button>' });
    return html(shown.join(''), { field });
  }

  function mount(el, props, { state }) {
    if (!props.live) return;
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-send], [data-again]');
      if (!button) return;
      state.sent = 'send' in button.dataset ? (state.sent || 0) + 1 : 0;
      el.innerHTML = draw(props, { state });
      Course.chat.follow(el);
    });
  }

  // After a message is sent the reader looks at the answer, and the keyboard goes to the next button.
  function follow(el) {
    el.querySelector('[data-send], [data-again]')?.focus({ preventScroll: true });
    // The field first, then the answer: where both do not fit, the answer wins.
    for (const part of [el.querySelector('.composer'), el.querySelector('.chat__message--late')]) part?.scrollIntoView({ block: 'nearest' });
  }

  Course.scene.register('chat', draw, { mount });

  Course.chat = { html, messageHtml, fieldHtml, sendButton, typed, follow }; // also for the task kind `dialog`, the scenes of a request and the memos
})(globalThis.Course = globalThis.Course || {});
