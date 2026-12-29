// Photos of a folder on two ropes: the main branch and another one that is tied to it.
// props: {
//   title
//   main:   [{ caption, accent, mark, wide }]   photos of the main branch; wide: only where there is room
//   branch: { after, photos: [{ caption, accent, mark, wide }] }   after: the number of the photo in main (from 1) behind which the branch is tied
//   worker: true                                the agent stands at the branch
//   review: true                                a colleague looks at the last photo of the branch, an arrow leads it to the last one of main
//   notes:  { main, branch, review }            captions, all optional
// }
(function (Course) {
  'use strict';

  function check({ main, branch }) {
    if (main.length < 2 || main.length > 4) throw new Error(`branches: ${main.length} photos in main, 2 to 4 are possible`);
    if (!branch.photos.length || branch.photos.length > 2) throw new Error(`branches: ${branch.photos.length} photos in the branch, 1 to 2 are possible`);
    if (!(Number.isInteger(branch.after) && branch.after >= 1 && branch.after <= main.length)) throw new Error(`branches: the branch starts after photo ${branch.after}, 1 to ${main.length} are possible`);
  }

  function draw(props, { iso, narrow }) {
    check(props);
    const { title, branch, worker = false, review = false, notes = {} } = props;
    const { photoSize, photoRope, robot, person } = Course.props;
    const seen = list => list.filter(({ wide }) => !(narrow && wide));
    const [main, side] = [seen(props.main), seen(branch.photos)];
    const after = seen(props.main.slice(0, branch.after)).length;

    return iso.drawing({
      title,
      desc: `Основная ветка: ${props.main.map(({ caption }) => caption).join(', ')}. Другая ветка: ${branch.photos.map(({ caption }) => caption).join(', ')}`,
      art: narrow ? 330 : 0,
      items() {
        const px = iso.grid;
        // On a narrow stage there is no room for words on the photos: their signs and the captions of the ropes say the same.
        const shown = list => (narrow ? list.map(({ caption, ...photo }) => photo) : list);
        const size = photoSize(iso, shown([...main, ...side]), { picture: narrow ? (review ? [42, 38] : [54, 44]) : [84, review ? 54 : 58] });
        const under = px(narrow ? 16 : 26);
        const gap = px(narrow ? 6 : 12);
        const ends = px(narrow ? 7 : 12);
        const far = size.height + under + px(review ? (narrow ? 34 : 50) : 20); // between the ropes: the photos of the near one do not hide the far one
        const front = photoRope(iso, [0, 0, 0], { photos: shown(main), size, gap, under, ends });
        const knot = [ends + after * size.width + (after - 0.5) * gap, 0.03, front.top - 0.06];
        const start = knot[0] + px(narrow ? 8 : 12);
        const back = photoRope(iso, [start, -far, 0], { photos: shown(side), size, gap, under, ends });
        const tie = iso.cable([knot, [start, -far + 0.03, back.top]], { sag: px(10), tone: 'accent' });
        const middle = photo => photo.min[0] + size.width / 2;
        const last = front.photos.at(-1);

        const agent = worker && robot(iso, [front.length + px(narrow ? 26 : 40), -far * 0.32, 0], { size: px(narrow ? 78 : 116), state: 'work' });
        const stand = [start + back.length + px(narrow ? 16 : 48), -far + px(narrow ? 8 : 12), 0];
        const reviewer = review && person(iso, stand, { size: px(narrow ? 100 : 158), colleague: true, holds: 'lens', facing: 'left' });
        const way = review && iso.hop([middle(back.photos.at(-1)), -far + 0.1, under - px(narrow ? 5 : 8)], [middle(last), 0.05, front.top + px(narrow ? 5 : 8)], { rise: 0, accent: true });

        const E = px(narrow ? 3 : 8);
        const right = Math.max(front.length + (worker ? px(narrow ? 36 : 66) : 0), start + back.length + (review ? px(narrow ? 28 : 78) : 0));
        return [
          iso.box({ at: [-E, -far - E, 0], size: [right + 2 * E, far + 2 * E, 0], tone: 'floor' }),
          front.items, back.items, tie, agent, reviewer, way,
          notes.main && iso.callout({ to: [middle(front.photos[narrow ? 0 : 1]), 0.1, under - px(3)], text: notes.main, side: 'bottom' }),
          notes.branch && iso.callout({ to: [middle(back.photos[0]), -far, back.top - 0.1], text: notes.branch, side: 'top', accent: true }),
          notes.review && iso.callout({ to: [stand[0], stand[1], px(10)], text: notes.review, side: 'bottom' })
        ];
      }
    });
  }

  Course.scene.register('branches', draw);
})(globalThis.Course = globalThis.Course || {});
