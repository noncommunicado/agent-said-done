'use strict';

// Pictures of the folder and its snapshots, of versions and of examples: assets/js/scenes/snapshot, branches, restore, version-parts, source, examples.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const sceneOf = (chapter, step) => Course.chapters.find(({ id }) => id === chapter).steps.find(({ id }) => id === step).scene;
const draw = (scene, narrow = false) => Course.scene.draw(scene, narrow);
const wordsOf = svg => [...svg.matchAll(/<(?:text|tspan)[^>]*>([^<]+)</g)].map(([, text]) => text);
const count = (list, word) => list.filter(item => item === word).length;

const STEPS = [['ch04', 'snapshot'], ['ch04', 'branch'], ['ch04', 'back'], ['ch04', 'review'], ['ch05', 'parts'], ['ch05', 'version'], ['ch05', 'file'], ['ch06', 'examples']];

test('the pictures are drawn without broken numbers on a wide and on a narrow stage', () => {
  for (const [chapter, step] of STEPS) {
    for (const narrow of [false, true]) assert.doesNotMatch(draw(sceneOf(chapter, step), narrow), /NaN|undefined|Infinity|null/, `${chapter} ${step}, narrow: ${narrow}`);
  }
});

test('snapshot: the photo has the same files as the folder', () => {
  for (const narrow of [false, true]) {
    const words = wordsOf(draw(sceneOf('ch04', 'snapshot'), narrow));
    for (const name of ['.py', '.md', '.txt']) assert.equal(count(words, name), 2, name);
  }
});

test('restore: the file is on both photos and in the folder, the spoiled one is crossed out', () => {
  const svg = draw(sceneOf('ch04', 'back'));
  assert.equal(count(wordsOf(svg), '.py'), 4);
  assert.equal((svg.match(/ink__strike/g) || []).length, 1);
});

test('rope: the captions say what a number and a description are in the words of the step', () => {
  const { body } = Course.chapters.find(({ id }) => id === 'ch04').steps.find(({ id }) => id === 'history');
  const { notes } = sceneOf('ch04', 'history').props;
  for (const words of [notes.id, notes.caption]) assert.ok(body.toLowerCase().includes(words.toLowerCase()), words);
  for (const narrow of [false, true]) assert.equal((draw(sceneOf('ch04', 'history'), narrow).match(/class="art__dot"/g) || []).length, 3);
});

test('review: the change is not in the main branch yet, its place is empty', () => {
  const { main } = sceneOf('ch04', 'review').props;
  assert.deepEqual(main.map(({ empty = false }) => empty), [false, false, true]);
  assert.match(draw(sceneOf('ch04', 'review')), /ink__lost/);
});

test('version-parts: there are as many coins as the numbers say', () => {
  const coins = parts => (draw({ type: 'version-parts', props: { left: parts, right: [1, 1], notes: { left: 'А', right: 'Б', larger: 'В' } } }).match(/<g class="iso iso--(?:paper|accent)">/g) || []).length;
  assert.equal(coins([5, 10]) - coins([5, 2]), 8);
});

test('examples: the trays agree with the correct script, a narrow stage keeps the edge cases', () => {
  const { trays } = sceneOf('ch06', 'examples').props;
  assert.deepEqual(trays.map(({ records }) => records.map(({ version }) => version)), [['5.1', '5.1.3'], ['5.2', '5.10'], [null]]);
  const words = wordsOf(draw(sceneOf('ch06', 'examples'), true));
  for (const word of ['5.1', '5.2', '5.10', '?']) assert.ok(words.includes(word), word);
  assert.ok(!words.includes('5.1.3'));
});

test('wrong props are an error that names the problem', () => {
  const wrong = (type, change) => () => draw({ type, props: { ...STEPS.map(([chapter, step]) => sceneOf(chapter, step)).find(scene => scene.type === type).props, ...change } });
  const photo = { caption: 'x' };
  assert.throws(wrong('snapshot', { files: ['.py'] }), /snapshot: 1 files, 3 are needed/);
  assert.throws(wrong('branches', { main: [photo] }), /branches: 1 photos in main, 2 to 4 are possible/);
  assert.throws(wrong('branches', { branch: { after: 1, photos: [] } }), /branches: 0 photos in the branch/);
  assert.throws(wrong('branches', { main: [photo, photo], branch: { after: 3, photos: [photo] } }), /branches: the branch starts after photo 3, 1 to 2 are possible/);
  assert.throws(wrong('restore', { photos: [photo] }), /restore: 1 photos, 2 to 3 are possible/);
  assert.throws(wrong('restore', { files: [] }), /restore: 0 files, 3 are needed/);
  assert.throws(wrong('version-parts', { left: [5, 10, 1] }), /version-parts: 5\.10\.1, two parts/);
  assert.throws(wrong('examples', { trays: [] }), /examples: 0 trays, 3 are needed/);
  const record = { version: '5.1' };
  assert.throws(wrong('examples', { trays: [3, 1, 1].map(length => ({ label: 'x', records: Array(length).fill(record) })) }), /examples: "x" has 3 records, 1 or 2 are possible/);
});
