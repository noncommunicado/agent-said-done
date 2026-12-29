// Photos of a folder on a rope, in the order of time; a person stands at the last one.
// props: { photos: [{ caption, id, broken }], notes: { id, caption, here } }   notes: what the number of the first photo and the words
//                                                                 on the last one are, and where you are now; all optional
(function (Course) {
  'use strict';

  function draw({ photos, notes = {} }, { iso, narrow }) {
    if (photos.length < 2 || photos.length > 4) throw new Error(`rope: ${photos.length} photos, 2 to 4 are possible`);
    const { props } = Course;

    function items() {
      const px = iso.grid;
      const size = props.photoSize(iso, photos, { picture: narrow ? [58, 44] : [82, 56] });
      const rope = props.photoRope(iso, [0, 0, 0], {
        photos: photos.map((photo, i) => ({ ...photo, accent: i === photos.length - 1 })),
        size, gap: px(narrow ? 4 : 14), under: px(narrow ? 14 : 24), ends: px(narrow ? 6 : 14)
      });
      const height = px(144); // of the person; on a narrow stage there is no room for one
      const place = [rope.length + px(72), px(8), 0]; // the hand does not reach over the post
      const last = { caption: photos.at(-1).caption, x: (rope.photos.at(-1).min[0] + rope.photos.at(-1).max[0]) / 2 };
      const edge = px(narrow ? 2 : 6); // of the ground
      // A place on the front of a photo: how far from its left side and from its lower edge, in units of the face.
      const on = (photo, right, up) => [photo.min[0] + iso.onFace(right), photo.max[1], photo.min[2] + iso.onFace(up)];
      const note = (name, to, { side = 'bottom', accent = false } = {}) => notes[name] && iso.callout({ to, text: notes[name], side, accent });
      const lines = iso.wrap(last.caption, size.max).length;
      return [
        iso.box({ at: [-edge, -edge, 0], size: narrow ? [rope.length + 2 * edge, px(20) + 2 * edge, 0] : [place[0] + px(34) + edge, px(36) + edge, 0], tone: 'floor' }),
        rope.items, narrow ? null : props.person(iso, place, { pose: 'show', size: height, facing: 'left' }),
        note('id', on(rope.photos[0], size.max / 2 + 5, 2)),
        // Under the words of the last photo, to the left of its number.
        note('caption', on(rope.photos.at(-1), 12, 5 + (size.rows - lines + 1) * size.row - 4)),
        note('here', narrow ? [last.x, 0, rope.top - 0.08] : place, { side: narrow ? 'top' : 'bottom', accent: true })
      ];
    }

    return iso.drawing({
      title: `Цепочка снимков: ${photos.map(({ caption }) => caption).join(', ')}`,
      desc: `Снимки висят на верёвке по порядку, вы стоите у последнего: ${photos.map(({ caption, id }) => (id ? `${id} (${caption})` : caption)).join(', ')}`,
      items, art: narrow ? 345 : 470
    });
  }

  Course.scene.register('rope', draw);
})(globalThis.Course = globalThis.Course || {});
