// The program with the agent and the servers plugged into it. Two scenes share one picture.
//
// «mcp»: props: {
//   host:    { text, caption, accent }       the program with the agent; caption and accent are optional
//   client:  { caption, accent }             the sockets, one for each server; the caption points at the first one
//   servers: [{ text, caption, accent, off }]   two or three; off: not connected
// }
//
// «access»: the reader switches the tools of the agent and sees what it gets. props: {
//   host:  'Агент'
//   tools: [{ id, text, name, sees, can, real, on }]   two or three; text: on the block, name: on the switch;
//                                            sees, can: what the agent gets with it; real: it brings real records; on: switched on at the start
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;

  function picture({ host, client = {}, servers }, { iso, narrow }) {
    if (servers.length < 2 || servers.length > 3) throw new Error(`mcp: ${servers.length} servers, 2 or 3 are possible`);
    const block = narrow ? 2.4 : 2.2; // a server
    const step = block + 0.5;
    const width = narrow ? 2.2 : 2.4; // of the host
    const length = step * (servers.length - 1) + block;
    const socket = narrow ? 0.5 : 0.6;
    const far = width + socket + (narrow ? 2.1 : 2.4);

    const body = iso.box({ at: [0, 0, 0], size: [width, length, 0.9], tone: 'dark', label: host.text });
    const sockets = servers.map((_, i) => iso.box({ at: [width, i * step + block / 2 - 0.45, 0], size: [socket, 0.9, 0.5], tone: client.accent ? 'accent' : 'paper', hatch: false }));
    const blocks = servers.map(({ text, accent = false, off = false }, i) => iso.box({
      at: [far, i * step, 0], size: [block, block, 0.4], tone: off ? 'ghost' : accent ? 'accent' : 'paper', label: text
    }));
    // The nearest server is lower in the picture, so its caption goes down, and the caption of the farthest one goes up.
    const sideOf = i => (i === 0 ? 'top' : 'bottom');
    return iso.drawing({
      title: `${host.text}: ${servers.map(({ text }) => text).join(', ')}`,
      desc: servers.map(({ text, off }) => `${text}: ${off ? 'не подключено' : 'подключено'}`).join('; '),
      items: [
        iso.box({ at: [-0.3, -0.3, 0], size: [far + block + 0.6, length + 0.6, 0], tone: 'floor' }),
        servers.map(({ off = false }, i) => iso.link(sockets[i], blocks[i], { dashed: off, accent: !off })),
        body, sockets, blocks,
        host.caption && iso.callout({ to: body, text: host.caption, side: 'bottom', accent: host.accent }),
        client.caption && iso.callout({ to: sockets[0], text: client.caption, side: 'top', accent: client.accent }),
        servers.map(({ caption, accent = false }, i) => caption && iso.callout({ to: blocks[i], text: caption, side: sideOf(i), accent }))
      ]
    });
  }

  // ---------- The switches ----------

  const isOn = (state, { id }) => state.on.includes(id);

  // The words stand beside the picture, so it always has the narrow form.
  function accessPicture({ host, tools }, state) {
    const servers = tools.map(tool => ({ text: tool.text, off: !isOn(state, tool), accent: Boolean(tool.real) && isOn(state, tool) }));
    return picture({ host: { text: host }, servers }, { iso: Course.scene.kit(true), narrow: true });
  }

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
      <div data-access-picture>${accessPicture(props, state)}</div>
      <fieldset class="access__switches"><legend class="tag">Инструменты агента</legend>
        ${props.tools.map(tool => `<label class="choice choice__label"><input class="check" type="checkbox" name="access" value="${esc(tool.id)}"${isOn(state, tool) ? ' checked' : ''}><span>${esc(tool.name)}</span></label>`).join('')}
      </fieldset>
      <div class="access__outcome" role="status" data-access-outcome>${outcomeHtml(props, state)}</div>
    </div></div>`;
  }

  // Only the picture and the words change, so the switch keeps the focus and a screen reader reads the new words.
  function mountAccess(el, props, { state }) {
    el.addEventListener('change', () => {
      state.on = [...el.querySelectorAll('input:checked')].map(({ value }) => value);
      el.querySelector('[data-access-picture]').innerHTML = accessPicture(props, state);
      const words = el.querySelector('[data-access-outcome]');
      words.innerHTML = outcomeHtml(props, state);
      words.scrollIntoView({ block: 'nearest' }); // where not everything fits; otherwise nothing moves
    });
  }

  Course.scene.register('mcp', picture);
  Course.scene.register('access', access, { mount: mountAccess });
})(globalThis.Course = globalThis.Course || {});
