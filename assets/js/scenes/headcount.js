// Nobody has counted: the shepherd asks, a helper with the back to the pen says yes, and one sheep is already gone.
// props: { sheep: 6, question: ['Все', 'на месте?'], answer: ['Да!'], gone: 'Седьмая ушла' }   sheep: how many are in the pen, up to 6
(function (Course) {
  'use strict';

  // x, y and where the head looks: the left corner stays free for the people in front of it.
  const PLACES = [[2.7, 0.9, 'left'], [0.9, 2.7, 'right'], [4.2, 1.4, 'right'], [2.8, 2.8, 'left'], [4.4, 3.2, 'right'], [3.3, 4.4, 'right']];

  function draw({ sheep, question, answer, gone }, { iso, narrow }) {
    const { props, pasture } = Course;
    const { PEN } = pasture;
    if (!(sheep > 0 && sheep <= PLACES.length)) throw new Error(`headcount: ${sheep} sheep in the pen, 1 to ${PLACES.length} are possible`);
    const size = narrow ? 2.1 : 1.9;
    const tall = narrow ? 3.7 : 3.3;
    // Right and down from the far corner of the pen, in steps as the reader sees them.
    const at = (right, down, up = 0) => [down + right / 1.732, down - right / 1.732, up];
    const asks = narrow ? [-3.7, 9.2] : [-3.95, 5.8];
    const answers = narrow ? [-0.6, 9.6] : [-1.95, 6.5];
    const away = at(...(narrow ? [4, 5.7] : [4.5, 5.2]));

    return iso.drawing({
      title: 'Пастух спрашивает, а овец никто не посчитал',
      desc: `Пастух: «${question.join(' ')}» Помощник спиной к загону: «${answer.join(' ')}» Овец в загоне: ${sheep}, калитка открыта, ещё одна овца уходит`,
      items: () => [
        iso.box({ at: [0, 0, 0], size: [PEN, PEN, 0], tone: 'floor' }),
        pasture.fence(iso, 'open'),
        PLACES.slice(0, sheep).map(([x, y, facing]) => iso.sheep([x, y, 0], { facing, size })),
        iso.sheep(away, { facing: 'right', size }),
        iso.sprite(at(...asks), { width: tall / pasture.ratio, height: tall, draw: pasture.shepherd }),
        props.person(iso, at(...answers), { size: tall * 0.94, colleague: true, pass: false, facing: 'left' }),
        props.bubble(iso, at(...asks, tall * 0.96), { lines: question, shift: narrow ? 12 : 0 }),
        props.bubble(iso, at(...answers, tall * 0.94), { lines: answer, shift: narrow ? 16 : -12 }),
        iso.callout({ to: away, text: gone, side: 'bottom', accent: true })
      ],
      art: narrow ? 400 : 500
    });
  }

  Course.scene.register('headcount', draw);
})(globalThis.Course = globalThis.Course || {});
