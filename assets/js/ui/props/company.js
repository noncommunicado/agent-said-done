// Machines of the company: a server that keeps its own journal, and the screen where the records are looked for.
// at is the lower corner nearest to the back. axis: where the front looks, 'x' to the right or 'y' to the left.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;

  // A piece of a thing: how far from its back, how thick, how far from its side, how wide, how far from the floor, how high.
  props.putter = ([x, y, z], axis) => (from, thick, side, wide, up, tall) => (axis === 'x' ? { at: [x + from, y + side, z + up], size: [thick, wide, tall] } : { at: [x + side, y + from, z + up], size: [wide, thick, tall] });

  // ---------- A server of the company: one tower case ----------

  // Not the rack of the model: a light case with a drive, one button and holes for the air, and its own name on it.
  // Its front is as wide as its name and always higher than wide. props.towerSize gives [x, y, z].
  props.towerSize = (iso, { axis = 'x', label = 'Сервер', deep = 1.5 } = {}) => {
    const width = Math.max(iso.least(1.05, 40), iso.onFace(iso.measure(label, { strong: true }) + 18));
    const height = 1.5 * width;
    return axis === 'x' ? [deep, width, height] : [width, deep, height];
  };
  props.tower = function tower(iso, at, { axis = 'x', label = 'Сервер', deep = 1.5 } = {}) {
    const size = props.towerSize(iso, { axis, label, deep });
    const put = props.putter(at, axis);
    const width = axis === 'x' ? size[1] : size[0];
    const height = size[2];
    const FOOT = 0.1;
    return iso.group(
      iso.shadow([at[0] + 0.05, at[1] + 0.05, at[2]], [size[0] + 0.25, size[1]]),
      [0.1, width - 0.32].flatMap(side => [0.1, deep - 0.4].map(from => iso.prism({ ...put(from, 0.3, side, 0.22, 0, FOOT), tone: 'dark', hatch: false }))),
      iso.prism({
        ...put(0, deep, 0, width, FOOT, height - FOOT), axis, radius: 0.08,
        face(pen, w, h) {
          const row = iso.lineHeight() + 4;
          const under = 8 + row;
          const room = h - under;
          const holes = Math.max(2, Math.floor((room * 0.52) / 7));
          return [
            pen.plate('dark', 6, 7, w - 12, row, 3), pen.text(label, w / 2, 7 + row / 2, { strong: true, tone: 'paper' }),
            pen.rect('side', 8, under + room * 0.08, w - 16, room * 0.13, 2), pen.path('line', `M${w * 0.3} ${under + room * 0.145}L${w * 0.7} ${under + room * 0.145}`),
            pen.oval('dark', w - 17, under + room * 0.33, 5.5), pen.oval('paper', 15, under + room * 0.33, 2.6),
            pen.path('line', Array.from({ length: holes }, (_, i) => `M14 ${h - 10 - i * 7}L${w - 14} ${h - 10 - i * 7}`).join(''))
          ].join('');
        }
      })
    );
  };

  // ---------- The monitor with the search of Kibana ----------

  // The line of the request, columns by time, rows of what was found. A small screen shows the line and the columns.
  const BARS = [0.35, 0.2, 0.6, 1, 0.45, 0.7, 0.25];
  function search(pen, w, h) {
    const line = Math.min(17, Math.max(11, h * 0.2));
    const under = 3 + line + 6;
    const hasRows = h - under > 44;
    const base = Math.max(under, hasRows ? under + (h - under) * 0.52 : h - 6);
    const bar = (w - 20) / BARS.length;
    const rows = hasRows ? Math.floor((h - base - 5) / 8) : 0;
    const eye = [17, 3 + line / 2 - 1];
    return [
      pen.rect('paper', 8, 3, w - 16, line, line / 2),
      pen.oval('line bold', ...eye, line * 0.22), pen.path('line bold', `M${eye[0] + line * 0.17} ${eye[1] + line * 0.21}L${eye[0] + line * 0.38} ${eye[1] + line * 0.42}`),
      pen.path('hatch', `M${20 + line * 0.6} ${3 + line / 2}L${w * 0.72} ${3 + line / 2}`),
      BARS.map((share, i) => pen.rect('dark', 10 + i * bar + bar * 0.14, base - (base - under) * share, bar * 0.72, (base - under) * share)).join(''),
      pen.path('line', `M8 ${base}L${w - 8} ${base}`),
      rows ? pen.path('hatch', Array.from({ length: rows }, (_, i) => {
        const y = base + 8 + i * 8;
        return `M10 ${y}L${w * 0.28} ${y}M${w * 0.36} ${y}L${w * 0.58} ${y}M${w * 0.66} ${y}L${w - 10} ${y}`;
      }).join('')) : ''
    ].join('');
  }

  // The same monitor as of a site. width: at least so wide. props.searchScreenSize gives [x, y, z].
  const UNDER = 44; // units for the line and the columns
  props.searchScreenSize = (iso, { axis = 'x', title = 'Kibana', width = 0 } = {}) => props.monitorSize(iso, { axis, title, width, under: UNDER });
  props.searchScreen = (iso, at, { axis = 'x', title = 'Kibana', width = 0 } = {}) => props.monitor(iso, at, { axis, title, width, under: UNDER, screen: search });
})(globalThis.Course = globalThis.Course || {});
