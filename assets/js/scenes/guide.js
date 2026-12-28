// What to do on one's own computer, step by step, and when to go on. It has to make sense to a reader who comes back later.
// props: {
//   title, time                 «Часть 1. До агента», «25 минут»
//   rows: [{ title, text, commands: [command], answer, download: { href, text } }]
//   done                        HTML: when to go on
// }
// text: HTML. command: a text, or { windows, macos } when they differ; every command gets a copy button.
// answer: { title, lines, note }: what the terminal shows after the commands; note is HTML; title is «Должно появиться» by default.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;

  function check({ title, rows, done }) {
    if (!title) throw new Error('guide: no title');
    if (!rows?.length) throw new Error('guide: no rows');
    if (!done) throw new Error('guide: no done');
    rows.forEach((row, i) => { if (!row.title || !row.text) throw new Error(`guide: row ${i + 1} has no ${row.title ? 'text' : 'title'}`); });
  }

  const commandHtml = command => (typeof command === 'string' ? Course.copy.html(command)
    : Course.system.ids.map(os => `<div data-for-os="${os}">${Course.copy.html(command[os])}</div>`).join(''));

  const answerHtml = ({ title = 'Должно появиться', lines, note = '' }) => `<div class="answer"><p class="tag">${title}</p>
    ${Course.lesson.codeHtml({ lines })}${note ? `<p class="muted">${note}</p>` : ''}</div>`;

  // A browser does not save a text file from a disk, it shows it. mount() opens these words there.
  const downloadHtml = ({ href, text }) => `<div class="flow"><div><a class="button" href="${esc(href)}" download>${esc(text)}</a></div>
    <p class="muted" data-from-disk hidden>Сайт открыт с диска, поэтому вместо скачивания может показаться текст. Тогда скопируйте файл из папки <code>downloads</code>, она лежит рядом с сайтом.</p></div>`;

  const rowHtml = ({ title, text, commands = [], answer = null, download = null }, index) => `<li class="guide__row">
    <span class="badge" aria-hidden="true">${index + 1}</span>
    <div class="guide__body">
      <h3 class="title title--small">${esc(title)}</h3>
      <div class="prose">${Course.ui.paragraphs(text)}</div>
      ${download ? downloadHtml(download) : ''}
      ${commands.map(commandHtml).join('')}
      ${answer ? answerHtml(answer) : ''}
    </div></li>`;

  function draw(props) {
    check(props);
    const { title, time = '', rows, done } = props;
    const hasSystems = rows.some(({ commands = [] }) => commands.some(command => typeof command !== 'string'));
    return `<section class="guide" aria-label="${esc(title)}">
      <header class="guide__head"><p class="title title--small">${esc(title)}</p>${time ? `<p class="pill">${esc(time)}</p>` : ''}${hasSystems ? Course.system.switchHtml() : ''}</header>
      <ol class="guide__list">${rows.map(rowHtml).join('')}</ol>
      <p class="guide__done">${icon('check')}<span><strong>Когда идти дальше.</strong> ${done}</span></p>
    </section>`;
  }

  Course.scene.register('guide', draw, {
    mount(el) {
      Course.copy.mount(el);
      if (window.location.protocol === 'file:') for (const text of el.querySelectorAll('[data-from-disk]')) text.hidden = false;
    }
  });
})(globalThis.Course = globalThis.Course || {});
