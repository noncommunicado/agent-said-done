// A double click works as one click. A button with data-once draws a part of the page again, and another control can take
// its place: the second click of the pair would press something the reader has not seen yet.
// Buttons without data-once can be pressed as fast as one likes, and so can everything by the keyboard.
(function (Course) {
  'use strict';

  const DOUBLE = 1000; // ms; the longest time between two clicks that Windows still calls a double click is 900
  const TAP = 500; // ms; two taps of a finger are not always counted as a pair, so their time and place decide
  const NEAR = 40; // px

  // pressed: the last click that worked, { time, x, y }
  function isRepeated(event, pressed) {
    const time = event.timeStamp - pressed.time;
    const isNear = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) <= NEAR;
    return isNear && time < (event.detail > 1 ? DOUBLE : TAP);
  }

  function mount(root) {
    let pressed = null;
    root.addEventListener('click', event => {
      if (!event.detail) return; // the keyboard or a script
      if (pressed && isRepeated(event, pressed)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      pressed = event.target.closest('[data-once]') ? { time: event.timeStamp, x: event.clientX, y: event.clientY } : null;
    }, true);
  }

  Course.once = { mount, isRepeated };
})(globalThis.Course = globalThis.Course || {});
