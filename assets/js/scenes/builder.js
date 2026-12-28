// A request that grows part by part, and beside it what the agent still has to guess.
// props: {
//   request: [{ title, text, accent }]    the parts of the request; without a text: a part that is not written yet (dashed)
//   guesses: [{ text, closed, accent }]   questions of the agent; closed: the request already answers it
// }
// title is plain text, text is HTML.
(function (Course) {
  'use strict';

  const { esc, icon, paragraphs } = Course.ui;

  // 1 догадка, 2 догадки, 5 догадок
  function guessesLeft(count) {
    const [ten, one] = [Math.floor(count / 10) % 10, count % 10];
    if (ten === 1 || one === 0 || one > 4) return `${count}\u00a0догадок`;
    return one === 1 ? `${count}\u00a0догадка` : `${count}\u00a0догадки`;
  }

  const partHtml = ({ title, text = '', accent = false }) => `<li class="builder__part${text ? '' : ' builder__part--empty'}${accent ? ' builder__part--accent' : ''}">
    <p class="tag">${esc(title)}${text ? '' : '<span class="sr-only">: ещё не написано</span>'}</p>${text ? `<div class="prose">${paragraphs(text)}</div>` : ''}</li>`;

  const guessHtml = ({ text, closed = false, accent = false }) => `<li class="builder__guess${closed ? ' builder__guess--closed' : ''}${accent ? ' builder__guess--accent' : ''}">
    <span class="builder__sign" aria-hidden="true">${closed ? icon('check') : '?'}</span><span>${text}<span class="sr-only">${closed ? ' Ответ есть в запросе.' : ' Агент гадает.'}</span></span></li>`;

  Course.scene.register('builder', ({ request, guesses }) => {
    const open = guesses.filter(({ closed }) => !closed).length;
    return `<div class="builder"><div class="builder__columns">
      <section class="builder__box" aria-label="Ваш запрос"><p class="title title--small">Ваш запрос</p>
        <ol class="builder__list">${request.map(partHtml).join('')}</ol></section>
      <section class="builder__box builder__box--agent" aria-label="Что додумывает агент"><p class="title title--small">У агента ${open ? guessesLeft(open) : 'нет догадок'}</p>
        <ul class="builder__list">${guesses.map(guessHtml).join('')}</ul></section>
    </div></div>`;
  });
})(globalThis.Course = globalThis.Course || {});
