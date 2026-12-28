'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load');

const C = loadCourse();
const { groups, find, explainedIn } = C.terms;
const ids = list => list.map(item => item.id);

// narrative.md, «Термины»
const ALL = ['agent', 'model', 'prompt', 'context', 'context-window', 'token', 'hallucination', 'tool', 'permission', 'sandbox',
  'plan-mode', 'session', 'agents-md', 'prompt-injection', 'secret', 'synthetic-data', 'anonymization', 'git', 'repository', 'commit',
  'branch', 'diff', 'restore', 'merge-request', 'script', 'input', 'output', 'condition', 'json', 'cli',
  'terminal', 'criteria', 'edge-case', 'expected-result', 'test', 'regression', 'mcp', 'mcp-server', 'mcp-client', 'elk'];

// ---------- The real glossary, before the fixtures are added ----------

const real = [...C.glossary];

test('the glossary has all 40 terms', () => {
  assert.equal(ALL.length, 40);
  const missing = ALL.filter(id => !ids(real).includes(id));
  assert.equal(missing.length, 0, `missing terms: ${missing.join(', ')}`);
});

test('the glossary has no other terms and no repeats', () => {
  assert.deepEqual(ids(real).filter(id => !ALL.includes(id)), []);
  assert.equal(new Set(ids(real)).size, real.length);
});

test('an explanation is one to three sentences, and the chapter exists', () => {
  for (const { id, text, example, aliases, chapter } of real) {
    const sentences = text.replace(/<[^>]*>/g, '').split(/[.!?…]+[»)]?(?:\s+|$)/).filter(Boolean);
    assert.ok(sentences.length >= 1 && sentences.length <= 3, `${id}: ${sentences.length} sentences`);
    assert.ok(example.trim(), id);
    assert.ok(Array.isArray(aliases), id);
    assert.ok(ids(C.outline).includes(chapter), `${id}: ${chapter}`);
  }
});

// ---------- Search ----------

const term = (id, ru, en, aliases, chapter, text = 'Объяснение.') => ({ id, ru, en, aliases, chapter, text, example: 'Пример.' });
for (const item of [
  term('diff', 'разница', 'diff', ['дифф'], 'ch04', 'Что изменилось в файле: какие строки добавлены, какие удалены.'),
  term('commit', 'снимок', 'commit', ['коммит'], 'ch04'),
  term('merge-request', 'запрос на слияние', 'merge request', ['мёрж-реквест'], 'ch04'),
  term('git', 'Git', 'git', ['гит'], 'ch04', 'Программа, которая хранит снимки папки.'),
  term('branch', 'ветка', 'branch', ['бранч'], 'ch04', 'Отдельная дорожка снимков в git.'),
  term('repository', 'репозиторий', 'repository', ['репо'], 'ch04'),
  term('condition', 'условие', 'condition', [], 'ch05')
]) if (!C.glossary.some(({ id }) => id === item.id)) C.glossary.push(item); // the real ones take their place after the merge

const first = query => (C.search(query)[0] || {}).href;

test('diff is found in Russian, in English, by an alias and with other endings', () => {
  for (const query of ['дифф', 'DIFF', 'разница', 'разницу', 'Разницей', 'разни', ' diff ', '«diff»']) {
    assert.equal(first(query), '#/glossary/diff', query);
  }
  assert.deepEqual(C.search('diff')[0], { type: 'term', title: 'Разница (diff)', label: 'Термин', href: '#/glossary/diff' });
});

test('ё and е are the same letter, also when it is written with a separate mark', () => {
  for (const query of ['мёрж', 'мерж', 'МЕРЖ-РЕКВЕСТ', 'ме\u0308рж']) assert.equal(first(query), '#/glossary/merge-request', query);
});

// Every form is also typed letter by letter: on the way the term must not disappear.
const FORMS = {
  repository: ['репозитории', 'репозитория', 'репозиторием', 'репозиториях', 'репозиториями'],
  session: ['сессии', 'сессию', 'сессией', 'сессиям', 'сессиях', 'сессиями'],
  regression: ['регрессии', 'регрессию', 'регрессий'],
  permission: ['разрешении', 'разрешения', 'разрешений', 'разрешениями'],
  condition: ['условии', 'условия', 'условием', 'условиями'],
  'plan-mode': ['режима', 'режиме', 'режимы', 'режимом', 'режимами', 'режимов'],
  commit: ['снимки', 'снимка', 'снимков', 'снимками'],
  test: ['проверки', 'проверок', 'проверкой', 'проверками'],
  branch: ['ветки', 'веток', 'веткой'],
  'synthetic-data': ['вымышленных', 'вымышленными', 'вымышленного', 'данным', 'данными'],
  'edge-case': ['граничного случая', 'граничными случаями'],
  diff: ['разницу', 'разницей', 'разницами', 'разниц'],
  agent: ['агенты', 'агентов', 'агентами'],
  secret: ['секреты', 'секретов', 'секретами'],
  model: ['модели', 'моделью', 'моделями'],
  tool: ['инструменты', 'инструментами', 'tools']
};

