// A sent request, read piece by piece: one piece is marked, right under it stands what it is for.
// props: { pieces: [{ text, title, why, without }] }   text: HTML of the piece; why: HTML, what it gives; without: what happens without it, optional
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;

  function draw({ pieces }, { state }) {
    const index = state.index || 0;
    const { title, why, without = '' } = pieces[index];
    const isLast = index === pieces.length - 1;
    const text = pieces.map((piece, i) => `<div class="passage${i === index ? ' passage--now' : ''}">${piece.text}${
      i === index ? `<div class="passage__note" role="status"><p><strong>${esc(title)}.</strong> ${why}</p>${without ? `<p>Если убрать: ${without}</p>` : ''}</div>` : ''}</div>`).join('');
    return `<div class="passages">
      <div class="frames__bar passages__bar">
        <button class="button" type="button" data-key="back" data-passage="-1"${index ? '' : ' disabled'} aria-label="Предыдущая часть">${icon('back')}</button>
        <p class="frames__count">${index + 1} из ${pieces.length}</p>
        <button class="button button--primary" type="button" data-key="next" data-passage="${isLast ? -index : 1}">${isLast ? 'Заново' : 'Дальше'}</button>
      </div>
      ${Course.chat.html(Course.chat.messageHtml({ from: 'you', text }))}</div>`;
  }

  function mount(el, props, { state }) {
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-passage]');
      if (!button) return;
      state.index = (state.index || 0) + Number(button.dataset.passage);
      const { key } = button.dataset;
      el.innerHTML = draw(props, { state });
      const same = el.querySelector(`[data-key="${key}"]`);
      (same.disabled ? el.querySelector('[data-key="next"]') : same).focus({ preventScroll: true });
      el.querySelector('.passage--now').scrollIntoView({ block: 'nearest' });
    });
  }

  Course.scene.register('passages', draw, { mount });
})(globalThis.Course = globalThis.Course || {});
