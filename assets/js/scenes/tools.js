// The agent and its tools: what each of them brings back.
// props: {
//   agent: 'Агент'                             label of the agent
//   tools: [{ text, result, accent, off }]     two or three; result: caption of what comes back; off: the tool was not used
// }
(function (Course) {
  'use strict';

  function draw({ agent = 'Агент', tools }, { iso, narrow }) {
    if (tools.length < 2 || tools.length > 3) throw new Error(`tools: ${tools.length} tools, 2 or 3 are possible`);
    const block = narrow ? 3 : 2;
    const gap = narrow ? 0.5 : 0.7;
    const way = narrow ? 1.7 : 2.2;
    const height = 0.5;
    const row = block + gap;
    const width = tools.length * row - gap;
    const far = block + way;
    const lane = i => i * row + block / 2;
    const start = (width - block) / 2;
    const centre = width / 2;
    const spine = block + way * 0.4;

    const me = iso.box({ at: [0, start, 0], size: [block, block, 1.3], tone: 'dark', label: agent });
    const blocks = tools.map(({ text, accent = false, off = false }, i) => iso.box({
      at: [far, i * row, 0], size: [block, block, height], tone: off ? 'ghost' : accent ? 'accent' : 'paper', label: text
    }));
    const ways = tools.map(({ off = false }, i) => {
      const y = lane(i);
      const bend = Math.abs(y - centre) < 0.01 ? [] : [[spine, centre, 0], [spine, y, 0]];
      return iso.path([[block + 0.12, centre, 0], ...bend, [far - height - 0.1, y, 0]], { dashed: off, accent: !off });
    });

    return iso.drawing({
      title: `${agent} и его инструменты: ${tools.map(({ text }) => text).join(', ')}`,
      desc: tools.map(({ text, off }) => `${text}: ${off ? 'не использован' : 'использован'}`).join('; '),
      items: [
        iso.box({ at: [-0.2, -0.2, 0], size: [far + block + 0.4, width + 0.4, 0], tone: 'floor' }),
        ways, me, blocks,
        tools.map(({ result, accent = false }, i) => result && iso.callout({ to: blocks[i], text: result, accent, side: i === tools.length - 1 ? 'bottom' : 'top' }))
      ]
    });
  }

  Course.scene.register('tools', draw);
})(globalThis.Course = globalThis.Course || {});
