// A flat scheme: blocks, frames around them and arrows with words. For how things are connected, when a picture would only distract.
// props: {
//   title, desc
//   widths: [1, 2, 1]    shares of the columns on a wide stage, equal by default
//   gap:   [between columns, between rows]     units of a wide drawing, the least ones: frames and words on arrows take more by themselves
//   nodes: [{ id, at: [column, row, columns, rows], small: [column, row, columns, rows], title, lines, tone, icon }]
//          at: the place on a wide stage, from 1; small: the place on a phone, one under another by default (false: not there)
//          tone: paper, dark, accent, ghost (something that is not there), plain (only words); icon: agent, person, file, base, lock, tool
//   zones: [{ around: [ids], text, accent, dashed }]   a frame around blocks with its name on the upper edge
//   links: [{ from, to, text, accent, dashed, both, side, small }]   side: -1 or 1 moves one of two parallel arrows aside;
//          small: false: not on a phone; 'around': on a phone it goes round the blocks, as every arrow does that has a block in its way
//   every: all links that this place will ever show, for a scheme that changes: the blocks stay where they are
// }
(function (Course) {
  'use strict';

  const { esc } = Course.ui;
  const num = value => Math.round(value * 10) / 10;
  const EDGE = 8;
  const DEPTH = 5; // of a block: it stands out of the paper a little, like the solids of the other drawings
  const PAD = { x: 14, y: 11 };
  const TIGHT = 9; // the padding at the sides where a wide font leaves no room
  const AIR = 11; // between the words on an arrow and what stands beside them
  const GUTTER = 24; // on a phone: the way at the right edge for the arrows that go round the blocks

  // Signs in a square of 26 around (0, 0).
  const ICONS = {
    agent: '<rect class="scheme__sign scheme__sign--full" x="-13" y="-11" width="26" height="22" rx="4"/><path class="scheme__cut" d="M-7 -5L-1 0L-7 5M2 5H8"/>',
    person: '<circle class="scheme__sign scheme__sign--full" cx="0" cy="-6" r="6"/><path class="scheme__sign scheme__sign--full" d="M-11 13V10Q-11 2 0 2Q11 2 11 10V13Z"/>',
    file: '<path class="scheme__sign" d="M-9 -12H4L10 -6V12H-9ZM4 -12V-6H10M-4 0H5M-4 5H5"/>',
    base: '<path class="scheme__sign" d="M-11 -8V8Q-11 12 0 12Q11 12 11 8V-8M-11 0Q-11 4 0 4Q11 4 11 0"/><ellipse class="scheme__sign" cx="0" cy="-8" rx="11" ry="4"/>',
    lock: '<rect class="scheme__sign scheme__sign--full" x="-10" y="-2" width="20" height="14" rx="3"/><path class="scheme__sign" d="M-6 -2V-6Q-6 -12 0 -12Q6 -12 6 -6V-2"/>',
    tool: '<path class="scheme__sign" d="M4 -11A7 7 0 0 0 -3 -2L-12 7L-7 12L2 3A7 7 0 0 0 11 -4L6 -1L1 -6Z"/>'
  };

  // Gives every column its share of the width, and never less than its longest word needs while there is something to take from the others.
  function shareOut(total, shares, least) {
    const needed = least.reduce((sum, value) => sum + value, 0);
    if (needed >= total) return least.map(value => value * total / needed);
    const fixed = new Map();
    for (;;) {
      const free = shares.map((_, i) => i).filter(i => !fixed.has(i));
      const unit = (total - [...fixed.values()].reduce((sum, value) => sum + value, 0)) / free.reduce((sum, i) => sum + shares[i], 0);
      const tight = free.filter(i => shares[i] * unit < least[i]);
      if (!tight.length) return shares.map((share, i) => fixed.get(i) ?? share * unit);
      for (const i of tight) fixed.set(i, least[i]);
    }
  }

  function draw({ title, desc = '', gap = [56, 44], widths = [], nodes, zones = [], links = [], every = links }, { iso, narrow }) {
    const width = narrow ? 300 : 540;
    const row = iso.lineHeight();
    const small = row * 0.95;
    const STRONG = { strong: true };
    const placed = nodes.map((node, i) => ({ ...node, place: narrow ? (node.small === undefined ? [1, i + 1] : node.small) : node.at })).filter(({ place }) => place);
    if (new Set(nodes.map(({ id }) => id)).size !== nodes.length) throw new Error('scheme: two blocks have the same id');
    for (const { from, to } of links) for (const id of [from, to]) if (!nodes.some(node => node.id === id)) throw new Error(`scheme: no block "${id}"`);
    const byId = new Map(placed.map(node => [node.id, node]));
    const isBetween = (from, to) => narrow && placed.some(({ id, place }) => id !== from.id && id !== to.id && place[0] === from.place[0]
      && place[1] > Math.min(from.place[1], to.place[1]) && place[1] < Math.max(from.place[1], to.place[1]));
    const here = list => list.filter(({ from, to, small: isSmall }) => byId.has(from) && byId.has(to) && !(narrow && isSmall === false));
    const goesAround = ({ from, to, small: way }) => narrow && (way === 'around' || isBetween(byId.get(from), byId.get(to)));
    const linksHere = here(links);
    const aroundEver = here(every).filter(goesAround);
    const linksEver = here(every).filter(item => !goesAround(item));
    const gutter = aroundEver.length ? GUTTER : 0;

    const span = ([c, r, w = 1, h = 1]) => ({ c, r, w, h, right: c + w - 1, bottom: r + h - 1 });
    const columns = Math.max(...placed.map(({ place }) => span(place).right));
    const rows = Math.max(...placed.map(({ place }) => span(place).bottom));
    const isSolid = ({ tone = 'paper' }) => !['ghost', 'plain'].includes(tone);

    // Frames need room around their blocks: an arrow has its whole head inside, and the name has air above and below.
    const RIM = narrow ? 10 : 16;
    const NAME = { top: narrow ? 7 : 9, bottom: narrow ? 7 : 8 };
    const frames = zones.map(zone => {
      const inside = zone.around.map(id => byId.get(id)).filter(Boolean);
      const edge = (pick, key) => pick(...inside.map(({ place }) => span(place)[key]));
      return { ...zone, inside, c: edge(Math.min, 'c'), right: edge(Math.max, 'right'), r: edge(Math.min, 'r'), bottom: edge(Math.max, 'bottom') };
    }).filter(({ inside }) => inside.length);
    const holds = ({ inside }, id) => inside.some(node => node.id === id);

    // The words on an arrow: about two lines when it is level, one narrow column when it is upright.
    const longest = (text, options) => Math.max(0, ...text.split(' ').map(word => iso.measure(word, options)));
    const widest = (lines, options) => Math.max(0, ...lines.map(line => iso.measure(line, options)));
    const levelWords = text => iso.wrap(text, Math.max(longest(text), iso.measure(text) * 0.6));
    const uprightWords = text => iso.wrap(text, narrow ? 92 : 150);

    // What every gap between two columns needs for the frames and the words in it.
    const needsX = Array.from({ length: columns - 1 }, (_, i) => {
      const [ends, begins] = [frames.some(({ right }) => right === i + 1), frames.some(({ c }) => c === i + 2)];
      const rims = (ends ? RIM + DEPTH : 0) + (begins ? RIM : 0);
      const through = linksEver.filter(({ from, to }) => {
        const [a, b] = [span(byId.get(from).place), span(byId.get(to).place)].sort((one, other) => one.c - other.c);
        return a.right <= i + 1 && b.c >= i + 2 && Math.min(a.bottom, b.bottom) >= Math.max(a.r, b.r);
      });
      const words = Math.max(0, ...through.filter(({ text }) => text).map(({ text }) => widest(levelWords(text))));
      const free = words ? words + 2 * AIR : through.length ? 22 : rims ? 16 : 0;
      return Math.max(12, rims + free + (rims ? 0 : DEPTH));
    });

    const [atLeft, atRight] = [frames.some(({ c }) => c === 1), frames.some(({ right }) => right === columns)];
    const left = EDGE + (atLeft || (narrow && atRight) ? RIM : 0);
    const sumOf = list => list.reduce((sum, value) => sum + value, 0);
    const wideAll = width - left - EDGE - gutter - (atRight || (narrow && atLeft) ? RIM : 0) - DEPTH;
    const needOf = (pad, sign) => Array.from({ length: columns }, (_, i) => Math.max(0, ...placed.filter(({ place }) => span(place).c === i + 1 && span(place).w === 1)
      .map(node => 2 * pad + Math.max(longest(node.title || '', STRONG) + (node.icon ? sign : 0), ...(node.lines || []).map(text => longest(text))))));
    // A wide font may need more than there is: then the padding shrinks, and after it the signs go, but never the words.
    const looks = [[PAD.x, 36], [TIGHT, 34], [TIGHT, 0]].map(([pad, sign]) => ({ pad, sign, words: needOf(pad, sign) }));
    const { pad: padX, sign, words } = looks.find(look => sumOf(look.words) + sumOf(needsX) <= wideAll) || looks.at(-1);
    const iconOf = ({ icon }) => (sign ? icon : '');
    // The name of a frame around one column stands in one line when there is room for that.
    const names = words.map((value, i) => Math.max(value, ...frames.filter(({ c, right }) => c === i + 1 && right === c).map(({ text }) => iso.measure(text, STRONG) - DEPTH)));
    const least = sumOf(names) + sumOf(needsX) <= wideAll ? names : words;
    // The gaps are as wide as asked for while the words in the columns still have their room.
    const asked = needsX.map(need => Math.max(need, narrow ? 12 : gap[0]));
    const spare = Math.max(0, wideAll - sumOf(least) - sumOf(needsX));
    const cut = Math.min(1, spare / (sumOf(asked) - sumOf(needsX) || 1));
    const gapsX = needsX.map((need, i) => need + (asked[i] - need) * cut);
    const shares = shareOut(wideAll - sumOf(gapsX), Array.from({ length: columns }, (_, i) => (narrow ? 1 : widths[i] || 1)), least);
    const startOf = column => left + shares.slice(0, column - 1).reduce((sum, share, i) => sum + share + gapsX[i], 0);

    // Titles of one row stand on one line: a sign beside one of them makes all of them as high.
    const hasSign = r => placed.some(node => iconOf(node) && span(node.place).r === r && span(node.place).h === 1);
    const lay = node => {
      const { c, r, h, right } = span(node.place);
      const wide = startOf(right) + shares[right - 1] - startOf(c);
      const room = wide - 2 * padX;
      const aside = iconOf(node) ? sign : 0;
      const head = node.title ? iso.wrap(node.title, room - aside, STRONG) : [];
      const body = (node.lines || []).flatMap(text => iso.wrap(text, room));
      const headTall = Math.max(head.length * row, iconOf(node) || (h === 1 && hasSign(r)) ? 28 : 0);
      return { wide, head, body, aside, headTall, tall: headTall + (body.length ? body.length * small + 5 : 0) + 2 * PAD.y };
    };
    const sizes = new Map(placed.map(node => [node.id, lay(node)]));

    // The names of the frames that begin in one row take equal room.
    const nameOf = ({ c, right, text }) => {
      const room = startOf(right) + shares[right - 1] - startOf(c) + DEPTH;
      return iso.wrap(text, room, STRONG);
    };
    for (const frame of frames) frame.name = nameOf(frame);
    const headOf = r => Math.max(...frames.filter(frame => frame.r === r).map(({ name }) => name.length)) * row + NAME.top + NAME.bottom;

    // Heights of the rows; a frame that begins or ends at a row adds room for its edge and its name.
    const isTop = r => frames.some(frame => frame.r === r);
    const isBottom = r => frames.some(({ bottom }) => bottom === r);
    const wordsAround = aroundEver.filter(({ text }) => text).map(item => ({ ...item, gap: Math.min(...[item.from, item.to].map(id => span(byId.get(id).place).bottom)) - 1 }));
    const gapsY = Array.from({ length: rows - 1 }, (_, i) => {
      const through = linksEver.filter(({ from, to }) => {
        const [a, b] = [span(byId.get(from).place), span(byId.get(to).place)].sort((one, other) => one.r - other.r);
        return a.bottom <= i + 1 && b.r >= i + 2;
      });
      const words = Math.max(0, ...through.filter(({ from, to, text }) => text && Math.min(span(byId.get(from).place).bottom, span(byId.get(to).place).bottom) < Math.max(span(byId.get(from).place).r, span(byId.get(to).place).r))
        .map(({ text }) => uprightWords(text).length));
      const beside = wordsAround.filter(({ gap: at }) => at === i).length ? small + 2 * AIR : 0; // the words of an arrow that goes round
      const need = words ? Math.max(words * small + 2 * AIR, 44) : Math.max(beside, !through.length ? 18 : linksEver.some(({ both }) => both) ? 40 : 30);
      return (narrow ? need : Math.max(gap[1], words ? need : 0)) + (isBottom(i + 1) || isTop(i + 2) ? DEPTH : 0);
    });
    const heights = Array.from({ length: rows }, (_, i) => Math.max(0, ...placed.filter(({ place }) => span(place).r === i + 1 && span(place).h === 1).map(({ id }) => sizes.get(id).tall)));
    for (const { id, place } of placed.filter(({ place: one }) => span(one).h > 1)) {
      const { r, h } = span(place);
      const have = heights.slice(r - 1, r - 1 + h).reduce((sum, value) => sum + value, 0) + gapsY.slice(r - 1, r + h - 2).reduce((sum, value) => sum + value, 0);
      for (let i = r - 1; i < r - 1 + h; i += 1) heights[i] += Math.max(0, sizes.get(id).tall - have) / h;
    }
    const tops = [];
    let y = EDGE;
    heights.forEach((height, i) => {
      y += isTop(i + 1) ? headOf(i + 1) : 0;
      tops[i] = y;
      y += height + (isBottom(i + 1) ? RIM : 0) + (i < rows - 1 ? gapsY[i] : 0);
    });
    const total = y + DEPTH + EDGE;

    const boxes = new Map(placed.map(({ id, place }) => {
      const { c, r, bottom } = span(place);
      return [id, { x: startOf(c), y: tops[r - 1], width: sizes.get(id).wide, height: tops[bottom - 1] + heights[bottom - 1] - tops[r - 1] }];
    }));
    for (const frame of frames) {
      const all = frame.inside.map(node => boxes.get(node.id));
      // Frames beside each other end at one height, whatever stands in them.
      const depthOf = key => (placed.some(node => isSolid(node) && span(node.place)[key] === frame[key]) ? DEPTH : 0);
      const [x, top] = [Math.min(...all.map(box => box.x)) - RIM, Math.min(...all.map(box => box.y)) - headOf(frame.r)];
      frame.box = { x, y: top, right: Math.max(...all.map(box => box.x + box.width)) + depthOf('right') + RIM, bottom: Math.max(...all.map(box => box.y + box.height)) + depthOf('bottom') + RIM };
      frame.nameEnd = x + RIM + widest(frame.name, STRONG);
    }

    const say = (lines, x, top, name, height = row) => `<text class="${name}">${lines.map((text, i) => `<tspan x="${num(x)}" y="${num(top + (i + 0.5) * height)}" dy="${iso.TO_BASELINE}">${esc(text)}</tspan>`).join('')}</text>`;

    const block = node => {
      const { id, tone = 'paper', place } = node;
      const icon = iconOf(node);
      const { x, y: top, width: wide, height } = boxes.get(id);
      const { head, body, aside, headTall, tall } = sizes.get(id);
      // Blocks beside each other begin at one height; a tall one and one with nothing but a sign and a name have their words in the middle.
      const isMiddle = span(place).h > 1 || (icon && !body.length) || tone === 'plain';
      const start = top + (isMiddle ? (height - tall) / 2 : 0) + PAD.y;
      return `<g class="scheme__block scheme__block--${tone}">
        ${isSolid(node) ? `<rect class="scheme__side" x="${num(x + DEPTH)}" y="${num(top + DEPTH)}" width="${num(wide)}" height="${num(height)}" rx="9"/>` : ''}
        <rect class="scheme__face" data-plate x="${num(x)}" y="${num(top)}" width="${num(wide)}" height="${num(height)}" rx="9"/>
        ${icon ? `<g transform="translate(${num(x + padX + 13)} ${num(start + headTall / 2)})">${ICONS[icon]}</g>` : ''}
        ${head.length ? say(head, x + padX + aside, start + (headTall - head.length * row) / 2, 'scheme__title') : ''}
        ${body.length ? say(body, x + padX, start + headTall + 5, 'scheme__line', small) : ''}
      </g>`;
    };

    const frameSvg = ({ box: { x, y: top, right, bottom }, name, accent = false, dashed = false }) => `<g class="scheme__zone${accent ? ' scheme__zone--accent' : ''}${dashed ? ' scheme__zone--dashed' : ''}">
        <rect data-plate x="${num(x)}" y="${num(top)}" width="${num(right - x)}" height="${num(bottom - top)}" rx="12"/>${say(name, x + RIM, top + NAME.top, 'scheme__name')}</g>`;

    const arrow = (from, till, both) => {
      const angle = Math.atan2(till[1] - from[1], till[0] - from[0]);
      const wing = ([ax, ay], turn) => `${num(ax - 10 * Math.cos(turn))} ${num(ay - 10 * Math.sin(turn))}`;
      const head = (end, way) => `M${wing(end, way + 0.45)}L${num(end[0])} ${num(end[1])}L${wing(end, way - 0.45)}`;
      return head(till, angle) + (both ? head(from, angle + Math.PI) : '');
    };

    // What an arrow leaves behind and what it comes to: the edge of a block, or of the frame that holds only this end of it.
    const edgesOf = (from, to) => {
      const [a, b] = [boxes.get(from), boxes.get(to)];
      const outer = (id, other) => frames.filter(frame => holds(frame, id) && !holds(frame, other)).map(({ box }) => box);
      const reach = (box, list) => ({
        x: Math.min(box.x, ...list.map(one => one.x)), right: Math.max(box.x + box.width + DEPTH, ...list.map(one => one.right)),
        y: Math.min(box.y, ...list.map(one => one.y)), bottom: Math.max(box.y + box.height + DEPTH, ...list.map(one => one.bottom))
      });
      return [reach(a, outer(from, to)), reach(b, outer(to, from))];
    };

    // Round the blocks that stand between two others: out at the right, along the edge of the drawing and back in.
    // Arrows with a common end share the way there.
    const around = ({ from, to, text = '', accent = false, dashed = false, both = false }) => {
      const [a, b] = [boxes.get(from), boxes.get(to)];
      const lane = width - EDGE;
      const [start, finish] = [a, b].map(box => [box.x + box.width + DEPTH, box.y + box.height / 2]);
      const points = [[start[0] + (both ? 4 : 2), start[1]], [lane, start[1]], [lane, finish[1]], [finish[0] + 4, finish[1]]];
      const upper = a.y < b.y ? from : to;
      const { r, h } = span(byId.get(upper).place);
      const wide = iso.measure(text);
      const top = tops[r + h - 2] + heights[r + h - 2] + DEPTH;
      return `<g class="scheme__link${accent ? ' scheme__link--accent' : ''}${dashed ? ' scheme__link--dashed' : ''}">
        <path d="M${points.map(([px, py]) => `${num(px)} ${num(py)}`).join('L')}"/><path class="scheme__head" d="${arrow(points[2], points[3], false)}${both ? arrow(points[1], points[0], false) : ''}"/>
        ${text ? say([text], lane - AIR - wide / 2, (top + tops[r + h - 1] - small) / 2, 'scheme__word', small) : ''}</g>`;
    };

    const link = item => {
      if (goesAround(item)) return around(item);
      const { from, to, text = '', accent = false, dashed = false, both = false, side = 0 } = item;
      const [a, b] = [boxes.get(from), boxes.get(to)];
      const [away, near] = edgesOf(from, to);
      const common = (start, long) => [Math.max(a[start], b[start]), Math.min(a[start] + a[long], b[start] + b[long])];
      const [top, bottom] = common('y', 'height');
      const [first, last] = common('x', 'width');
      const right = b.x > a.x;
      const down = b.y > a.y;
      let points;
      let middle; // of the words, between the edges of the frames
      let upright = text ? uprightWords(text) : [];
      if (bottom - top > 10) {
        const lane = (top + bottom) / 2 + side * Math.min(18, (bottom - top) / 4);
        points = [[right ? a.x + a.width + DEPTH + 3 : a.x - 3, lane], [right ? b.x - 4 : b.x + b.width + DEPTH + 4, lane]];
        middle = right ? (away.right + near.x) / 2 : (near.right + away.x) / 2;
      } else if (last - first > 10) {
        // On a phone the names of the frames stand at the left, so an arrow with words goes right of the middle, and never through a name.
        const wished = narrow && wordsAround.length && !text ? first + (last - first) * 0.3 : narrow && (side || text) ? first + (last - first) * (side < 0 ? 0.66 : side > 0 ? 0.77 : 0.7) : (first + last) / 2 + (side && text ? 45 : 0) + side * Math.min(side && text ? 32 : 60, (last - first) / 4); // the words at the right have the gap beside the column too
        const [upper, lower] = down ? [from, to] : [to, from];
        const names = frames.filter(frame => holds(frame, lower) && !holds(frame, upper)).map(({ nameEnd }) => nameEnd + 12 + (side > 0 ? 28 : 0));
        // The words stay inside the drawing: an arrow with words on its left does not come closer to the edge than they need.
        // One of two arrows beside each other has only its own side for the words.
        if (side && text && !narrow) upright = iso.wrap(text, Math.max(longest(text), Math.min(150, (side < 0 ? wished : width - wished) - AIR - EDGE)));
        const beside = text ? widest(upright) + AIR + EDGE : 0;
        const lane = Math.max(first + 14, Math.min(Math.max(wished, side < 0 ? beside : 0, ...names), last - 14, side < 0 ? width : width - beside));
        points = [[lane, down ? a.y + a.height + DEPTH + 3 : a.y - 3], [lane, down ? b.y - 4 : b.y + b.height + DEPTH + 4]];
        middle = down ? (away.bottom + near.y) / 2 : (near.bottom + away.y) / 2;
      } else {
        const lane = a.y + a.height / 2;
        const turn = b.x + b.width / 2;
        points = [[right ? a.x + a.width + DEPTH + 3 : a.x - 3, lane], [turn, lane], [turn, down ? b.y - 4 : b.y + b.height + DEPTH + 4]];
        middle = (points[0][0] + turn) / 2;
      }
      const flat = points[0][1] === points[1][1];
      const lines = text && flat ? levelWords(text) : upright;
      const wide = widest(lines);
      // Over or under a level arrow, beside an upright one.
      const [lane, high] = [points[0][0], lines.length * small];
      const place = flat ? [middle, side > 0 ? points[0][1] + 7 : points[0][1] - 7 - high] : [lane + (side < 0 ? -1 : 1) * (wide / 2 + AIR), middle - high / 2];
      return `<g class="scheme__link${accent ? ' scheme__link--accent' : ''}${dashed ? ' scheme__link--dashed' : ''}">
        <path d="M${points.map(([px, py]) => `${num(px)} ${num(py)}`).join('L')}"/><path class="scheme__head" d="${arrow(...points.slice(-2), both)}"/>
        ${lines.length ? say(lines, place[0], place[1], 'scheme__word', small) : ''}</g>`;
    };

    const id = `scheme-${Math.random().toString(36).slice(2, 8)}`;
    const said = [desc, ...placed.map(({ title: name = '', lines = [] }) => [name, ...lines].filter(Boolean).join(': ')), ...linksHere.filter(({ text }) => text).map(({ from, to, text }) => `${byId.get(from).title || from} → ${byId.get(to).title || to}: ${text}`)].filter(Boolean).join('; ');
    return `<svg class="art scheme${narrow ? ' art--narrow' : ''}" viewBox="0 0 ${width} ${Math.ceil(total)}" role="img" aria-labelledby="${id}-title" aria-describedby="${id}-desc">
      <title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(said)}</desc>
      ${frames.map(frameSvg).join('')}${[...linksHere].sort((one, other) => Number(!!one.accent) - Number(!!other.accent)).map(link).join('')}${placed.map(block).join('')}</svg>`;
  }

  Course.scene.register('scheme', draw);
})(globalThis.Course = globalThis.Course || {});
