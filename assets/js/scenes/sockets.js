// The agent and a strip with equal sockets (MCP). A folder with code, a site and ELK are connected to it in the same way.
//
// «offer»: nothing is connected yet, a colleague holds out the plug of ELK. props: {
//   strip    caption of the strip
//   offered  what the colleague offers, in words
//   things:  { site, code, logs }   words on the things
// }
//
// «access»: the reader switches the tools of the agent and sees what it gets. A tool that is on is plugged in, and a page
// from it stands before the robot. props: {
//   tools: three of { id, thing, text, name, sees, can, real, on }
//                              thing: folder, site, cabinet, one of each;
//                              text: on the thing, name: on the switch; sees, can: what the agent gets with it;
//                              real: it brings real records; on: switched on at the start
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const HUB = { sockets: 3, deep: 0.7, height: 1 };

  // A cable that lies on the floor between two points over it.
  function wire(iso, from, till, look) {
    const [dx, dy] = [till[0] - from[0], till[1] - from[1]];
    return iso.cable([from, [from[0] + dx * 0.25, from[1] + dy * 0.08, 0.06], [from[0] + dx * 0.7, from[1] + dy * 0.8, 0.06], till], look);
  }

  // A plug that is not in its socket lies on the floor before it, and its wire lies there too.
  function lying(iso, [x, y], till) {
    const at = [x, y, 0.21];
    return [iso.shadow([x + 0.12, y - 0.16, 0], [0.72, 0.5], 0.14), Course.props.plug(iso, at), wire(iso, Course.props.plugEnd(at), till)];
  }

  // The floor: one part under the robot and the strip, another one under the things. Each is [x, y] of its back and of its front corner.
  function ground(iso, [[ax, ay], [bx, by]], [[cx, cy], [dx, dy]]) {
    const points = [[ax, ay], [bx, ay], [bx, cy], [dx, cy], [dx, dy], [cx, dy], [cx, by], [ax, by]];
    return iso.sheet(points.map(point => [...point, 0]), 'iso__ground');
  }

  function offer({ strip, offered, things: words }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title: `Агент, ${(narrow ? [words.site, words.logs] : [words.site, words.code, words.logs]).join(', ')}: пока ничего не подключено`,
      desc: 'Робот стоит у удлинителя, ни одна вилка не вставлена. Коллега протягивает вилку от ELK',
      art: narrow ? 340 : 0,
      items() {
        const drawers = narrow ? ['', ''] : ['', '', ''];
        const cabinet = props.cabinetSize(iso, { title: words.logs, drawers });
        const monitor = props.monitorSize(iso, { title: words.site });
        const folder = Math.max(1.5, iso.onFace(iso.measure(words.code, { strong: true }) + 16));
        const hub = { ...HUB, length: narrow ? 2.7 : 3.6 };
        // ELK stands on the right, the folder nearer to the reader, the site on the left. There is no room for the folder on a phone.
        const elkAt = narrow ? [4.2, 1.8, 0] : [5.1, -0.4, 0];
        const side = elkAt[1] + cabinet.size[1]; // the left side of ELK
        const codeAt = [elkAt[0] + 0.9, side + 0.7, 0];
        const siteAt = narrow ? [elkAt[0] - 0.1, side + 0.6, 0] : [elkAt[0] - 0.5, codeAt[1] + folder - 0.2, 0];
        const left = siteAt[1] + monitor[1];

        const plugAt = i => {
          const [x, y] = props.socket([0, 0, 0], i, hub);
          return [x + 0.7, y];
        };
        const colleague = narrow ? [2.7, 0.1, 0] : [3.6, 1.3, 0];
        const hand = [colleague[0] - 0.96, colleague[1] + 0.53, 1.8];
        const behind = item => ({ ...item, max: [item.max[0], colleague[1] - 0.5, item.max[2]] }); // the hand lies over the plug, the body hides the wire
        const hanging = narrow ? wire(iso, props.plugEnd(hand), [elkAt[0], elkAt[1] + 1, 0.1]) : iso.cable([props.plugEnd(hand), [elkAt[0] + 0.3, side, 1.3]], { sag: 0.7 });
        const strips = props.hub(iso, [0, 0, 0], { ...hub, accent: true });
        return [
          ground(iso, [[-1.3, colleague[1] - 0.6], [colleague[0] + 0.7, hub.length + 0.3]], [[siteAt[0] - 0.3, elkAt[1] - 0.3], [elkAt[0] + cabinet.size[0] + 0.3, left + 0.3]]),
          props.robot(iso, [-0.7, hub.length / 2 + 0.3, 0]), strips,
          props.monitor(iso, siteAt, { title: words.site }), lying(iso, plugAt(0), [siteAt[0], siteAt[1] + monitor[1] / 2, 0.1]),
          !narrow && [props.folder(iso, codeAt, { label: words.code, width: folder, height: folder * 0.72 }), lying(iso, plugAt(1), [codeAt[0], codeAt[1] + folder / 2, 0.1])],
          props.cabinet(iso, elkAt, { title: words.logs, drawers }),
          // The wire of ELK hangs behind the colleague and touches no other wire.
          behind(hanging), behind(props.plug(iso, hand)),
          props.person(iso, colleague, { colleague: true, pose: 'show', facing: 'left' }),
          iso.callout({ to: strips, text: strip, side: 'top', accent: true }),
          iso.callout(narrow ? { to: [elkAt[0] + cabinet.size[0], elkAt[1] + 0.8, 0.4], text: offered, side: 'bottom' } : { to: [colleague[0], colleague[1], 2.95], text: offered, side: 'top' })
        ];
      }
    });
  }

  // ---------- The switches ----------

  const isOn = (state, { id }) => state.on.includes(id);

  // What comes through a socket and stands on the strip.
  const PAGES = { folder: 'code', site: 'site', cabinet: 'real' };

  // The words stand beside the picture, so it always has the narrow form. Every state takes the same place: nothing jumps.
  function accessPicture({ tools }, state) {
    const { props } = Course;
    const iso = Course.scene.kit(true);
    const toolOf = thing => tools.find(tool => tool.thing === thing);
    const on = tools.filter(tool => isOn(state, tool));
    return iso.drawing({
      title: `Инструменты агента: ${tools.map(({ text }) => text).join(', ')}`,
      desc: tools.map(tool => `${tool.name}: ${isOn(state, tool) ? 'подключено' : 'не подключено'}`).join('; '),
      items() {
        const hub = { ...HUB, length: 2.6 };
        const words = thing => toolOf(thing).text;
        const cabinet = props.smallCabinetSize(iso);
        const monitor = props.monitorSize(iso, { title: words('site') });
        const folder = Math.max(1.6, iso.onFace(iso.measure(words('folder'), { strong: true }) + 16));
        const elkAt = [3.3, -0.2, 0];
        const siteAt = [4.6, elkAt[1] + cabinet[1] + 1.25, 0];
        const codeAt = [2.4, 3.8, 0];
        // From the left socket to the right one, like the switches under the picture.
        const lines = [['folder', [codeAt[0], codeAt[1] + folder / 2, 0.1]], ['site', [siteAt[0], siteAt[1] + monitor[1] / 2, 0.1]], ['cabinet', [elkAt[0], elkAt[1] + cabinet[1] / 2, 0.1]]];
        return [
          ground(iso, [[-1.5, -0.6], [2, hub.length + 0.3]], [[2.1, elkAt[1] - 0.3], [siteAt[0] + 1, siteAt[1] + monitor[1] + 0.3]]),
          props.robot(iso, [-0.9, hub.length / 2 + 0.4, 0], { state: on.length ? 'look' : 'calm', holds: '' }),
          props.hub(iso, [0, 0, 0], hub),
          lines.map(([thing, till], i) => {
            const isIn = isOn(state, toolOf(thing));
            const accent = Boolean(toolOf(thing).real);
            const [x, y, z] = props.socket([0, 0, 0], i, hub);
            if (!isIn) return lying(iso, [x + 0.55, y], till);
            const plug = [x - 0.18, y, z];
            return [
              props.plug(iso, plug, { accent }), wire(iso, props.plugEnd(plug), till, { tone: accent ? 'accent' : 'dark' }),
              props.arrived(iso, [0.3, y - 0.4, HUB.height], { kind: PAGES[thing] })
            ];
          }),
          props.folder(iso, codeAt, { label: words('folder'), width: folder, height: folder * 0.7 }),
          props.monitor(iso, siteAt, { title: words('site') }),
          props.smallCabinet(iso, elkAt, { open: isOn(state, toolOf('cabinet')) })
        ];
      }
    });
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

  Course.scene.register('offer', offer);
  Course.scene.register('access', access, { mount: mountAccess });
})(globalThis.Course = globalThis.Course || {});