test('Russian forms of a name are found, also while they are being typed', () => {
  for (const [id, forms] of Object.entries(FORMS)) {
    for (const form of forms) {
      assert.ok(C.search(form).some(({ href }) => href === `#/glossary/${id}`), `${id}: ${form}`);
      for (let length = 3; length <= form.length; length += 1) assert.ok(ids(find(form.slice(0, length))).includes(id), `${id}: ${form.slice(0, length)}`);
    }
  }
});

test('words that only look alike are not mixed up', () => {
  const pairs = { 'plan-mode': ['режу', 'режет', 'планета'], token: ['токарь', 'тока'], model: ['модем', 'модный'], condition: ['условный', 'услуга'], script: ['скрытый'], commit: ['снимать'], test: ['проверить', 'провод'], session: ['сессна'], agent: ['агенда'], branch: ['ветер', 'ветвь'] };
  for (const [id, forms] of Object.entries(pairs)) for (const form of forms) assert.ok(!ids(find(form)).includes(id), `${id}: ${form}`);
  for (const word of ['дома', 'сны', 'коты', 'леса', 'пары', 'тома']) assert.deepEqual(ids(find(word)), [], `a short stem fits nothing: ${word}`);
});

test('small words and question words do not empty the result', () => {
  const pairs = { 'режим плана в': 'plan-mode', 'в репозитории': 'repository', 'что такое diff': 'diff', 'как сделать diff': 'diff', 'что такое ии': 'agent', 'что такое регрессия?': 'regression', 'разрешения для агента': 'permission' };
  for (const [query, id] of Object.entries(pairs)) assert.ok(C.search(query).slice(0, 3).some(({ href }) => href === `#/glossary/${id}`), query);
  assert.ok(ids(find('ветка в git')).includes('branch'));
  assert.ok(ids(find('diff в git')).includes('diff'));
  assert.equal(first('глава 2'), '#/2/1', 'a number is not a small word');
  assert.equal(first('мсп сервер'), '#/glossary/mcp-server');
  assert.equal(first('мсп-клиент'), '#/glossary/mcp-client');
});

test('a term whose name was typed comes first, whatever stands around it', () => {
  const pairs = { 'ветка в git': 'branch', 'ветки в git': 'branch', 'diff в git': 'diff', 'снимок перед агентом': 'commit', 'что такое репозиторий в git': 'repository', 'окно контекста агента': 'context-window' };
  for (const [query, id] of Object.entries(pairs)) {
    assert.equal(first(query), `#/glossary/${id}`, query);
    assert.equal(find(query)[0].id, id, query);
  }
  assert.ok(C.search('ветка в git').some(({ href }) => href === '#/glossary/git'), 'the other named term is there too');
});

test('one letter and stray digits are not looked for inside texts', () => {
  for (const { title } of C.search('ж')) assert.match(title, /(^|[^а-яё])ж/i, 'a name may begin with the letter');
  for (const query of ['<img src=x onerror=alert(1)>', 'абракадабра 1', '42', 'щ']) assert.deepEqual(C.search(query), [], query);
  for (const query of ['42', 'щ']) assert.deepEqual(find(query), [], query);
  assert.ok(C.search('5.2').some(({ type }) => type === 'step'), 'a version is still found');
});

test('entries with all words are shown; a word that does not fit is left out', () => {
  assert.equal(first('запрос слияние'), '#/glossary/merge-request');
  assert.deepEqual(C.search('слияние абракадабра'), C.search('слияние'));
  assert.deepEqual(C.search('абракадабра слияние'), C.search('слияние'));
  assert.deepEqual(C.search('разрешение абракадабра').slice(0, 1), C.search('разрешение').slice(0, 1));
  assert.deepEqual(C.search('абракадабра былиберда'), []);
});

test('the result is never empty while a phrase is being typed', () => {
  for (const phrase of ['что такое diff', 'режим плана в', 'режим плана работает хорошо', 'ветка в git', 'как агент видит мир', 'уязвимость', 'пастуха', 'логи без реальных имён', 'разрешения и секреты']) {
    for (let length = 1; length <= phrase.length; length += 1) assert.ok(C.search(phrase.slice(0, length)).length, `"${phrase.slice(0, length)}"`);
  }
});

