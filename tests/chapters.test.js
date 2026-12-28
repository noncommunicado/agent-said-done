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
  assert.deepEqual(ids(Course.chapters), ids(Course.outline).filter(id => chapter(id))); // some chapters may not be written yet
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

// ---------- Chapters 6 and 7 ----------

const sceneOf = (id, step) => chapter(id).steps.find(item => item.id === step).scene;

test('ch06: the whole request answers everything the earlier chapters showed was missing', () => {
  const { text } = sceneOf('ch06', 'proof').props.messages[0];
  for (const part of [/только об успешных/, /как числа: 5\.10 новее/, /версии нет.*CHECK MANUALLY/, /Меняй только <code>find_software\.py/, /вымышленных логах.*команду и её полный вывод/]) assert.match(text, part);
  const rows = [...text.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(([, record, answer]) => [record.replace(/\u00a0/g, ' '), answer]);
  assert.deepEqual(rows, [
    ['NetPult 5.1, успешно', 'сообщить'], ['NetPult 5.1.3, успешно', 'сообщить'], ['NetPult 5.2, успешно', 'молчать'], ['NetPult 5.10, успешно', 'молчать'],
    ['NetPult 4.9, ошибка 1603', 'молчать'], ['Zip 1.0, успешно', 'молчать'], ['NetPult без версии, успешно', 'проверить вручную']
  ]);
});

test('ch06: the agent has fewer things to guess with every part of the request', () => {
  const open = ['gaps', 'goal', 'criteria', 'limits'].map(step => sceneOf('ch06', step).props.guesses.filter(({ closed }) => !closed).length);
  assert.deepEqual(open, [7, 6, 3, 1]);
});

test('ch06: both variants need all seven parts, and the length of a phrase does not give it away', () => {
  for (const { parts: [{ items }] } of taskOf(chapter('ch06')).variants) {
    assert.deepEqual(ids(items.filter(({ correct }) => correct)), ['goal', 'status', 'compare', 'unknown', 'examples', 'limits', 'proof']);
    const lengths = right => items.filter(({ correct }) => correct === right).map(({ text }) => text.replace(/<[^>]*>/g, '').length).sort((a, b) => a - b);
    const [right, wrong] = [lengths(true), lengths(false)];
    assert.ok(wrong.at(-1) > right[3] && wrong[0] < right.at(-2), `${right} and ${wrong}`);
  }
});

test('ch07: the expectation before the run is the answer of the correct script', () => {
  assert.deepEqual([sceneOf('ch07', 'before').props.records, sceneOf('ch07', 'before').props.expected], [7, 2]);
  assert.equal(sceneOf('ch07', 'flock').props.sheep.length, 7);
  assert.equal(sceneOf('ch07', 'flock').props.sheep.filter(({ mark }) => mark).length, 2);
});

test('ch07: on the step about failed installations only the old version gives the script away', () => {
  assert.deepEqual(sceneOf('ch07', 'failed').props.records, [{ text: '4.9' }, { text: '6.0', stop: 2 }]);
});

// ---------- Scenes ----------

test('gate: a wrong number of conditions or a wrong stop is an error that names the problem', () => {
  const gate = (count, records) => () => Course.scene.draw({ type: 'gate', props: { conditions: Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}` })), records } }, true);
  assert.doesNotThrow(gate(3, [{ text: '5.1' }, { text: 'Zip', stop: 3 }]));
  for (const count of [0, 4]) assert.throws(gate(count, [{ text: '5.1' }]), new RegExp(`gate: ${count} conditions, 1 to 3 are possible`));
  for (const stop of [0, 3, 1.5, '1']) assert.throws(gate(2, [{ text: '5.1', stop }]), /gate: record "5\.1" has stop .*, 1 to 2 are possible/);
  assert.throws(gate(1, []), /gate: no records/);
});

test('trays: a wrong number of trays or records is an error that names the problem', () => {
  const trays = (count, records) => () => Course.scene.draw({ type: 'trays', props: { title: 'x', trays: Array.from({ length: count }, () => ({ text: 'x', records })) } }, true);
  assert.doesNotThrow(trays(3, ['5.1']));
  assert.throws(trays(4, ['5.1']), /trays: 4 trays with up to 1 records/);
  assert.throws(trays(2, ['1', '2', '3', '4', '5']), /trays: 2 trays with up to 5 records/);
});
