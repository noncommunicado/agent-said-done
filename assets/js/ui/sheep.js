// The sheep of the course: Course.sheep(x, y, options) returns a piece of SVG.
// (x, y) is the point on the ground between the feet. Everything is drawn in a box 120 units wide.
(function (Course) {
  'use strict';

  const WIDTH = 120;
  const HEIGHT = 104;

  const num = value => Math.round(value * 100) / 100;

  // A closed curly outline: arcs between points of an ellipse.
  function cloud(cx, cy, rx, ry, count, turn = 0) {
    const points = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * 2 * Math.PI + turn;
      return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
    });
    const arcs = points.map(([x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % count];
      const radius = Math.hypot(nextX - x, nextY - y) * 0.56;
      return `A${num(radius)} ${num(radius)} 0 0 1 ${num(nextX)} ${num(nextY)}`;
    });
    return `M${num(points[0][0])} ${num(points[0][1])}${arcs.join('')}Z`;
  }

  const path = (name, d) => `<path class="${name}" d="${d}"/>`;
  const oval = (name, cx, cy, rx, ry, turn = 0) => `<ellipse class="${name}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ''}/>`;
  const leg = (x, bottom) => `<rect class="sheep__leg" x="${x}" y="${bottom - 26}" width="8" height="26" rx="3.5"/>`;

  const FLEECE = [
    path('sheep__fleece-low', cloud(-8, -48, 38, 24, 11, 0.2)),
    path('sheep__fleece', cloud(-10, -53, 34, 19, 10, 0.35)),
    path('sheep__curl', 'M-30-56a6 6 0 0 1 11-2M-12-62a6 6 0 0 1 11-1M-20-43a6 6 0 0 1 11-1M4-49a6 6 0 0 1 10-2'),
    path('sheep__hatch', 'M-4-29l7-7M4-29l9-9M12-31l9-9M20-34l7-7')
  ].join('');

  const SHEEP_HEAD = [
    oval('sheep__ear', 20, -72, 10, 5, 24),
    oval('sheep__ear', 58, -72, 10, 5, -24),
    path('sheep__face', 'M25-76Q39-86 53-76Q55-60 48-50Q39-42 30-50Q23-60 25-76Z'),
    oval('sheep__eye', 33, -66, 4.6, 5.2),
    oval('sheep__eye', 46, -66, 4.6, 5.2),
    oval('sheep__pupil', 34.5, -65, 2.2, 2.6),
    oval('sheep__pupil', 47.5, -65, 2.2, 2.6),
    path('sheep__mouth', 'M36.5-54.5L39.5-52L42.5-54.5M39.5-52V-49.5'),
    path('sheep__fleece', cloud(39, -80, 13, 6, 7, 0.2))
  ].join('');

  // A wolf under a fleece: pointed ears, a long muzzle with teeth and a bushy tail stick out.
  const WOLF_TAIL = path('sheep__wolf', 'M-38-46Q-58-50-58-26Q-58-12-48-6Q-50-18-42-24Q-36-30-34-36Z') + path('sheep__wolf-light', 'M-58-24Q-58-12-48-6Q-49-14-46-19Z');
  const WOLF_HEAD = [
    path('sheep__wolf', 'M21-74L22-101L36-84Z'),
    path('sheep__wolf', 'M42-85L55-101L55-74Z'),
    path('sheep__wolf-light', 'M25-80L26-92L32-84Z'),
    path('sheep__wolf-light', 'M46-84L52-92L52-80Z'),
    path('sheep__wolf', 'M21-76Q38-92 55-76L58-64Q60-58 54-52L44-42Q38-38 32-42L24-52Q18-58 20-64Z'),
    path('sheep__wolf-light', 'M30-58Q38-64 46-58L44-44Q38-40 32-44Z'),
    path('sheep__eye', 'M25-67L35-63Q30-58 25-67Z'),
    path('sheep__eye', 'M51-67L41-63Q46-58 51-67Z'),
    oval('sheep__pupil', 38, -57, 4, 2.8),
    path('sheep__mouth', 'M38-54V-49M32-50Q38-46 44-50')
  ].join('');

  // size is the width of the animal. The number on the tag keeps the text size of the drawing, so it stays readable.
  Course.sheep = function sheep(x, y, { size = WIDTH, mark = false, black = false, wolf = false, number = '', facing = 'right' } = {}) {
    const scale = size / WIDTH;
    const side = facing === 'left' ? -1 : 1;
    const names = ['sheep', black && 'sheep--black', wolf && 'sheep--wolf'].filter(Boolean).join(' ');
    const label = String(number);
    const body = [
      oval('sheep__shadow', -4, -3, 48, 11),
      wolf ? WOLF_TAIL : path('sheep__fleece', cloud(-46, -54, 7, 6, 6)),
      leg(-20, -6), leg(16, -6),
      FLEECE,
      leg(-31, 0), leg(5, 0),
      wolf ? WOLF_HEAD : SHEEP_HEAD,
      mark && !label ? path('sheep__tag', 'M58-74.5h3v4.5h3v9l-4.5 3.5-4.5-3.5v-9h3Z') : ''
    ].join('');
    return `<g class="${names}"><g transform="translate(${num(x)} ${num(y)}) scale(${num(scale * side)} ${num(scale)})">${body}</g>${
      label ? tag(x + side * 55 * scale, y - 70 * scale, side, label, mark) : ''}</g>`;
  };

  // Hangs from the ear outwards, so it never covers the face.
  function tag(x, y, side, label, mark) {
    const text = Course.iso.measure(label, { strong: true });
    const width = Math.max(text, Course.iso.measure('0')) + 10;
    const height = Course.iso.lineHeight() + 2;
    return `<g><rect class="sheep__plate${mark ? ' sheep__plate--mark' : ''}" data-plate x="${num(side > 0 ? x : x - width)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="4"/>
      <text class="sheep__number" x="${num(x + side * width / 2)}" y="${num(y + height / 2)}" dy="${Course.iso.TO_BASELINE}">${Course.ui.esc(label)}</text></g>`;
  }

  Course.sheep.ratio = HEIGHT / WIDTH;
})(globalThis.Course = globalThis.Course || {});
