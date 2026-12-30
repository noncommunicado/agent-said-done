// The switch «Codex / Claude Code» and the hints «где это» that follow it.
// Every hint holds the texts for both agents; the attribute data-agent on <html> shows one of them (see components.css).
// So a change of the agent redraws nothing: an unsent answer, the scroll and the focus stay as they are.
(function (Course) {
  'use strict';

  const { esc, panel } = Course.ui;
  const IDS = Object.keys(Course.agents);
  const PLACES = { app: 'Приложение', vscode: 'VS Code' };

  let current = IDS[0];

  // name: unique for the page, because the switch may stand in several places at once.
  function switchHtml(name) {
    return `<div class="segments agent-switch" role="radiogroup" aria-label="Для какого агента показывать подсказки">${IDS.map(id => `<label class="segment">
      <input class="sr-only" type="radio" name="${name}" value="${id}" data-agent-option${id === current ? ' checked' : ''}><span>${esc(Course.agents[id].name)}</span></label>`).join('')}</div>`;
  }

  // The same place of the page for both agents. draw(agent) returns HTML.
  const both = (draw, tag = 'span') => IDS.map(id => `<${tag} data-for-agent="${id}">${draw(Course.agents[id])}</${tag}>`).join('');

  const itemOf = (agent, topic) => {
    const item = agent.items.find(entry => entry.topic === topic);
    if (!item) throw new Error(`no topic "${topic}" for ${agent.name}`);
    return item;
  };
  const pageLink = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;

  // Where it is, with the lines of a settings file under the words.
  const whereHtml = (topic, place) => both(agent => {
    const { where, json } = itemOf(agent, topic);
    return `<p>${where[place]}</p>${json[place] ? Course.lesson.jsonHtml(json[place]) : ''}`;
  }, 'div');

  // `facts` of a step: where the thing is in the desktop app and in VS Code.
  // The switch stands right above the words that it changes. The rows are made when the card is drawn, so it shows the current choice.
  function facts(topic) {
    for (const id of IDS) itemOf(Course.agents[id], topic); // a wrong topic is an error at once, not when the card is drawn
    return {
      title: 'Где это в вашем агенте',
      get rows() {
        return [
          ['Показать для', switchHtml('agent-facts')],
          ...Object.entries(PLACES).map(([place, label]) => [label, whereHtml(topic, place)]),
          ['Проверено', both(agent => `${itemOf(agent, topic).checkedOn || agent.checkedOn}, ${pageLink(itemOf(agent, topic).url, 'документация')}`)]
        ];
      }
    };
  }

  // One hint, without the switch: for the guide to the site.
  const sample = topic => both(agent => itemOf(agent, topic).where.app);

  // The same choice for the whole site, with words that say what it is for.
  const pickHtml = (name, note = '') => `<div class="agent-pick" title="Кнопки и настройки в шагах будут показаны для выбранного агента">
    <p class="agent-pick__label">Подсказки для</p>${switchHtml(name)}${note ? `<p class="agent-pick__note">${note}</p>` : ''}</div>`;

  // Shows the chosen agent everywhere. Called by the shell after every change of the state.
  function show(id, root) {
    current = id;
    document.documentElement.dataset.agent = id;
    for (const option of root.querySelectorAll('[data-agent-option]')) option.checked = option.value === id;
  }

  // Scene «where»: all topics at once, except the later ones, with its own switch. No props.
  Course.scene.register('where', () => panel({ title: 'Ваш агент', label: 'Где это в вашем агенте', aside: switchHtml('agent-scene') }, `<ul>${Course.agents[IDS[0]].items.filter(({ later }) => !later).map(({ topic, title }) => `<li class="panel__row where__row">
      <p class="where__topic">${esc(title)}</p>
      ${Object.entries(PLACES).map(([place, label]) => `<div><p class="tag">${both(agent => pageLink(itemOf(agent, topic).links[place], label))}</p>
        ${whereHtml(topic, place)}</div>`).join('')}</li>`).join('')}</ul>
    <p class="panel__foot muted">${both(agent => `${esc(agent.app)}. Названия проверены ${agent.checkedOn}. В новой версии они могут измениться.`)}</p>`));

  Course.agentSwitch = { html: switchHtml, pickHtml, sample, facts, show };
})(globalThis.Course = globalThis.Course || {});
