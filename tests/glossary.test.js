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

test('the glossary has all 40 terms', { todo: 'chapters 2 to 5 bring the other terms; remove the mark after the merge' }, () => {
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
  term('merge-request', 'запрос на слияние', 'merge request', ['мёрж-реквест'], 'ch04')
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

test('every word of the query has to be found', () => {
  assert.equal(first('запрос слияние'), '#/glossary/merge-request');
  assert.deepEqual(C.search('слияние абракадабра'), []);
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
  assert.deepEqual([link.type, link.label, link.href], ['link', 'Ссылка', 'https://semver.org/lang/ru/']);
  assert.deepEqual(C.search('ежедневник'), []);
  const { memos } = C;
  C.memos = [{ id: 'git-daily', title: 'Git: ежедневник', html: '<p>Команды</p>' }];
  try {
    assert.deepEqual(C.search('ежедневник'), [{ type: 'memo', title: 'Git: ежедневник', label: 'Памятка', href: '#/memos/git-daily' }]);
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
