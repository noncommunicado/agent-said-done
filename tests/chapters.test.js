'use strict';

// Rules for every chapter of the site. New chapters are covered as soon as they are in index.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadCourse } = require('./helpers/load.js');
const { rightAnswer, carelessAnswers } = require('./helpers/answers.js');

const Course = loadCourse();
const ids = list => list.map(item => item.id);
const known = { terms: ids(Course.glossary), links: ids(Course.links), scenes: Course.scene.types() };
const chapter = id => Course.chapters.find(item => item.id === id);
const taskOf = ({ steps }) => steps.find(step => step.task).task;

test('the site has the chapters of the contents from the first one on, without gaps', () => {
  assert.ok(Course.chapters.length >= 10);
  assert.deepEqual(ids(Course.chapters), ids(Course.outline).slice(0, Course.chapters.length));
  for (const { id, title } of Course.chapters) assert.equal(title, Course.outline.find(item => item.id === id).title);
});

test('every term is explained in the chapter that the glossary names', () => {
  assert.equal(Course.glossary.length, 55);
  for (const { id, chapter: place } of Course.glossary) assert.ok(JSON.stringify(chapter(place).steps).includes(`data-term=\\"${id}\\"`), `${id}: ${place}`);
});

test('a term is marked in the same way everywhere: the link is on the Russian words, the English ones follow in brackets', () => {
  for (const { id, steps } of Course.chapters) {
    const text = JSON.stringify(steps);
    assert.doesNotMatch(text, /\(<a [^>]*data-term/, id);
    assert.doesNotMatch(text, /data-term=[^>]*><span class=\\"keep/, `${id}: the line under a term does not reach into .keep, put the class on the link`);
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

// ---------- ch01 ----------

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

// ---------- ch02 and ch03 ----------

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

// ---------- ch04 ----------

const textOf = html => html.replaceAll('<wbr>', '').replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

test('ch04: either part alone does not earn the credit', () => {
  for (const { parts } of taskOf(chapter('ch04')).variants) {
    const right = parts.map(rightAnswer);
    assert.equal(parts.length, 2);
    for (const [answers, ok] of [[right, true], [[right[0], []], false], [[[], right[1]], false]]) {
      assert.equal(Course.grading.submit({}, { parts }, answers).ok, ok);
    }
  }
});

test('ch04: the extra change is the check of the program name, and it is not the only removed line', () => {
  for (const { parts: [{ items }] } of taskOf(chapter('ch04')).variants) {
    for (const { text, correct } of items) assert.equal(/^- *(?:if .*PROGRAM|name = .*package\.name)/.test(textOf(text)), correct, text);
    assert.ok(items.some(({ text, correct }) => !correct && textOf(text).startsWith('-')));
  }
});

test('ch04: the caption of the right snapshot is not the same in both variants', () => {
  const captions = taskOf(chapter('ch04')).variants.map(({ parts: [, { items }] }) => textOf(items.find(({ correct }) => correct).text).match(/«.*?»/)[0]);
  assert.equal(new Set(captions).size, captions.length);
});

test('ch04: the snapshot to go back to is the latest one whose output is the expected one', () => {
  for (const { facts, parts: [, { items }] } of taskOf(chapter('ch04')).variants) {
    const hosts = text => textOf(text).match(/PC-\d+/g).sort().join(', ');
    const expected = hosts(facts.rows.at(-1)[1]);
    const outputs = items.map(({ text }) => hosts(text.split('вывод: ')[1]));
    assert.equal(items.length, 4);
    assert.equal(items.findIndex(({ correct }) => correct), outputs.lastIndexOf(expected));
    assert.ok(outputs.indexOf(expected) < outputs.lastIndexOf(expected), 'an earlier snapshot works too');
  }
});

// ---------- ch05 ----------

test('ch05: the answers are those of the correct script', () => {
  const parse = text => {
    const [, host, name, version, status] = textOf(text).match(/^(\S+) (\S+) (без версии|\S+) установка: (успешно|ошибка, код \d+)$/);
    return { host, name, version: version === 'без версии' ? null : version, status: status === 'успешно' ? 0 : Number(status.match(/\d+/)[0]) };
  };
  for (const { parts: [{ items }] } of taskOf(chapter('ch05')).variants) {
    const { report, manual } = Course.sim.run('correct', items.map(({ text }) => parse(text)));
    assert.equal(items.length, 5);
    for (const { id, bucket } of items) assert.equal(bucket, report.includes(id) ? 'REPORT' : manual.includes(id) ? 'CHECK MANUALLY' : 'молчать', id);
  }
});

test('ch05: every line of Python is a line of the practice script', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'practice', 'find_software.py'), 'utf8').split('\n').map(line => line.replace(/ {2}#.*/, '').trim());
  const { steps } = chapter('ch05');
  const quoted = steps.flatMap(({ code, scene }) => [
    ...(code && code.lang === 'python' ? code.lines : []),
    ...(scene && scene.props.lang === 'python' ? scene.props.rows.map(row => row.code) : [])
  ]);
  assert.ok(quoted.length > 10);
  for (const line of quoted) assert.ok(script.includes(line.replace(/ {2}#.*/, '').trim()), line);
});

// ---------- ch06 and ch07 ----------

const sceneOf = (id, step) => chapter(id).steps.find(item => item.id === step).scene;

const textOfPieces = () => sceneOf('ch06', 'proof').props.pieces.join('').replace(/\u00a0/g, ' ');

test('ch06: the whole request answers everything the earlier chapters showed was missing', () => {
  const text = textOfPieces();
  for (const part of [/только об успешных/, /как целые числа: 5\.10 новее 5\.2, потому что 10 больше 2/, /версии нет.*CHECK MANUALLY/, /Меняй только <code>find_software\.py/, /на файле <code>example\.jsonl<\/code> с вымышленными записями, другие логи не открывай.*команду и её полный вывод/]) assert.match(text, part);
  assert.deepEqual([...text.matchAll(/<li>(.*?)<\/li>/g)].map(([, item]) => item.replace(/<[^>]*>/g, '')), [
    'PC-011, NetPult 5.1, успешно — сообщить', 'PC-017, NetPult 5.1.3, успешно — сообщить', 'PC-012, NetPult 5.2, успешно — молчать', 'PC-014, NetPult 5.10, успешно — молчать',
    'PC-019, NetPult 4.9, ошибка 1603 — молчать', 'PC-021, Zip 1.0, успешно — молчать', 'PC-023, NetPult без версии, успешно — проверить вручную'
  ]);
});

test('ch06: the output at the end is what the examples of the request promise', () => {
  const { reply } = sceneOf('ch06', 'proof').props;
  assert.deepEqual(reply.code.lines.slice(1), ['REPORT', 'PC-011', 'PC-017', 'CHECK MANUALLY', 'PC-023']);
});

test('ch06: the same text grows from step to step, and every piece leaves the agent fewer things to guess', () => {
  const steps = ['gaps', 'goal', 'criteria', 'examples', 'limits', 'proof'].map(step => sceneOf('ch06', step).props);
  assert.deepEqual(steps.map(({ guesses }) => guesses.filter(({ state }) => state === 'open').length), [8, 7, 4, 3, 2, 0]);
  steps.slice(2).forEach(({ pieces }, i) => assert.deepEqual(pieces.slice(0, -1), steps[i + 1].pieces));
  assert.deepEqual(sceneOf('ch06', 'whole').props.pieces.map(({ text }) => text), steps.at(-1).pieces);
  assert.match(chapter('ch06').steps.find(({ id }) => id === 'proof').body, /каждый из восьми вопросов/);
});

test('ch06: a request is one text of a chat: it has no headings', () => {
  for (const { pieces } of ['gaps', 'goal', 'criteria', 'examples', 'limits', 'proof'].map(step => sceneOf('ch06', step).props)) assert.doesNotMatch(pieces.join(''), /<h\d|<strong>|class="tag"/);
});

test('a live conversation starts with the reader, and everything is said when the last message is sent', () => {
  const live = Course.chapters.flatMap(({ steps }) => steps).filter(({ scene }) => scene?.type === 'chat' && scene.props.live);
  assert.ok(live.length);
  for (const { scene } of live) {
    const { messages } = scene.props;
    const mine = messages.filter(({ from }) => from === 'you').length;
    const said = sent => (Course.scene.draw(scene, false, { sent }).match(/chat__message chat__message--/g) || []).length;
    assert.equal(messages[0].from, 'you');
    assert.deepEqual([said(0), said(mine)], [0, messages.length]);
  }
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
  const expected = JSON.stringify(sceneOf('ch07', 'before').props).match(/PC-\d+/g);
  assert.deepEqual(expected, ['PC-011', 'PC-017']);
  for (const host of expected) assert.match(chapter('ch07').steps.find(({ id }) => id === 'before').body, new RegExp(host));
  assert.equal(sceneOf('ch07', 'flock').props.sheep.length, 7);
  assert.equal(sceneOf('ch07', 'flock').props.sheep.filter(({ mark }) => mark).length, 2);
});

test('ch07: on the step about failed installations only the old version gives the script away', () => {
  const [old, safe] = sceneOf('ch07', 'failed').props.records;
  assert.deepEqual([old.version, old.stop, old.mark], ['4.9', undefined, 'bad']);
  assert.deepEqual([safe.version, safe.stop, safe.mark], ['6.0', 2, undefined]);
});

test('gatekeeper, headcount and cards: wrong props are errors that name the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, true);
  assert.throws(draw('gatekeeper', { sheep: [{}] }), /gatekeeper: 1 sheep, the fold is for 7/);
  assert.throws(draw('gatekeeper', { sheep: Array(7).fill({}) }), /gatekeeper: no sheep with a mark/);
  assert.throws(draw('headcount', { sheep: 7, question: ['А'], answer: ['Б'], gone: 'В' }), /headcount: 7 sheep in the pen, 1 to 6 are possible/);
  const card = { tag: 'host.name', code: 'PC-014' };
  assert.doesNotThrow(draw('cards', { title: 'Запись', cards: [card] }));
  assert.throws(draw('cards', { cards: [card] }), /cards: no title/);
  assert.throws(draw('cards', { title: 'Запись', cards: [] }), /cards: no cards/);
  assert.throws(draw('cards', { title: 'Запись', cards: [card, { tag: 'host.ip' }] }), /cards: card 2 has no code/);
});

// ---------- ch10 ----------

test('ch10: real records are never connected, not even for reading', () => {
  for (const variant of bucketsOf('ch10')) {
    for (const id of ['prod-elk', 'exports', 'real-mail']) assert.equal(variant[id], 'Нельзя', id);
    for (const id of ['practice-folder', 'open-docs', 'test-elk']) assert.equal(variant[id], 'Можно', id);
    for (const id of ['shared-write', 'unknown-server']) assert.equal(variant[id], 'Сначала спросить', id);
  }
  const texts = taskOf(chapter('ch10')).variants.flatMap(({ parts: [part] }) => part.items.map(({ text }) => text));
  assert.equal(new Set(texts).size, texts.length);
});

test('ch10: the switches change what the agent sees and what leaves the computer', () => {
  const { scene } = chapter('ch10').steps.find(({ id }) => id === 'try');
  const text = on => textOf(Course.scene.draw(scene, true, on && { on }).split('data-access-outcome')[1]);
  assert.match(text(), /скрипт и вымышленные логи .*реальных записей там нет/);
  assert.match(text(['files', 'elk']), /реальные записи из логов.*ваш запрос и реальные записи/);
  assert.match(text([]), /Агент увидит только ваш запрос Агент сможет только ответить текстом/);
});

test('ch10: whatever is switched on, the picture keeps its size, and a line comes only from a tool that is plugged in', () => {
  const { scene } = chapter('ch10').steps.find(({ id }) => id === 'try');
  const ids = scene.props.tools.map(({ id }) => id);
  const sizes = new Set();
  for (let mask = 0; mask < 2 ** ids.length; mask += 1) {
    const on = ids.filter((_, i) => mask & 2 ** i);
    const html = Course.scene.draw(scene, true, { on });
    sizes.add(html.match(/viewBox="([^"]*)"/)[1]);
    assert.equal((html.match(/>Подключено</g) || []).length, on.length, `${on}`);
    assert.equal(html.includes('scheme__link--accent'), on.includes('elk'), `real records: ${on}`);
  }
  assert.equal(sizes.size, 1, [...sizes].join(', '));
});

test('ch10: MCP is a protocol in the pictures, not a socket', () => {
  for (const { id, scene } of chapter('ch10').steps.filter(step => step.scene)) assert.doesNotMatch(JSON.stringify(scene.props), /разъ[её]м|гнезд|гнёзд/i, id);
});

// ---------- skills and subagents ----------

test('skills: a one-off wish, a rule for every task and a procedure go to three different places', () => {
  for (const variant of bucketsOf('skills')) {
    for (const id of ['this-task', 'one-file']) assert.equal(variant[id], 'Запрос', id);
    for (const id of ['files', 'project', 'python']) assert.equal(variant[id], 'Правила', id);
    for (const id of ['accept', 'review', 'release']) assert.equal(variant[id], 'Скилл', id);
  }
});

test('skills: the file that is shown is the one that the conversation runs', () => {
  const [name, , ...steps] = sceneOf('skills', 'inside').props.rows.map(({ code }) => code);
  assert.equal(name, 'name: show-work');
  assert.equal(steps.length, 5);
  const said = JSON.stringify(sceneOf('skills', 'proof').props.messages);
  assert.match(said, /show-work/);
  for (const command of ['git status -u', 'git diff']) assert.ok(steps.join().includes(command), command);
});

test('subagents: real logs and decisions stay with the reader', () => {
  for (const variant of bucketsOf('subagents')) {
    for (const id of ['real-logs', 'expected', 'decision']) assert.equal(variant[id], 'Вы сами', id);
    for (const id of ['fresh-look', 'long-read']) assert.equal(variant[id], 'Саб-агент', id);
    for (const id of ['small-edit', 'our-talk', 'next-step']) assert.equal(variant[id], 'Агент', id);
  }
});

test('subagents: the output in the conversation shows the mistake that the subagent has missed', () => {
  const { messages } = sceneOf('subagents', 'proof').props;
  const { lines } = messages.findLast(({ code }) => code).code;
  const { report, manual } = Course.sim.run('correct', [
    { host: 'PC-011', name: 'NetPult', version: '5.1', status: 0 }, { host: 'PC-014', name: 'NetPult', version: '5.10', status: 0 }
  ]);
  assert.deepEqual([report, manual], [['PC-011'], []]);
  assert.deepEqual(lines, ['REPORT', 'PC-011', 'PC-014', 'CHECK MANUALLY']);
});

test('skills and subagents: the situations of the two variants are told in different words', () => {
  for (const id of ['skills', 'subagents']) {
    const texts = taskOf(chapter(id)).variants.flatMap(({ parts: [part] }) => part.items.map(({ text }) => text));
    assert.equal(new Set(texts).size, texts.length, id);
  }
});

// ---------- ch11 ----------

test('ch11: the commands are those of the practice project, and the numbers in the answers are its numbers', () => {
  const read = name => fs.readFileSync(path.join(__dirname, '..', 'practice', name), 'utf8');
  const guides = chapter('ch11').steps.filter(({ scene }) => scene && scene.type === 'guide').map(({ scene }) => scene.props);
  const commands = guides.flatMap(({ rows }) => rows.flatMap(row => row.commands || [])).flatMap(command => (typeof command === 'string' ? [] : Object.values(command)));
  const readme = read('README.md');
  assert.ok(commands.length > 6);
  for (const command of commands.filter(text => text.startsWith('python '))) assert.ok(readme.includes(`\n${command}\n`), command);
  for (const command of commands.filter(text => text.startsWith('python3 '))) assert.ok(readme.includes(command.replace('python3', 'python')), command);

  const admins = read('logs/training.jsonl').match(/"ADM-/g).length;
  const rows = read('expected.md').match(/^\| PC-/gm).length;
  const text = JSON.stringify(guides);
  assert.equal(admins, 4);
  assert.match(text, /в логах четыре/);
  for (const [, number] of text.matchAll(/(\d+) строк|из (?=\d+\.)/g)) if (number) assert.equal(Number(number), rows + admins);
  assert.match(text, new RegExp(`Ran ${read('test_find_software.py').match(/^ {4}def test_/gm).length} tests`));
});

test('ch11: the order of the steps is the order of the addresses, and every item of the checklist leads to its step', () => {
  const { steps } = chapter('ch11');
  for (const { href, step } of taskOf(chapter('ch11')).variants[0].parts[0].checklist) {
    assert.equal(href, Course.stepHref('ch11', steps[step - 1].id));
    assert.equal(steps[step - 1].scene.type, 'guide');
  }
});

// ---------- Scenes ----------

test('guide: a missing part is an error that names the problem', () => {
  const guide = props => () => Course.scene.draw({ type: 'guide', props: { title: 'Часть', done: 'Всё', rows: [{ title: 'Шаг', text: 'Текст' }], ...props } }, true);
  assert.doesNotThrow(guide({}));
  assert.throws(guide({ title: '' }), /guide: no title/);
  assert.throws(guide({ done: undefined }), /guide: no done/);
  assert.throws(guide({ rows: [] }), /guide: no rows/);
  assert.throws(guide({ rows: [{ title: 'Шаг', text: 'Текст' }, { title: 'Шаг' }] }), /guide: row 2 has no text/);
});

test('sorter: a wrong number of frames or a wrong stop is an error that names the problem', () => {
  const sorter = (count, records) => () => Course.scene.draw({ type: 'sorter', props: { frames: Array.from({ length: count }, (_, i) => ({ lines: [`№ ${i + 1}`] })), records } }, true);
  assert.doesNotThrow(sorter(2, [{ version: '5.1' }, { name: 'Zip', version: '1.0', stop: 2 }]));
  for (const count of [0, 4]) assert.throws(sorter(count, [{ version: '5.1' }]), new RegExp(`sorter: ${count} frames, 1 to 3 are possible`));
  for (const stop of [0, 3, 1.5, '1']) assert.throws(sorter(2, [{ version: '5.1', stop }]), /sorter: record "NetPult 5\.1" has stop .*, 1 to 2 are possible/);
  assert.throws(sorter(1, []), /sorter: no records/);
});

test('sorter: a record that passes every condition gets «да», one that stops gets «нет»', () => {
  for (const [id, step] of [['ch01', 'case'], ['ch01', 'rule'], ['ch01', 'proof'], ['ch11', 'case']]) {
    const scene = sceneOf(id, step);
    const words = [...Course.scene.draw(scene, true).matchAll(/>(да|нет)</g)].map(([, word]) => word);
    const stopped = scene.props.records.filter(({ stop }) => stop).length;
    assert.equal(words.filter(word => word === 'нет').length, stopped, `${id} ${step}: ${words}`);
    assert.ok(words.filter(word => word === 'да').length >= scene.props.records.length - stopped, `${id} ${step}: ${words}`);
  }
});

test('tools: a wrong number of parts is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, false);
  const named = count => Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}`, thing: 'lens' }));
  for (const count of [1, 4]) assert.throws(draw('tools', { tools: named(count) }), new RegExp(`tools: ${count} tools, 2 or 3 are possible`));
});

test('in chapter 1 one sheep of the flock of chapter 7 is missing', () => {
  assert.equal(sceneOf('ch01', 'flock').props.sheep, sceneOf('ch07', 'flock').props.sheep.length - 1);
});

test('no JSON is typed into a text: a scene, a hint and a term give the value, and it is shown in a block of code', () => {
  const texts = JSON.stringify([Course.chapters, Course.glossary, Course.agents, Course.memos], (key, value) => (key === 'json' ? undefined : value));
  assert.doesNotMatch(texts, /\{ ?(?:\\"|&quot;)[\w@.-]+(?:\\"|&quot;):/);
});
