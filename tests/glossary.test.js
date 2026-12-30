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
  'commit-hash', 'branch', 'diff', 'restore', 'merge-request', 'script', 'input', 'output', 'condition', 'json', 'cli',
  'terminal', 'criteria', 'edge-case', 'expected-result', 'test', 'regression', 'mcp', 'mcp-server', 'mcp-client', 'elk',
  'log-collector', 'kibana', 'event-code', 'index', 'kql', 'utc',
  'autotest', 'tdd', 'coverage', 'unit-test', 'integration-test', 'e2e-test', 'skill', 'subagent'];

// ---------- The list ----------

const real = C.glossary;

test('the glossary has all 55 terms', () => {
  assert.equal(ALL.length, 55);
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
const first = query => (C.siteSearch(query)[0] || {}).href;

test('diff is found in Russian, in English, by an alias and with other endings', () => {
  for (const query of ['дифф', 'DIFF', 'разница', 'разницу', 'Разницей', 'разни', ' diff ', '«diff»']) {
    assert.equal(first(query), '#/glossary/diff', query);
  }
  assert.deepEqual(C.siteSearch('diff')[0], { type: 'term', title: 'Разница (diff)', label: 'Термин', href: '#/glossary/diff' });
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
  commit: ['коммиты', 'коммита', 'коммитов', 'коммитами'],
  test: ['проверки', 'проверок', 'проверкой', 'проверками'],
  autotest: ['автотесты', 'автотестов', 'автотестами'],
  coverage: ['покрытия', 'покрытием'],
  branch: ['ветки', 'веток', 'веткой'],
  'synthetic-data': ['вымышленных', 'вымышленными', 'вымышленного', 'данным', 'данными'],
  'edge-case': ['граничного случая', 'граничными случаями'],
  diff: ['разницу', 'разницей', 'разницами', 'разниц'],
  agent: ['агенты', 'агентов', 'агентами'],
  secret: ['секреты', 'секретов', 'секретами'],
  model: ['модели', 'моделью', 'моделями'],
  tool: ['инструменты', 'инструментами', 'tools'],
  'log-collector': ['сборщика', 'сборщики', 'сборщиком'],
  'event-code': ['события', 'событий', 'событие'],
  index: ['индексы', 'индексах', 'индекса'],
  skill: ['скиллы', 'скиллов', 'скиллами', 'навыки', 'навыков'],
  subagent: ['саб-агенты', 'саб-агентов', 'субагенты', 'субагентов', 'сабагентами']
};

test('Russian forms of a name are found, also while they are being typed', () => {
  for (const [id, forms] of Object.entries(FORMS)) {
    for (const form of forms) {
      assert.ok(C.siteSearch(form).some(({ href }) => href === `#/glossary/${id}`), `${id}: ${form}`);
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
  for (const [query, id] of Object.entries(pairs)) assert.ok(C.siteSearch(query).slice(0, 3).some(({ href }) => href === `#/glossary/${id}`), query);
  assert.ok(ids(find('ветка в git')).includes('branch'));
  assert.ok(ids(find('diff в git')).includes('diff'));
  assert.equal(first(`глава ${C.chapterNumber('ch02')}`), C.stepHref('ch02'), 'a number is not a small word');
  assert.equal(first('мсп сервер'), '#/glossary/mcp-server');
  assert.equal(first('мсп-клиент'), '#/glossary/mcp-client');
  for (const query of ['4624', 'код 1102', 'event id']) assert.equal(first(query), '#/glossary/event-code', query);
  assert.deepEqual(['kibana', 'кибана', 'winlogbeat', 'набор данных', 'часовой пояс'].map(first), ['kibana', 'kibana', 'log-collector', 'index', 'utc'].map(id => `#/glossary/${id}`));
});

test('a term whose name was typed comes first, whatever stands around it', () => {
  const pairs = { 'ветка в git': 'branch', 'ветки в git': 'branch', 'diff в git': 'diff', 'коммит перед агентом': 'commit', 'что такое репозиторий в git': 'repository', 'окно контекста агента': 'context-window' };
  for (const [query, id] of Object.entries(pairs)) {
    assert.equal(first(query), `#/glossary/${id}`, query);
    assert.equal(find(query)[0].id, id, query);
  }
  assert.ok(C.siteSearch('ветка в git').some(({ href }) => href === '#/glossary/git'), 'the other named term is there too');
});

test('one letter and stray digits are not looked for inside texts', () => {
  for (const { title } of C.siteSearch('ж')) assert.match(title, /(^|[^а-яё])ж/i, 'a name may begin with the letter');
  for (const query of ['<img src=x onerror=alert(1)>', 'абракадабра 1', '42', 'щ']) assert.deepEqual(C.siteSearch(query), [], query);
  for (const query of ['42', 'щ']) assert.deepEqual(find(query), [], query);
  assert.ok(C.siteSearch('5.2').some(({ type }) => type === 'step'), 'a version is still found');
});

test('entries with all words are shown; a word that does not fit is left out', () => {
  assert.equal(first('запрос слияние'), '#/glossary/merge-request');
  assert.deepEqual(C.siteSearch('слияние абракадабра'), C.siteSearch('слияние'));
  assert.deepEqual(C.siteSearch('абракадабра слияние'), C.siteSearch('слияние'));
  assert.deepEqual(C.siteSearch('разрешение абракадабра').slice(0, 1), C.siteSearch('разрешение').slice(0, 1));
  assert.deepEqual(C.siteSearch('абракадабра былиберда'), []);
});

test('the result is never empty while a phrase is being typed', () => {
  for (const phrase of ['что такое diff', 'режим плана в', 'режим плана работает хорошо', 'ветка в git', 'как агент видит мир', 'уязвимость', 'пастуха', 'логи без реальных имён', 'разрешения и секреты']) {
    for (let length = 1; length <= phrase.length; length += 1) assert.ok(C.siteSearch(phrase.slice(0, length)).length, `"${phrase.slice(0, length)}"`);
  }
});

test('chapters and steps are found, a chapter without content is not', () => {
  assert.deepEqual(C.siteSearch(`глава ${C.chapterNumber('ch01')}`)[0], { type: 'chapter', title: 'Агент сказал «Готово»', label: `Глава ${C.chapterNumber('ch01')}`, href: C.stepHref('ch01') });
  assert.ok(C.siteSearch('уязвимость').some(({ type, href, label }) => type === 'step' && href === C.stepHref('ch01') && label === `Глава ${C.chapterNumber('ch01')}, шаг 1`));
  assert.ok(C.siteSearch('пастуха').some(({ href }) => href === C.stepHref('ch01', 'flock')), 'a word of the text, with another ending');
  const ready = ids(C.chapters);
  for (const { number, id } of C.outline.filter(item => !ready.includes(item.id))) assert.ok(!C.siteSearch(`глава ${number}`).some(({ type, label }) => type === 'chapter' && label === `Глава ${number}`), id);
});

test('a name goes before a mention in a text', () => {
  const found = C.siteSearch('скрипт');
  assert.equal(found[0].href, '#/glossary/script');
  assert.ok(found.length > 1);
});

test('the search does not give away hints and solutions', () => {
  const { task } = C.chapters.find(({ id }) => id === 'ch01').steps[5];
  assert.match(JSON.stringify(task), /десять больше двух/);
  assert.deepEqual(C.siteSearch('десять больше двух').filter(({ href }) => href.startsWith('#/1/')), []);
});

test('links and memos are found when they exist', () => {
  const link = C.siteSearch('семантическое')[0];
  assert.deepEqual([link.type, link.label, link.href], ['link', 'Ссылка', '#/links/semver'], 'the entry on the page, not the site outside');
  assert.deepEqual(C.siteSearch('ежедневник'), []);
  const { memos } = C;
  C.memos = [{ id: 'git-daily', title: 'Git: ежедневник', html: '<p>Лекция о\u00a0командах</p>' }];
  try {
    assert.deepEqual(C.siteSearch('ежедневник'), [{ type: 'memo', title: 'Git: ежедневник', label: 'Памятка', href: '#/memos/git-daily' }]);
    for (const query of ['лекции', 'лекций', 'лекциями']) assert.equal(first(query), '#/memos/git-daily', `a form of a word in a text: ${query}`);
  } finally {
    C.memos = memos;
  }
});

test('at most eight results, and nothing for an empty query', () => {
  const { glossary } = C;
  C.glossary = Array.from({ length: 12 }, (_, i) => term(`t${i}`, `проба ${i}`, 'x', [], 'ch04'));
  try {
    assert.deepEqual(C.siteSearch('проба').map(({ title }) => title), Array.from({ length: 8 }, (_, i) => `Проба ${i} (x)`));
  } finally {
    C.glossary = glossary;
  }
  for (const query of ['', '   ', '«»', '?']) assert.deepEqual(C.siteSearch(query), [], JSON.stringify(query));
  assert.deepEqual(C.siteSearch('абракадабра'), []);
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
  assert.deepEqual(explainedIn(get('agent'), C.chapters), { label: `Глава ${C.chapterNumber('ch01')}, «Агент сказал „Готово“»`, href: C.stepHref('ch01', 'done') });
  assert.deepEqual(explainedIn(get('mcp'), []), { label: `Глава ${C.chapterNumber('ch10')}, «MCP: что подключать к агенту»`, href: null });
  const silent = [{ id: 'ch10', steps: [{ body: 'Без термина' }] }];
  assert.equal(explainedIn(get('mcp'), silent).href, C.stepHref('ch10'));
});
