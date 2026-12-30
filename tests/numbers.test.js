'use strict';

// The number of a chapter is its place in Course.outline. A new chapter in any place moves the numbers after it,
// and nothing else changes: neither a link nor the saved progress.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadCourse } = require('./helpers/load.js');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const filesOf = folder => fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
  .filter(item => item.isFile()).map(item => path.relative(root, path.join(item.parentPath, item.name)).replaceAll(path.sep, '/'));

// ---------- Nothing is written by hand ----------

const ORDINALS = 'втор|трет|четв[её]рт|пят|шест|седьм|восьм|девят|десят|одиннадцат|двенадцат|тринадцат|четырнадцат|пятнадцат';
const CARDINALS = 'две|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать|тринадцать|четырнадцать|пятнадцать';
const BY_HAND = [
  /(?<![а-яё])глав(?:а|ы|е|у|ой|ам|ами|ах)?[\s№]+(?!1–\$\{)\d+/iu, // «глава 6», «для глав 1–10»; a range from 1 to a counted number is fine
  /\d+(?:-?[а-яё]{1,3})?\s+глав(?:а|ы|е|у|ой|ам|ами|ах)?(?![а-яё])/iu, // «11 глав», «в 6-й главе»
  new RegExp(`(?<![а-яё])(?:(?:${ORDINALS})[а-яё]*|${CARDINALS})\\s+глав`, 'iu'),
  new RegExp(`(?<![а-яё])глав[а-яё]*\\s+(?:${CARDINALS})(?![а-яё])`, 'iu')
];
// A text as the reader sees it: spaces of every kind are spaces, tags are gone.
const plain = code => code.replace(/\\u00a0|\\n|&nbsp;|&#160;|\$\{NB\}/gi, ' ').replace(/<\/?[a-z][^<>]*>/gi, '');
const byHand = code => BY_HAND.map(pattern => plain(code).match(pattern)).filter(Boolean).map(([found]) => found);
const withoutComments = code => code.replace(/^\s*\/\/.*$/gm, '');

test('no text of the site and of the archive holds a number of a chapter', () => {
  for (const text of ['Глава 6', 'в главе\\u00a011', 'Для глав${NB}1–10', 'главы&nbsp;<strong>5</strong>', 'глава\u00a05', 'курс из 11 глав', 'в 6-й главе', 'в пятой главе', 'одиннадцать глав']) {
    assert.ok(byHand(text).length, `the check itself: ${text}`);
  }
  for (const text of ['глава ${number}', 'главы${NB}${Course.chapterNumber(\'ch02\')}', 'для глав 1–${last}', 'в первой главе', 'в последней главе', 'Главная мысль 5']) assert.deepEqual(byHand(text), [], text);

  const book = 'хватит глав\\u00a01–3: введение'; // these are the chapters of Pro Git
  const files = ['index.html', 'README.md', ...filesOf('assets/js').filter(file => file.endsWith('.js')), ...filesOf('practice').filter(file => /\.(md|py)$/.test(file))];
  assert.ok(files.length > 60);
  for (const file of files) assert.deepEqual(byHand(read(file).replace(book, '')), [], file);
});

test('no address of a step, no comment and no chapter holds a number', () => {
  for (const file of ['index.html', ...filesOf('assets').filter(name => /\.(js|css)$/.test(name))]) {
    assert.doesNotMatch(withoutComments(read(file)), /#\/\d/, file);
    assert.doesNotMatch(read(file), /\bchapters? \d/i, `${file}: name a chapter by its id`);
  }
  assert.doesNotMatch(read('assets/js/content/outline.js'), /number:/);
  loadCourse((src, code) => (src.includes('/chapters/')
    ? `{ const add = Course.addChapter; Course.addChapter = chapter => { if ('number' in chapter) throw new Error('${src}: the number comes from Course.outline'); add(chapter); };\n${code}\nCourse.addChapter = add; }`
    : code));
});

test('an unknown chapter or step stops the loading', () => {
  const { chapterNumber, stepHref } = loadCourse();
  assert.throws(() => chapterNumber('ch99'), /no chapter "ch99"/);
  assert.throws(() => stepHref('ch99'), /no chapter "ch99"/);
  assert.throws(() => stepHref('ch01', 'nothing'), /no step "nothing" in ch01/);
  assert.throws(() => loadCourse((src, code) => (src.endsWith('ch11.js') ? code.replace(`to('ch09', 'return'`, `to('ch09', 'retrun'`) : code)), /no step "retrun" in ch09/);
});

test('words that name a place without a number are still true', () => {
  const { outline } = loadCourse();
  assert.equal(outline[0].id, 'ch01', '«В первой главе овец никто не посчитал», ui/finish.js');
  assert.equal(outline.at(-1).id, 'ch11', '«в последней главе», README.md and practice/README.md');
  assert.match(read('practice/README.md'), /в последней главе/);
});

// ---------- A new chapter in the middle ----------

const NEW = { id: 'new', title: 'Новая глава', question: 'Что нового?' };

// The course with one more chapter before the given one: a line in the outline and a file after the one of the chapter that stood there.
function courseWithNew(before) {
  const { outline } = loadCourse();
  const previous = outline[outline.findIndex(({ id }) => id === before) - 1].id;
  const chapter = { id: NEW.id, title: NEW.title, minutes: 5, steps: Array.from({ length: 6 }, (_, i) => ({ id: `n${i}`, tag: 'Новое', title: 'Новый шаг', body: '' })) };
  return loadCourse((src, code) => {
    if (src.endsWith('outline.js')) return code.replace(`    { id: '${before}'`, `    ${JSON.stringify(NEW)},\n$&`);
    if (src.endsWith(`/chapters/${previous}.js`)) return `${code}\nCourse.addChapter(${JSON.stringify(chapter)});`;
    return code;
  });
}

function storeWith(Course, state) {
  const saved = JSON.stringify(state);
  return Course.createStore({ getItem: key => (key === 'agent-said-done:v1' ? saved : null), setItem() {}, removeItem() {} });
}
const doneState = ids => ({ version: 1, chapters: Object.fromEntries(ids.map(id => [id, { done: true }])) });

function draw(Course, view, state) {
  const nothing = { addEventListener() {}, querySelectorAll: () => [] };
  const el = { innerHTML: '', firstElementChild: nothing, querySelector: () => (view === 'finish' ? null : nothing) };
  Course.pages[view](el, { store: storeWith(Course, state), chapters: Course.chapters, route: { view } });
  return el.innerHTML;
}

// Everything with numbers and addresses in it. The new chapter is left out.
function textsOf(Course, ids) {
  const isOld = ({ id }) => id !== NEW.id;
  const links = Course.links.map(link => ({ ...link, why: link.why.replace(/глав\u00a01–3/, '') })); // the chapters of Pro Git
  return JSON.stringify({
    chapters: Course.chapters.filter(isOld).map(({ number, ...chapter }) => ({ chapter, place: `глава ${number}` })),
    data: [Course.glossary, links, Course.memos, Course.prepare],
    glossary: Course.glossary.map(term => Course.terms.explainedIn(term, Course.chapters)),
    search: ids.map(id => Course.siteSearch(`глава ${Course.chapterNumber(id)}`)[0]),
    rows: Course.shell.rows({ chapters: {} }, Course.chapters).filter(isOld).map(({ number, href }) => [`глава ${number}`, href]),
    prepare: draw(Course, 'prepare', { version: 1, prepared: Course.prepare.steps.map(({ id }) => id), chapters: {} }),
    finish: draw(Course, 'finish', doneState([NEW.id, ...ids.slice(-1)])),
    home: draw(Course, 'home', { version: 1, chapters: {} }).match(/<p class="muted home__prepare">.*?<\/p>/)[0]
  });
}

// The same texts with the ids of the chapters in place of their numbers.
function withIds(Course, text) {
  const idOf = number => (Course.outline[number - 1] || { id: `no chapter ${number}` }).id;
  return text.replace(/#\/(\d+)\//g, (all, number) => `#/${idOf(number)}/`)
    .replace(/(глав[а-я]*[\s\u00a0]+)(\d+)(?:–(\d+))?/gi, (all, word, from, to) => word + (to ? `${from}–${idOf(to)}` : idOf(from)));
}

test('a chapter in any place of the outline moves the numbers, the addresses and nothing else', () => {
  const site = loadCourse();
  const ids = site.outline.map(({ id }) => id);
  const expected = withIds(site, textsOf(site, ids));
  assert.ok(expected.includes('#/ch09/7') && expected.includes('глава\u00a0ch05') && expected.includes('глав\u00a01–subagents'), 'the check sees numbers');

  for (const [index, id] of ids.entries()) {
    if (!index) continue;
    const Course = courseWithNew(id);
    assert.deepEqual(Course.outline.map(row => row.id), ids.toSpliced(index, 0, NEW.id));
    assert.deepEqual(Course.outline.map(({ number }) => number), Course.outline.map((row, place) => place + 1));
    assert.deepEqual(Course.chapters.map(chapter => [chapter.id, chapter.number]), Course.outline.map(row => [row.id, row.number]));
    // Before the last chapter the range «1–10» ends with the new one.
    const texts = withIds(Course, textsOf(Course, ids));
    assert.equal(id === ids.at(-1) ? texts.replaceAll(`1–${NEW.id}`, `1–${ids[index - 1]}`) : texts, expected, `before ${id}`);
  }
});

test('with a new chapter before ch05 the pages show the new numbers', () => {
  const site = loadCourse();
  const place = site.chapterNumber('ch05'); // the new chapter takes it
  const Course = courseWithNew('ch05');
  const total = Course.outline.length;
  const last = Course.chapterNumber('ch11');
  assert.equal(total, site.outline.length + 1);
  assert.deepEqual([Course.chapterNumber('ch04'), Course.chapterNumber(NEW.id), Course.chapterNumber('ch05'), last], [site.chapterNumber('ch04'), place, place + 1, total]);

  const home = draw(Course, 'home', { version: 1, chapters: {} });
  assert.match(home, new RegExp(`0 из ${total} глав`));
  assert.match(home, new RegExp(`Для главы\u00a0${last} понадобятся`));
  assert.deepEqual([...home.matchAll(/class="map__item" href="([^"]+)"/g)].map(([, href]) => href), Course.outline.map((row, index) => `#/${index + 1}/1`));

  const prepare = draw(Course, 'prepare', { version: 1, prepared: Course.prepare.steps.map(({ id }) => id), chapters: {} });
  assert.match(prepare, new RegExp(`Для глав\u00a01–${last - 1} ничего`));
  assert.ok(prepare.includes(`<a href="#/${last}/1">Перейти к главе\u00a0${last}</a>`));

  const finish = draw(Course, 'finish', doneState(['ch01', 'ch02']));
  assert.match(finish, new RegExp(`Пройдено глав: 2 из\u00a0${total}\\.`));
  assert.ok(finish.includes(`<a href="#/${place}/1">Глава\u00a0${place}. «Новая глава»</a>`) && finish.includes(`<a href="#/${place + 1}/1">Глава\u00a0${place + 1}. `));

  const { back, next } = Course.shell.neighbours(Course.chapters, { view: 'step', chapter: place, step: 6 });
  assert.deepEqual([back, next], [{ view: 'step', chapter: place, step: 5 }, { view: 'step', chapter: place + 1, step: 1 }]);
  const task = Course.chapters.find(({ id }) => id === 'ch11').steps.find(step => step.task).task;
  assert.ok(task.variants[0].parts[0].checklist.every(({ href }) => href.startsWith(`#/${last}/`)));
});

test('the progress from before the new chapter is kept, and the reader goes on in the same chapter', () => {
  const chapters = { ch01: { done: true, step: 7 }, ch02: { done: true }, ch03: { done: true }, ch04: { done: true }, ch05: { step: 3, attempts: 1, variant: 1 }, ch11: { step: 2 } };
  const state = { version: 1, agent: 'claude', theme: 'light', os: 'macos', prepared: ['tools'], last: { chapter: 'ch05', step: 3 }, chapters };
  const place = loadCourse().chapterNumber('ch05');
  const Course = courseWithNew('ch05');

  const opened = storeWith(Course, state);
  const loaded = Course.createStore(undefined);
  assert.equal(loaded.import(JSON.stringify(state)).ok, true);
  for (const store of [opened, loaded]) {
    assert.ok(!store.damaged);
    assert.deepEqual([store.get().chapters, store.get().last], [chapters, state.last]);
    assert.deepEqual(Course.shell.primaryAction(store.get(), Course.chapters), { label: `Продолжить: глава ${place + 1},`, title: '«Как устроен скрипт»', href: `#/${place + 1}/3` });
    assert.equal(Course.shell.courseSummary(store.get()).done, 4);
  }

  // An old bookmark opens the chapter that has this number now.
  const route = Course.router.parse(`#/${place}/3`, Course.chapters);
  assert.deepEqual(route, { view: 'step', chapter: place, step: 3 });
  assert.equal(Course.chapters.find(({ number }) => number === route.chapter).id, NEW.id);
  assert.deepEqual(Course.router.parse(`#/${place}/9`, Course.chapters), { view: 'step', chapter: place, step: 6 });
});
