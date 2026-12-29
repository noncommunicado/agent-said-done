// Copying, and a command with a button that copies it. The site also works from a disk, where a browser may not offer the clipboard,
// so there is a second way, and a third one: the text is selected and the reader copies it.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const DONE_FOR = 2000; // ms the button says «Скопировано»

  // The old way: a hidden field, its text is selected and copied.
  function copyBySelection(text) {
    const active = document.activeElement;
    const field = document.createElement('textarea');
    field.value = text;
    field.className = 'sr-only';
    field.readOnly = true;
    document.body.append(field);
    field.select();
    let isCopied = false;
    try {
      isCopied = document.execCommand('copy');
    } catch (error) {
      // stays false
    }
    field.remove();
    if (active) active.focus({ preventScroll: true });
    return isCopied;
  }

  // Resolves to true when the text is in the clipboard.
  async function write(text, { clipboard = navigator.clipboard, fallback = copyBySelection } = {}) {
    if (clipboard) {
      try {
        await clipboard.writeText(text);
        return true;
      } catch (error) {
        // no permission: try the other way
      }
    }
    return fallback(text);
  }

  function html(command) {
    return `<div class="command" data-command>
      <code class="command__text" data-command-text>${Course.lesson.lineHtml(command, 'text')}</code>
      <button class="button command__button" type="button" data-copy="${esc(command)}" aria-label="Скопировать команду ${esc(command)}"><span>Скопировать</span><span>Скопировано</span></button>
      <p class="sr-only" role="status" data-copy-status></p>
    </div>`;
  }

  // A request to the agent in the field of a chat, with a button. shown: the text as HTML, text: what is copied.
  function requestHtml(shown, text) {
    return `<div class="composer composer--copy" data-command>
      <div class="composer__text prose" data-command-text>${shown}</div>
      <div class="composer__bar"><button class="button command__button" type="button" data-copy="${esc(text)}" data-copy-what="request"><span>Скопировать запрос</span><span>Скопировано</span></button></div>
      <p class="sr-only" role="status" data-copy-status></p>
    </div>`;
  }

  const SAID = {
    command: ['Команда скопирована', 'Команда выделена'],
    request: ['Запрос скопирован', 'Запрос выделен']
  };

  async function copy(button) {
    const box = button.closest('[data-command]');
    const status = box.querySelector('[data-copy-status]');
    const [done, selected] = SAID[button.dataset.copyWhat || 'command'];
    const isCopied = await write(button.dataset.copy);
    clearTimeout(button.timer);
    status.className = isCopied ? 'sr-only' : 'message message--bad command__status';
    status.textContent = isCopied ? done : `Браузер запретил копирование. ${selected}: нажмите Ctrl+C, в macOS — Cmd+C.`;
    button.classList.toggle('is-done', isCopied);
    if (!isCopied) {
      window.getSelection().selectAllChildren(box.querySelector('[data-command-text]'));
      return;
    }
    button.timer = setTimeout(() => {
      button.classList.remove('is-done');
      status.textContent = '';
    }, DONE_FOR);
  }

  // What the terminal shows after a command.
  const answerHtml = ({ title = 'Должно появиться', lines }) => `<div class="answer"><p class="tag">${title}</p>${Course.lesson.codeHtml({ lines })}</div>`;

  // One listener for all commands inside `el`.
  function mount(el) {
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-copy]');
      if (button) copy(button);
    });
  }

  Course.copy = { html, requestHtml, answerHtml, mount, write };
})(globalThis.Course = globalThis.Course || {});
