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
  for (const { id, number, title } of Course.chapters) {
    const row = Course.outline.find(item => item.id === id);
    assert.deepEqual([number, title], [row.number, row.title]);
  }
});

test('every term is explained in the chapter that the glossary names', () => {
  assert.equal(Course.glossary.length, 40);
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

// ---------- Chapter 4 ----------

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

// ---------- Chapter 5 ----------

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

// ---------- Chapters 6 and 7 ----------

const sceneOf = (id, step) => chapter(id).steps.find(item => item.id === step).scene;

test('ch06: the whole request answers everything the earlier chapters showed was missing', () => {
  const { text } = sceneOf('ch06', 'proof').props.messages[0];
  for (const part of [/только об успешных/, /как числа: 5\.10 новее/, /версии нет.*CHECK MANUALLY/, /Меняй только <code>find_software\.py/, /на файле <code>example\.jsonl<\/code> с вымышленными записями, другие логи не открывай.*команду и её полный вывод/]) assert.match(text, part);
  const rows = [...text.matchAll(/<tr[^>]*><td[^>]*><div>(.*?)<\/div><\/td><td[^>]*><div>(.*?)<\/div><\/td><\/tr>/g)].map(([, record, answer]) => [record.replace(/\u00a0/g, ' '), answer]);
  assert.deepEqual(rows, [
    ['NetPult 5.1, успешно', 'сообщить'], ['NetPult 5.1.3, успешно', 'сообщить'], ['NetPult 5.2, успешно', 'молчать'], ['NetPult 5.10, успешно', 'молчать'],
    ['NetPult 4.9, ошибка 1603', 'молчать'], ['Zip 1.0, успешно', 'молчать'], ['NetPult без версии, успешно', 'проверить вручную']
  ]);
});

test('ch06: the agent has fewer things to guess with every part of the request', () => {
  const open = ['gaps', 'goal', 'criteria', 'limits'].map(step => sceneOf('ch06', step).props.guesses.filter(({ closed }) => !closed).length);
  assert.deepEqual(open, [8, 7, 4, 2]);
  assert.match(chapter('ch06').steps.find(({ id }) => id === 'proof').body, /каждый из восьми вопросов/);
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
  const { expected } = sceneOf('ch07', 'before').props;
  assert.deepEqual(expected, ['PC-011', 'PC-017']);
  for (const host of expected) assert.match(chapter('ch07').steps.find(({ id }) => id === 'before').body, new RegExp(host));
  assert.equal(sceneOf('ch07', 'flock').props.sheep.length, 7);
  assert.equal(sceneOf('ch07', 'flock').props.sheep.filter(({ mark }) => mark).length, 2);
});

test('ch07: on the step about failed installations only the old version gives the script away', () => {
  assert.deepEqual(sceneOf('ch07', 'failed').props.records, [{ version: '4.9', outcome: 'failed', state: 'struck' }, { version: '6.0', outcome: 'failed', stop: 2 }]);
});

test('ch07: the rulers show the order of numbers and of text, and the scripts split them there', () => {
  const report = (script, versions) => versions.filter(version => Course.sim.run(script, [{ host: 'PC-1', name: 'NetPult', version, status: 0 }]).report.length);
  const check = ({ versions, split }, script) => assert.deepEqual(report(script, versions), versions.slice(0, split), script);
  const [border] = sceneOf('ch07', 'border').props.rulers;
  check(border, 'correct');
  assert.equal(border.versions[border.split], '5.2');
  const [numbers, text] = sceneOf('ch07', 'trap').props.rulers;
  check(numbers, 'correct');
  check(text, 'text-compare');
  assert.deepEqual([...numbers.versions].sort(), text.versions);
  assert.deepEqual([numbers.mark, text.mark], [{ at: '5.10', sign: 'ok' }, { at: '5.10', sign: 'bad' }]);
});

test('gatekeeper, ruler and sessions: wrong numbers are errors that name the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, true);
  assert.throws(draw('gatekeeper', { sheep: [{}] }), /gatekeeper: 1 sheep, the fold is for 7/);
  assert.throws(draw('gatekeeper', { sheep: Array(7).fill({}) }), /gatekeeper: no sheep with a mark/);
  assert.throws(draw('ruler', { sides: [['a'], ['b']], rulers: [{ versions: ['5.1', '5.2'], split: 2 }] }), /ruler: split 2 of 2 versions/);
  assert.throws(draw('sessions', { desks: [] }), /sessions: 0 desks instead of 2/);
  assert.throws(draw('sessions', { desks: [{ text: 'А', sheets: [], litter: 9 }, { text: 'Б', sheets: [] }] }), /sessions: at most 4 crumpled drafts/);
});

// ---------- Chapter 10 ----------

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

test('ch10: whatever is switched on, the picture keeps its size, and a page comes only from a tool that is plugged in', () => {
  const { scene } = chapter('ch10').steps.find(({ id }) => id === 'try');
  const ids = scene.props.tools.map(({ id }) => id);
  const sizes = new Set();
  for (let mask = 0; mask < 2 ** ids.length; mask += 1) {
    const on = ids.filter((_, i) => mask & 2 ** i);
    const html = Course.scene.draw(scene, true, { on });
    sizes.add(html.match(/viewBox="([^"]*)"/)[1]);
    for (const { id, name } of scene.props.tools) assert.ok(html.includes(`${name}: ${on.includes(id) ? '' : 'не '}подключено`), `${name}: ${on}`);
    assert.equal(html.includes('iso__cable--accent'), on.includes('elk'), `real records: ${on}`);
  }
  assert.equal(sizes.size, 1, [...sizes].join(', '));
});

test('ch10: MCP is a protocol in the pictures, not a socket', () => {
  for (const { id, scene } of chapter('ch10').steps.filter(step => step.scene)) assert.doesNotMatch(JSON.stringify(scene.props), /разъ[её]м|гнезд|гнёзд/i, id);
});

// ---------- Chapter 11 ----------

test('journey: a wrong number of parts is an error that names the problem', () => {
  const journey = parts => () => Course.scene.draw({ type: 'journey', props: { parts, answers: 'Ответы', script: 'Скрипт' } }, true);
  assert.doesNotThrow(journey(['1', '2', '3', '4']));
  assert.throws(journey(['1', '2', '3']), /journey: 3 parts, 4 are needed/);
});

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
    assert.equal(href, `#/11/${step}`);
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

test('mcp: a wrong number of servers is an error that names the problem', () => {
  const mcp = count => () => Course.scene.draw({ type: 'mcp', props: { host: { text: 'Агент' }, servers: Array.from({ length: count }, (_, i) => ({ text: `${i}` })) } }, true);
  for (const count of [2, 3]) assert.doesNotThrow(mcp(count));
  for (const count of [1, 4]) assert.throws(mcp(count), new RegExp(`mcp: ${count} servers, 2 or 3 are possible`));
});

test('timeline: wrong numbers of snapshots are errors that name the problem', () => {
  const timeline = props => () => Course.scene.draw({ type: 'timeline', props: { snapshots: [{ id: 'a' }, { id: 'b' }], ...props } }, true);
  assert.doesNotThrow(timeline({ back: 1, branch: { from: 2, snapshots: [{ id: 'c' }] } }));
  assert.throws(timeline({ snapshots: [{ id: 'a' }] }), /timeline: 1 snapshots, 2 to 4 are possible/);
  assert.throws(timeline({ back: 2 }), /timeline: back is 2, 1 to 1 are possible/);
  assert.throws(timeline({ branch: { from: 3, snapshots: [{ id: 'c' }] } }), /timeline: the branch starts from 3, 1 to 2 are possible/);
});

test('blocks: a link to a block that is not there names it', () => {
  const props = { title: 'x', blocks: [{ id: 'a', at: [0, 0, 0], size: [1, 1, 1] }], links: [{ from: 'a', to: 'b' }] };
  assert.throws(() => Course.scene.draw({ type: 'blocks', props }, true), /blocks: no block "b"/);
});

test('sorter: a wrong number of frames or a wrong stop is an error that names the problem', () => {
  const sorter = (count, records) => () => Course.scene.draw({ type: 'sorter', props: { frames: Array.from({ length: count }, (_, i) => ({ lines: [`№ ${i + 1}`] })), records } }, true);
  assert.doesNotThrow(sorter(2, [{ version: '5.1' }, { name: 'Zip', version: '1.0', stop: 2 }]));
  for (const count of [0, 4]) assert.throws(sorter(count, [{ version: '5.1' }]), new RegExp(`sorter: ${count} frames, 1 to 3 are possible`));
  for (const stop of [0, 3, 1.5, '1']) assert.throws(sorter(2, [{ version: '5.1', stop }]), /sorter: record "NetPult 5\.1" has stop .*, 1 to 2 are possible/);
  assert.throws(sorter(1, []), /sorter: no records/);
});

test('sorter: a narrow stage leaves out the frames marked wide with their records, the rest keep their places', () => {
  const { props } = sceneOf('ch01', 'rule');
  const words = narrow => [...Course.scene.draw({ type: 'sorter', props }, narrow).matchAll(/<tspan[^>]*>([^<]*)/g)].map(([, text]) => text);
  assert.ok(words(false).includes('Zip') && words(false).includes('Успешно?'));
  assert.ok(!words(true).includes('Zip') && words(true).includes('Успешно?') && words(true).includes('4.9') && words(true).includes('6.0'));
});

test('rope: two to four photos', () => {
  const rope = count => () => Course.scene.draw({ type: 'rope', props: { photos: Array.from({ length: count }, (_, i) => ({ caption: `${i}` })) } }, false);
  assert.doesNotThrow(rope(2));
  for (const count of [1, 5]) assert.throws(rope(count), new RegExp(`rope: ${count} photos, 2 to 4 are possible`));
});

test('gate: a wrong number of conditions or a wrong stop is an error that names the problem', () => {
  const gate = (count, records) => () => Course.scene.draw({ type: 'gate', props: { conditions: Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}` })), records } }, true);
  assert.doesNotThrow(gate(3, [{ text: '5.1' }, { text: 'Zip', stop: 3 }]));
  for (const count of [0, 4]) assert.throws(gate(count, [{ text: '5.1' }]), new RegExp(`gate: ${count} conditions, 1 to 3 are possible`));
  for (const stop of [0, 3, 1.5, '1']) assert.throws(gate(2, [{ text: '5.1', stop }]), /gate: record "5\.1" has stop .*, 1 to 2 are possible/);
  assert.throws(gate(1, []), /gate: no records/);
});

test('loop, context and tools: a wrong number of parts is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, false);
  const named = count => Array.from({ length: count }, (_, i) => ({ text: `№ ${i + 1}`, thing: 'lens' }));
  assert.throws(draw('loop', { steps: named(3) }), /loop: 3 steps, 4 are needed/);
  assert.throws(draw('context', { sheets: named(5) }), /context: 5 sheets and 0 beside, at most 4 and 2 are possible/);
  assert.throws(draw('context', { sheets: named(1), outside: named(3) }), /context: 1 sheets and 3 beside/);
  for (const count of [1, 4]) assert.throws(draw('tools', { tools: named(count) }), new RegExp(`tools: ${count} tools, 2 or 3 are possible`));
});

test('route, limits, entry, rooms and cards: a missing part is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, true);
  assert.doesNotThrow(draw('route', { sent: 'Запрос' }));
  assert.throws(draw('route', { sent: 'Запрос', accent: 'back' }), /route: accent "back"/);
  assert.throws(draw('route', { sent: 'Запрос', accent: 'copy' }), /route: accent "copy" needs a file/);
  assert.throws(draw('route', { file: 'Лог' }), /route: accent "sent" needs the caption sent/);

  const needs = { limits: { sign: ['Нельзя'], request: 'Просьба', ban: 'Стена' }, entry: { input: 'А', condition: 'Б', output: 'В' }, rooms: { write: 'А', carry: 'Б', run: 'В' } };
  for (const [type, props] of Object.entries(needs)) {
    assert.doesNotThrow(draw(type, props));
    for (const name of Object.keys(props)) assert.throws(draw(type, { ...props, [name]: undefined }), new RegExp(`${type}: no ${name}`));
  }

  const card = { tag: 'host.name', code: 'PC-014' };
  assert.doesNotThrow(draw('cards', { title: 'Запись', cards: [card] }));
  assert.throws(draw('cards', { cards: [card] }), /cards: no title/);
  assert.throws(draw('cards', { title: 'Запись', cards: [] }), /cards: no cards/);
  assert.throws(draw('cards', { title: 'Запись', cards: [card, { tag: 'host.ip' }] }), /cards: card 2 has no code/);
});

test('trays: a wrong number of trays or records is an error that names the problem', () => {
  const trays = (count, records) => () => Course.scene.draw({ type: 'trays', props: { title: 'x', trays: Array.from({ length: count }, () => ({ text: 'x', records })) } }, true);
  assert.doesNotThrow(trays(3, ['5.1']));
  assert.throws(trays(4, ['5.1']), /trays: 4 trays with up to 1 records/);
  assert.throws(trays(2, ['1', '2', '3', '4', '5']), /trays: 2 trays with up to 5 records/);
});

test('scenes of chapters 1 to 3: a wrong number of parts is an error that names the problem', () => {
  const draw = (type, props) => () => Course.scene.draw({ type, props }, true);
  const sheets = count => Array.from({ length: count }, () => ({ title: 'Лист' }));
  assert.throws(draw('cycle', { steps: [{ text: 'Шаг' }] }), /cycle: 1 steps, 4 are needed/);
  assert.throws(draw('workplace', { sheets: sheets(5) }), /workplace: 5 sheets, 1 to 4 are possible/);
  assert.throws(draw('exchange', { sent: ['А', 'Б', 'В'], back: 'Г', mind: ['Д'] }), /exchange: 3 sheets are sent, 1 or 2 are possible/);
  assert.throws(draw('exchange', { sent: ['А'], back: 'Г' }), /exchange: no mind/);
  assert.throws(draw('headcount', { sheep: 7, question: ['А'], answer: ['Б'], gone: 'В' }), /headcount: 7 sheep in the pen, 1 to 6 are possible/);
  assert.throws(draw('checkpoint', { question: ['А'], papers: 'Б' }), /checkpoint: no rules/);
  assert.throws(draw('copyStays', {}), /copyStays: no file/);
});

test('in chapter 1 one sheep of the flock of chapter 7 is missing', () => {
  assert.equal(sceneOf('ch01', 'flock').props.sheep, sceneOf('ch07', 'flock').props.sheep.length - 1);
});
