// Blocks on a floor with arrows between them: for a picture that needs nothing but its own arrangement.
// props: {
//   title                                              accessible name
//   blocks: [{ id, at, size, tone, label, text, side, accent, point }]   at, size, tone, label: as in iso.box;
//                                                      text: a caption outside, side: top or bottom, accent: of the caption;
//                                                      point: where the caption leads, if not to the middle
//   links:  [{ from, to, accent, dashed }]             ids of two blocks; or { path: [[x, y], …], accent, dashed }, points on the floor
//   floors: [[id, …], …]                             groups that stand on their own floors; without it there is one floor for all
// }
(function (Course) {
  'use strict';

  const EDGE = 0.4; // the floor around the blocks

  function draw({ title, blocks, links = [], floors = [blocks.map(({ id }) => id)] }, { iso }) {
    const boxes = new Map(blocks.map(({ id, at, size, tone, label }) => [id, iso.box({ at, size, tone, label })]));
    const boxOf = id => {
      if (!boxes.has(id)) throw new Error(`blocks: no block "${id}"`);
      return boxes.get(id);
    };
    const all = [...boxes.values()];
    const floorOf = group => {
      const from = [0, 1].map(i => Math.min(...group.map(({ min }) => min[i])) - EDGE);
      const till = [0, 1].map(i => Math.max(...group.map(({ max }) => max[i])) + EDGE);
      return iso.box({ at: [...from, 0], size: [till[0] - from[0], till[1] - from[1], 0], tone: 'floor' });
    };
    return iso.drawing({
      title,
      desc: blocks.map(({ label }) => label).filter(Boolean).join(', '),
      items: [
        floors.map(ids => floorOf(ids.map(boxOf))),
        links.map(({ from: one, to: other, path, ...look }) => (path
          ? iso.path(path.map(([x, y]) => [x, y, 0]), look)
          : iso.link(boxOf(one), boxOf(other), look))),
        all,
        blocks.map(({ id, text, side, accent, point }) => text && iso.callout({ to: point || boxOf(id), text, side, accent }))
      ]
    });
  }

  Course.scene.register('blocks', (props, kit) => Course.solids.steep(kit.narrow, () => draw(props, kit)));
})(globalThis.Course = globalThis.Course || {});
