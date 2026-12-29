// The agent has spoiled a file: a good one is taken from the photo made before and put back into the folder.
// props: {
//   photos: [{ caption, mark, broken }]   from the oldest one; the file is taken from the first photo
//   files:  ['.py', …]                    three names; the first file is the spoiled one, it lies crossed out by the folder
//   notes:  { photo, file }               captions, both optional
// }
(function (Course) {
  'use strict';

  function draw({ photos, files, notes = {} }, { iso, narrow }) {
    if (photos.length < 2 || photos.length > 3) throw new Error(`restore: ${photos.length} photos, 2 to 3 are possible`);
    if (files.length !== 3) throw new Error(`restore: ${files.length} files, 3 are needed`);
    const { props } = Course;
    return iso.drawing({
      title: 'Файл из прежнего снимка возвращают в папку',
      desc: `Снимки: ${photos.map(({ caption }) => caption).join(', ')}. Испорченный файл ${files[0]} вынут из папки, на его место положен файл из снимка`,
      art: narrow ? 330 : 430,
      items() {
        const px = iso.grid;
        const size = props.photoSize(iso, photos, { picture: narrow ? [50, 38] : [84, 46] });
        const under = px(narrow ? 14 : 26);
        const rope = props.photoRope(iso, [0, 0, 0], { photos, size, under, gap: px(narrow ? 6 : 14), ends: px(narrow ? 6 : 12) });
        const first = rope.photos[0];

        const list = files.map((name, i) => ({ name, accent: i === 0 }));
        const { width, file, height, gap, deep } = props.projectSize(iso, list);
        const [x, y] = [px(narrow ? 10 : 16), px(narrow ? 62 : 78)];
        const folder = props.project(iso, [x, y, 0], { axis: 'y', files: list });
        const way = iso.hop([first.min[0] + size.width * 0.3, first.max[1] + 0.05, under], [x + gap + file / 2, y + deep / 2, height + px(3)], { rise: px(narrow ? 4 : 8), accent: true });

        const paper = props.cardSize(iso, [{ text: files[0] }]);
        const spoiled = props.card(iso, [x - px(narrow ? 12 : 40), y + px(narrow ? 14 : 24), 0], { axis: 'z', text: files[0], state: 'struck', mark: '', size: { ...paper, width: file * 0.9, height: file * 0.9 } });
        const person = props.person(iso, [x + width + px(narrow ? 20 : 80), y + px(narrow ? 8 : 40), 0], { size: px(narrow ? 84 : 138), pose: 'show', facing: 'left' });

        const E = px(narrow ? 2 : 8);
        const right = Math.max(rope.length, person.max[0]);
        const front = Math.max(spoiled.max[1], y + deep);
        return [
          iso.box({ at: [Math.min(0, spoiled.min[0]) - E, -E, 0], size: [right - Math.min(0, spoiled.min[0]) + 2 * E, front + 2 * E, 0], tone: 'floor' }),
          rope.items, folder, person, spoiled, way,
          notes.photo && iso.callout({ to: [first.min[0] + size.width / 2, 0, rope.top - 0.08], text: notes.photo, side: 'top' }),
          notes.file && iso.callout({ to: [x + gap + file, y + deep, px(16)], text: notes.file, side: 'bottom', accent: true })
        ];
      }
    });
  }

  Course.scene.register('restore', draw);
})(globalThis.Course = globalThis.Course || {});
