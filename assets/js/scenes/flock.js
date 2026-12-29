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
  const FACING = ['left', 'right', 'left', 'left', 'left', 'left', 'left']; // the heads are away from the posts of the gate

  function draw({ sheep, shepherd: hasShepherd = false, gate = 'closed', captions = {}, accent = '' }, { iso, narrow }) {
    const { props } = Course;
    const size = narrow ? 2.1 : 1.85;
    const inside = sheep.filter(item => !item.out).slice(0, PLACES.length);
    const outside = sheep.find(item => item.out);
    const flock = inside.map((item, i) => iso.sheep([...PLACES[i], 0], { facing: FACING[i], ...item, size }));
    const stray = outside && iso.sheep([...OUTSIDE, 0], { facing: 'right', ...outside, size });
    const person = hasShepherd && props.shepherd(iso, [1, 6.3, 0], { size: size * 1.78 });
    const marked = inside.findIndex(item => item.mark);
    const label = (name, to, side) => captions[name] && iso.callout({ to, text: captions[name], side, accent: accent === name });

    return iso.drawing({
      title: hasShepherd ? 'Пастух у загона с овцами' : 'Загон с овцами',
      desc: [`Овец в загоне: ${inside.length}`, outside ? 'одна овца снаружи' : '', gate === 'open' ? 'ворота открыты' : 'ворота закрыты'].filter(Boolean).join(', '),
      items: () => [
        iso.box({ at: [0, 0, 0], size: [PEN, PEN, 0], tone: 'floor' }),
        props.fold(iso, { size: PEN, door: DOOR, open: gate === 'open' }), flock, stray, person,
        label('flock', [0, 0, 0.95], 'top'),
        marked >= 0 && label('mark', [...PLACES[marked], size * 0.75], 'top'),
        hasShepherd && label('shepherd', [1, 6.3, 0], 'bottom'),
        outside && label('out', [...OUTSIDE, 0], 'bottom')
      ]
    });
  }

  Course.scene.register('flock', draw);
})(globalThis.Course = globalThis.Course || {});
