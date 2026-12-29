// Snapshots of a folder on a line, in the order of time. A side track is a branch.
// props: {
//   snapshots: [{ id, text, accent, dim }]   id: up to 4 characters on the block; text: a caption, optional;
//                                            accent: what the step is about; dim: a snapshot that does not work
//   branch: { from, snapshots, text, merge } from: number of the snapshot (from 1) where the side track begins; text: its caption;
//                                            merge: caption of the check on the way back into the main line
//   back                                     number of the snapshot (from 1) that the last one goes back to
//   backText                                 caption of the way back
// }
(function (Course) {
  'use strict';

  // SIDE: of a snapshot; STEP: from one snapshot to the next; LANE: from the main line to the side track; TALL: height of the files in a snapshot; ARCH: of the arch;
  // UNDER_ARCH: a side track with an arch stands this much farther, or the arch covers the main line.
  // On a narrow stage snapshots are larger, lower and stand closer, so their labels and the arrows still fit.
  const WIDE = { SIDE: 1.1, STEP: 2.4, LANE: 2.4, TALL: 0.42, ARCH: 0.7, UNDER_ARCH: 0.9 };
  const NARROW = { SIDE: 1.5, STEP: 2.4, LANE: 2.2, TALL: 0.16, ARCH: 0.7, UNDER_ARCH: 0.4 };

  function check({ snapshots, branch, back }) {
    const { length } = snapshots;
    if (length < 2 || length > 4) throw new Error(`timeline: ${length} snapshots, 2 to 4 are possible`);
    const last = branch && branch.merge ? length - 1 : length;
    if (branch && !(Number.isInteger(branch.from) && branch.from >= 1 && branch.from <= last)) throw new Error(`timeline: the branch starts from ${branch.from}, 1 to ${last} are possible`);
    if (back !== undefined && !(Number.isInteger(back) && back >= 1 && back < length)) throw new Error(`timeline: back is ${back}, 1 to ${length - 1} are possible`);
  }

  function draw(props, { iso, narrow }) {
    check(props);
    const { SIDE, STEP, TALL, ARCH, ...size } = narrow ? NARROW : WIDE;
    const LANE = size.LANE + (props.branch?.merge ? size.UNDER_ARCH : 0);
    const MIDDLE = SIDE / 2;
    const EDGE = narrow ? 0.1 : 0.4; // of the floor around the snapshots
    const { snapshots, branch = null, back, backText = '' } = props;

    // A snapshot: a dark folder with its contents on it.
    function snapshot({ id, text = '', accent = false, dim = false }, column, lane, side) {
      const at = [column * STEP, lane, 0];
      const folder = iso.box({ at, size: [SIDE, SIDE, 0.16], tone: 'dark' });
      const files = iso.box({ at: [at[0] + 0.05, lane + 0.05, 0.16], size: [SIDE - 0.1, SIDE - 0.1, TALL], tone: accent ? 'accent' : dim ? 'dark' : 'paper', label: id });
      return { folder, files, items: [folder, files, text && iso.callout({ to: files, text, accent, side })] };
    }
    const track = (list, first, lane, side) => list.map((item, i) => snapshot(item, first + i, lane, side));
    // Snapshots are low, so an arrow is seen almost to the edge of the next one.
    const hidden = 0.16 + TALL;
    const joints = (list, first, lane) => list.slice(1).map((item, i) => (narrow
      ? iso.path([[(first + i) * STEP + SIDE + 0.05, lane + MIDDLE, 0], [(first + i + 1) * STEP - hidden, lane + MIDDLE, 0]])
      : iso.link(list[i].folder, item.folder)));

    const main = track(snapshots, 0, 0, 'top');
    const middleOf = index => index * STEP + MIDDLE;
    const items = [main.map(item => item.items), joints(main, 0, 0)];
    let depth = SIDE;
    let columns = snapshots.length;

    if (branch) {
      // The side track starts one column after its snapshot, or closer when an arch has to stand behind it.
      const first = branch.from - (branch.merge ? 0.4 : 0);
      const side = track(branch.snapshots, first, LANE, 'bottom');
      const lane = LANE + MIDDLE;
      const end = first + side.length - 1;
      items.push(side.map(item => item.items), joints(side, first, LANE));
      items.push(iso.path([[middleOf(first - 1), SIDE + 0.12, 0], [middleOf(first - 1), lane, 0], [first * STEP - 0.12, lane, 0]], { accent: !branch.merge, arrow: false }));
      if (branch.text) items.push(iso.callout({ to: side[0].folder, text: branch.text, side: 'bottom' }));
      columns = Math.max(columns, Math.ceil(end) + 1);
      depth = LANE + SIDE;
      if (branch.merge) {
        // The way back to the last snapshot of the main line passes an arch.
        const target = middleOf(snapshots.length - 1);
        const x = (end * STEP + SIDE + target) / 2 + (narrow ? -0.18 : 0.1); // about half-way to the turn
        const posts = [LANE - 0.3, LANE + SIDE + 0.05].map(y => iso.box({ at: [x, y, 0], size: [0.36, 0.25, ARCH], tone: 'accent' }));
        const beam = iso.box({ at: [x, LANE - 0.3, ARCH], size: [0.36, SIDE + 0.6, 0.32], tone: 'accent' });
        items.push(iso.path([[end * STEP + SIDE + 0.12, lane, 0], [target, lane, 0], [target, SIDE + 0.12, 0]], { accent: true }));
        items.push(posts, beam, iso.callout({ to: beam, text: branch.merge, accent: true, side: 'bottom' }));
        columns = Math.max(columns, snapshots.length);
        depth += 0.2;
      }
    }

    if (back !== undefined) {
      const y = SIDE + 1;
      const from = middleOf(snapshots.length - 1);
      const to = middleOf(back - 1);
      items.push(iso.path([[from, SIDE + 0.12, 0], [from, y, 0], [to, y, 0], [to, SIDE + 0.12, 0]], { accent: true }));
      if (backText) items.push(iso.callout({ to: [(from + to) / 2, y, 0], text: backText, accent: true, side: 'bottom' }));
      depth = y;
    }

    const names = list => list.map(({ id, text }) => (text ? `${id} (${text})` : id)).join(', ');
    return iso.drawing({
      title: `История снимков: ${names(snapshots)}`,
      desc: [branch && `Ветка от снимка ${snapshots[branch.from - 1].id}: ${names(branch.snapshots)}`, back !== undefined && `Откат к снимку ${snapshots[back - 1].id}`].filter(Boolean).join('; '),
      items: [iso.box({ at: [-EDGE, -EDGE, 0], size: [(columns - 1) * STEP + SIDE + 2 * EDGE, depth + 2 * EDGE, 0], tone: 'floor' }), items]
    });
  }

  Course.scene.register('timeline', (props, kit) => Course.solids.steep(kit.narrow, () => draw(props, kit)));
})(globalThis.Course = globalThis.Course || {});
