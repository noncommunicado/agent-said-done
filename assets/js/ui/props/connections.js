// Connections of the agent: a plug, a hub with sockets, the program the agent works in, a small program with tools (an MCP server).
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;

  // ---------- Plugs, sockets and a hub ----------

  const hole = (pen, x, y, r) => pen.oval('side', x, y, r) + pen.oval('dark-shade', x, y, r * 0.74) + pen.oval('paper bare', x - r * 0.28, y, r * 0.14) + pen.oval('paper bare', x + r * 0.28, y, r * 0.14);

  // A plug in front of a socket. at: the middle of its pins' tips; its body goes away along x (axis 'x') or y (axis 'y').
  props.plug = function plug(iso, [x, y, z], { axis = 'x', size = 0.42, accent = false, inserted = false } = {}) {
    const pins = inserted ? 0 : 0.2; // seen only while the plug is out
    const along = (from, length, side, wide, up, tall) => (axis === 'x' ? { at: [x + from, y + side, z + up], size: [length, wide, tall] } : { at: [x + side, y + from, z + up], size: [wide, length, tall] });
    return iso.group(
      inserted ? null : [-1, 1].map(side => iso.prism({ ...along(0, 0.22, side * size * 0.25 - 0.05, 0.1, -0.05, 0.1), axis, radius: 0.05, hatch: false })),
      iso.prism({ ...along(pins, size * 1.1, -size / 2, size, -size / 2, size), axis, radius: size * 0.3, tone: accent ? 'accent' : 'dark', hatch: false })
    );
  };
  // Where the cable leaves the plug.
  props.plugEnd = ([x, y, z], { axis = 'x', size = 0.42, inserted = false } = {}) => (axis === 'x' ? [x + (inserted ? 0 : 0.2) + size * 1.1, y, z] : [x, y + (inserted ? 0 : 0.2) + size * 1.1, z]);

  // A box with equal sockets in a row on its front.
  props.hub = function hub(iso, [x, y, z], { axis = 'x', sockets = 3, length = 0.8 * sockets, deep = 0.6, height = 0.8, accent = false } = {}) {
    return iso.group(
      iso.shadow([x + 0.05, y + 0.05, z], axis === 'x' ? [deep + 0.2, length] : [length + 0.2, deep]),
      iso.prism({
        at: [x, y, z], size: axis === 'x' ? [deep, length, height] : [length, deep, height], axis, radius: 0.12, tone: accent ? 'accent' : 'paper', hatch: false,
        face: (pen, w, h) => Array.from({ length: sockets }, (_, i) => hole(pen, (i + 0.5) * w / sockets, h / 2, Math.min(h * 0.34, w / sockets * 0.4))).join('')
      })
    );
  };
  // The middle of socket number i (from 0) on the front of a hub: the place for a plug.
  props.socket = ([x, y, z], i, { axis = 'x', sockets = 3, length = 0.8 * sockets, deep = 0.6, height = 0.8 } = {}) => {
    const along = (i + 0.5) * length / sockets;
    return axis === 'x' ? [x + deep, y + length - along, z + height / 2] : [x + along, y + deep, z + height / 2];
  };

  // A switch on a small box.
  props.toggle = function toggle(iso, at, { axis = 'x', on = false } = {}) {
    return iso.prism({
      at, size: axis === 'x' ? [0.25, 0.6, 0.95] : [0.6, 0.25, 0.95], axis, radius: 0.08, hatch: false,
      face: (pen, w, h) => pen.rect('dark-shade', w / 2 - 7, h * 0.16, 14, h * 0.68, 7) + pen.oval(on ? 'accent' : 'side', w / 2, h * (on ? 0.32 : 0.68), 6)
    });
  };

  // A switch on a small box.
  props.toggle = function toggle(iso, at, { axis = 'x', on = false } = {}) {
    return iso.prism({
      at, size: axis === 'x' ? [0.25, 0.6, 0.95] : [0.6, 0.25, 0.95], axis, radius: 0.08, hatch: false,
      face: (pen, w, h) => pen.rect('dark-shade', w / 2 - 7, h * 0.16, 14, h * 0.68, 7) + pen.oval(on ? 'accent' : 'side', w / 2, h * (on ? 0.32 : 0.68), 6)
    });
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
          return props.windowBar(pen, 4, 4, wide - 8, 15) + talk.join('');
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
})(globalThis.Course = globalThis.Course || {});
