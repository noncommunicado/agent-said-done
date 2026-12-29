'use strict';

// Things of the drawings (assets/js/ui/props) and the tools they are made with (assets/js/ui/solids.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
require(path.join(__dirname, 'fixtures', 'props-sheet.js'));

const drawn = (iso, items) => iso.drawing({ title: 'Предмет', items });
const kits = [false, true].map(narrow => Course.scene.kit(narrow));

test('every thing of the sheet is drawn on a wide and on a narrow stage', () => {
  for (const iso of kits) {
    for (const [name, items] of Course.propSheet) {
      const svg = drawn(iso, () => [items(iso, Course.props)]);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/, name);
      assert.ok((svg.match(/<(?:path|rect|ellipse)/g) || []).length > 1, name);
    }
  }
});

test('the sheet shows every thing', () => {
  const helpers = ['signs', 'held', 'signSize'];
  const text = Course.propSheet.map(([, items]) => String(items)).join('');
  for (const name of Object.keys(Course.props)) {
    if (!helpers.includes(name)) assert.match(text, new RegExp(`p\\.${name}\\(`), name);
  }
});

test('an unknown state is an error that names it', () => {
  const [iso] = kits;
  const { robot, person } = Course.props;
  const at = [0, 0, 0];
  assert.throws(() => robot(iso, at, { state: 'sleep' }), /robot: no state "sleep"/);
  assert.throws(() => robot(iso, at, { holds: 'cup' }), /robot: cannot hold "cup"/);
  assert.throws(() => person(iso, at, { pose: 'sit' }), /person: no pose "sit"/);
});

test('a drawing with things as wide as their words finds a scale at which everything fits', () => {
  for (const iso of kits) {
    let steps = 0;
    const svg = drawn(iso, () => {
      steps += 1;
      return [Course.props.page(iso, [0, 0, 0], { axis: 'x', title: 'Скрипт' }), Course.props.page(iso, [3, 0, 0], { axis: 'x', title: 'Отчёт' })];
    });
    const width = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
    const lefts = [...svg.matchAll(/matrix\([^)]* (-?[\d.]+) -?[\d.]+\)/g)].map(([, x]) => Number(x));
    assert.ok(steps < 60 && lefts.every(x => x >= 0 && x < width), `${steps} rounds, ${lefts}`);
  }
});

test('no scene has more words than its width can hold', () => {
  for (const { id, steps } of Course.chapters) {
    for (const step of steps.filter(({ scene }) => scene)) {
      for (const narrow of [false, true]) assert.doesNotMatch(Course.scene.draw(step.scene, narrow), /data-tight/, `${id}/${step.id}, narrow: ${narrow}`);
    }
  }
});

test('a body shows three sides, a round one too, and the front keeps the size of the letters', () => {
  const [iso] = kits;
  const SLOPE = 0.966;
  for (const axis of ['x', 'y', 'z']) {
    const svg = drawn(iso, [iso.prism({ axis, radius: 0.2, face: pen => pen.text('Слово', 10, 10) })]);
    for (const side of ['top', 'left', 'right']) assert.match(svg, new RegExp(`iso__${side}`), `${axis}: ${side}`);
    const [a, b, c, d] = svg.match(/matrix\(([^)]*)\)/)[1].split(' ').map(Number);
    assert.ok(Math.abs(a * d - b * c - (axis === 'z' ? 2 * 0.259 : 1)) < 0.02, `${axis}: ${a * d - b * c}`);
    assert.ok(Math.abs(Math.abs(a) / SLOPE - 1 / Math.sqrt(SLOPE)) < 0.01);
  }
});
