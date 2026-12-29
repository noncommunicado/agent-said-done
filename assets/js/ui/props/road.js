// A road with numbered stops: a long work in parts.
(function (Course) {
  'use strict';

  Course.props = Course.props || {};
  const { props } = Course;

  // ---------- A road with stops ----------

  // stops: [[x, y], …], each on one line with the one before it along x or along y. Arrows painted on the road show the way.
  // It ends with a square place. beside: [[from, till], …], corners of the places beside the road that share its floor.
  props.road = function road(iso, stops, { width = 1.1, square = 2.6, edge = 0.4, beside = [] } = {}) {
    const flat = ([[x0, y0], [x1, y1]], name) => iso.sheet([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], name);
    const around = ([ax, ay], [bx, by], margin) => [[Math.min(ax, bx) - margin, Math.min(ay, by) - margin], [Math.max(ax, bx) + margin, Math.max(ay, by) + margin]];
    const parts = [...stops.slice(1).map((stop, i) => around(stops[i], stop, width / 2)), around(stops.at(-1), stops.at(-1), square / 2)];
    // First every part with its outline, then all of them without: the lines inside disappear.
    const layer = (list, name) => ['', ' iso__bare'].map(more => list.map(part => flat(part, name + more)));
    const arrows = stops.slice(1).flatMap(([x, y], i) => {
      const [px, py] = stops[i];
      const [dx, dy] = [Math.sign(x - px), Math.sign(y - py)];
      const start = 0.75; // the number of the stop
      const free = Math.abs(x - px) + Math.abs(y - py) - start - (i === stops.length - 2 ? square / 2 : start);
      const count = Math.max(1, Math.round(free / 0.75));
      return Array.from({ length: count }, (_, k) => {
        const along = start + (k + 0.5) * free / count;
        const at = (a, b) => [px + dx * (along + a) - dy * b, py + dy * (along + a) + dx * b, 0]; // a: along the way, b: across it
        return iso.sheet([at(0.22, 0), at(-0.06, 0.3), at(-0.26, 0.3), at(0.02, 0), at(-0.26, -0.3), at(-0.06, -0.3)], 'iso__mark');
      });
    });
    return [layer([...parts, ...beside].map(([from, till]) => around(from, till, edge)), 'iso__ground'), layer(parts, 'iso__road'), arrows];
  };

  // The number of a stop, painted on the road. at: its middle.
  props.stopNumber = function stopNumber(iso, [x, y], number) {
    const size = Math.max(0.66, iso.onFace(30));
    return iso.prism({
      at: [x - size / 2, y - size / 2, 0], size: [size, size, 0], radius: size / 2, hatch: false,
      face: (pen, w, h) => pen.text(String(number), w / 2, h / 2, { strong: true })
    });
  };
})(globalThis.Course = globalThis.Course || {});
