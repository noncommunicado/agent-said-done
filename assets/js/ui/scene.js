// Scenes: a registry of drawings by type, and the building blocks of isometric ones.
// A scene is drawn again when its place becomes narrow or wide, so it can use another layout there.
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const { project, line, flatOf, inOrder, ON_FACE, SLOPE } = Course.solids;
  const num = value => Math.round(value * 10) / 10;

  // ---------- Text size ----------

  // One drawing is 640 units wide, or 300 on a narrow stage. The text never gets smaller than 12 px on the screen there.
  // side: the least distance from the picture to the edge.
  // unit: the longest one block may be on the screen; art: the largest height of the picture without its labels.
  const FRAMES = {
    wide: { width: 640, art: 390, unit: 92, text: '--art-text', columns: 2, plate: 230, side: 10 },
    narrow: { width: 300, art: 250, unit: 56, text: '--art-text-narrow', columns: 1, plate: 280, side: 4 }
  };
  const NARROW_BELOW = 27.5; // rem of the place, not of the window: 440 px, more with larger text in the browser
  const MARGIN = 10;
  const PAD = { x: 10, y: 7 };
  const GAP = 10;
  const LEADER = 26; // the shortest distance between the picture and a row of plates
  const ROW = 50; // what a picture gets of the room for a row of plates that it does not have
  const LINE = 1.3;
  const DOT = 13; // radius of a numbered point
  // From the middle of a line of letters down to the line they stand on. dominant-baseline would do it in one word,
  // but Safari does not pass it on to the lines of a text, and on an iPhone every label stood above its place.
  const TO_BASELINE = '0.35em';

  const NO_BROWSER = { '--art-text': 18, '--art-text-narrow': 16 }; // only for tests in Node
  let brush = null;
  let drawings = 0; // for ids that do not repeat on a page

  function token(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function textSize(frame) {
    return typeof document === 'undefined' ? NO_BROWSER[frame.text] : parseFloat(token(frame.text));
  }

  // System fonts are spaced wider at small sizes, and a drawing may be shown smaller than it is drawn.
  // The widest of both is taken, so a label fits its plate at any scale.
  function textWidth(text, size, { strong = false } = {}) {
    if (typeof document === 'undefined') return [...text].length * size * 0.62;
    brush ||= document.createElement('canvas').getContext('2d');
    const font = `${token(strong ? '--weight-strong' : '--weight-text')} %px ${token('--font-text')}`;
    return Math.max(...[12, size].map(px => {
      brush.font = font.replace('%', px);
      return brush.measureText(text).width * size / px;
    })) + 1;
  }

  // ---------- The isometric kit ----------

  function kit(narrow) {
    const frame = narrow ? FRAMES.narrow : FRAMES.wide;
    const zoom = narrow ? 1 : ON_FACE; // of pictures and words on a slanting face
    const size = () => textSize(frame);

    const measure = (text, options) => textWidth(text, size(), options);
    const lineHeight = () => size() * LINE;

    // Joins pieces of a text while the result is not wider than `max`; joins(before, piece) can forbid it.
    function fill(pieces, max, options, joins = () => true) {
      const lines = [];
      for (const piece of pieces) {
        const longer = lines.length ? `${lines.at(-1)} ${piece}` : piece;
        if (lines.length && joins(lines.at(-1), piece) && measure(longer, options) <= max) lines[lines.length - 1] = longer;
        else lines.push(piece);
      }
      return lines;
    }

    // Splits a text into lines not wider than `max`. A single long word stays whole.
    // A short word («и», «для») does not end a line and does not stand alone in the last one, and the lines are about equal.
    // options: { strong } for a text in bold letters, they are wider.
    const SHORT = /(?:^| )[а-яё]{1,3}$/i;
    function wrap(text, max, options) {
      const words = String(text).split(' ');
      const pieces = fill(words, max, options, (before, word) => SHORT.test(before) || (word === words.at(-1) && word.length < 3));
      const lines = fill(pieces, max, options);
      let even = lines;
      for (let limit = max - 4; lines.length > 1; limit -= 4) {
        const next = fill(pieces, limit, options);
        if (next.length > lines.length || next.some(line => measure(line, options) > limit)) break;
        even = next;
      }
      return even;
    }

    // The size of a plate for a text: { lines, width, height }.
    function plate(text, max = frame.plate) {
      const lines = wrap(text, max - 2 * PAD.x);
      return {
        lines,
        width: Math.max(...lines.map(item => measure(item)), size()) + 2 * PAD.x,
        height: lines.length * lineHeight() + 2 * PAD.y
      };
    }

    // Steps of the grid for a length in units of the drawing, for example for a sheet as wide as its words.
    // The scale is known only while drawing() calls items(unit).
    let scale = frame.unit;
    const grid = units => units / scale;
    // The same for a face of a body: pictures and words on it are a bit larger.
    const onFace = units => grid(units * zoom);
    // Posts, walls and belts keep a thickness that can be seen when the grid gets small.
    const least = (steps, units) => Math.max(steps, grid(units));

    // Lines of text around the middle y.
    function lettering(lines, x, y, name) {
      const step = lineHeight();
      const top = y - (lines.length - 1) * step / 2;
      return `<text class="${name}">${lines.map((item, i) => `<tspan x="${num(x)}" y="${num(top + i * step)}" dy="${TO_BASELINE}">${esc(item)}</tspan>`).join('')}</text>`;
    }

    function plateSvg({ lines, width, height }, x, y, name) {
      return `<rect class="art__plate ${name}" data-plate x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="6"/>${
        lettering(lines, x + width / 2, y + height / 2, 'art__text')}`;
    }

    // ---------- Items of a drawing ----------

    // A block. tone: paper, accent, dark, floor (flat ground), ghost (something that is not there).
    // A short label lies on the top; when it does not fit there, it gets a plate.
    function box({ at = [0, 0, 0], size: [w, d, h] = [1, 1, 1], tone = 'paper', hatch = !['floor', 'ghost'].includes(tone), label = '' } = {}) {
      const [x, y, z] = at;
      const min = [x, y, z];
      const max = [x + w, y + d, z + h];
      return {
        min,
        max,
        label,
        draw(to, unit) {
          const face = (name, points) => `<path class="iso__${name}" d="${line(points.map(to))}Z"/>`;
          const parts = [];
          if (h > 0) {
            parts.push(face('left', [[x, max[1], max[2]], [max[0], max[1], max[2]], [max[0], max[1], z], [x, max[1], z]]));
            parts.push(face('right', [[max[0], max[1], max[2]], [max[0], y, max[2]], [max[0], y, z], [max[0], max[1], z]]));
            if (hatch) parts.push(`<path class="iso__hatch" d="${hatching(max[0], y, z, d, h, 7 / unit).map(points => line(points.map(to))).join('')}"/>`);
          }
          parts.push(face('top', [[x, y, max[2]], [max[0], y, max[2]], max, [x, max[1], max[2]]]));
          if (label) {
            const [cx, cy] = to([x + w / 2, y + d / 2, max[2]]);
            const text = String(label);
            const [slope, drop] = Course.solids.view();
            const room = (Math.min(w, d) * unit * drop - 0.375 * size()) * 2 * slope / drop; // the width of the diamond at the upper edge of the letters (0.75 of the size)
            if (measure(text, { strong: true }) <= room) parts.push(lettering([text], cx, cy, 'iso__label'));
            else {
              const sizes = plate(text);
              parts.push(`<g>${plateSvg(sizes, cx - sizes.width / 2, cy - sizes.height / 2, '')}</g>`);
            }
          }
          return `<g class="iso iso--${tone}">${parts.join('')}</g>`;
        }
      };
    }

    // Slanting lines over the right face, already cut to its edges.
    function hatching(x, y, z, depth, height, step) {
      const lines = [];
      for (let sum = step; sum < depth + height - step / 2; sum += step) {
        const from = Math.max(0, sum - height);
        const till = Math.min(depth, sum);
        lines.push([[x, y + from, z + sum - from], [x, y + till, z + sum - till]]);
      }
      return lines;
    }

    // A line through points of the grid, usually along the ground.
    function path(points, { arrow = true, accent = false, dashed = false } = {}) {
      const axis = (pick, i) => pick(...points.map(point => point[i]));
      return {
        min: [0, 1, 2].map(i => axis(Math.min, i)),
        max: [0, 1, 2].map(i => axis(Math.max, i)),
        flat: () => points.map(project),
        draw(to) {
          const flat = points.map(to);
          let head = '';
          if (arrow) {
            const [[ax, ay], [bx, by]] = flat.slice(-2);
            const angle = Math.atan2(by - ay, bx - ax);
            const wing = turn => [bx - 11 * Math.cos(angle + turn), by - 11 * Math.sin(angle + turn)];
            head = `<path d="${line([wing(0.45), [bx, by], wing(-0.45)])}"/>`;
          }
          return `<g class="iso iso__path${accent ? ' iso__path--accent' : ''}"><path class="${dashed ? 'iso__dashed' : ''}" d="${line(flat)}"/>${head}</g>`;
        }
      };
    }

    // An arrow along the ground from one box to another. It turns once when the boxes stand on different lanes,
    // and stops before the place that the second box hides from the reader.
    function link(from, to, options) {
      const middle = (item, i) => (item.min[i] + item.max[i]) / 2;
      const z = Math.min(from.min[2], to.min[2]);
      const space = 0.12;
      const other = i => 1 - i;
      const point = (i, along, across) => (i === 0 ? [along, across, z] : [across, along, z]);
      // Leaves or enters a box along axis i at the given lane; the near sides of a box hide the ground behind it.
      const forward = i => to.min[i] >= from.max[i];
      const leave = (i, lane) => (middle(to, i) > middle(from, i) ? from.max[i] + space : from.min[i] - (from.max[other(i)] - lane) - space);
      const enter = (i, lane, down) => (down ? to.min[i] - (to.max[other(i)] - lane) - space : to.max[i] + space);

      const lanes = [0, 1].filter(i => middle(from, other(i)) > to.min[other(i)] && middle(from, other(i)) < to.max[other(i)]);
      if (lanes.length) {
        const i = lanes[0];
        const lane = middle(from, other(i));
        return path([point(i, leave(i, lane), lane), point(i, enter(i, lane, forward(i)), lane)], options);
      }
      const laneY = middle(from, 1);
      const laneX = middle(to, 0);
      return path([[leave(0, laneY), laneY, z], [laneX, laneY, z], [laneX, enter(1, laneX, middle(to, 1) > laneY), z]], options);
    }

    // Any flat picture standing at a point. width and height are in grid units; draw(x, y, width) gets units of the drawing.
    function sprite(at, { width, height, draw }) {
      const half = width / 2 / (2 * SLOPE); // the ground it covers, for the order of drawing
      return {
        min: [at[0] - half, at[1] - half, at[2]],
        max: [at[0] + half, at[1] + half, at[2] + height],
        flat() {
          const [x, y] = project(at);
          return [[x - width / 2, y - height], [x + width / 2, y + width * 0.08]];
        },
        draw(to, unit) {
          const [x, y] = to(at);
          return draw(x, y, width * unit);
        }
      };
    }

    function sheep(at, { size: width = 1.4, ...options } = {}) {
      const room = options.number === undefined ? 1 : 1.6; // the tag with a number hangs at the side
      return sprite(at, { width: width * room, height: width * Course.sheep.ratio, draw: (x, y, units) => Course.sheep(x, y, { ...options, size: units / room }) });
    }

    // A label with a line to a point of the picture or to a box. side: auto, top or bottom.
    function callout({ to, text, side = 'auto', accent = false }) {
      return { callout: true, to, text: String(text), side, accent };
    }

    // ---------- Placing the labels ----------

    // Where the line touches: the point itself, or a place on the box that leaves its own label free.
    function anchor({ to }, isTop) {
      if (Array.isArray(to)) return to;
      const { min, max } = to;
      const inset = 0.05 * Math.min(max[0] - min[0], max[1] - min[1]);
      if (isTop && to.label && Course.solids.view()[1] < 0.4) return [max[0] - inset, min[1] + inset, max[2]]; // from low above, the corner at the right: the word on the top is upright and reaches the one behind
      return isTop ? [min[0] + inset, min[1] + inset, max[2]] : [(min[0] + max[0]) / 2, max[1], (min[2] + max[2]) / 2];
    }

    // Puts plates into one row in the order of their points, each as close to its point as the others let it.
    function arrange(widths, centres) {
      const left = MARGIN;
      const right = frame.width - MARGIN;
      const total = widths.reduce((sum, width) => sum + width, 0) + GAP * (widths.length - 1);
      if (total > right - left) return null;
      const forward = [];
      widths.forEach((width, i) => {
        forward[i] = Math.max(centres[i] - width / 2, i ? forward[i - 1] + widths[i - 1] + GAP : left);
      });
      const backward = [];
      for (let i = widths.length - 1; i >= 0; i -= 1) {
        backward[i] = Math.min(centres[i] - widths[i] / 2, i < widths.length - 1 ? backward[i + 1] - GAP - widths[i] : right - widths[i]);
      }
      // Both rows keep the order and the gaps but may leave the drawing on one side; the middle one is moved back inside.
      const row = forward.map((value, i) => (value + backward[i]) / 2);
      for (let i = 0; i < row.length; i += 1) row[i] = Math.max(row[i], i ? row[i - 1] + widths[i - 1] + GAP : left);
      for (let i = row.length - 1; i >= 0; i -= 1) row[i] = Math.min(row[i], i < row.length - 1 ? row[i + 1] - GAP - widths[i] : right - widths[i]);
      return row;
    }

    function rowOf(labels) {
      if (!labels.length) return { labels, height: 0 };
      const sorted = [...labels].sort((a, b) => a.point[0] - b.point[0]);
      const room = (frame.width - 2 * MARGIN - GAP * (sorted.length - 1)) / sorted.length;
      const natural = sorted.map(item => plate(item.text));
      const fits = natural.reduce((sum, item) => sum + item.width, 0) <= room * sorted.length;
      const plates = fits ? natural : sorted.map(item => plate(item.text, Math.min(room, frame.plate)));
      if (plates.some(item => item.lines.length > 3)) return null;
      const row = arrange(plates.map(item => item.width), sorted.map(item => item.point[0]));
      if (!row) return null;
      const height = Math.max(...plates.map(item => item.height));
      return { labels: sorted.map((item, i) => ({ ...item, plate: { ...plates[i], height }, x: row[i] })), height };
    }

    // The upper points get plates above the picture, the lower ones below it. Null: there is no room for all of them.
    function rows(callouts, place, middle) {
      const heights = new Map(callouts.map(item => [item, (place(anchor(item, true))[1] + place(anchor(item, false))[1]) / 2]));
      const byHeight = [...callouts].sort((a, b) => heights.get(a) - heights.get(b));
      const half = new Set(byHeight.slice(0, Math.ceil(callouts.length / 2)));
      const isTop = item => heights.get(item) < middle;
      for (const rule of [isTop, item => half.has(item)]) {
        const goesUp = item => (item.side === 'auto' ? rule(item) : item.side === 'top');
        const pinned = up => callouts.filter(item => goesUp(item) === up).map(item => ({ ...item, point: place(anchor(item, up)) }));
        const top = rowOf(pinned(true));
        const bottom = rowOf(pinned(false));
        if (top && bottom) return { top, bottom };
      }
      return null;
    }

    // Numbered points that would touch are moved apart.
    function spread(points) {
      const places = points.map(point => [...point]);
      for (let round = 0; round < 40; round += 1) {
        for (let i = 0; i < places.length; i += 1) {
          for (let j = i + 1; j < places.length; j += 1) {
            const dx = places[j][0] - places[i][0] || 0.1;
            const dy = places[j][1] - places[i][1];
            const distance = Math.hypot(dx, dy);
            const push = (2 * DOT + 3 - distance) / 2;
            if (push <= 0) continue;
            for (const [k, sign] of [[i, -1], [j, 1]]) {
              places[k][0] += sign * push * dx / distance;
              places[k][1] += sign * push * dy / distance;
            }
          }
        }
      }
      return places;
    }

    // ---------- The drawing ----------

    // The outline of the picture on the paper and the largest scale at which it fits.
    function fit(solids, art) {
      const flat = solids.flatMap(flatOf);
      const range = i => [Math.min(...flat.map(point => point[i])), Math.max(...flat.map(point => point[i]))];
      const [[left, right], [top, bottom]] = [range(0), range(1)];
      return { left, right, top, bottom, unit: Math.min((frame.width - 2 * frame.side) / (right - left), art / (bottom - top), frame.unit) };
    }

    // Puts everything together: finds the scale, places the labels and returns the whole <svg>.
    // items: a list, or a function that builds the list for a scale. Sheets as wide as their words take more steps
    // of a smaller grid, so the scale is looked for until the list and the scale agree.
    function drawing({ title, desc = '', items, art = 0 }) {
      const sort = list => {
        const all = list.flat(Infinity).filter(Boolean);
        return [all.filter(item => !item.callout), all.filter(item => item.callout)];
      };
      let [solids, callouts] = sort(typeof items === 'function' ? items() : items);
      // Without a row of plates above or below there is more room for the picture.
      const free = 2 - ['top', 'bottom'].filter(side => callouts.some(item => item.side === side || item.side === 'auto')).length;
      const tall = art || frame.art + free * ROW;
      if (typeof items === 'function') {
        for (let round = 0; round < 60; round += 1) {
          const { unit } = fit(solids, tall);
          const isFound = Math.abs(unit / scale - 1) < 0.002;
          scale = unit;
          [solids, callouts] = sort(items());
          if (isFound) break;
        }
      }
      const { left, right, top, bottom, unit } = fit(solids, tall);

      // Words that need more than the whole width never find a scale. A test looks for this mark.
      const tight = typeof items === 'function' && Math.abs(unit / scale - 1) > 0.01 ? ' data-tight' : '';
      const artHeight = (bottom - top) * unit;
      const shiftX = frame.width / 2 - (left + right) / 2 * unit;
      const place = shiftY => point => {
        const [x, y] = project(point);
        return [x * unit + shiftX, (y - top) * unit + shiftY];
      };

      const labels = callouts.map(item => ({ ...item, point: place(0)(anchor(item, true)) })); // for the list with numbers
      const placed = rows(callouts, place(0), artHeight / 2);
      const picture = to => inOrder(solids).map(item => item.draw(to, unit)).join('');
      const { body, height } = placed ? withPlates(placed) : withList();

      function withPlates({ top: above, bottom: below }) {
        const shiftY = MARGIN + (above.height ? above.height + LEADER : 0);
        const underArt = shiftY + artHeight + LEADER;
        const draw = (row, y, edge) => row.labels.map(item => {
          const [x, pointY] = item.point;
          const end = Math.min(Math.max(x, item.x + PAD.x), item.x + item.plate.width - PAD.x);
          return {
            leader: `<path class="art__leader" d="${line([[x, pointY + shiftY], [end, edge]])}"/><circle class="art__dot" cx="${num(x)}" cy="${num(pointY + shiftY)}" r="4"/>`,
            plate: `<g>${plateSvg(item.plate, item.x, y, item.accent ? 'art__plate--accent' : '')}</g>`
          };
        });
        const marks = [...draw(above, MARGIN, MARGIN + above.height), ...draw(below, underArt, underArt)];
        return {
          body: picture(place(shiftY)) + marks.map(item => item.leader).join('') + marks.map(item => item.plate).join(''),
          height: below.height ? underArt + below.height + MARGIN : shiftY + artHeight + MARGIN
        };
      }

      // Too many labels for plates: numbers in the picture and a list under it.
      function withList() {
        const columnWidth = (frame.width - 2 * MARGIN - GAP * (frame.columns - 1)) / frame.columns;
        const indent = 2 * DOT + 8;
        const texts = labels.map(item => wrap(item.text, columnWidth - indent));
        const count = Math.ceil(labels.length / frame.columns);
        const points = spread(labels.map(item => item.point));
        const over = Math.max(0, ...points.map(point => DOT - point[1]));
        const shiftY = MARGIN + over;
        const numbered = (x, y, i) => `<g><circle class="art__number${labels[i].accent ? ' art__number--accent' : ''}" data-plate cx="${num(x)}" cy="${num(y)}" r="${DOT}"/>${lettering([String(i + 1)], x, y, 'art__digit')}</g>`;
        let y = shiftY + Math.max(artHeight, ...points.map(point => point[1] + DOT)) + LEADER / 2;
        let list = '';
        for (let row = 0; row < count; row += 1) {
          const cells = texts.map((lines, i) => ({ lines, i })).filter(cell => cell.i % count === row);
          const rowHeight = Math.max(2 * DOT, ...cells.map(cell => cell.lines.length * lineHeight()));
          for (const { lines, i } of cells) {
            const x = MARGIN + Math.floor(i / count) * (columnWidth + GAP);
            list += numbered(x + DOT, y + rowHeight / 2, i);
            list += lettering(lines, x + indent, y + rowHeight / 2, 'art__text art__text--list');
          }
          y += rowHeight + GAP;
        }
        return { body: picture(place(shiftY)) + points.map(([x, pointY], i) => numbered(x, pointY + shiftY, i)).join('') + list, height: y };
      }

      const description = [desc, ...callouts.map(item => item.text)].filter(Boolean).join('; ');
      drawings += 1;
      const id = `art-${drawings}`;
      return `<svg class="art${narrow ? ' art--narrow' : ''}"${tight} viewBox="0 0 ${frame.width} ${Math.ceil(height)}" role="img" aria-labelledby="${id}-title" aria-describedby="${id}-desc">
        <title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(description)}</desc>${body}</svg>`;
    }

    return { ...Course.solids({ baseline: TO_BASELINE, grid, onFace: zoom }), TO_BASELINE, narrow, measure, lineHeight, grid, onFace, least, wrap, box, path, link, sprite, sheep, callout, drawing };
  }

  // ---------- The registry ----------

  const types = new Map();

  const NO_NOTES = { get: () => null, set() {} }; // a scene outside a chapter, for example in tests

  // draw(props, { iso, narrow, state, notes }) returns HTML or SVG.
  // mount(el, props, { narrow, state, notes }) is optional and may add behaviour. It is called after every draw with a new
  // element: listeners go on `el` or inside it. What the reader has entered is kept in `state`,
  // one object for the whole life of the scene on the page. notes.get() and notes.set({ text, checks }) keep one text
  // of the reader for the chapter between visits.
  function register(type, draw, { mount = null } = {}) {
    types.set(type, { draw, mount });
  }

  // The markup of a scene, without a page.
  function draw({ type, props = {} }, narrow, state = {}, notes = NO_NOTES) {
    const scene = types.get(type);
    if (!scene) throw new Error(`unknown scene: ${type}`);
    return scene.draw(props, { iso: kit(narrow), narrow, state, notes });
  }

  // Draws a scene into an element. A broken scene leaves a note: the text of the step explains the same.
  function render(el, { type, props = {} }, { notes = NO_NOTES } = {}) {
    const state = {};
    let box = null;
    let narrow = null;

    function fresh(isFirst) {
      const next = document.createElement('div');
      next.className = `scene${isFirst ? ' scene--enter' : ''}`; // the entrance is played once
      return next;
    }

    function fill() {
      try {
        box.innerHTML = draw({ type, props }, narrow, state, notes);
        const { mount } = types.get(type);
        if (mount) mount(box, props, { narrow, state, notes });
      } catch (error) {
        console.error(error);
        box.innerHTML = '<p class="muted scene__failed">Схема не открылась. Всё нужное есть в тексте шага.</p>';
      }
    }

    function update() {
      const { width } = box.getBoundingClientRect();
      const isNarrow = width < NARROW_BELOW * parseFloat(getComputedStyle(document.documentElement).fontSize);
      if (!width || isNarrow === narrow) return;
      const isFirst = narrow === null;
      narrow = isNarrow;
      if (isFirst) {
        fill();
        return;
      }
      // Listeners of the old drawing go away with its element.
      const old = box;
      observer.unobserve(old);
      Course.ui.keepFocus(old, () => {
        box = fresh(false);
        old.replaceWith(box);
        fill();
        return box;
      });
      observer.observe(box);
    }

    const observer = new ResizeObserver(() => {
      if (box.isConnected) update();
      else observer.disconnect();
    });
    box = fresh(true);
    el.replaceChildren(box);
    update();
    observer.observe(box);
  }

  Course.iso = kit(false);
  Course.scene = { register, draw, render, kit, types: () => [...types.keys()] };
})(globalThis.Course = globalThis.Course || {});
