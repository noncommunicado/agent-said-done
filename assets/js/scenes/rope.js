// Photos of a folder on a rope, in the order of time; a person stands at the last one.
// props: { photos: [{ caption, id, broken }], here: 'Вы здесь' }
(function (Course) {
  'use strict';

  function draw({ photos, here = 'Вы здесь' }, { iso, narrow }) {
    if (photos.length < 2 || photos.length > 4) throw new Error(`rope: ${photos.length} photos, 2 to 4 are possible`);
    const { props } = Course;

    function items() {
      const px = iso.grid;
      const size = props.photoSize(iso, photos, { picture: narrow ? [58, 44] : [84, 58] });
      const rope = props.photoRope(iso, [0, 0, 0], {
        photos: photos.map((photo, i) => ({ ...photo, accent: i === photos.length - 1 })),
        size, gap: px(narrow ? 6 : 18), under: px(narrow ? 14 : 24), ends: px(narrow ? 9 : 24)
      });
      const height = px(150); // of the person; on a narrow stage there is no room for one
      const place = [rope.length + height * 0.22, height * 0.16, 0];
      const last = rope.photos.at(-1);
      const edge = px(narrow ? 4 : 14); // of the ground
      return [
        iso.box({ at: [-edge, -edge, 0], size: narrow ? [rope.length + 2 * edge, px(20) + 2 * edge, 0] : [place[0] + height * 0.2 + edge, height * 0.4 + edge, 0], tone: 'floor' }),
        rope.items, narrow ? null : props.person(iso, place, { pose: 'show', size: height, facing: 'left' }),
        iso.callout({ to: narrow ? [last.min[0] + px(8), last.max[1], last.min[2] + px(4)] : place, text: here, accent: true, side: 'bottom' })
      ];
    }

    return iso.drawing({
      title: `Цепочка снимков: ${photos.map(({ caption }) => caption).join(', ')}`,
      desc: `Снимки висят на верёвке по порядку, вы стоите у последнего: ${photos.map(({ caption, id }) => (id ? `${id} (${caption})` : caption)).join(', ')}`,
      items, art: narrow ? 345 : 455
    });
  }

  Course.scene.register('rope', draw);
})(globalThis.Course = globalThis.Course || {});
