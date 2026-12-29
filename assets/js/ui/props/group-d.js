// Things for the chapters about connections and about the independent task: a site on a monitor, the program the agent
// works in, a pass that catches the eye, the sign «no robots».
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { signs } = props;

  // A bar of a window with three dots, like in every program and browser.
  const bar = (pen, x, y, w, h) => pen.rect('side', x, y, w, h, 2) + [0, 1, 2].map(i => pen.oval('dark bare', x + 8 + i * 8, y + h / 2, 2.4)).join('');

  // ---------- A site: a page of the web on a monitor ----------

  // It is as wide as its title. props.monitorSize gives the size before it is drawn: [along x, along y, height].
  const LEG = 0.45;
  const DEEP = 0.7; // of the foot
  props.monitorSize = function monitorSize(iso, { axis = 'x', title = 'Сайт', width = 0 } = {}) {
    const wide = Math.max(width, 1.5, iso.onFace(iso.measure(title, { strong: true }) + 26));
    const high = LEG + Math.max(wide * 0.68, iso.onFace(iso.lineHeight() + 46));
    return axis === 'x' ? [DEEP, wide, high] : [wide, DEEP, high];
  };
  props.monitor = function monitor(iso, [x, y, z], { axis = 'x', title = 'Сайт', width = 0 } = {}) {
    const size = props.monitorSize(iso, { axis, title, width });
    const wide = axis === 'x' ? size[1] : size[0];
    const put = (deep, thick, side, long, up, tall) => (axis === 'x' ? { at: [x + deep, y + side, z + up], size: [thick, long, tall] } : { at: [x + side, y + deep, z + up], size: [long, thick, tall] });
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [DEEP + 0.1, wide] : [wide + 0.1, DEEP]),
      iso.prism({ ...put(0, DEEP, wide * 0.25, wide * 0.5, 0, 0.08), radius: 0.12, tone: 'dark', hatch: false }),
      iso.prism({ ...put(0.18, 0.14, wide * 0.42, wide * 0.16, 0.08, LEG), tone: 'dark', hatch: false }),
      iso.prism({
        ...put(0.32, 0.12, 0, wide, LEG, size[2] - LEG), axis, radius: 0.09, tone: 'dark', hatch: false,
        face(pen, w, h) {
          const row = iso.lineHeight();
          const under = 21 + row;
          return [
            pen.rect('paper', 5, 5, w - 10, h - 10, 3), bar(pen, 5, 5, w - 10, 12), pen.plate('none bare', 5, 19, w - 10, row),
            pen.text(title, w / 2, 19 + row / 2, { strong: true }),
            props.scribble(pen, 12, under + 3, w - 24, Math.max(1, Math.floor((h - under - 10) / 7)), 7, 'line')
          ].join('');
        }
      })
    );
  };

  // ---------- The program an agent works in: a window with a talk, and a floor before it ----------

  props.program = function program(iso, [x, y, z], { size: [w, d, h] = [2.4, 3.4, 2.9] } = {}) {
    return [
      iso.shadow([x + 0.1, y + 0.1, z], [w + 0.1, d]),
      iso.prism({ at: [x, y, z], size: [w, d, 0.2], radius: 0.06, tone: 'dark', hatch: false }),
      iso.prism({
        at: [x, y, z + 0.2], size: [0.14, d, h - 0.2], axis: 'x', radius: [0, 0, 0.12, 0.12], tone: 'dark', hatch: false,
        face(pen, wide, high) {
          const talk = Array.from({ length: Math.floor((high - 34) / 24) }, (_, i) => {
            const long = wide * [0.42, 0.56, 0.36, 0.5][i % 4];
            return pen.rect(i % 2 ? 'dark' : 'paper', i % 2 ? 12 : wide - 12 - long, 28 + i * 24, long, 15, 5);
          });
          return bar(pen, 4, 4, wide - 8, 15) + talk.join('');
        }
      })
    ];
  };

  // ---------- A small program that gives tools: an open tool box with a handle ----------

  // Tools as flat pictures around the point where the hand holds them, upright.
  const TOOLS = {
    lens: pen => pen.limb('dark', [0, 4], [0, -26], 4) + pen.oval('paper', 0, -44, 19) + pen.oval('glass', 0, -44, 13.5) + pen.path('light', 'M-8 -47Q-6 -54 1 -55'),
    page: pen => pen.path('paper', 'M-17 6L-17 -56L9 -56L18 -47L18 6Z') + pen.path('side', 'M9 -56L9 -47L18 -47Z') + pen.path('line', 'M-10 -44L4 -44M-10 -35L11 -35M-10 -26L8 -26'),
    wrench: pen => pen.path('side', 'M-4.500 6L-4.500 -30Q-13 -34 -13 -43Q-13 -50 -7 -54L-7 -43L0 -39L7 -43L7 -54Q13 -50 13 -43Q13 -34 4.500 -30L4.500 6Z')
  };

  // tool: lens or page, what sticks out beside the wrench. size: [along x, along y, height of the sides].
  props.toolBox = function toolBox(iso, [x, y, z], { size: [w, d, h] = [1.8, 1.05, 0.55], tool = 'lens', accent = false } = {}) {
    if (!TOOLS[tool] || tool === 'wrench') throw new Error(`toolBox: no tool "${tool}"`);
    const tone = accent ? 'accent' : 'paper';
    const T = 0.1;
    const top = h + 0.62; // of the handle
    const rod = iso.least(0.13, 5);
    const middle = y + d / 2;
    const end = from => iso.prism({ at: [from, middle - d * 0.2, z + h * 0.5], size: [T, d * 0.4, top - h * 0.5 + 0.06], axis: 'x', radius: [0, 0, 0.12, 0.12], tone, hatch: false });
    const stand = (name, from, side, size) => iso.figure([x + from, side, z + 0.12], { size, tall: 74, wide: 40, draw: TOOLS[name] });
    return iso.group(
      props.tray(iso, [x, y, z], { size: [w, d, h], tone }),
      stand('wrench', w * 0.68, y + d * 0.2, 1.55), stand(tool, w * 0.36, y + d * 0.24, 1.65),
      end(x + T), end(x + w - 2 * T),
      iso.prism({ at: [x + T, middle - rod / 2, z + top - rod], size: [w - 2 * T, rod, rod], axis: 'x', radius: rod / 2, tone: 'dark', hatch: false })
    );
  };

  // ---------- The robot with your pass: the pass is the thing to look at ----------

  props.passRobot = function passRobot(iso, at, { size = 2.2, ...options } = {}) {
    const shape = { size, tall: 138, wide: 92 }; // the design of the robot in figures.js
    return iso.group(
      props.robot(iso, at, { ...options, size }),
      iso.figure(at, {
        ...shape, side: options.facing === 'left' ? -1 : 1,
        draw: pen => pen.path('line bold', 'M-17 -73L0 -58L18 -73') + pen.rect('accent', -15, -60, 30, 37, 4) + pen.rect('paper', -10, -51, 20, 23, 2)
          + pen.oval('dark', 0, -44, 4.4) + pen.path('dark', 'M-7 -31Q-7 -38 0 -38Q7 -38 7 -31Z') + pen.rect('dark', -4, -58.5, 8, 3, 1.5)
      })
    );
  };

  // ---------- A list that was gone through: every row is ticked ----------

  // Without words, so it can be smaller than props.clipboard. size: [width, height] in steps of the grid.
  props.checklist = function checklist(iso, [x, y, z], { axis = 'x', size: [wide, high] = [1.5, 1.9], rows = 3 } = {}) {
    return iso.prism({
      at: [x, y, z], size: axis === 'x' ? [0.09, wide, high] : [wide, 0.09, high], axis, radius: 0.08, tone: 'dark', hatch: false,
      face(pen, w, h) {
        const top = h * 0.17;
        const step = (h - top - h * 0.1) / rows;
        const s = Math.min(step * 0.3, w * 0.13); // half a box
        return [
          pen.rect('paper', w * 0.08, h * 0.08, w * 0.84, h * 0.86, 2),
          pen.rect('side', w * 0.3, h * 0.03, w * 0.4, h * 0.1, 3), pen.oval('dark', w / 2, h * 0.06, h * 0.018),
          Array.from({ length: rows }, (_, i) => {
            const [cx, cy] = [w * 0.27, top + (i + 0.5) * step];
            return pen.oval('ok', cx, cy, s * 1.15) + pen.path('sign', `M${cx - s * 0.55} ${cy}L${cx - s * 0.12} ${cy + s * 0.45}L${cx + s * 0.6} ${cy - s * 0.45}`)
              + pen.path('line bold', `M${w * 0.47} ${cy}L${w * [0.8, 0.72, 0.8][i % 3]} ${cy}`);
          }).join('')
        ].join('');
      }
    });
  };

  // ---------- A road with stops ----------

  // stops: [[x, y], …], each on one line with the one before it along x or along y. Arrows painted on the road show the way.
  // It ends with a square place. beside: [[from, till], …], corners of the places beside the road that share its floor.
  props.road = function road(iso, stops, { width = 1.1, square = 2.6, edge = 0.4, beside = [] } = {}) {
    const flat = ([[x0, y0], [x1, y1]], name) => iso.sheet([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], name);
    const around = ([ax, ay], [bx, by], margin) => [[Math.min(ax, bx) - margin, Math.min(ay, by) - margin], [Math.max(ax, bx) + margin, Math.max(ay, by) + margin]];
    const parts = [...stops.slice(1).map((stop, i) => around(stops[i], stop, width / 2)), around(stops.at(-1), stops.at(-1), square / 2)];
    // First every part with its outline, then all of them without: the lines inside disappear.
    const layer = (list, name) => ['', ' iso__bare'].map(more => list.map(part => flat(part, name + more)));
    const arrows = stops.slice(1).flatMap(([x, y], i) => {
      const [px, py] = stops[i];
      const [dx, dy] = [Math.sign(x - px), Math.sign(y - py)];
      const start = 0.75; // the number of the stop
      const free = Math.abs(x - px) + Math.abs(y - py) - start - (i === stops.length - 2 ? square / 2 : start);
      const count = Math.max(1, Math.round(free / 0.75));
      return Array.from({ length: count }, (_, k) => {
        const along = start + (k + 0.5) * free / count;
        const at = (a, b) => [px + dx * (along + a) - dy * b, py + dy * (along + a) + dx * b, 0]; // a: along the way, b: across it
        return iso.sheet([at(0.22, 0), at(-0.06, 0.3), at(-0.26, 0.3), at(0.02, 0), at(-0.26, -0.3), at(-0.06, -0.3)], 'iso__mark');
      });
    });
    return [layer([...parts, ...beside].map(([from, till]) => around(from, till, edge)), 'iso__ground'), layer(parts, 'iso__road'), arrows];
  };

  // The number of a stop, painted on the road. at: its middle.
  props.stopNumber = function stopNumber(iso, [x, y], number) {
    const size = Math.max(0.66, iso.onFace(30));
    return iso.prism({
      at: [x - size / 2, y - size / 2, 0], size: [size, size, 0], radius: size / 2, hatch: false,
      face: (pen, w, h) => pen.text(String(number), w / 2, h / 2, { strong: true })
    });
  };

  // ---------- No robots here: a round sign on a wall ----------

  // at: the lower corner of the square around the sign.
  props.noRobots = function noRobots(iso, at, { axis = 'x', size = 1 } = {}) {
    return iso.prism({
      at, size: axis === 'x' ? [0.06, size, size] : [size, 0.06, size], axis, radius: size / 2, front: 'top', hatch: false,
      face(pen, w) {
        const p = value => w * value;
        return [
          pen.path('line bold', `M${p(0.5)} ${p(0.3)}L${p(0.5)} ${p(0.2)}`), pen.oval('dark', p(0.5), p(0.18), p(0.045)),
          pen.rect('dark', p(0.17), p(0.41), p(0.66), p(0.16), p(0.05)), pen.rect('paper', p(0.23), p(0.28), p(0.54), p(0.42), p(0.11)), pen.rect('screen', p(0.3), p(0.36), p(0.4), p(0.26), p(0.06)),
          pen.oval('paper bare', p(0.41), p(0.49), p(0.05)), pen.oval('paper bare', p(0.59), p(0.49), p(0.05)),
          pen.oval('strike', p(0.5), p(0.5), p(0.45)), pen.path('strike', `M${p(0.18)} ${p(0.18)}L${p(0.82)} ${p(0.82)}`)
        ].join('');
      }
    });
  };

  // ---------- ELK for a narrow place ----------

  // A cabinet with its name on the upper drawer and the lock of real records on its side: a third narrower than props.cabinet.
  const SMALL = { title: '', drawers: ['ELK', ''] };
  props.smallCabinetSize = iso => props.cabinetSize(iso, SMALL).size;
  props.smallCabinet = function smallCabinet(iso, [x, y, z], { open = false } = {}) {
    const [w, d, h] = props.smallCabinetSize(iso);
    return iso.group(
      props.cabinet(iso, [x, y, z], { ...SMALL, state: open ? 'open' : 'closed' }),
      iso.prism({ at: [x + w * 0.2, y + d, z + h * 0.34], size: [w * 0.6, 0, h * 0.5], axis: 'y', tone: 'none', hatch: false, face: (pen, a, b) => signs.lock(pen, a / 2, b * 0.6, 1.5) })
    );
  };

  // ---------- What an agent gets from a tool: a small page without words ----------

  const PAGES = {
    code: (pen, w, h) => pen.path('line', Array.from({ length: Math.max(2, Math.floor((h - 8) / 7)) }, (_, i) => `M${5 + [0, 5, 10, 5][i % 4]} ${8 + i * 7}L${w - [12, 6, 9, 14][i % 4]} ${8 + i * 7}`).join('')),
    site: (pen, w, h) => bar(pen, 0, 0, w, 11) + props.scribble(pen, 5, 19, w - 10, Math.floor((h - 20) / 6), 6, 'line'),
    real: (pen, w, h) => signs.lock(pen, w / 2, h / 2 + 2, 1.15)
  };
  props.arrived = function arrived(iso, at, { kind = 'code', size: [wide, high] = [0.78, 0.92] } = {}) {
    if (!PAGES[kind]) throw new Error(`arrived: no kind "${kind}"`);
    const real = kind === 'real';
    return iso.prism({ at, size: [0.08, wide, high], axis: 'x', radius: 0.05, tone: real ? 'accent' : 'paper', front: 'top', hatch: false, face: PAGES[kind] });
  };
})(globalThis.Course = globalThis.Course || {});
