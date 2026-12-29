'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const known = { terms: ['diff'], links: ['git-book'] };

function select() {
  return { kind: 'select', items: [
    { id: 'a', text: 'Первая', correct: true, why: 'Причина' },
    { id: 'b', text: 'Вторая', correct: false, why: 'Причина' },
    { id: 'c', text: 'Третья', correct: false, why: 'Причина' },
    { id: 'd', text: 'Четвёртая', correct: false, why: 'Причина' }] };
}

function assign() {
  return { kind: 'assign', buckets: ['да', 'нет'], items: [
    ...['x1', 'x2', 'x3'].map(id => ({ id, text: 'Одно', bucket: 'да', why: 'Причина' })),
    ...['y1', 'y2', 'y3'].map(id => ({ id, text: 'Другое', bucket: 'нет', why: 'Причина' }))] };
}

// A correct chapter; every test breaks one thing in it.
function chapter(change = () => {}, count = 7) {
  const steps = Array.from({ length: count }, (_, i) => ({
    id: `s${i + 1}`, tag: 'Мысль', title: `Шаг ${i + 1}`, body: '<p>Короткий текст.</p>', scene: { type: 'any', props: {} }
  }));
  const task = steps[count - 2];
  task.task = { prompt: 'Отметьте строки.', hint: 'Посмотрите на версии.', variants: [{ parts: [select()] }, { parts: [assign()] }] };
  delete task.scene;
  const last = steps[count - 1];
  last.takeaway = true;
  delete last.scene;
  const result = { id: 'ch00', title: 'Глава', minutes: 15, steps, takeaway: { thought: 'Мысль', action: 'Приём', links: ['git-book'] } };
  change(result);
  return result;
}

const errors = (change, count) => Course.validateChapter(chapter(change, count), known);
const task = item => item.steps.at(-2).task;

function finds(pattern, change, count) {
  const found = errors(change, count);
  assert.ok(found.some(text => pattern.test(text)), `${pattern} in ${JSON.stringify(found)}`);
}

test('a correct chapter has no errors', () => {
  assert.deepEqual(errors(), []);
  assert.deepEqual(errors(() => {}, 6), []);
  assert.deepEqual(errors(() => {}, 11), []);
});

test('from 6 to 11 steps, the takeaway included', () => {
  finds(/6 to 11 steps/, () => {}, 5);
  finds(/6 to 11 steps/, () => {}, 12);
});

test('exactly one task, and it is not the last step', () => {
  finds(/exactly one task/, item => { item.steps[0].task = task(item); });
  finds(/exactly one task/, item => { delete item.steps.at(-2).task; });
  finds(/task .*last step/, item => { item.steps.at(-1).task = task(item); delete item.steps.at(-2).task; });
});

test('the takeaway is the last step and only there', () => {
  finds(/last step.*takeaway/, item => { delete item.steps.at(-1).takeaway; });
  finds(/last step.*takeaway/, item => { item.steps[1].takeaway = true; });
  finds(/takeaway\.thought/, item => { item.takeaway.thought = ' '; });
  finds(/takeaway\.action/, item => { delete item.takeaway.action; });
  finds(/takeaway/, item => { delete item.takeaway; });
});

test('not more than 200 words of text on a step, 60 in a prompt; tags and spaces are not words', () => {
  const words = count => `<p class="one two">${Array(count).fill('слово').join(' <b>')}</p> &nbsp; — `;
  assert.deepEqual(errors(item => { item.steps[0].body = words(200); }), []);
  finds(/s1.*201 words/, item => { item.steps[0].body = words(201); });
  finds(/prompt.*61 words/, item => { task(item).prompt = words(61); });
});

test('an empty why is found in every kind of part', () => {
  finds(/why/, item => { task(item).variants[0].parts[0].items[1].why = ''; });
  finds(/why/, item => { delete task(item).variants[1].parts[0].items[0].why; });
  finds(/why/, item => { task(item).variants[0].parts[0].extra = { deep: [{ why: ' ' }] }; });
});

