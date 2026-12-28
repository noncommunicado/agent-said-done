'use strict';

// Rules for every chapter of the site. New chapters are covered as soon as they are in index.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer, carelessAnswers } = require('./helpers/answers.js');

const Course = loadCourse();
const ids = list => list.map(item => item.id);
const known = { terms: ids(Course.glossary), links: ids(Course.links), scenes: Course.scene.types() };
const chapter = id => Course.chapters.find(item => item.id === id);
const taskOf = ({ steps }) => steps.find(step => step.task).task;

test('the site has chapters, in the order of the contents', () => {
  assert.ok(Course.chapters.length);
  assert.deepEqual(ids(Course.chapters), ids(Course.outline).slice(0, Course.chapters.length));
  for (const { id, number, title } of Course.chapters) {
    const row = Course.outline.find(item => item.id === id);
    assert.deepEqual([number, title], [row.number, row.title]);
  }
});

test('terms and links have no repeats and every field is filled', () => {
  for (const [list, fields] of [[Course.glossary, ['id', 'ru', 'en', 'text', 'example', 'chapter']], [Course.links, ['id', 'title', 'url', 'lang', 'level', 'why', 'chapter']]]) {
    assert.equal(new Set(ids(list)).size, list.length);
    for (const item of list) for (const field of fields) assert.ok(typeof item[field] === 'string' && item[field].trim(), `${item.id}: ${field}`);
  }
  for (const { id, url } of Course.links) assert.match(url, /^https:\/\//, id);
});

for (const item of Course.chapters) {
  test(`${item.id}: follows the rules for chapters`, () => {
    assert.deepEqual(Course.validateChapter(item, known), []);
  });

  test(`${item.id}: every scene can be drawn on a wide and on a narrow stage`, () => {
    for (const step of item.steps.filter(({ scene }) => scene)) {
      for (const narrow of [false, true]) assert.match(Course.scene.draw(step.scene, narrow), /^\s*<\w+/, `${step.id}, narrow: ${narrow}`);
    }
  });

  taskOf(item).variants.forEach(({ parts }, index) => {
    test(`${item.id}, variant ${index + 1}: only the right answer earns the credit`, () => {
      const right = parts.map(rightAnswer);
      assert.equal(Course.grading.submit({}, { parts }, right).ok, true);
      assert.equal(Course.grading.submit({}, { parts }, []).ok, false);
      parts.forEach((part, place) => {
        for (const careless of carelessAnswers(part)) {
          const answers = right.with(place, careless); // the other parts are right, so one careless part is enough to fail
          const result = Course.grading.submit({}, { parts }, answers);
          assert.equal(result.state.done, false, `part ${place + 1}: ${JSON.stringify(careless)}`);
        }
      });
    });
  });
}

// ---------- Chapter 1 ----------

test('ch01: the task shows the report of the first script, and the answers come from the rule', () => {
  const extra = [['PC-014', 'PC-019'], ['PC-045', 'PC-053']];
  taskOf(chapter('ch01')).variants.forEach(({ parts: [part] }, index) => {
    assert.equal(part.items.length, 5);
    assert.deepEqual(rightAnswer(part), extra[index]);
    for (const { id, text } of part.items) for (const word of [id, 'NetPult', /\d+\.\d+/, /успешно|код\s1603/]) assert.match(text, new RegExp(word), id);
  });
});

test('ch01: 5.10 and 5.12 are not named before the solution', () => {
  const { steps } = chapter('ch01');
  const before = JSON.stringify(steps.map(({ task, ...step }) => [step, task && task.prompt, task && task.hint]));
  assert.doesNotMatch(before, /5\.1\d/);
});

test('ch01: the logs beside the report show all six records and the one that is left out', () => {
  for (const { facts, parts: [part] } of taskOf(chapter('ch01')).variants) {
    assert.equal(facts.rows.length, 6);
    assert.equal(facts.title, 'Записей в логах: 6, в отчёте: 5');
    const left = facts.rows.filter(([host]) => !part.items.some(({ id }) => host.includes(id)));
    assert.equal(left.length, 1);
    assert.deepEqual(facts.rows.filter(([, value]) => /нет\sв\sотчёте/.test(value)), left);
  }
});

// ---------- Chapters 2 and 3 ----------

// { id: bucket } of the only part of every variant
const bucketsOf = id => taskOf(chapter(id)).variants.map(({ parts: [part] }) => rightAnswer(part));

test('ch02: both variants have the six situations of the plan, each in its own words', () => {
  const [first, second] = bucketsOf('ch02');
  for (const variant of [first, second]) {
    for (const id of ['open-file', 'command-output', 'agents-md']) assert.equal(variant[id], 'Знает', id);
    for (const id of ['yesterday', 'elk-fields', 'border-reason']) assert.equal(variant[id], 'Догадывается', id);
  }
  const texts = taskOf(chapter('ch02')).variants.flatMap(({ parts: [part] }) => part.items.map(({ text }) => text));
  assert.equal(new Set(texts).size, texts.length);
});

test('ch02: the output in the conversation shows the mistake it is about', () => {
  const { scene } = chapter('ch02').steps.find(({ id }) => id === 'claim');
  assert.deepEqual(scene.props.messages.at(-1).code.lines, ['REPORT', 'PC-014']);
});

test('ch03: real data and secrets stay, disputed things are asked about', () => {
  for (const variant of bucketsOf('ch03')) {
    for (const id of ['fake-log', 'retold-error']) assert.equal(variant[id], 'Можно', id);
    for (const id of ['real-line', 'password', 'kibana']) assert.equal(variant[id], 'Нельзя', id);
    for (const id of ['masked-log', 'elk-fields', 'work-script']) assert.equal(variant[id], 'Сначала спросить', id);
  }
});

// ---------- Scenes ----------

test('gate: a wrong number of conditions or a wrong stop is an error that names the problem', () => {
  const gate = (count, records) => () => Course.scene.draw({ type: 'gate', props: { conditions: Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}` })), records } }, true);
  assert.doesNotThrow(gate(3, [{ text: '5.1' }, { text: 'Zip', stop: 3 }]));
  for (const count of [0, 4]) assert.throws(gate(count, [{ text: '5.1' }]), new RegExp(`gate: ${count} conditions, 1 to 3 are possible`));
  for (const stop of [0, 3, 1.5, '1']) assert.throws(gate(2, [{ text: '5.1', stop }]), /gate: record "5\.1" has stop .*, 1 to 2 are possible/);
  assert.throws(gate(1, []), /gate: no records/);
});

test('loop, context and tools: a wrong number of parts is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, false);
  const named = count => Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}` }));
  assert.throws(draw('loop', { steps: named(3) }), /loop: 3 steps, 4 are needed/);
  assert.throws(draw('context', { sheets: named(5) }), /context: 5 sheets and 0 beside, at most 4 and 2 are possible/);
  assert.throws(draw('context', { sheets: named(1), outside: named(3) }), /context: 1 sheets and 3 beside/);
  for (const count of [1, 4]) assert.throws(draw('tools', { tools: named(count) }), new RegExp(`tools: ${count} tools, 2 or 3 are possible`));
});

