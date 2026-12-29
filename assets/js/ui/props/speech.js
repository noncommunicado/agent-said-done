// What somebody says or has in mind, and a name plate. They are as large as their words and lie over everything else.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;
  const { FRONT, project, pen: penAt } = Course.solids;

  // A flat picture in units of the drawing over a point of the grid. box: left, top, right and bottom from that point.
  function overlay(iso, at, [left, top, right, bottom], picture) {
    return {
      min: FRONT, max: FRONT,
      flat() {
        const [x, y] = project(at);
        return [[x + iso.grid(left), y + iso.grid(top)], [x + iso.grid(right), y + iso.grid(bottom)]];
      },
      draw(to) {
        const [x, y] = to(at);
        return `<g class="ink">${picture(penAt({ x, y, baseline: iso.TO_BASELINE }), x, y)}</g>`;
      }
    };
  }

  // Lines around the middle (x, y). Every line has its own invisible plate: the audits check that it stays inside and in the middle.
  const words = (iso, pen, lines, x, y, width) => lines.map((text, i) => {
    const row = iso.lineHeight();
    const middle = y + (i - (lines.length - 1) / 2) * row;
    return `<g>${pen.plate('none bare', x - width / 2, middle - row / 2, width, row)}${pen.text(text, x, middle, { strong: true })}</g>`;
  }).join('');
  const widest = (iso, lines) => Math.max(...lines.map(text => iso.measure(text, { strong: true })));

  // ---------- What somebody says ----------

  // at: the head of the speaker, the tail points there. shift: how far the bubble is moved to the side, in units.
  props.bubble = function bubble(iso, at, { lines, shift = 0, tail = 14, accent = false } = {}) {
    const width = widest(iso, lines) + 26;
    const height = lines.length * iso.lineHeight() + 14;
    const left = shift - width / 2;
    const foot = Math.min(Math.max(0, left + 20), left + width - 20); // where the tail leaves the bubble
    const tone = accent ? 'accent' : 'paper';
    return overlay(iso, at, [Math.min(left, 0), -tail - height, Math.max(left + width, 0), 0], pen => [
      pen.rect(tone, left, -tail - height, width, height, 12),
      pen.path(tone, `M${foot - 8} ${-tail - 1}L0 0L${foot + 8} ${-tail - 1}`),
      words(iso, pen, lines, left + width / 2, -tail - height / 2, width - 12)
    ].join(''));
  };

  // ---------- What somebody has in mind ----------

  // at: the head. In the cloud there are words (lines) or a picture (draw).
  // lines: shift: how far the middle of the cloud is from the head to the side, lift: how high it hangs, both in units.
  // draw(pen, x, y, scale): the picture around (x, y), the middle of the cloud. pen works in units of a design 120 by 84 around
  // that middle; x, y and scale (units of the drawing in one of the design) are for pictures that do not use the pen.
  // size: the width of such a cloud in steps of the grid; side: 'right' or 'left' of the head; rise: how much higher it hangs.
  // mark: ok, bad: a sign at its corner.
  const [WIDE, TALL] = [120, 84];
  const CURL = 9; // units: how far the curls reach out
  const cloudSize = (iso, lines) => {
    const inner = [widest(iso, lines) + (iso.narrow ? 6 : 14), lines.length * iso.lineHeight() + 6];
    return { inner, rx: inner[0] / 2 + 12, ry: inner[1] / 2 + 10 };
  };
  // Half of the width of a cloud with words, in units: to keep it inside of a narrow picture.
  props.cloudHalf = (iso, lines) => cloudSize(iso, lines).rx + CURL;

  props.cloud = function cloud(iso, at, { lines = null, draw = null, shift = 34, lift = 30, size = 3, side = 'right', rise = 0, mark = '' } = {}) {
    if (!lines === !draw) throw new Error('cloud: words or a picture, one of them');
    const unit = 1 / iso.grid(1);
    const scale = size * unit / WIDE;
    const { inner, rx, ry } = lines ? cloudSize(iso, lines) : { inner: null, rx: WIDE * scale / 2 - CURL, ry: TALL * scale / 2 - CURL };
    const [cx, high] = lines ? [shift, lift] : [(side === 'left' ? -1 : 1) * WIDE * scale / 2, 6 * scale + rise * unit];
    const cy = -high - ry - 6;
    // Curls around a rounded outline: each one is a curve that bulges out.
    const count = Math.max(8, 2 * Math.round((rx + ry) / 17));
    const bulge = Math.min(1.3, 1 + 24 / (rx + ry)); // the curls of a large cloud reach out as far as those of a small one
    const point = (i, out = 1) => {
      const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const round = (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (-1 / 2.6); // between an ellipse and a rectangle
      return `${(cx + rx * c * round * out).toFixed(1)} ${(cy + ry * s * round * out).toFixed(1)}`;
    };
    const outline = `M${point(0)}${Array.from({ length: count }, (_, i) => `Q${point(i + 0.5, bulge)} ${point(i + 1)}`).join('')}Z`;
    // Bubbles from the head to the near end of the cloud, larger and larger.
    const foot = [Math.abs(cx) < rx * 0.7 ? cx * 0.4 : cx - Math.sign(cx) * rx * 0.7, -high - 2];
    const chain = Math.max(2, Math.min(6, Math.round(Math.hypot(...foot) / 15)));
    const bubbles = pen => Array.from({ length: chain }, (_, i) => pen.oval('paper', foot[0] * (i + 0.35) / chain, -5 + (foot[1] + 5) * (i + 0.35) / chain, 3 + 3 * i / chain)).join('');
    const [aside, back] = Course.solids.ground(iso.grid(cx), 0);
    const tip = [at[0] + aside, at[1] + back, at[2] - iso.grid(cy - ry)]; // the top of the cloud, for a caption
    const picture = overlay(iso, at, [Math.min(0, cx - rx - CURL), cy - ry - CURL, Math.max(0, cx + rx + CURL), 0], (pen, x, y) => [
      bubbles(pen), pen.path('paper', outline),
      lines ? words(iso, pen, lines, cx, cy, inner[0]) : draw(penAt({ x: x + cx, y: y + cy, scale, baseline: iso.TO_BASELINE }), x + cx, y + cy, scale),
      mark ? props.signs[mark](pen, cx + rx - 2, cy - ry + 2, 10) : ''
    ].join(''));
    return { ...picture, tip };
  };

  // ---------- A name plate in front of what stands at a point: for a phone, where a slanting name does not fit ----------

  props.nameplate = function nameplate(iso, at, { text, accent = false } = {}) {
    const width = iso.measure(text, { strong: true }) + 14;
    const height = iso.lineHeight() + 5;
    return overlay(iso, at, [-width / 2, 0, width / 2, height], pen => pen.plate(accent ? 'accent' : 'paper', -width / 2, 0, width, height, 5) + pen.text(text, 0, height / 2, { strong: true }));
  };
})(globalThis.Course = globalThis.Course || {});
