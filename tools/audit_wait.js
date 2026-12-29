// How checks wait inside a page: window.auditWait. A fixed time is too short on a slow machine and too long on a fast one.
// layout_audit.mjs and the browser tests put this file into the page before the site starts; the site never loads it.
(function () {
  'use strict';

  const LONGEST = 10_000; // ms
  const frame = () => new Promise(resolve => { requestAnimationFrame(() => resolve()); });

  // Before the callbacks of a frame the browser reports scrolls, after them new sizes. So after two frames both have arrived
  // and the page has answered them. A reader sees the answer in the same frame as the change.
  async function frames() {
    await frame();
    await frame();
  }

  // Goes to another page of the site and waits until it is drawn.
  async function go(hash) {
    if (window.location.hash !== hash) {
      const arrived = new Promise(resolve => { window.addEventListener('hashchange', resolve, { once: true }); });
      window.location.hash = hash;
      await arrived;
    }
    await frames();
  }

  // Waits until check() returns something true, and returns it.
  async function until(check, what) {
    for (const end = Date.now() + LONGEST; ; await frame()) {
      const value = check();
      if (value) return value;
      if (Date.now() > end) throw new Error(`expected: ${what}`);
    }
  }

  window.auditWait = { frames, go, until };
})();
