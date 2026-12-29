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
//   view: 'path', title, desc, descNarrow, server, log, records, erased: 'Журнал очищен',
//                                            descNarrow: the same for a phone, where one collector stands for all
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

  // An arrow from thing to thing. It takes only the room of its line, not of the whole block between its ends.
  // from, to: names of the things it joins; tests check that both ends touch them.
  const FRONT = 1000;
  function arrow(iso, from, to, [start, end], { rise = 0, accent = false } = {}) {
    const middle = start.map((value, i) => (value + end[i]) / 2 + (i === 2 ? rise : 0));
    const line = iso.hop(start, end, { rise, accent });
    return {
      ...line,
      min: [FRONT, FRONT, FRONT], // drawn after all things: its head is never behind one
      max: [FRONT, FRONT, FRONT],
      flat: () => [start, middle, end].map(Course.solids.project),
      draw: (to_, unit) => `<g class="logway__arrow" data-from="${from}" data-to="${to}">${line.draw(to_, unit)}</g>`
    };
  }
  const thing = (name, item) => ({ ...item, draw: (to, unit) => `<g data-thing="${name}">${item.draw(to, unit)}</g>` });

  // The place of the server behind its journal, over the left end of it: the outlines of erased records do not cross it.
  function behind(iso, journal, log, tower) {
    const front = journal[0] - log.height - iso.grid(8);
    return [front - tower[0], front - tower[0] - tower[1] - journal[0] + journal[1] + log.width - iso.grid(8), 0];
  }

  // ---------- «cleared» ----------

  function cleared({ title, desc, server, log, gone = 3, records, question, captions }, { iso, narrow }) {
    const { props } = Course;
    const sheets = [...Array.from({ length: gone }, () => ({ gone: true })), ...papers(records)];
    return iso.drawing({
      title, desc, art: narrow ? 420 : 0,
      items() {
        const u = iso.grid;
        const machine = { label: server, deep: narrow ? u(34) : 1.5 };
        const [deep, width] = props.towerSize(iso, machine);
        const size = props.journalSize(iso, { sheets, title: log });
        // The server stands where the outlines of erased records do not cross it: beside the journal, on a phone behind it.
        const tower = narrow ? behind(iso, [0, 0, 0], size, [deep, width]) : [0.35, -width - 0.35, 0];
        const person = [size.deep + 2.9, -width * 0.5 - 0.6, 0];
        return [
          props.tower(iso, tower, machine), props.journal(iso, [0, 0, 0], { sheets, title: log }),
          !narrow && [
            props.person(iso, person, { pose: 'think', facing: 'left' }), props.notebook(iso, [person[0] + 1.1, person[1] - 1.5, 0], { axis: 'x', rows: question }),
            iso.callout({ to: [person[0], person[1], 0.2], text: captions.person, side: 'bottom' })
          ],
          iso.callout({ to: [u(4), narrow ? u(20) : size.width * 0.75, size.height], text: captions.gone, side: 'top', accent: true })
        ];
      }
    });
  }

  // ---------- «path» ----------

  // Where things stand, and the two ends of every arrow.
  // On a wide stage the cabinet is at the back, the machines are to the left of it, the screen is to the right.
  function wideWay(iso, { tower, log, store, tray, far, screen }) {
    const front = store.size[0] + store.reach + 0.08;
    const box = [store.size[0] + 1.5, store.breadth + 1.3, 0];
    const journal = [box[0] - log.deep - 0.4, box[1] + tray[1] * 0.84, 0];
    const second = [box[0] + tray[0] + 2, box[1] - 0.1, 0];
    const monitor = [front + 2, 0.45, 0];
    const side = (x, up) => [x, store.breadth + 0.06, store.low + (store.top - store.low) * up]; // of the drawer
    const corner = ([x, y], [deep, , high]) => [x + deep, y - 0.04, high * 0.9]; // the right corner of a tray
    return {
      journal, box, second, monitor,
      server: behind(iso, journal, log, tower),
      laptop: [second[0] - 0.1, second[1] + far[1] + 0.3, 0],
      copies: [corner(box, tray), side(store.size[0] + store.reach * 0.62, 0.3)],
      others: [corner(second, far), side(front - 0.25, 0.1)],
      found: [[front + 0.04, store.breadth * 0.8, store.low + 0.05], [monitor[0] + 0.5, monitor[1] + screen[1] / 2 + 0.58, 0.04]]
    };
  }

  // On a phone the way goes down: the machines, the collector, the cabinet, the screen.
  function narrowWay(iso, { tower, log, store, tray, screen, laptop }) {
    const u = iso.grid;
    const front = store.size[0] + store.reach + 0.08;
    // Up in the picture is less x and less y together. place(aside, up): aside = x - y, up = -(x + y).
    const place = (aside, up) => [(aside - up) / 2, (-up - aside) / 2, 0];
    const GAP = u(14); // between the journal and the cabinet
    // The journal has the left edge of the cabinet and stands behind it so far that there is a gap between them.
    const journal = place(log.width - store.breadth, log.width - store.breadth + 2 * (store.height + log.deep + GAP));
    // The collector stands to the right of the cabinet, over the records.
    const box = place(store.size[0] + u(4) + tray[1], u(150) + tray[0] + tray[1]);
    const server = place(log.width - store.breadth + tower[1] + u(30), u(290) + tower[0] + tower[1]);
    const monitor = [front + u(60), u(56), 0];
    return {
      journal, box, monitor, server,
      laptop: place(-store.breadth + laptop + u(8), u(530) + laptop),
      // to the upper corner of the front of the drawer, where there are no records behind the head
      copies: [[box[0] + tray[0] + u(3), box[1] + u(5), 0], [front - 0.04, u(2), store.low + store.step + u(1)]],
      found: [[front, store.breadth - u(22), store.low + u(2)], [monitor[0] + u(18), monitor[1] + screen[1] + u(7), screen[2] * 0.62]]
    };
  }

  function way({ title, desc, descNarrow = desc, server, log, records, erased, collector, store: name, screen: screenName, status }, { iso, narrow, state }) {
    const { props } = Course;
    const isErased = Boolean(state.erased);
    const left = [...records.map(text => ({ text, gone: isErased })), ...(isErased ? papers([erased]) : [])];
    const all = papers([...records, erased]);
    return iso.drawing({
      title, desc: `${narrow ? descNarrow : desc}. ${status[Number(isErased)]}`, art: narrow ? 660 : 470,
      items() {
        const u = iso.grid;
        const spine = narrow ? log.slice(0, 1) : log; // the button under the picture says the whole name
        const box = { label: collector, deep: narrow ? u(26) : 1.2 };
        const second = { copies: 2 }; // the same tray for the laptop: the word is on the first one
        const cabinet = { records: isErased ? all : papers(records), room: all.length, drawers: 2, deep: narrow ? u(24) : 0.9, title: name, accent: isErased };
        const machine = { label: server, deep: narrow ? u(32) : 0.9 };
        const screen = narrow ? { width: u(98), height: u(80), title: screenName } : { width: Math.max(3.4, u(118)), height: Math.max(2.3, u(84)), title: screenName };
        const laptop = narrow ? u(62) : Math.max(2.1, u(66));
        const size = props.journalSize(iso, { sheets: all, title: spine });
        const at = (narrow ? narrowWay : wideWay)(iso, {
          tower: props.towerSize(iso, machine), log: size, store: props.archiveSize(iso, { ...cabinet, records: all }),
          tray: props.collectorSize(iso, box), far: props.collectorSize(iso, second), screen: props.monitorSize(iso, screen), laptop
        });
        return [
          thing('cabinet', props.archive(iso, [0, 0, 0], cabinet)),
          props.tower(iso, at.server, machine), props.journal(iso, at.journal, { sheets: left, title: spine, width: size.width, room: all.length }),
          thing('collector', props.collector(iso, at.box, box)), props.laptop(iso, at.laptop, { screen: 'logs', width: laptop }),
          at.second && thing('second', props.collector(iso, at.second, second)),
          thing('screen', props.monitor(iso, at.monitor, screen)),
          arrow(iso, 'collector', 'cabinet', at.copies, { accent: !isErased, rise: narrow ? 0 : 0.25 }),
          at.others && arrow(iso, 'second', 'cabinet', at.others, { rise: 0.25 }),
          arrow(iso, 'cabinet', 'screen', at.found, { rise: narrow ? u(4) : -Math.max(0.55, u(26)) })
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
        const cabinet = thing('cabinet', props.cabinet(iso, [0, 0, 0], options));
        const front = cabinet.max[0] - 0.2; // without its shadow
        const [thick, width, height] = props.recordSize(iso, { rows: fields });
        const place = narrow ? [front + u(130), size[1] - width + u(48), 0] : [front - 0.6, -width - 0.9, 0];
        const row = height / fields.length;
        const at = fields.findIndex(({ accent }) => accent);
        const low = size[2] - iso.onFace(iso.lineHeight() + 6) - out * step;
        return [
          cabinet, thing('record', props.record(iso, place, { rows: fields })),
          // taken out of the drawer
          arrow(iso, 'cabinet', 'record', narrow
            ? [[front, u(4), low + step - 0.04], [place[0], place[1] + u(34), height]]
            : [[size[0] + (front - size[0]) * 0.42, 0.2, low + step * 0.65], [place[0] + thick, place[1] + width + 0.12, height * 0.5]], { rise: narrow ? u(14) : 0.6 }),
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
