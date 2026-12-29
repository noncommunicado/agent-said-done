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
  const helpers = ['signs', 'scribble', 'sheet', 'windowBar', 'held', 'crumpled', 'cardSize', 'frameSize', 'signSize', 'cabinetSize', 'smallCabinetSize', 'monitorSize', 'photoSize', 'projectSize', 'boardSize', 'boardLeg', 'cloudHalf', 'plugEnd', 'socket', 'trayFloor', 'deskTop',
    'towerSize', 'searchScreenSize', 'journalSize', 'collectorSize', 'archiveSize', 'recordSize', 'putter'];
  const text = Course.propSheet.map(([, items]) => String(items)).join('');
  for (const name of Object.keys(Course.props)) {
    if (!helpers.includes(name)) assert.match(text, new RegExp(`p\\.${name}\\(|p\\.${name},|row\\(`), name);
  }
});

test('an unknown state is an error that names it', () => {
  const [iso] = kits;
  const { robot, person, card, laptop, cabinet, door } = Course.props;
  const at = [0, 0, 0];
  assert.throws(() => robot(iso, at, { state: 'sleep' }), /robot: no state "sleep"/);
  assert.throws(() => robot(iso, at, { holds: 'cup' }), /robot: cannot hold "cup"/);
  assert.throws(() => person(iso, at, { pose: 'sit' }), /person: no pose "sit"/);
  assert.throws(() => card(iso, at, { version: '5.1', state: 'new' }), /card: no state "new"/);
  assert.throws(() => laptop(iso, at, { screen: 'film' }), /laptop: no screen "film"/);
  assert.throws(() => cabinet(iso, at, { state: 'broken' }), /cabinet: no state "broken"/);
  assert.throws(() => cabinet(iso, at, { state: 'drawer', out: 4 }), /cabinet: drawer 4, 1 to 3 are possible/);
  assert.throws(() => door(iso, at, { state: 'ajar' }), /door: no state "ajar"/);
  assert.throws(() => Course.props.toolBox(iso, at, { tool: 'saw' }), /toolBox: no tool "saw"/);
  assert.throws(() => Course.props.arrived(iso, at, { kind: 'mail' }), /arrived: no kind "mail"/);
});

test('a record says the program, the version and the outcome, or one short text', () => {
  const [iso] = kits;
  const words = options => [...drawn(iso, () => [Course.props.card(iso, [0, 0, 0], options)]).matchAll(/<tspan[^>]*>([^<]*)/g)].map(([, text]) => text);
  assert.deepEqual(words({ version: '5.1' }), ['NetPult', '5.1']);
  assert.deepEqual(words({ version: '4.9', outcome: 'failed' }), ['NetPult', '4.9', 'сбой']);
  assert.deepEqual(words({ version: null }), ['NetPult', '?']);
  assert.deepEqual(words({ text: '4625' }), ['4625']);
});

test('a drawing with things as wide as their words finds a scale at which everything fits', () => {
  for (const iso of kits) {
    let steps = 0;
    const svg = drawn(iso, () => {
      steps += 1;
      return [Course.props.card(iso, [0, 0, 0], { version: '5.1' }), Course.props.card(iso, [3, 0, 0], { version: '5.10' })];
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

test('the words of a sheet are whole above the sheet in front of it', () => {
  const sheets = ['Неудачный вход', 'Вход'].map(text => ({ text }));
  for (const [i, iso] of kits.entries()) {
    const size = [18, 16][i]; // of the letters
    const low = html => { // from the upper edge of a sheet to the lower ends of its letters
      const [, y] = html.match(/<text[^>]* y="([\d.]+)"/);
      return Number(y) + (0.35 + 0.22) * size;
    };
    const unit = iso.onFace(1);
    const edge = iso.grid(3); // the thickness of the sheet in front, its upper side is seen too
    const { rise } = Course.props.journalSize(iso, { sheets });
    const { deep } = Course.props.journalSize(iso, { sheets });
    const step = deep - Course.props.journalSize(iso, { sheets, room: 1 }).deep;
    const { pace } = Course.props.archiveSize(iso, { records: sheets });
    const lowest = low(drawn(iso, () => [Course.props.journal(iso, [0, 0, 0], { sheets })]));
    for (const [name, room] of [['journal', rise + step], ['archive', pace]]) {
      assert.ok(lowest <= (room - edge) / unit + 0.6, `${name}: letters down to ${lowest.toFixed(1)}, ${((room - edge) / unit).toFixed(1)} are free`);
    }
  }
});
