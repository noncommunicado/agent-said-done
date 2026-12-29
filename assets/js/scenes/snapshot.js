// Git takes a photo of the whole folder: the folder, you behind a camera, the photo with the same files.
// props: { files: ['.py', …], now, photo }   now: the caption of the folder, photo: the caption of the photo
(function (Course) {
  'use strict';

  // Units of the drawing: from the folder to the camera, from the camera to the photo, the width of the camera, its legs,
  // the photo and its margin, your height, from the camera to you.
  const WIDE = { camera: 160, photo: 172, size: 116, legs: 52, tall: 108, foot: 20, person: 176, beside: 58 };
  const NARROW = { camera: 74, photo: 88, size: 62, legs: 27, tall: 62, foot: 11, person: 94, beside: 30 };

  function draw({ files, now, photo }, { iso, narrow }) {
    if (files.length !== 3) throw new Error(`snapshot: ${files.length} files, 3 are needed`);
    const { props } = Course;
    const SIZE = narrow ? NARROW : WIDE;
    return iso.drawing({
      title: 'Вы фотографируете папку проекта, на снимке те же файлы',
      desc: `В папке и на снимке: ${files.join(', ')}`,
      art: narrow ? 330 : 0,
      items() {
        const px = iso.grid;
        const list = files.map(name => ({ name }));
        const folder = props.project(iso, [0, 0, 0], { files: list });
        const width = props.projectSize(iso, list).width;
        const size = px(SIZE.size) / 1.24;
        const x = px(SIZE.camera);
        const lane = width - px(SIZE.size); // the camera stands a bit to the left, and there is room for you
        const camera = props.cameraBack(iso, [x, lane, 0], { size, height: px(SIZE.legs) });
        const person = props.person(iso, [x + px(SIZE.size) * 0.15, lane - px(SIZE.beside), 0], { size: px(SIZE.person), pose: 'show', facing: 'left' });
        const print = props.print(iso, [x + px(SIZE.photo), 0, 0], { files: list, tall: SIZE.tall, foot: SIZE.foot });
        const E = px(narrow ? 2 : 22);
        return [
          iso.box({ at: [-E, -E, 0], size: [print.max[0] + 2 * E, width + 2 * E, 0], tone: 'floor' }),
          folder, camera, person, print,
          iso.callout({ to: [iso.grid(narrow ? 8 : 13), width / 2, folder.max[2]], text: now, side: 'top' }),
          iso.callout({ to: [print.max[0], width / 2, px(6)], text: photo, side: 'bottom', accent: true })
        ];
      }
    });
  }

  Course.scene.register('snapshot', draw);
})(globalThis.Course = globalThis.Course || {});
