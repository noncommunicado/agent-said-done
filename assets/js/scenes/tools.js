// The agent and its tools: what each of them brings back.
// props: {
//   agent: 'Агент'                             label of the agent
//   tools: [{ text, result, accent, off }]     two or three; result: caption of what comes back; off: the tool was not used
// }
(function (Course) {
  'use strict';

  function draw({ agent = 'Агент', tools }, { iso, narrow }) {
    if (tools.length < 2 || tools.length > 3) throw new Error(`tools: ${tools.length} tools, 2 or 3 are possible`);
    const block = narrow ? 2.6 : 2.2;
    const way = 1.9;
    const tall = 0.8; // the agent
    const low = 0.4; // a tool
    const step = block + way;
    const lane = block / 2;
    const end = step + block;
    const isThird = tools.length > 2;

    // The agent stands in the middle, each tool on its own side: upper right, lower right, lower left.
    // A block hides the ground behind it as far as it is high.
    const places = [
      { at: [0, -step, 0], way: [[lane, -tall - 0.1, 0], [lane, -way + 0.15, 0]], side: 'top' },
      { at: [step, 0, 0], way: [[block + 0.15, lane, 0], [step - low - 0.1, lane, 0]], side: 'bottom' },
      { at: [0, step, 0], way: [[lane, block + 0.15, 0], [lane, step - low - 0.1, 0]], side: 'bottom' }
    ];
    const me = iso.box({ size: [block, block, tall], tone: 'dark', label: agent });
    const blocks = tools.map(({ text, accent = false, off = false }, i) => iso.box({
      at: places[i].at, size: [block, block, low], tone: off ? 'ghost' : accent ? 'accent' : 'paper', label: text
    }));

    return iso.drawing({
      title: `${agent} и его инструменты: ${tools.map(({ text }) => text).join(', ')}`,
      desc: tools.map(({ text, off }) => `${text}: ${off ? 'не использован' : 'использован'}`).join('; '),
      items: [
        iso.box({ at: [-0.2, -step - 0.2, 0], size: [block + 0.4, step + (isThird ? end : block) + 0.4, 0], tone: 'floor' }),
        iso.box({ at: [block + 0.2, -0.2, 0], size: [step, block + 0.4, 0], tone: 'floor' }),
        tools.map(({ off = false }, i) => iso.path(places[i].way, { dashed: off, accent: !off })),
        me, blocks,
        tools.map(({ result, accent = false }, i) => result && iso.callout({ to: blocks[i], text: result, accent, side: places[i].side }))
      ]
    });
  }

  Course.scene.register('tools', draw);
})(globalThis.Course = globalThis.Course || {});
