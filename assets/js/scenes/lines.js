// Lines of code, of a log or of an output, each with its meaning in plain words.
// props: {
//   title, lang                       lang: as in `code` of a step; in a diff the first character is +, - or a space
//   rows: [{ code, text, accent }]    code: plain text; text: HTML, optional; accent: what the step is about
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const SHORT = 32; // characters that still leave room for the meaning at the right
  const DIFF = { '+': 'added', '-': 'removed' };

  function rowHtml({ code, text = '', accent = false }, lang) {
    const change = lang === 'diff' && DIFF[code[0]];
    const hangs = lang !== 'json' && !code.includes('\n'); // the rest of a long line starts a bit to the right
    return `<li class="lines__row${accent ? ' lines__row--accent' : ''}">
      <code class="lines__code${hangs ? ' lines__code--hang' : ''}${change ? ` code__line--${change}` : ''}">${Course.lesson.lineHtml(code, lang)}</code>
      ${text ? `<p class="lines__text">${text}</p>` : ''}</li>`;
  }

  Course.scene.register('lines', ({ title, lang = 'text', rows }) => {
    const isShort = rows.every(({ code }) => code.split('\n').every(line => line.length <= SHORT));
    return `<section class="lines${isShort ? ' lines--beside' : ''}" aria-label="${esc(title)}">
      <p class="lines__title title title--small">${esc(title)}</p>
      <ul class="lines__list">${rows.map(row => rowHtml(row, lang)).join('')}</ul>
    </section>`;
  });
})(globalThis.Course = globalThis.Course || {});
