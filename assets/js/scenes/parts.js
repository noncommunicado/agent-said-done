// Pieces that several scenes share.
(function (Course) {
  'use strict';

  // A computer on the ground, about 2 by 2.5 steps. body is a box for a label, screen another one.
  function computer(iso, [x, y]) {
    const body = iso.box({ at: [x, y, 0], size: [1.7, 2.2, 0.25], tone: 'dark' });
    const stand = iso.box({ at: [x + 0.3, y + 0.9, 0.25], size: [0.25, 0.4, 0.2], tone: 'dark', hatch: false });
    const screen = iso.box({ at: [x + 0.3, y + 0.1, 0.45], size: [0.25, 2, 1.5], hatch: false });
    return { body, screen, items: [body, stand, screen] };
  }

  Course.sceneParts = { computer };
})(globalThis.Course = globalThis.Course || {});
