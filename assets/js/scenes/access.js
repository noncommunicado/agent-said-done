// What the agent gets from the tools the reader switches on: a scheme of the connections and three lines of words.
// props: { tools: [{ id, text, name, sees, can, real, on }] }   real: there are real records behind it
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const isOn = (state, { id }) => state.on.includes(id);

  // brief: without the words under the names of the tools, where the switches with the same words are right beside the picture.
  function accessPicture({ tools }, state, narrow, brief) {
    const nodes = [
      { id: 'agent', at: [1, 1, tools.length, 1], small: [1, 1], tone: 'dark', icon: 'agent', title: 'Агент' },
      { id: 'model', at: [1, 3, tools.length, 1], small: [1, tools.length + 2], tone: tools.some(tool => tool.real && isOn(state, tool)) ? 'accent' : 'paper', title: 'Сервер модели' },
      ...tools.map((tool, i) => ({
        id: tool.id, at: [i + 1, 2], small: [1, i + 2], icon: isOn(state, tool) ? 'tool' : 'lock', title: tool.text,
        tone: !isOn(state, tool) ? 'ghost' : tool.real ? 'accent' : 'paper', lines: brief ? [] : [isOn(state, tool) ? 'Подключено' : 'Отключено']
      }))
    ];
    const linksOf = list => list.flatMap(tool => ['agent', 'model'].map(to => ({ from: tool.id, to, accent: tool.real })));
    const links = linksOf(tools.filter(tool => isOn(state, tool)));
    return Course.scene.draw({ type: 'scheme', props: { title: 'Инструменты агента', desc: tools.map(tool => `${tool.text}: ${isOn(state, tool) ? 'подключено' : 'отключено'}`).join(', '), gap: [26, 34], nodes, links, every: linksOf(tools) } }, narrow);
  }

  // On a wide stage there are two pictures, and the styles show one: in a low window the words stand beside it,
  // and in half of the stage only the narrow one can be read.
  const pictures = (props, state, narrow) => (narrow ? accessPicture(props, state, true)
    : `<div class="access__wide">${accessPicture(props, state, false, true)}</div><div class="access__tall">${accessPicture(props, state, true, true)}</div>`);

  // What the chosen tools give to the agent, in words.
  function outcome(tools) {
    const list = (key, nothing) => (tools.length ? `<ul class="access__list">${tools.map(tool => `<li>${tool.real ? `<strong>${tool[key]}</strong>` : tool[key]}</li>`).join('')}</ul>` : nothing);
    const leaves = tools.some(({ real }) => real)
      ? 'ваш запрос и <strong>реальные записи</strong>, вернуть их уже нельзя'
      : tools.length ? 'ваш запрос и всё, что агент прочитал; реальных записей там нет' : 'только ваш запрос';
    return [['Агент увидит', list('sees', 'только ваш запрос')], ['Агент сможет', list('can', 'только ответить текстом')], ['Уйдёт на сервер модели', leaves]];
  }

  const outcomeHtml = ({ tools }, state) => `<dl class="access__words">${outcome(tools.filter(tool => isOn(state, tool)))
    .map(([name, value]) => `<div><dt class="tag">${name}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

  function access(props, kit) {
    const { state } = kit;
    state.on ||= props.tools.filter(({ on }) => on).map(({ id }) => id);
    return `<div class="access"><div class="access__grid">
      <div data-access-picture>${pictures(props, state, kit.narrow)}</div>
      <fieldset class="access__switches"><legend class="tag">Инструменты агента</legend>
        ${props.tools.map(tool => `<label class="choice choice__label"><input class="check" type="checkbox" name="access" value="${esc(tool.id)}"${isOn(state, tool) ? ' checked' : ''}><span>${esc(tool.name)}</span></label>`).join('')}
      </fieldset>
      <div class="access__outcome" role="status" data-access-outcome>${outcomeHtml(props, state)}</div>
    </div></div>`;
  }

  // Only the picture and the words change, so the switch keeps the focus and a screen reader reads the new words.
  function mountAccess(el, props, { state, narrow }) {
    el.addEventListener('change', () => {
      state.on = [...el.querySelectorAll('input:checked')].map(({ value }) => value);
      el.querySelector('[data-access-picture]').innerHTML = pictures(props, state, narrow);
      const words = el.querySelector('[data-access-outcome]');
      words.innerHTML = outcomeHtml(props, state);
      words.scrollIntoView({ block: 'nearest' }); // where not everything fits; otherwise nothing moves
    });
  }

  Course.scene.register('access', access, { mount: mountAccess });
})(globalThis.Course = globalThis.Course || {});