test('unknown terms and links are found wherever they are', () => {
  assert.deepEqual(errors(item => { item.steps[0].body = 'Это <a data-term="diff">diff</a>.'; }), []);
  finds(/term .*zzz/, item => { item.steps[0].body = 'Это <a data-term="zzz">diff</a>.'; });
  finds(/term .*zzz/, item => { task(item).variants[0].parts[0].items[0].why = `Это <a data-term='zzz'>diff</a>.`; });
  finds(/link .*zzz/, item => { item.takeaway.links = ['zzz']; });
});

test('at least two variants; only ch11 may have one', () => {
  finds(/variants/, item => { task(item).variants.pop(); });
  assert.deepEqual(errors(item => { item.id = 'ch11'; task(item).variants.pop(); }), []);
  finds(/variants/, item => { item.id = 'ch11'; task(item).variants = []; });
});

test('marking everything or one bucket for everything leaves at least three errors', () => {
  finds(/2 incorrect items, at least 3/, item => { task(item).variants[0].parts[0].items[1].correct = true; });
  finds(/no correct items/, item => { task(item).variants[0].parts[0].items[0].correct = false; });
  finds(/"да" for everything leaves 2 errors, at least 3/, item => { task(item).variants[1].parts[0].items.pop(); });
  finds(/unknown bucket/, item => { task(item).variants[1].parts[0].items[1].bucket = 'другое'; });
});

test('two or three buckets with short names', () => {
  const rename = (item, names) => {
    const part = task(item).variants[1].parts[0];
    part.items.forEach((card, i) => { card.bucket = names[i % names.length]; });
    part.buckets = names;
  };
  assert.deepEqual(errors(item => rename(item, ['знает', 'догадывается'])), []);
  for (const names of [['можно', 'нельзя', 'сначала спросить'], ['REPORT', 'CHECK MANUALLY', 'молчать']]) assert.deepEqual(errors(item => rename(item, names)), []);
  finds(/two or three different buckets/, item => rename(item, ['а', 'б', 'в', 'г']));
  finds(/two or three different buckets/, item => rename(item, ['а']));
  finds(/bucket "сначала спросить коллегу" is too long/, item => rename(item, ['да', 'сначала спросить коллегу']));
  finds(/bucket "догадывается" is too long/, item => rename(item, ['да', 'нет', 'догадывается']));
});

test('ids are filled in and do not repeat; required texts are present', () => {
  finds(/step ids/, item => { item.steps[1].id = 's1'; });
  finds(/item ids/, item => { task(item).variants[0].parts[0].items[1].id = 'a'; });
  finds(/title/, item => { item.steps[2].title = ''; });
  finds(/body/, item => { delete item.steps[2].body; });
  finds(/hint/, item => { task(item).hint = ''; });
  finds(/kind/, item => { task(item).variants[0].parts[0].kind = 'selekt'; });
  finds(/scene/, item => { delete item.steps[0].scene; });
});

test('a scene type is checked when the list of types is given', () => {
  assert.match(Course.validateChapter(chapter(), { ...known, scenes: ['gate'] }).join(), /scene .*any/);
  assert.deepEqual(Course.validateChapter(chapter(), { ...known, scenes: ['any'] }), []);
});

test('a chapter that is not even close does not crash the check', () => {
  for (const junk of [undefined, null, {}, { steps: 5 }, { steps: [null, 1] }]) assert.ok(Course.validateChapter(junk).length);
});

test('chapters are added once, with the number of the outline', () => {
  const before = Course.chapters.length;
  assert.throws(() => Course.addChapter(chapter()), /no chapter "ch00"/);
  Course.outline.push({ id: 'ch00', number: 7 });
  Course.addChapter(chapter(item => { item.number = 1; }));
  assert.equal(Course.chapters.length, before + 1);
  assert.equal(Course.chapters.at(-1).number, 7);
  assert.throws(() => Course.addChapter(chapter()), /ch00/);
  Course.chapters.pop();
  Course.outline.pop();
});
