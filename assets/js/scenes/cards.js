// The lines of one record, or several records, under a common heading.
// props: {
//   title, badge   the heading and a mark beside it; badge is optional
//   cards: [{ tag, code, note, sheep, accent, off }]
// }
// tag: a short name; code: data as it stands in a file; note: HTML, what follows from it (optional).
// sheep: options of Course.sheep, an animal beside the data; accent: the line the step is about; off: what is hidden or did not happen.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const ANIMAL = { width: 136, height: 116, x: 62, y: 106, size: 120 }; // the frame holds the tail, the ears and the shadow

  function check({ title, cards }) {
    if (!title) throw new Error('cards: no title');
    if (!cards?.length) throw new Error('cards: no cards');
    cards.forEach(({ tag, code }, i) => { if (!tag || !code) throw new Error(`cards: card ${i + 1} has no ${tag ? 'code' : 'tag'}`); });
  }

  function animal(options) {
    const { width, height, x, y, size } = ANIMAL;
    return `<svg class="art" viewBox="0 0 ${width} ${height}" aria-hidden="true">${Course.sheep(x, y, { ...options, size })}</svg>`;
  }

  function cardHtml({ tag, code, note = '', sheep = null, accent = false, off = false }) {
    const names = ['cards__item', sheep && 'cards__item--animal', accent && 'cards__item--accent', off && 'cards__item--off'].filter(Boolean).join(' ');
    return `<li class="${names}">
      ${sheep ? animal(sheep) : ''}
      <div class="cards__data"><p class="tag">${esc(tag)}</p><p><code>${esc(code)}</code></p></div>
      ${note ? `<p class="cards__note">${note}</p>` : ''}
    </li>`;
  }

  function draw(props) {
    check(props);
    const { title, badge = '', cards } = props;
    return `<section class="cards">
      <header class="cards__head"><p class="title title--small">${esc(title)}</p>${badge ? `<p class="pill">${esc(badge)}</p>` : ''}</header>
      <ul class="cards__list">${cards.map(cardHtml).join('')}</ul>
    </section>`;
  }

  Course.scene.register('cards', draw);
})(globalThis.Course = globalThis.Course || {});
