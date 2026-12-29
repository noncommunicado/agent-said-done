// A pen, a flock and a shepherd.
// props: {
//   sheep:    [{ mark, black, wolf, out }]           up to 7 inside the pen and one outside (out: true)
//   shepherd: true | false
//   gate:     'open' | 'closed'
//   captions: { shepherd, flock, out, mark }          labels; flock points at the pen, mark at the first sheep with a mark
//   accent:   the caption to stress
// }
(function (Course) {
  'use strict';

  const PEN = 5;
  const DOOR = [1.5, 3.1]; // the opening in the right side of the pen
  // Rows on the screen: two, three and two sheep.
  const PLACES = [[2.7, 0.9], [0.9, 2.7], [4.2, 1.4], [2.8, 2.8], [1.4, 4.2], [4.4, 3.2], [3.2, 4.4]];
  const OUTSIDE = [6.9, 1.9];
  const FACING = ['left', 'right', 'right', 'left', 'left', 'right', 'left'];

  // ---------- The shepherd: the same lines and fills as the sheep, a box 80 by 150 ----------

  const SHEPHERD = { width: 80, height: 150 };

  function shepherd(x, y, width, { worried = false } = {}) {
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

  // ---------- The fence ----------

  function fence(iso, gate) {
    const post = (x, y) => iso.box({ at: [x - 0.07, y - 0.07, 0], size: [0.14, 0.14, 0.95], hatch: false });
    const rails = (from, to) => [0.3, 0.65].map(z => iso.box({
      at: [Math.min(from[0], to[0]) - 0.03, Math.min(from[1], to[1]) - 0.03, z],
      size: [Math.abs(to[0] - from[0]) + 0.06, Math.abs(to[1] - from[1]) + 0.06, 0.1], hatch: false
    }));
    const side = points => points.flatMap((point, i) => [post(...point), i ? rails(points[i - 1], point) : []]);
    const [near, far] = DOOR;
    return [
      side([[0, 0], [PEN / 2, 0], [PEN, 0], [PEN, near]]),
      side([[0, PEN / 2], [0, PEN], [PEN / 2, PEN], [PEN, PEN], [PEN, far]]),
      rails([0, 0], [0, PEN / 2]),
      gate === 'open' ? [post(PEN + far - near, far), rails([PEN, far], [PEN + far - near, far])] : rails([PEN, near], [PEN, far])
    ];
  }

  function draw({ sheep, shepherd: hasShepherd = false, gate = 'closed', captions = {}, accent = '' }, { iso, narrow }) {
    const size = narrow ? 2.1 : 1.85;
    const inside = sheep.filter(item => !item.out).slice(0, PLACES.length);
    const outside = sheep.find(item => item.out);
    const flock = inside.map((item, i) => iso.sheep([...PLACES[i], 0], { facing: FACING[i], ...item, size }));
    const stray = outside && iso.sheep([...OUTSIDE, 0], { facing: 'right', ...outside, size });
    const person = hasShepherd && iso.sprite([1, 6.3, 0], { width: size * 0.95, height: size * 0.95 * SHEPHERD.height / SHEPHERD.width, draw: shepherd });
    const marked = inside.findIndex(item => item.mark);
    const label = (name, to, side) => captions[name] && iso.callout({ to, text: captions[name], side, accent: accent === name });

    return iso.drawing({
      title: hasShepherd ? 'Пастух у загона с овцами' : 'Загон с овцами',
      desc: [`Овец в загоне: ${inside.length}`, outside ? 'одна овца снаружи' : '', gate === 'open' ? 'ворота открыты' : 'ворота закрыты'].filter(Boolean).join(', '),
      items: [
        iso.box({ at: [0, 0, 0], size: [PEN, PEN, 0], tone: 'floor' }),
        fence(iso, gate), flock, stray, person,
        label('flock', [0, 0, 0.95], 'top'),
        marked >= 0 && label('mark', [...PLACES[marked], size * 0.75], 'top'),
        hasShepherd && label('shepherd', [1, 6.3, 0], 'bottom'),
        outside && label('out', [...OUTSIDE, 0], 'bottom')
      ]
    });
  }

  Course.pasture = { shepherd, fence, ratio: SHEPHERD.height / SHEPHERD.width, PEN }; // for other scenes with the same flock

  Course.shepherd = shepherd; // for other scenes with him
  Course.scene.register('flock', draw);
})(globalThis.Course = globalThis.Course || {});
