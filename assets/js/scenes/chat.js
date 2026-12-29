// A conversation with the agent. It is a picture of a session: nothing in it can be pressed.
// props: {
//   messages: [{ from: 'you' | 'agent', text, code: { title, lang, lines, … }, request: { action, target, options, chosen }, accent }]
// }
// text is HTML; code is the same as in a step; request is a question about a permission.
(function (Course) {
  'use strict';

  const { esc, paragraphs, panel } = Course.ui;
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

  function messageHtml({ from, text = '', code = null, request = null, accent = false }) {
    return `<li class="chat__message chat__message--${from}">
      <p class="tag">${AUTHORS[from]}</p>
      <div class="chat__bubble${accent ? ' chat__bubble--accent' : ''}">
        ${text ? `<div class="prose">${paragraphs(text)}</div>` : ''}
        ${code ? Course.lesson.codeHtml(code) : ''}
        ${request ? requestHtml(request) : ''}
      </div></li>`;
  }

  // items: list items, usually from messageHtml
  const html = items => panel({ title: 'Разговор с агентом', label: 'Имитация разговора с агентом', pill: 'Имитация', look: 'chat' }, `<ol class="chat__list">${items}</ol>`);

  Course.scene.register('chat', ({ messages }) => html(messages.map(messageHtml).join('')));

  Course.chat = { html, messageHtml }; // also for the task kind `dialog`
})(globalThis.Course = globalThis.Course || {});
