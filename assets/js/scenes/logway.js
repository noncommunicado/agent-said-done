// The way of a log: from the journal of a machine into ELK. Three views of one story; all words come from the props.
//
// «cleared»: the journal was erased on the machine itself, nobody can be asked there. props: {
//   view: 'cleared', title, desc, server: 'SRV-02', log: ['Журнал', 'безопасности'],
//   gone: 3                                  how many outlines of erased records
//   records: ['02:58 Журнал очищен', …]      what is left, the oldest first
//   question: ['Кто входил', 'ночью?']       in the notebook of the person
//   captions: { gone, person }
// }
// «path»: the way of a copy, and a button that erases the journal. props: {
//   view: 'path', title, desc, server, log, records, erased: 'Журнал очищен',
//   collector: 'Сборщик', store: 'Elasticsearch', screen: 'Kibana'   the names on the things
//   button: ['Очистить журнал безопасности', 'Вернуть записи'], status: [before, after]
// }
// «drawer»: a record is a card with fields, it lies in a drawer with a name. props: {
//   view: 'drawer', title, desc, store: 'ELK', drawers: ['Приложения', 'Безопасность'], out: 2, others: ['4625', '1102'],
//   fields: ['03.03 02:41', 'SRV-02', { text: '4624', accent: true }, 'farm-admin'], captions: { index, record, code }
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const papers = texts => texts.map(text => ({ text }));

  // An arrow through the air takes only the room of its line, not of the whole block between its ends.
  function arc(iso, from, till, options) {
    const middle = from.map((value, i) => (value + till[i]) / 2 + (i === 2 ? options.rise : 0));
    return { ...iso.hop(from, till, options), flat: () => [from, middle, till].map(Course.solids.project) };
  }

  // ---------- «cleared» ----------

  function cleared({ title, desc, server, log, gone = 3, records, question, captions }, { iso, narrow }) {
    const { props } = Course;
    const sheets = [...Array.from({ length: gone }, () => ({ gone: true })), ...papers(records)];
    return iso.drawing({
      title, desc,
      items() {
        const machine = { label: server, deep: narrow ? iso.grid(34) : 1.5 };
        const [deep, width] = props.towerSize(iso, machine);
        const size = props.journalSize(iso, { sheets, title: log });
        const place = [deep + iso.grid(12), 0, 0];
        const person = [place[0] + size.deep + 1.6, -0.5, 0];
        return [
          props.tower(iso, [0, (size.width - width) / 2, 0], machine), props.journal(iso, place, { sheets, title: log }),
          !narrow && [
            props.person(iso, person, { pose: 'think', facing: 'left' }), props.notebook(iso, [person[0] + 1.1, person[1] - 0.9, 0], { axis: 'x', rows: question }),
            iso.callout({ to: [person[0], person[1], 0.2], text: captions.person, side: 'bottom' })
          ],
          // to the upper outline, where nothing stands behind it
          iso.callout({ to: [place[0] + iso.grid(4), iso.grid(24), size.height], text: captions.gone, side: 'top', accent: true })
        ];
      }
    });
  }

  // ---------- «path» ----------

  // Where things stand. Both return the places of all things and the ends of the arrows; no laptop: there is no room for it.
  // On a wide stage the cabinet is at the back, the machines are to the left of it, the screen is to the right.
  function wideWay(iso, { tower, log, store, tray, screen }) {
    const front = store.size[0] + store.reach + 0.08;
    const box = [store.size[0] + 1.6, store.breadth + 0.55, 0];
    const journal = [box[0] - log.deep - 0.35, box[1] + tray[1] * 0.84, 0];
    const far = [box[0] + tray[0] + 1.35, box[1], 0];
    const monitor = [front + 1.2, -0.75, 0];
    const lane = store.breadth * 0.7;
    const edge = x => [x, store.breadth - 0.1, store.top + 0.1];
    return {
      journal, box, far, monitor,
      server: [journal[0] - tower[0] - 0.15, journal[1], 0],
      laptop: [far[0], far[1] + tray[1] + 0.35, 0],
      into: [edge(store.size[0] + store.reach * 0.6), edge(front - 0.55)],
      toScreen: iso.path([[front + 0.15, lane, 0], [monitor[0] + 0.35, lane, 0], [monitor[0] + 0.35, monitor[1] + screen[1] * 0.75, 0]])
    };
  }

  // On a phone they stand one under another: the server, the cabinet, the screen.
  function narrowWay(iso, { tower, log, store, tray, screen }) {
    const u = iso.grid;
    const front = store.size[0] + store.reach + 0.08;
    // Up in the picture is less x and less y together. place(aside, up): aside = x - y, up = -(x + y).
    const place = (aside, up) => [(aside - up) / 2, (-up - aside) / 2, 0];
    // The journal has the left edge of the cabinet and stands behind it so far that nothing of it is hidden.
    const journal = place(log.width - store.breadth, log.width - store.breadth + 2 * (store.height + log.deep) + u(6));
    const box = place(front - tray[0], 2 * store.height + u(20));
    const monitor = [store.size[0] + u(70), store.breadth + u(10), 0];
    const middle = monitor[1] + screen[1] / 2;
    return {
      journal, box, monitor,
      server: [journal[0] - tower[0] - u(6), journal[1], 0],
      into: [[front - u(9), u(5), store.top + u(8)]],
      toScreen: iso.path([[front + u(14), store.breadth * 0.62, 0], [front + u(14), middle, 0], [monitor[0] + screen[0] + u(8), middle, 0]])
    };
  }

  function way({ title, desc, server, log, records, erased, collector, store: name, screen: screenName, status }, { iso, narrow, state }) {
    const { props } = Course;
    const isErased = Boolean(state.erased);
    const left = [...records.map(text => ({ text, gone: isErased })), ...(isErased ? papers([erased]) : [])];
    const all = papers([...records, erased]);
    return iso.drawing({
      title, desc: `${desc}. ${status[Number(isErased)]}`, art: narrow ? 640 : 470,
      items() {
        const deep = narrow ? iso.grid(32) : 1.2;
        const spine = narrow ? log.slice(0, 1) : log; // the button under the picture says the whole name
        const box = { label: collector, deep };
        const cabinet = { records: isErased ? all : papers(records), room: all.length, drawers: 2, deep: narrow ? iso.grid(24) : 1.1, title: name, accent: isErased };
        const machine = { label: server, deep };
        const screen = narrow ? { width: iso.grid(100), height: iso.grid(82), title: screenName } : { width: 3.2, height: 2.2, title: screenName };
        const size = props.journalSize(iso, { sheets: all, title: spine });
        const tray = props.collectorSize(iso, box);
        const at = (narrow ? narrowWay : wideWay)(iso, { tower: props.towerSize(iso, machine), log: size, store: props.archiveSize(iso, { ...cabinet, records: all }), tray, screen: props.monitorSize(iso, screen) });
        // From the front of the tray on a phone, from the copies in it on a wide stage: the arrow does not cross the words.
        const outOf = ([x, y], share = 0.6) => (narrow ? [x + tray[0] + iso.grid(3), y + iso.grid(4), 0] : [x + tray[0] * 0.55, y + tray[1] * share, tray[2] + 0.4]);
        return [
          props.archive(iso, [0, 0, 0], cabinet),
          props.tower(iso, at.server, machine), props.journal(iso, at.journal, { sheets: left, title: spine, width: size.width, room: all.length }),
          props.collector(iso, at.box, box), arc(iso, outOf(at.box), at.into[0], { accent: !isErased, rise: narrow ? iso.grid(40) : 0.8 }),
          at.laptop && [props.laptop(iso, at.laptop, { screen: 'logs', width: 1.7 }), props.collector(iso, at.far, { ...box, copies: 2 }), arc(iso, outOf(at.far, 0.2), at.into[1], { rise: 0.8 })],
          props.monitor(iso, at.monitor, screen), at.toScreen
        ];
      }
    });
  }

  const pathHtml = (props, kit) => `<div class="logway${kit.narrow ? ' logway--narrow' : ''}">
    <div class="logway__picture" data-logway-picture>${way(props, kit)}</div>
    <div class="logway__controls">
      <button class="button" type="button" data-once data-logway-switch>${esc(props.button[Number(Boolean(kit.state.erased))])}</button>
      <p class="logway__status" role="status">${esc(props.status[Number(Boolean(kit.state.erased))])}</p>
    </div></div>`;

  // Only the picture and the words change, so the button keeps the focus and a screen reader reads the new words.
  function mount(el, props, { narrow, state }) {
    const button = el.querySelector('[data-logway-switch]');
    if (!button) return;
    button.addEventListener('click', () => {
      state.erased = !state.erased;
      el.querySelector('[data-logway-picture]').innerHTML = way(props, { iso: Course.scene.kit(narrow), narrow, state });
      button.textContent = props.button[Number(state.erased)];
      el.querySelector('[role="status"]').textContent = props.status[Number(state.erased)];
    });
  }

  // ---------- «drawer» ----------

  function drawer({ title, desc, store = 'ELK', drawers, out = drawers.length, others = [], fields, captions }, { iso, narrow }) {
    const { props } = Course;
    return iso.drawing({
      title, desc, art: narrow ? 360 : 0,
      items() {
        const u = iso.grid;
        const options = { title: store, drawers, state: 'drawer', out, contents: narrow ? [] : others.map(text => ({ text })), deep: narrow ? u(30) : 1.4 };
        const { size, step } = props.cabinetSize(iso, options);
        const cabinet = props.cabinet(iso, [0, 0, 0], options);
        const front = cabinet.max[0] - 0.2; // without its shadow
        const [thick, width, height] = props.recordSize(iso, { rows: fields });
        const place = narrow ? [front + u(116), size[1] - width + u(44), 0] : [front - 0.6, -width - 0.9, 0];
        const row = height / fields.length;
        const at = fields.findIndex(({ accent }) => accent);
        const low = size[2] - iso.onFace(iso.lineHeight() + 6) - out * step;
        return [
          cabinet, props.record(iso, place, { rows: fields }),
          // taken out of the drawer
          !narrow && arc(iso, [front - 0.7, 0.2, low + step + 0.1], [place[0], place[1] + width + 0.12, height * 0.55], { rise: 0.6 }),
          iso.callout({ to: [front, size[1] * (narrow ? 0.94 : 0.75), low + step * 0.2], text: captions.index, side: 'bottom' }),
          !narrow && iso.callout({ to: [place[0] + thick, place[1] + width * 0.4, height], text: captions.record, side: 'top' }),
          iso.callout({ to: [place[0] + thick, place[1] + u(4), height - (at + 0.5) * row], text: captions.code, side: 'bottom', accent: true })
        ];
      }
    });
  }

  // ---------- The registry ----------

  const VIEWS = { cleared, path: pathHtml, drawer };

  Course.scene.register('logway', (props, kit) => {
    if (!VIEWS[props.view]) throw new Error(`logway: no view "${props.view}"`);
    return VIEWS[props.view](props, kit);
  }, { mount });
})(globalThis.Course = globalThis.Course || {});
