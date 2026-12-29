// Solids of the drawings: how a point of the grid gets on the paper, bodies with round corners, pictures and words on
// their faces, flat figures, cables and shadows. Course.solids(text) returns the functions; ui/scene.js adds them to the kit.
// Every item is { min, max, flat(), draw(to, unit) }: the box it takes in the grid (for the order of drawing), its outline
// on the paper in steps of the grid (for the scale) and its SVG.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const num = value => Math.round(value * 10) / 10;

  // x goes right and down, y goes left and down, z goes up. One unit is one step of the grid.
  // The ground is seen from low above: its lines go down by 15 degrees, so words on the faces are easy to read.
  const SLOPE = 0.966;
  const DROP = 0.259;
  let view = [SLOPE, DROP];
  const project = ([x, y, z]) => [(x - y) * view[0], (x + y) * view[1] - z];
  // The scenes about Git (timeline, blocks) show snapshots lying on the ground: it is seen from higher above, by 30 degrees.
  const steep = (isSteep, run) => {
    if (isSteep) view = [0.866, 0.5];
    try { return run(); } finally { view = [SLOPE, DROP]; }
  };
  // The way back for a point of the ground: so far to the right and down on the paper from [0, 0, 0].
  const ground = (right, down) => [down / (2 * DROP) + right / (2 * SLOPE), down / (2 * DROP) - right / (2 * SLOPE)];
  const line = points => `M${points.map(([x, y]) => `${num(x)} ${num(y)}`).join('L')}`;
  const corners = ({ min, max }) => [min[0], max[0]].flatMap(x => [min[1], max[1]].flatMap(y => [min[2], max[2]].map(z => [x, y, z])));
  const flatOf = item => (item.flat ? item.flat() : corners(item).map(project));

  // Letters on a slanting face are narrower by SLOPE. On a wide stage everything on a face is larger by this to make up for it;
  // on a narrow one letters are large on the screen anyway, and every unit of the width counts.
  const ON_FACE = 1 / Math.sqrt(SLOPE);

  // What is farther from the reader is drawn first.
  function inOrder(items) {
    const isBehind = (a, b) => a.max.some((value, i) => value <= b.min[i] + 0.001);
    const sorted = [];
    const seen = new Set();
    const visit = item => {
      if (seen.has(item)) return;
      seen.add(item);
      for (const other of items) if (other !== item && isBehind(other, item) && !isBehind(item, other)) visit(other);
      sorted.push(item);
    };
    items.forEach(visit);
    return sorted;
  }

  // ---------- The pen: flat shapes with the inks of tokens.css ----------

  // Points of the design are moved by (x, y) and scaled, lines keep their width. side: -1 turns the picture over.
  // Paths have only the absolute commands M, L, C, Q and Z.
  function pen({ x = 0, y = 0, scale = 1, side = 1, baseline = '0.35em', upright = null } = {}) {
    const ax = value => num(x + value * scale * side);
    const ay = value => num(y + value * scale);
    const moved = d => d.replace(/([MLCQZ])([^MLCQZ]*)/g, (_, command, rest) => {
      const values = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
      return command + values.map((value, i) => (i % 2 ? ay(value) : ax(value))).join(' ');
    });
    // On a level face, for example on a desk, words would lie down with it. upright turns them back around their own middle.
    const stand = (cx, cy) => {
      if (!upright) return '';
      const [a, b, c, d] = upright;
      return ` transform="matrix(${[a, b, c, d].map(value => Math.round(value * 1e4) / 1e4).join(' ')} ${num(cx - a * cx - c * cy)} ${num(cy - b * cx - d * cy)})"`;
    };
    const shape = (tag, name, attributes) => `<${tag} class="${name.split(' ').map(ink => `ink__${ink}`).join(' ')}" ${attributes}/>`;
    const own = {
      path: (name, d) => shape('path', name, `d="${moved(d)}"`),
      oval: (name, cx, cy, rx, ry = rx) => shape('ellipse', name, `cx="${ax(cx)}" cy="${ay(cy)}" rx="${num(rx * scale)}" ry="${num(ry * scale)}"`),
      rect(name, left, top, width, height, radius = 0, more = '') {
        return shape('rect', name, `x="${side > 0 ? ax(left) : ax(left + width)}" y="${ay(top)}" width="${num(width * scale)}" height="${num(height * scale)}" rx="${num(radius * scale)}"${more}`);
      },
      // The same, and the audit checks that the words on it do not leave it.
      plate: (name, left, top, width, height, radius = 0) => own.rect(name, left, top, width, height, radius, ' data-plate'),
      // A thick rounded line from point to point: an arm, a handle.
      limb(name, [ax1, ay1], [bx, by], radius) {
        const length = Math.hypot(bx - ax1, by - ay1) || 1;
        const [ux, uy] = [(bx - ax1) / length * radius, (by - ay1) / length * radius];
        const k = 1.33;
        return own.path(name, `M${ax1 - uy} ${ay1 + ux}C${ax1 - uy - ux * k} ${ay1 + ux - uy * k} ${ax1 + uy - ux * k} ${ay1 - ux - uy * k} ${ax1 + uy} ${ay1 - ux
        }L${bx + uy} ${by - ux}C${bx + uy + ux * k} ${by - ux + uy * k} ${bx - uy + ux * k} ${by + ux + uy * k} ${bx - uy} ${by + ux}Z`.replace(/-?\d+\.?\d*e-\d+/g, '0'));
      },
      text(words, tx, ty, { strong = false, anchor = 'middle', tone = 'ink' } = {}) {
        return `<text class="ink__words ink__words--${tone}${strong ? ' ink__words--strong' : ''}${anchor === 'start' ? ' ink__words--start' : ''}" x="${ax(tx)}" y="${ay(ty)}" dy="${baseline}"${stand(ax(tx), ay(ty))}>${esc(words)}</text>`;
      },
      // Several pieces on one thing, read together: [[words, x, y, strong], …].
      words: (list, { tone = 'ink' } = {}) => (upright ? list.filter(([words]) => words).map(([words, tx, ty, strong]) => own.text(words, tx, ty, { strong, tone })).join('') : `<text class="ink__words ink__words--${tone}">${list.filter(([words]) => words)
        .map(([words, tx, ty, strong]) => `<tspan${strong ? ' class="ink__words--strong"' : ''} x="${ax(tx)}" y="${ay(ty)}" dy="${baseline}">${esc(words)}</tspan>`).join('')}</text>`)
    };
    return own;
  }

  // ---------- Outlines ----------

  // A rectangle with round corners, from (0, 0) to (width, height). radius: one number or four, from the corner (0, 0) around.
  function rounded(width, height, radius = 0) {
    const radii = (Array.isArray(radius) ? radius : [radius, radius, radius, radius]).map(value => Math.min(value, width / 2, height / 2));
    const centres = [[radii[0], radii[0]], [width - radii[1], radii[1]], [width - radii[2], height - radii[2]], [radii[3], height - radii[3]]];
    return centres.flatMap(([cx, cy], i) => {
      if (!radii[i]) return [[cx, cy]];
      const steps = radii[i] > 0.3 ? 10 : 5;
      return Array.from({ length: steps + 1 }, (_, k) => {
        const angle = Math.PI + (i + k / steps) * Math.PI / 2;
        return [cx + radii[i] * Math.cos(angle), cy + radii[i] * Math.sin(angle)];
      });
    });
  }

  // Slanting lines inside a convex outline.
  function hatching(outline, step) {
    const sums = outline.map(([a, b]) => a + b);
    const lines = [];
    for (let sum = Math.min(...sums) + step; sum < Math.max(...sums) - step / 2; sum += step) {
      const ends = [];
      outline.forEach(([a, b], i) => {
        const [c, d] = outline[(i + 1) % outline.length];
        const [from, till] = [a + b - sum, c + d - sum];
        if (from * till < 0) ends.push([a + (c - a) * from / (from - till), b + (d - b) * from / (from - till)]);
      });
      if (ends.length === 2) lines.push(ends);
    }
    return lines;
  }

  // The three directions a body can be drawn along: which sides of it are seen, and how a picture lies on its front.
  // point: from the outline and the depth to the grid. sides: tone of a side by the direction it looks in, null: not seen.
  const AXES = {
    z: {
      front: 'top', matrix: [SLOPE, DROP, -SLOPE, DROP],
      point: (a, b, depth) => [a, b, depth], side: (na, nb) => (na + nb <= 0.001 ? null : na > nb ? 'right' : 'left')
    },
    y: {
      front: 'left', matrix: [SLOPE, DROP, 0, 1],
      point: (a, b, depth) => [a, depth, b], side: (na, nb) => (na + nb <= 0.001 ? null : na > nb ? 'right' : 'top')
    },
    x: {
      front: 'right', matrix: [SLOPE, -DROP, 0, 1],
      point: (a, b, depth) => [depth, a, b], side: (na, nb) => (na + nb <= 0.001 ? null : na > nb ? 'left' : 'top')
    }
  };
  const inverse = ([a, b, c, d]) => [d, -b, -c, a].map(value => value / (a * d - b * c));
  const HATCH = 7; // units of the drawing between the lines
  const FRONT = [99, 99, 99]; // nearer to the reader than any thing of a picture
  const HARD = 0.6; // radians: a sharper turn is an edge and gets a line

  Course.solids = function solids({ baseline, grid, onFace: zoom = ON_FACE }) {
    // A body: an outline drawn along an axis. axis z: a slab or a cylinder on the ground, its front is the top;
    // axis y: a sheet that stands along x, its front looks left; axis x: a sheet that stands along y, its front looks right.
    // tone: paper, accent, dark, floor, ghost. face(pen, width, height): a picture on the front, in units of the drawing
    // from its upper left corner. front: another tone for the front, for example a light sheet on the dark side.
    function prism({ at = [0, 0, 0], size = [1, 1, 1], axis = 'z', radius = 0, tone = 'paper', front = '', hatch = tone !== 'floor' && tone !== 'ghost', face = null }) {
      const [w, d, h] = size;
      const { point, side, matrix, front: frontName } = AXES[axis];
      const [breadth, height, depth] = { z: [w, d, h], y: [w, h, d], x: [d, h, w] }[axis];
      const [a0, b0, near] = { z: at, y: [at[0], at[2], at[1]], x: [at[1], at[2], at[0]] }[axis];
      const outline = rounded(breadth, height, radius).map(([a, b]) => [a + a0, b + b0]);
      const far = near + depth;

      // Sides that are seen, from corner to corner of the outline.
      const edges = outline.map((from, i) => {
        const till = outline[(i + 1) % outline.length];
        const [da, db] = [till[0] - from[0], till[1] - from[1]];
        const length = Math.hypot(da, db);
        return length > 1e-6 ? { from, till, length, turn: Math.atan2(db, da), tone: side(db / length, -da / length) } : null;
      }).filter(Boolean);
      const first = edges.findIndex((edge, i) => edge.tone && !edges.at(i - 1).tone);
      const seen = first < 0 ? [] : [...edges.slice(first), ...edges.slice(0, first)].filter(edge => edge.tone);
      const strip = list => [...list.map(edge => point(...edge.from, far)), point(...list.at(-1).till, far), point(...list.at(-1).till, near), ...list.map(edge => point(...edge.from, near)).reverse()];

      function draw(to, unit) {
        const shape = (name, points, closed = true) => `<path class="${name}" d="${line(points.map(to))}${closed ? 'Z' : ''}"/>`;
        const parts = [];
        if (depth > 0 && seen.length) {
          parts.push(shape(`iso__${seen[0].tone} iso__bare`, strip(seen)));
          const other = seen.filter(edge => edge.tone !== seen[0].tone);
          if (other.length) parts.push(shape(`iso__${other[0].tone} iso__bare`, strip(other)));
          const wall = seen.filter(edge => edge.tone === 'right' && edge.length * unit > HATCH);
          if (hatch) for (const { from, till } of wall) {
            // Along a wall: how far from its beginning, and the depth.
            const long = Math.hypot(till[0] - from[0], till[1] - from[1]);
            const lines = hatching([[0, near], [long, near], [long, far], [0, far]], HATCH / unit);
            const place = ([along, deep]) => point(from[0] + (till[0] - from[0]) * along / long, from[1] + (till[1] - from[1]) * along / long, deep);
            if (lines.length) parts.push(`<path class="iso__hatch" d="${lines.map(ends => line(ends.map(place).map(to))).join('')}"/>`);
          }
          parts.push(shape('iso__edge', strip(seen)));
          seen.slice(1).forEach((edge, i) => {
            const bend = Math.abs(Math.atan2(Math.sin(edge.turn - seen[i].turn), Math.cos(edge.turn - seen[i].turn)));
            if (bend > HARD) parts.push(shape('iso__edge', [point(...edge.from, near), point(...edge.from, far)], false));
          });
        }
        parts.push(shape(`iso__${front || frontName}`, outline.map(([a, b]) => point(a, b, far))));
        if (hatch && frontName === 'right' && !front && !face) {
          parts.push(`<path class="iso__hatch" d="${hatching(outline, HATCH / unit).map(ends => line(ends.map(([a, b]) => to(point(a, b, far))))).join('')}"/>`);
        }
        if (face) {
          const start = { z: [a0, b0], y: [a0, b0 + height], x: [a0 + breadth, b0 + height] }[axis];
          parts.push(onFace(matrix, to(point(...start, far)), face(pen({ baseline, upright: axis === 'z' ? inverse(matrix) : null }), breadth * unit / zoom, height * unit / zoom)));
        }
        return `<g class="iso iso--${tone}">${parts.join('')}</g>`;
      }

      return {
        min: [...at],
        max: [at[0] + w, at[1] + d, at[2] + h],
        flat: () => [near, far].flatMap(deep => outline.map(([a, b]) => project(point(a, b, deep)))),
        draw
      };
    }

    function onFace(matrix, [x, y], content) {
      return `<g class="ink" transform="matrix(${matrix.map(value => Math.round(value * zoom * 1e4) / 1e4).join(' ')} ${num(x)} ${num(y)})">${content}</g>`;
    }

    // Several items that keep together, for example a computer. Their own order is found inside the group.
    function group(...list) {
      const items = list.flat(Infinity).filter(Boolean);
      const edge = (pick, key) => [0, 1, 2].map(i => pick(...items.map(item => item[key][i])));
      return {
        min: edge(Math.min, 'min'),
        max: edge(Math.max, 'max'),
        flat: () => items.flatMap(flatOf),
        draw: (to, unit) => `<g>${inOrder(items).map(item => item.draw(to, unit)).join('')}</g>`
      };
    }

    // The same items in another place. Labels move with their things. An item keeps its name, so a scene can find it there
    // and lead an arrow from one picture to another: items.find(({ name }) => name === 'script').
    function moved(items, [dx, dy, dz = 0]) {
      const places = new Map();
      const shift = ([x, y, z]) => [x + dx, y + dy, z + dz];
      const [fx, fy] = project([dx, dy, dz]);
      const move = item => {
        if (!places.has(item)) {
          places.set(item, {
            name: item.name,
            min: shift(item.min), max: shift(item.max),
            flat: () => flatOf(item).map(([x, y]) => [x + fx, y + fy]),
            draw: (to, unit) => item.draw(point => to(shift(point)), unit)
          });
        }
        return places.get(item);
      };
      return items.flat(Infinity).filter(Boolean).map(item => (item.callout ? { ...item, to: Array.isArray(item.to) ? shift(item.to) : move(item.to) } : move(item)));
    }

    // Several pictures in one drawing, each built from (0, 0): one under another, or side by side with row: true.
    // gap: between their outlines, in steps of the grid; below 0 the empty corners of two pictures lie over each other.
    // drop: how much lower the next picture of a row stands.
    function pictures(list, { gap = 0.4, row = false, drop = 0 } = {}) {
      const boxOf = items => {
        const flat = items.filter(item => !item.callout).flatMap(flatOf);
        const range = i => [Math.min(...flat.map(point => point[i])), Math.max(...flat.map(point => point[i]))];
        return [range(0), range(1)];
      };
      let before = null;
      return list.map(picture => picture.flat(Infinity).filter(Boolean)).flatMap(items => {
        const [[left, right], [top, bottom]] = boxOf(items);
        // How far to move on the paper: the middles stand on one line.
        const [dx, dy] = !before ? [0, 0] : row ? [before[0][1] + gap - left, (before[1][0] + before[1][1] - top - bottom) / 2 + drop]
          : [(before[0][0] + before[0][1] - left - right) / 2, before[1][1] + gap - top];
        before = [[left + dx, right + dx], [top + dy, bottom + dy]];
        return moved(items, ground(dx, dy));
      });
    }

    // A flat figure that stands at a point and looks at the reader. draw(pen) works in units of its own design:
    // (0, 0) is on the ground, y goes up with a minus. size: its height in steps of the grid, tall and wide: in units of the design.
    function figure(at, { size, tall, wide, side = 1, draw: picture }) {
      const width = size * wide / tall;
      const half = width / 2 / (2 * SLOPE); // the ground it covers, for the order of drawing
      return {
        min: [at[0] - half, at[1] - half, at[2]],
        max: [at[0] + half, at[1] + half, at[2] + size],
        flat() {
          const [x, y] = project(at);
          return [[x - width / 2, y - size], [x + width / 2, y + width * 0.08]];
        },
        draw(to, unit) {
          const [x, y] = to(at);
          return `<g class="ink">${picture(pen({ x, y, scale: size * unit / tall, side, baseline }))}</g>`;
        }
      };
    }

    // A line that hangs or lies between points: a rope, a wire of a plug. sag: how low it hangs, in steps of the grid.
    function cable(points, { sag = 0, tone = 'dark' } = {}) {
      const axis = (pick, i) => pick(...points.map(point => point[i]));
      const middle = (a, b) => a.map((value, i) => (value + b[i]) / 2 - (i === 2 ? sag : 0));
      return {
        min: [0, 1, 2].map(i => axis(Math.min, i) - (i === 2 ? sag / 2 : 0)),
        max: [0, 1, 2].map(i => axis(Math.max, i)),
        draw(to) {
          const flat = points.map(to);
          const at = ([x, y]) => `${num(x)} ${num(y)}`;
          let d = `M${at(flat[0])}`;
          if (sag) d += points.slice(1).map((point, i) => `Q${at(to(middle(points[i], point)))} ${at(flat[i + 1])}`).join('');
          else { // a smooth line through all points
            flat.slice(1).forEach((end, i) => {
              const start = flat[i];
              const before = flat[i - 1] || start;
              const after = flat[i + 2] || end;
              d += `C${at([start[0] + (end[0] - before[0]) / 6, start[1] + (end[1] - before[1]) / 6])} ${at([end[0] - (after[0] - start[0]) / 6, end[1] - (after[1] - start[1]) / 6])} ${at(end)}`;
            });
          }
          return `<g class="iso iso__cable iso__cable--${tone}"><path class="iso__cable-edge" d="${d}"/><path class="iso__cable-core" d="${d}"/></g>`;
        }
      };
    }

    // A point of the ground by its place on the paper, in units of the drawing: to the right of [0, 0, 0] and down from it.
    // A narrow picture is laid out like this when words take its whole width. Works only while drawing() calls items().
    const spot = (right, down, up = 0) => [...ground(right, down).map(grid), grid(up)];

    // An arrow through the air: something falls, is thrown or carried from one place to another.
    // rise: how high the middle of the way is over the straight line, aside: how far to the right of it, in steps of the grid.
    // strong: as bright as words and with a light edge, so it is seen over dark things. The middle itself is in the field `middle`, for a caption.
    function hop(from, till, { rise = 0.6, aside = 0, accent = false, strong = false, dashed = false } = {}) {
      const bend = [aside, -aside, rise];
      const top = from.map((value, i) => (value + till[i]) / 2 + 2 * bend[i]);
      const middle = from.map((value, i) => (value + till[i]) / 2 + bend[i]);
      return {
        middle,
        min: FRONT, // a sign, not a thing: nothing may hide it
        max: FRONT,
        flat: () => [from, middle, till].map(project),
        draw(to) {
          const [[ax, ay], [mx, my], [bx, by]] = [from, top, till].map(to);
          const angle = Math.atan2(by - my, bx - mx);
          const wing = turn => [bx - 11 * Math.cos(angle + turn), by - 11 * Math.sin(angle + turn)];
          const way = `M${num(ax)} ${num(ay)}Q${num(mx)} ${num(my)} ${num(bx)} ${num(by)}`;
          const head = line([wing(0.45), [bx, by], wing(-0.45)]);
          return `<g class="iso iso__path${accent ? ' iso__path--accent' : strong ? ' iso__path--strong' : ''}">${strong ? `<path class="iso__halo" d="${way}${head}"/>` : ''}<path class="${dashed ? 'iso__dashed' : ''}" d="${way}"/><path d="${head}"/></g>`;
        }
      };
    }

    // A soft shadow on the ground, to the right of what stands there.
    function shadow([x, y, z], [w, d], radius = 0.2) {
      const outline = rounded(w, d, radius).map(([a, b]) => [x + a, y + b, z]);
      return {
        min: [x, y, z],
        max: [x + w, y + d, z],
        draw: to => `<path class="iso__shadow" d="${line(outline.map(to))}Z"/>`
      };
    }

    // A thin flat shape through points of the grid, for example a slide or a beam of light. name: a class of its fill.
    function sheet(points, name) {
      const axis = pick => [0, 1, 2].map(i => pick(...points.map(point => point[i])));
      return { min: axis(Math.min), max: axis(Math.max), flat: () => points.map(project), draw: to => `<g class="iso"><path class="${name}" d="${line(points.map(to))}Z"/></g>` };
    }

    return { prism, group, moved, pictures, figure, cable, hop, shadow, sheet, spot };
  };

  Object.assign(Course.solids, { FRONT, SLOPE, DROP, steep, view: () => view, project, ground, line, corners, flatOf, inOrder, pen, ON_FACE });
})(globalThis.Course = globalThis.Course || {});