test('chapters and steps are found, a chapter without content is not', () => {
  assert.deepEqual(C.search('глава 1')[0], { type: 'chapter', title: 'Агент сказал «Готово»', label: 'Глава 1', href: '#/1/1' });
  assert.ok(C.search('уязвимость').some(({ type, href, label }) => type === 'step' && href === '#/1/1' && label === 'Глава 1, шаг 1'));
  assert.ok(C.search('пастуха').some(({ href }) => href === '#/1/4'), 'a word of the text, with another ending');
  const ready = ids(C.chapters);
  for (const { number, id } of C.outline.filter(item => !ready.includes(item.id))) assert.ok(!C.search(`глава ${number}`).some(({ type, label }) => type === 'chapter' && label === `Глава ${number}`), id);
});

test('a name goes before a mention in a text', () => {
  const found = C.search('скрипт');
  assert.equal(found[0].href, '#/glossary/script');
  assert.ok(found.length > 1);
});

test('the search does not give away hints and solutions', () => {
  const { task } = C.chapters.find(({ id }) => id === 'ch01').steps[5];
  assert.match(JSON.stringify(task), /десять больше двух/);
  assert.deepEqual(C.search('десять'), []);
});

test('links and memos are found when they exist', () => {
  const link = C.search('семантическое')[0];
  assert.deepEqual([link.type, link.label, link.href], ['link', 'Ссылка', '#/links/semver'], 'the entry on the page, not the site outside');
  assert.deepEqual(C.search('ежедневник'), []);
  const { memos } = C;
  C.memos = [{ id: 'git-daily', title: 'Git: ежедневник', html: '<p>Инструкция к\u00a0командам</p>' }];
  try {
    assert.deepEqual(C.search('ежедневник'), [{ type: 'memo', title: 'Git: ежедневник', label: 'Памятка', href: '#/memos/git-daily' }]);
    for (const query of ['инструкции', 'инструкций', 'инструкциями']) assert.equal(first(query), '#/memos/git-daily', `a form of a word in a text: ${query}`);
  } finally {
    C.memos = memos;
  }
});

test('at most eight results, and nothing for an empty query', () => {
  const { glossary } = C;
  C.glossary = Array.from({ length: 12 }, (_, i) => term(`t${i}`, `проба ${i}`, 'x', [], 'ch04'));
  try {
    assert.deepEqual(C.search('проба').map(({ title }) => title), Array.from({ length: 8 }, (_, i) => `Проба ${i} (x)`));
  } finally {
    C.glossary = glossary;
  }
  for (const query of ['', '   ', '«»', '?']) assert.deepEqual(C.search(query), [], JSON.stringify(query));
  assert.deepEqual(C.search('абракадабра'), []);
});

// ---------- The glossary page ----------

test('terms are grouped by the first letter of the Russian name, Latin names go last', () => {
  const list = [term('mcp', 'MCP', 'x', []), term('b', 'ёлка', 'x', []), term('a', 'ель', 'x', []), term('git', 'git', 'x', []), term('c', 'ветка', 'x', [])];
  assert.deepEqual(groups(list).map(({ letter, terms }) => [letter, ids(terms)]), [['В', ['c']], ['Е', ['b', 'a']], ['A–Z', ['git', 'mcp']]]);
});

test('the English name is not repeated when the Russian one holds it', () => {
  const pairs = [['разница', 'diff', true], ['Git', 'git', false], ['формат JSON', 'JSON', false], ['MCP-сервер', 'MCP server', true]];
  for (const [ru, en, expected] of pairs) assert.equal(C.terms.hasTwoNames({ ru, en }), expected, ru);
});

test('the filter looks at names first and at explanations only when no name fits', () => {
  assert.deepEqual(ids(find('разницу')), ['diff']);
  assert.deepEqual(ids(find('искусственным')), ['agent']);
  assert.deepEqual(find('абракадабра'), []);
  assert.equal(find('  ').length, C.glossary.length);
});

test('a term leads to the step that explains it, or says that the chapter is not ready', () => {
  const get = id => C.glossary.find(item => item.id === id);
  assert.deepEqual(explainedIn(get('agent'), C.chapters), { label: 'Глава 1, «Агент сказал „Готово“»', href: '#/1/3' });
  assert.deepEqual(explainedIn(get('mcp'), []), { label: 'Глава 10, «MCP: руки агента»', href: null });
  const silent = [{ id: 'ch10', number: 10, steps: [{ body: 'Без термина' }] }];
  assert.equal(explainedIn(get('mcp'), silent).href, '#/10/1');
});
