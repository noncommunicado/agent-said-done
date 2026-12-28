// The switch «Codex / Claude Code» and the hints «где это» that follow it.
// Every hint holds the texts for both agents; the attribute data-agent on <html> shows one of them (see components.css).
// So a change of the agent redraws nothing: an unsent answer, the scroll and the focus stay as they are.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const IDS = Object.keys(Course.agents);
  const PLACES = { app: 'Приложение', vscode: 'VS Code' };

  let current = IDS[0];

  // name: unique for the page, because the switch may stand in several places at once.
  function switchHtml(name) {
    return `<div class="segments agent-switch" role="radiogroup" aria-label="Ваш агент">${IDS.map(id => `<label class="segment">
      <input class="sr-only" type="radio" name="${name}" value="${id}" data-agent-option${id === current ? ' checked' : ''}><span>${esc(Course.agents[id].name)}</span></label>`).join('')}</div>`;
  }

  // The same place of the page for both agents. draw(agent) returns HTML.
  const both = draw => IDS.map(id => `<span data-for-agent="${id}">${draw(Course.agents[id])}</span>`).join('');

  const itemOf = (agent, topic) => {
    const item = agent.items.find(entry => entry.topic === topic);
    if (!item) throw new Error(`no topic "${topic}" for ${agent.name}`);
    return item;
  };
  const pageLink = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;

  // `facts` of a step: where the thing is in the desktop app and in VS Code.
  function facts(topic) {
    return {
      title: 'Где это',
      rows: [
        ['Агент', both(agent => `<strong>${esc(agent.name)}</strong>. Другого выберите в шапке сайта или в меню.`)],
        ...Object.entries(PLACES).map(([place, label]) => [label, both(agent => itemOf(agent, topic).where[place])]),
        ['Проверено', both(agent => `${agent.checkedOn}, ${pageLink(itemOf(agent, topic).url, 'официальная страница')}`)]
      ]
    };
  }

  // Shows the chosen agent everywhere. Called by the shell after every change of the state.
  function show(id, root) {
    current = id;
    document.documentElement.dataset.agent = id;
    for (const option of root.querySelectorAll('[data-agent-option]')) option.checked = option.value === id;
  }

  // Scene «where»: all topics at once, with its own switch. No props.
  Course.scene.register('where', () => `<section class="where" aria-label="Где это в вашем агенте">
    <header class="where__head"><p class="title title--small">Мой агент</p>${switchHtml('agent-scene')}</header>
    <ul class="where__list">${Course.agents[IDS[0]].items.map(({ topic, title }) => `<li class="where__row">
      <p class="where__topic">${esc(title)}</p>
      ${Object.entries(PLACES).map(([place, label]) => `<div class="where__place"><p class="tag">${both(agent => pageLink(itemOf(agent, topic).links[place], label))}</p>
        <p>${both(agent => itemOf(agent, topic).where[place])}</p></div>`).join('')}</li>`).join('')}</ul>
    <p class="where__foot muted">${both(agent => `${esc(agent.app)}. Названия проверены ${agent.checkedOn}. В новой версии они могут измениться.`)}</p>
  </section>`);

  Course.agentSwitch = { html: switchHtml, facts, show };
})(globalThis.Course = globalThis.Course || {});
