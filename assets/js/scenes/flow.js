// A scheme that changes step by step: the reader goes through its frames with two buttons.
// props: {
//   base:   props of the scene «scheme»
//   frames: [{ title, text, links, nodes, code }]   title and text: what happens now; links: arrows of this frame (instead of those in base);
//           nodes: { id: changes of a block }; code: lines of a message, optional
//   next:   the words on the button that leads on, 'Дальше' by default; again: the words on the last frame
// }
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;

  function schemeOf({ base, frames }, index) {
    const { links = base.links || [], nodes = {} } = frames[index];
    for (const id of Object.keys(nodes)) if (!base.nodes.some(node => node.id === id)) throw new Error(`flow: no block "${id}"`);
    return { ...base, links, every: [...base.links || [], ...frames.flatMap(frame => frame.links || [])], nodes: base.nodes.map(node => ({ ...node, ...nodes[node.id] })) };
  }

  function draw(props, { narrow, state }) {
    const { frames, next = 'Дальше', again = 'Сначала' } = props;
    if (frames.length < 2) throw new Error(`flow: ${frames.length} frames, at least 2 are needed`);
    const index = state.index || 0;
    const { title, text, code } = frames[index];
    const isLast = index === frames.length - 1;
    return `<div class="frames">
      <div class="frames__picture">${Course.scene.draw({ type: 'scheme', props: schemeOf(props, index) }, narrow)}</div>
      <div class="frames__bar">
        <button class="button" type="button" data-key="back" data-flow="-1"${index ? '' : ' disabled'} aria-label="Предыдущий кадр">${icon('back')}</button>
        <p class="frames__count">${index + 1} из ${frames.length}</p>
        <button class="button button--primary" type="button" data-key="next" data-flow="${isLast ? -index : 1}">${esc(isLast ? again : next)}</button>
      </div>
      <div class="frames__words" role="status">
        <p><strong>${title}</strong></p><p>${text}</p>
        ${code ? `<pre class="code code--wrap"><code>${esc(code.join('\n'))}</code></pre>` : ''}
      </div>
    </div>`;
  }

  function mount(el, props, { narrow, state }) {
    el.addEventListener('click', event => {
      const button = event.target.closest('[data-flow]');
      if (!button) return;
      state.index = (state.index || 0) + Number(button.dataset.flow);
      const { key } = button.dataset;
      el.innerHTML = draw(props, { narrow, state });
      const same = el.querySelector(`[data-key="${key}"]`);
      (same.disabled ? el.querySelector('[data-key="next"]') : same).focus();
    });
  }

  Course.scene.register('flow', draw, { mount });
})(globalThis.Course = globalThis.Course || {});
