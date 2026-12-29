// A flat scheme: blocks, frames around them and arrows with words. For how things are connected, when a picture would only distract.
// props: {
//   title, desc
//   widths: [1, 2, 1]    shares of the columns on a wide stage, equal by default
//   gap:   [between columns, between rows]     units of a wide drawing; the arrows with their words need the room
//   nodes: [{ id, at: [column, row, columns, rows], small: [column, row, columns, rows], title, lines, tone, icon }]
//          at: the place on a wide stage, from 1; small: the place on a phone, one under another by default (false: not there)
//          tone: paper, dark, accent, ghost (something that is not there), plain (only words); icon: agent, person, file, base, lock, tool
//   zones: [{ around: [ids], text, accent, dashed }]   a frame around blocks with its name on the upper edge
//   links: [{ from, to, text, accent, dashed, both, side }]   side: -1 or 1 moves one of two parallel arrows aside
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const num = value => Math.round(value * 10) / 10;
  const EDGE = 8;
  const DEPTH = 5; // of a block: it stands out of the paper a little, like the solids of the other drawings
  const PAD = { x: 14, y: 11 };

  // Signs in a square of 26 around (0, 0).
  const ICONS = {
    agent: '<rect class="scheme__sign scheme__sign--full" x="-13" y="-11" width="26" height="22" rx="4"/><path class="scheme__cut" d="M-7 -5L-1 0L-7 5M2 5H8"/>',
    person: '<circle class="scheme__sign scheme__sign--full" cx="0" cy="-6" r="6"/><path class="scheme__sign scheme__sign--full" d="M-11 13V10Q-11 2 0 2Q11 2 11 10V13Z"/>',
    file: '<path class="scheme__sign" d="M-9 -12H4L10 -6V12H-9ZM4 -12V-6H10M-4 0H5M-4 5H5"/>',
    base: '<path class="scheme__sign" d="M-11 -8V8Q-11 12 0 12Q11 12 11 8V-8M-11 0Q-11 4 0 4Q11 4 11 0"/><ellipse class="scheme__sign" cx="0" cy="-8" rx="11" ry="4"/>',
    lock: '<rect class="scheme__sign scheme__sign--full" x="-10" y="-2" width="20" height="14" rx="3"/><path class="scheme__sign" d="M-6 -2V-6Q-6 -12 0 -12Q6 -12 6 -6V-2"/>',
    tool: '<path class="scheme__sign" d="M4 -11A7 7 0 0 0 -3 -2L-12 7L-7 12L2 3A7 7 0 0 0 11 -4L6 -1L1 -6Z"/>'
  };

  function draw({ title, desc = '', gap = [56, 44], widths = [], nodes, zones = [], links = [] }, { iso, narrow }) {
    const width = narrow ? 300 : 540;
    const row = iso.lineHeight();
    const small = row * 0.95;
    const placed = nodes.map((node, i) => ({ ...node, place: narrow ? (node.small === undefined ? [1, i + 1] : node.small) : node.at })).filter(({ place }) => place);
    if (new Set(nodes.map(({ id }) => id)).size !== nodes.length) throw new Error('scheme: two blocks have the same id');
    const byId = new Map(placed.map(node => [node.id, node]));
    const isBetween = (from, to) => narrow && placed.some(({ id, place }) => id !== from.id && id !== to.id && place[0] === from.place[0]
      && place[1] > Math.min(from.place[1], to.place[1]) && place[1] < Math.max(from.place[1], to.place[1]));
    const linksHere = links.filter(({ from, to }) => byId.has(from) && byId.has(to) && !isBetween(byId.get(from), byId.get(to)));
    for (const { from, to } of links) for (const id of [from, to]) if (!nodes.some(node => node.id === id)) throw new Error(`scheme: no block "${id}"`);

    // Frames need room around their blocks: columns and rows at the edge of a frame stand farther.
    const frames = zones.map(zone => ({ ...zone, inside: zone.around.map(id => byId.get(id)).filter(Boolean) })).filter(({ inside }) => inside.length);
    const RIM = narrow ? 9 : 14;
    const HEAD = row + 10;
    const [gapX, gapY] = narrow ? [12, linksHere.some(({ text }) => text) ? 56 : linksHere.some(({ both }) => both) ? 42 : 30] : gap;
    const span = ([c, r, w = 1, h = 1]) => ({ c, r, w, h, right: c + w - 1, bottom: r + h - 1 });
    const columns = Math.max(...placed.map(({ place }) => span(place).right));
    const rows = Math.max(...placed.map(({ place }) => span(place).bottom));
    const deepest = frames.length ? RIM : 0;
    const left = EDGE + deepest;
    const shares = Array.from({ length: columns }, (_, i) => (narrow ? 1 : widths[i] || 1));
    const unit = (width - 2 * left - DEPTH - gapX * (columns - 1)) / shares.reduce((sum, share) => sum + share, 0);
    const startOf = column => left + shares.slice(0, column - 1).reduce((sum, share) => sum + share * unit + gapX, 0);

    const lay = node => {
      const { c, right } = span(node.place);
      const wide = startOf(right) + shares[right - 1] * unit - startOf(c);
      const room = wide - 2 * PAD.x;
      const aside = node.icon ? 36 : 0;
      const head = node.title ? iso.wrap(node.title, room - aside) : [];
      const body = (node.lines || []).flatMap(text => iso.wrap(text, room));
      return { wide, head, body, aside, tall: Math.max(head.length * row, node.icon ? 28 : 0) + (body.length ? body.length * small + 5 : 0) + 2 * PAD.y };
    };
    const sizes = new Map(placed.map(node => [node.id, lay(node)]));

    // Heights of the rows; a frame that begins or ends at a row adds room for its edge and its name.
    const heights = Array.from({ length: rows }, (_, i) => Math.max(0, ...placed.filter(({ place }) => span(place).r === i + 1 && span(place).h === 1).map(({ id }) => sizes.get(id).tall)));
    for (const { id, place } of placed.filter(({ place: one }) => span(one).h > 1)) {
      const { r, h } = span(place);
      const have = heights.slice(r - 1, r - 1 + h).reduce((sum, value) => sum + value, 0) + gapY * (h - 1);
      for (let i = r - 1; i < r - 1 + h; i += 1) heights[i] += Math.max(0, sizes.get(id).tall - have) / h;
    }
    const before = Array.from({ length: rows }, (_, i) => (frames.some(({ inside }) => Math.min(...inside.map(({ place }) => span(place).r)) === i + 1) ? HEAD + 4 : 0));
    const after = Array.from({ length: rows }, (_, i) => (frames.some(({ inside }) => Math.max(...inside.map(({ place }) => span(place).bottom)) === i + 1) ? RIM : 0));
    const tops = [];
    let y = EDGE;
    heights.forEach((height, i) => {
      y += before[i];
      tops[i] = y;
      y += height + after[i] + (i < rows - 1 ? gapY : 0);
    });
    const total = y + DEPTH + EDGE;

    const boxes = new Map(placed.map(({ id, place }) => {
      const { c, r, bottom } = span(place);
      return [id, { x: startOf(c), y: tops[r - 1], width: sizes.get(id).wide, height: tops[bottom - 1] + heights[bottom - 1] - tops[r - 1] }];
    }));

    const words = (lines, x, top, name, height = row) => `<text class="${name}">${lines.map((text, i) => `<tspan x="${num(x)}" y="${num(top + (i + 0.5) * height)}" dy="${iso.TO_BASELINE}">${esc(text)}</tspan>`).join('')}</text>`;

    const block = ({ id, tone = 'paper', icon }) => {
      const { x, y: top, width: wide, height } = boxes.get(id);
      const { head, body, aside, tall } = sizes.get(id);
      const start = top + (height - tall) / 2 + PAD.y;
      const headTall = Math.max(head.length * row, icon ? 28 : 0);
      const solid = !['ghost', 'plain'].includes(tone);
      return `<g class="scheme__block scheme__block--${tone}">
        ${solid ? `<rect class="scheme__side" x="${num(x + DEPTH)}" y="${num(top + DEPTH)}" width="${num(wide)}" height="${num(height)}" rx="9"/>` : ''}
        <rect class="scheme__face" data-plate x="${num(x)}" y="${num(top)}" width="${num(wide)}" height="${num(height)}" rx="9"/>
        ${icon ? `<g transform="translate(${num(x + PAD.x + 13)} ${num(start + headTall / 2)})">${ICONS[icon]}</g>` : ''}
        ${head.length ? words(head, x + PAD.x + aside, start + (headTall - head.length * row) / 2, 'scheme__title') : ''}
        ${body.length ? words(body, x + PAD.x, start + headTall + 5, 'scheme__line', small) : ''}
      </g>`;
    };

    const frame = ({ inside, text, accent = false, dashed = false }) => {
      const all = inside.map(({ id }) => boxes.get(id));
      const [x, top] = [Math.min(...all.map(box => box.x)) - RIM, Math.min(...all.map(box => box.y)) - HEAD];
      const right = Math.max(...all.map(box => box.x + box.width)) + RIM + DEPTH;
      const bottom = Math.max(...all.map(box => box.y + box.height)) + RIM + DEPTH;
      return `<g class="scheme__zone${accent ? ' scheme__zone--accent' : ''}${dashed ? ' scheme__zone--dashed' : ''}">
        <rect data-plate x="${num(x)}" y="${num(top)}" width="${num(right - x)}" height="${num(bottom - top)}" rx="12"/>${words([text], x + RIM, top + 5, 'scheme__name')}</g>`;
    };

    const arrow = (from, till, both) => {
      const angle = Math.atan2(till[1] - from[1], till[0] - from[0]);
      const wing = ([ax, ay], turn) => `${num(ax - 10 * Math.cos(turn))} ${num(ay - 10 * Math.sin(turn))}`;
      const head = (end, way) => `M${wing(end, way + 0.45)}L${num(end[0])} ${num(end[1])}L${wing(end, way - 0.45)}`;
      return head(till, angle) + (both ? head(from, angle + Math.PI) : '');
    };

    const link = ({ from, to, text = '', accent = false, dashed = false, both = false, side = 0 }) => {
      const [a, b] = [boxes.get(from), boxes.get(to)];
      const common = (start, long) => [Math.max(a[start], b[start]), Math.min(a[start] + a[long], b[start] + b[long])];
      const [top, bottom] = common('y', 'height');
      const [near, far] = common('x', 'width');
      let points;
      if (bottom - top > 10) {
        const lane = (top + bottom) / 2 + side * Math.min(18, (bottom - top) / 4);
        const right = b.x > a.x;
        points = [[right ? a.x + a.width + DEPTH + 3 : a.x - 3, lane], [right ? b.x - 4 : b.x + b.width + DEPTH + 4, lane]];
      } else if (far - near > 10) {
        // On a phone the names of the frames stand at the left, so an arrow with words goes right of the middle.
        const lane = narrow && (side || text) ? near + (far - near) * (side < 0 ? 0.66 : side > 0 ? 0.77 : 0.7) : (near + far) / 2 + side * Math.min(60, (far - near) / 4);
        const down = b.y > a.y;
        points = [[lane, down ? a.y + a.height + DEPTH + 3 : a.y - 3], [lane, down ? b.y - 4 : b.y + b.height + DEPTH + 4]];
      } else {
        const right = b.x > a.x;
        const down = b.y > a.y;
        const lane = a.y + a.height / 2;
        const middle = b.x + b.width / 2;
        points = [[right ? a.x + a.width + DEPTH + 3 : a.x - 3, lane], [middle, lane], [middle, down ? b.y - 4 : b.y + b.height + DEPTH + 4]];
      }
      const flat = points[0][1] === points[1][1];
      const [p, q] = points.slice(0, 2);
      const long = Math.abs(flat ? q[0] - p[0] : q[1] - p[1]);
      const lines = text ? iso.wrap(text, flat ? Math.max(60, long - 8) : narrow ? 92 : 150) : [];
      const wide = Math.max(0, ...lines.map(one => iso.measure(one))) + 8;
      // Between two frames the words stand in the gap, not on the edge of the lower one.
      const intoFrame = !flat && frames.some(({ inside }) => inside.some(node => node.id === (b.y > a.y ? to : from)) && !inside.some(node => node.id === (b.y > a.y ? from : to)));
      const [cx, cy] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - (intoFrame ? (HEAD - RIM) / 2 + 2 : 0)];
      // Over or under a level arrow, beside an upright one.
      const place = flat ? [cx, side > 0 ? cy + 6 : cy - 6 - lines.length * small] : [side < 0 ? cx - wide / 2 - 8 : cx + wide / 2 + 8, cy - lines.length * small / 2];
      return `<g class="scheme__link${accent ? ' scheme__link--accent' : ''}${dashed ? ' scheme__link--dashed' : ''}">
        <path d="M${points.map(([px, py]) => `${num(px)} ${num(py)}`).join('L')}"/><path class="scheme__head" d="${arrow(...points.slice(-2), both)}"/>
        ${lines.length ? words(lines, place[0], place[1], 'scheme__word', small) : ''}</g>`;
    };

    const id = `scheme-${Math.random().toString(36).slice(2, 8)}`;
    const said = [desc, ...placed.map(({ title: name = '', lines = [] }) => [name, ...lines].filter(Boolean).join(': ')), ...linksHere.filter(({ text }) => text).map(({ from, to, text }) => `${byId.get(from).title || from} → ${byId.get(to).title || to}: ${text}`)].filter(Boolean).join('; ');
    return `<svg class="art scheme${narrow ? ' art--narrow' : ''}" viewBox="0 0 ${width} ${Math.ceil(total)}" role="img" aria-labelledby="${id}-title" aria-describedby="${id}-desc">
      <title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(said)}</desc>
      ${frames.map(frame).join('')}${linksHere.map(link).join('')}${placed.map(block).join('')}</svg>`;
  }

  Course.scene.register('scheme', draw);
})(globalThis.Course = globalThis.Course || {});
