// Cards with data: a row of cards, or the lines of one record under a common heading.
// props: {
//   title, badge   heading of the whole and a mark beside it, both optional
//   layout:        'columns' (default) or 'rows'
//   cards: [{ tag, text, code, note, sheep, accent, off }]
// }
// tag is a short name; code is data as it stands in a file; text and note are HTML: what it is and what follows from it.
// sheep: options of Course.sheep, an animal beside the data; accent: the card the step is about; off: something that did not happen.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const ANIMAL = { width: 136, height: 116, x: 62, y: 106, size: 120 }; // the frame holds the tail, the ears and the shadow

  function animal(options) {
    const { width, height, x, y, size } = ANIMAL;
    return `<svg class="art" viewBox="0 0 ${width} ${height}" aria-hidden="true">${Course.sheep(x, y, { ...options, size })}</svg>`;
  }

  function cardHtml({ tag = '', text = '', code = '', note = '', sheep = null, accent = false, off = false }) {
    const names = ['cards__item', sheep && 'cards__item--animal', accent && 'cards__item--accent', off && 'cards__item--off'].filter(Boolean).join(' ');
    return `<li class="${names}">
      ${sheep ? animal(sheep) : ''}
      <div class="cards__data">
        ${tag ? `<p class="tag">${esc(tag)}</p>` : ''}
        ${text ? `<p class="title title--small">${text}</p>` : ''}
        ${code ? `<p><code>${esc(code)}</code></p>` : ''}
      </div>
      ${note ? `<p class="cards__note">${note}</p>` : ''}
    </li>`;
  }

  Course.scene.register('cards', ({ title = '', badge = '', layout = 'columns', cards }) => `<section class="cards cards--${layout}">
    ${title ? `<header class="cards__head"><p class="title title--small">${esc(title)}</p>${badge ? `<p class="chat__badge">${esc(badge)}</p>` : ''}</header>` : ''}
    <ul class="cards__list">${cards.map(cardHtml).join('')}</ul>
  </section>`);
})(globalThis.Course = globalThis.Course || {});