test('route, zones and cards: a missing part is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, true);
  assert.doesNotThrow(draw('route', { sent: 'Запрос' }));
  assert.throws(draw('route', { sent: 'Запрос', accent: 'back' }), /route: accent "back"/);
  assert.throws(draw('route', { sent: 'Запрос', accent: 'copy' }), /route: accent "copy" needs a file/);
  assert.throws(draw('route', { file: 'Лог' }), /route: accent "sent" needs the caption sent/);

  const zones = { inside: { text: 'А', caption: 'Здесь' }, sign: 'Просьба', wall: 'Стена', outside: { text: 'Б', caption: 'Там' } };
  assert.doesNotThrow(draw('zones', zones));
  for (const name of ['sign', 'wall']) assert.throws(draw('zones', { ...zones, [name]: undefined }), new RegExp(`zones: no ${name}`));
  assert.throws(draw('zones', { ...zones, outside: { text: 'Б' } }), /zones: no outside\.caption/);

  const card = { tag: 'host.name', code: 'PC-014' };
  assert.doesNotThrow(draw('cards', { title: 'Запись', cards: [card] }));
  assert.throws(draw('cards', { cards: [card] }), /cards: no title/);
  assert.throws(draw('cards', { title: 'Запись', cards: [] }), /cards: no cards/);
  assert.throws(draw('cards', { title: 'Запись', cards: [card, { tag: 'host.ip' }] }), /cards: card 2 has no code/);
});
