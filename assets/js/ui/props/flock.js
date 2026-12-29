// The shepherd and the fold of his sheep. The sheep are in ui/sheep.js.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;

  // ---------- The shepherd: the same lines and fills as the sheep, a box 80 by 150 ----------

  const SHEPHERD = { width: 80, height: 150 };

  function shepherd(x, y, width, worried) {
    const scale = width / SHEPHERD.width;
    const path = (name, d) => `<path class="${name}" d="${d}"/>`;
    const body = [
      '<ellipse class="shepherd__shadow" cx="0" cy="-2" rx="34" ry="8"/>',
      path('shepherd__staff', 'M31-2V-112Q31-128 20-128Q10-128 10-118'),
      path('shepherd__boot', 'M-17-14H-3V-1H-22Q-22-8-17-9Z'),
      path('shepherd__boot', 'M3-14H17V-9Q22-8 22-1H3Z'),
      path('shepherd__coat', 'M-13-92Q-25-86-28-12Q0-4 28-12Q25-86 13-92Z'),
      path('shepherd__hatch', 'M10-14L25-34M2-13L24-44M17-15L26-26'),
      path('shepherd__line', 'M0-88V-10'),
      path('shepherd__sleeve', 'M12-86Q24-82 34-62L26-55Q17-66 9-70Z'),
      '<circle class="shepherd__skin" cx="31" cy="-58" r="6"/>',
      path('shepherd__skin', 'M-13-116H13V-104Q13-90 0-90Q-13-90-13-104Z'),
      '<circle class="shepherd__pupil" cx="-1" cy="-106" r="1.8"/><circle class="shepherd__pupil" cx="8" cy="-106" r="1.8"/>',
      path('shepherd__line', worried ? 'M0-97Q4-100.5 8-97M-5-112L1-110.5M7-110.5L12-112' : 'M0-99Q4-95 8-99'),
      path('shepherd__scarf', 'M-15-93Q0-84 15-93L13-85Q0-77-13-85Z'),
      path('shepherd__hat', 'M-12-117Q-13-134 0-134Q13-134 12-117Z'),
      '<ellipse class="shepherd__hat" cx="0" cy="-116" rx="25" ry="5.5"/>'
    ].join('');
    return `<g class="shepherd" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})">${body}</g>`;
  }

  // at: the point between the feet. size: his height; worried: he frowns.
  props.shepherd = (iso, at, { size = 3.4, worried = false } = {}) => iso.sprite(at, {
    width: size * SHEPHERD.width / SHEPHERD.height, height: size, draw: (x, y, width) => shepherd(x, y, width, worried)
  });

  // ---------- A fold with a gate in its right side ----------

  // size: of the square; door: from where to where along y; open: the gate is turned out on its post at the back.
  props.fold = function fold(iso, { size = 5, door = [1.6, 3.2], open = false } = {}) {
    const [near, far] = door;
    const POST = iso.least(0.15, 5);
    const RAIL = iso.least(0.1, 3.4);
    const post = (x, y) => iso.prism({ at: [x - POST / 2, y - POST / 2, 0], size: [POST, POST, 1], radius: 0.03, hatch: false });
    const bar = (from, till, z, thick, tone) => iso.prism({
      at: [Math.min(from[0], till[0]) - thick / 4, Math.min(from[1], till[1]) - thick / 4, z],
      size: [Math.abs(till[0] - from[0]) + thick / 2, Math.abs(till[1] - from[1]) + thick / 2, thick], tone, hatch: false
    });
    const side = points => points.flatMap((point, i) => [post(...point), i ? [0.3, 0.68].map(z => bar(points[i - 1], point, z, RAIL, 'paper')) : []]);

    // The gate is higher than the fence, hangs on dark posts and has a slanting plank, so it does not look like one more part of it.
    const wide = far - near;
    const till = open ? [size + wide, near] : [size, far];
    const place = share => [size + (till[0] - size) * share, near + (till[1] - near) * share];
    const pillar = (x, y) => iso.prism({ at: [x - POST * 0.8, y - POST * 0.8, 0], size: [POST * 1.6, POST * 1.6, 1.45], radius: 0.04, tone: 'dark', hatch: false });
    const stile = share => {
      const [x, y] = place(share);
      return iso.prism({ at: [x - RAIL / 2, y - RAIL / 2, 0.14], size: [RAIL, RAIL, 1.06], hatch: false });
    };
    const slant = [[0.12, 0.96], [0.88, 0.26], [0.88, 0.4], [0.12, 1.1]].map(([share, z]) => [...place(share), z]);
    const leaf = iso.group(
      [0.2, 0.62, 1.04].map(z => bar(place(0.08), place(0.92), z, RAIL * 1.2, 'paper')),
      [0.1, 0.9].map(stile), iso.sheet(slant, 'iso__plank')
    );
    const M = size / 2;
    return [
      side([[0, 0], [M, 0], [size, 0]]), side([[0, 0], [0, M], [0, size], [M, size], [size, size]]).slice(1),
      [[0, near], [far, size]].map(([from, end]) => [0.3, 0.68].map(z => bar([size, from], [size, end], z, RAIL, 'paper'))),
      pillar(size, near), pillar(size, far), leaf
    ];
  };
})(globalThis.Course = globalThis.Course || {});
