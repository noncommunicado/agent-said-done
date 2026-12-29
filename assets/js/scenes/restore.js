// The agent has spoiled a file: a good one is taken from the photo made before and put back into the folder.
// props: {
//   photos: [{ caption, mark }]           from the oldest one; the file is taken from the first photo, on the last one it is spoiled
//   files:  ['.py', …]                    three names; the first file is the spoiled one, it lies crossed out by the folder
//   notes:  { photo, file, spoiled }      captions, all optional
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
        const rope = props.photoRope(iso, [0, 0, 0], { photos: photos.map((photo, i) => ({ ...photo, named: { name: files[0], accent: i === 0 } })), size, under, gap: px(narrow ? 6 : 14), ends: px(narrow ? 6 : 12) });
        const first = rope.photos[0];

        const list = files.map((name, i) => ({ name, accent: i === 0 }));
        const { width, file, height, gap, deep } = props.projectSize(iso, list);
        const [x, y] = [px(narrow ? 10 : 16), px(narrow ? 62 : 78)];
        const folder = props.project(iso, [x, y, 0], { axis: 'y', files: list });
        // From the file on the photo to the same file in the folder.
        const taken = [first.min[0] + size.width * (narrow ? 0.12 : 0.17), first.max[1] + 0.03, first.max[2] - iso.onFace(5 + size.picture[1] * 0.42)];
        const way = iso.hop(taken, [x + gap + file / 2, y + deep / 2, height + px(3)], { rise: px(narrow ? 8 : 14), accent: true });

        const side = px(narrow ? 44 : 62);
        const spoiled = props.page(iso, [x - px(narrow ? 20 : 48), y + deep + px(narrow ? 22 : 34), 0], { axis: 'y', title: files[0], lines: narrow ? 2 : 4, struck: true, size: [side, side * 1.05], thick: px(3) });
        const person = props.person(iso, [x + width + px(narrow ? 20 : 80), y + px(narrow ? 8 : 40), 0], { size: px(narrow ? 84 : 138), pose: 'show', facing: 'left' });

        const E = px(narrow ? 2 : 8);
        const right = Math.max(rope.length, person.max[0]);
        const front = Math.max(spoiled.max[1], y + deep);
        return [
          iso.box({ at: [Math.min(0, spoiled.min[0]) - E, -E, 0], size: [right - Math.min(0, spoiled.min[0]) + 2 * E, front + 2 * E, 0], tone: 'floor' }),
          rope.items, folder, person, spoiled, way,
          notes.photo && iso.callout({ to: [first.min[0] + size.width / 2, 0, rope.top - 0.08], text: notes.photo, side: 'top' }),
          notes.file && iso.callout({ to: [x + gap + file, y + deep, px(16)], text: notes.file, side: 'bottom', accent: true }),
          notes.spoiled && iso.callout({ to: [spoiled.min[0] + side * 0.5, spoiled.max[1], px(3)], text: notes.spoiled, side: 'bottom' })
        ];
      }
    });
  }

  Course.scene.register('restore', draw);
})(globalThis.Course = globalThis.Course || {});
