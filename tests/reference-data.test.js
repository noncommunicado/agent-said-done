'use strict';

// Memos and links: what they hold, and that the memos say the same as the chapters.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const ids = list => list.map(item => item.id);
const plain = html => html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/[\s\u00a0]+/g, ' ');

// ---------- Links ----------

test('every link says its language, its level and why to open it', () => {
  for (const { id, lang, level, why } of Course.links) {
    assert.ok(['ru', 'en'].includes(lang), id);
    assert.ok(['начальный', 'средний'].includes(level), id);
    assert.ok(why.trim().length > 30, id);
  }
});

test('no address is given twice', () => {
  const urls = Course.links.map(({ url }) => decodeURI(url).replace(/\/$/, ''));
  assert.deepEqual(urls.filter((url, index) => urls.indexOf(url) !== index), []);
});

test('every link belongs to a chapter or to the general ones, and every chapter has at least two', () => {
  const places = [...ids(Course.outline), 'general'];
  for (const { id, chapter } of Course.links) assert.ok(places.includes(chapter), `${id}: ${chapter}`);
  for (const { id } of Course.chapters) assert.ok(Course.links.filter(({ chapter }) => chapter === id).length >= 2, id);
});

test('at least five materials are in Russian', () => {
  assert.ok(Course.links.filter(({ lang }) => lang === 'ru').length >= 5);
});

test('the sources of the design document are there', () => {
  // Some of them have moved since: these are the addresses they lead to now, in Russian where the page exists.
  const urls = Course.links.map(({ url }) => url.replace(/#.*/, ''));
  for (const url of [
    'https://git-scm.com/book/ru/v2',
    'https://learn.chatgpt.com/docs/agent-approvals-security',
    'https://learn.chatgpt.com/docs/windows/windows-sandbox',
    'https://code.claude.com/docs/ru/permission-modes',
    'https://code.claude.com/docs/ru/vs-code-guide',
    'https://modelcontextprotocol.io/specification/latest/architecture', // leads to the newest version, so it stays as it is
    'https://learn.microsoft.com/ru-ru/windows/win32/msi/event-logging'
  ]) assert.ok(urls.includes(url), url);
});

test('the date of the last check is a date', () => {
  assert.match(Course.linksCheckedOn, /^\d{2}\.\d{2}\.20\d{2}$/);
});

// ---------- Memos ----------

const memo = id => Course.memos.find(item => item.id === id);

test('there are five memos, each with a title, a line for the list, a text and its chapters', () => {
  assert.deepEqual(ids(Course.memos), ['git', 'request', 'tests', 'check', 'data']);
  for (const { id, title, about, html, chapters } of Course.memos) {
    for (const value of [title, about, html]) assert.ok(value.trim(), id);
    assert.ok(chapters.length && chapters.every(chapter => ids(Course.outline).includes(chapter)), id);
  }
});

test('the template that is copied is the one on the page: one text of a chat with blanks, without headings', () => {
  const { copy, html } = memo('request');
  const shown = html.match(/<p[^>]*data-template[^>]*>([\s\S]*?)<\/p>/)[1].replace(/<[^>]*>/g, '');
  assert.equal(shown, copy);
  assert.doesNotMatch(copy, /^[А-Я][а-я]+:$/m);
  assert.ok(copy.match(/\[[^\]]+\]/g).length >= 10);
});

// [memo, chapter, phrase]: a rule that stands in both has the same words.
const SAME = [
  ['git', 'ch04', 'Показать, какие файлы изменились или появились'],
  ['git', 'ch04', 'Добавить в коммит все изменения в папке'],
  ['git', 'ch04', 'Сделать коммит с описанием «до агента»'],
  ['git', 'ch04', 'аролей и реальных логов в коммите быть не должно'],
  ['git', 'ch04', 'Правки, которых нет ни в одном коммите, после отката пропадут насовсем. Сначала посмотрите git diff'],
  ['git', 'ch04', 'если после правки вы не делали git add'],
  ['git', 'ch04', 'git restore --source=0e52 find_software.py'],
  ['git', 'ch04', '«Об этом просили?»'],
  ['git', 'ch09', 'покажет изменённые и новые файлы'],
  ['git', 'ch09', 'покажет строки, но о новых файлах промолчит'],
  ['request', 'ch06', 'Сообщай только об успешных установках NetPult.'],
  ['request', 'ch06', 'Уязвимы версии ниже 5.2. Сравнивай версии по частям, как целые числа: 5.10 новее 5.2, потому что 10 больше 2.'],
  ['request', 'ch06', 'Если версии нет, выводи компьютер в раздел CHECK MANUALLY.'],
  ['request', 'ch06', 'Он составляет отчёт, по которому мы будем обновлять NetPult: в версиях ниже 5.2 нашли уязвимость. Сейчас в отчёт попадают лишние компьютеры.'],
  ['request', 'ch06', 'Меняй только find_software.py. Файл с ожидаемыми результатами и тесты не трогай. Если понадобится изменить другой файл, сначала спроси.'],
  ['request', 'ch06', 'Запусти скрипт на файле example.jsonl с вымышленными записями, другие логи не открывай. Покажи команду и её полный вывод.'],
  ['request', 'ch06', 'Не вставляйте реальные данные: строки логов, имена компьютеров и людей, адреса, пароли.'],
  ['request', 'ch06', 'Покажите запрос коллеге, который не знает задачи. Каждый вопрос укажет место, где агент стал бы гадать.'],
  ['tests', 'tests', 'отдельный тест, без subTest'],
  ['tests', 'tests', 'другие логи не открывай'],
  ['tests', 'tests', 'тесты не проходят, остановись и расскажи, что пробовал.'],
  ['tests', 'tests', 'пусть назовёт компьютер, ожидание и факт'],
  ['tests', 'tests', 'при каждом запуске'],
  ['tests', 'tests', 'так тест запускает скрипт'],
  ['check', 'ch07', 'ожидаемые результаты определяете вы'],
  ['check', 'ch07', 'по частям она новее 5.2'],
  ['check', 'ch09', 'ядом поставьте ожидание и факт'],
  ['check', 'ch09', 'Часть строк должна разойтись с ожидаемым результатом.'],
  ['check', 'ch09', 'После слов «не работает» агент снова начнёт гадать'],
  ['check', 'ch09', '«Файл с ожидаемыми результатами не меняй»'],
  ['data', 'ch03', 'олько скрипт и вымышленные логи'],
  ['data', 'ch03', 'чтение и запись вне'],
  ['data', 'ch03', 'Он должен получить отказ'],
  ['data', 'ch03', 'это просьба'],
  ['data', 'ch03', 'время, адреса и сочетания полей остались'],
  ['data', 'ch03', 'агент может увидеть и файл, который вы открыли для себя'],
  ['data', 'ch03', 'агент читает и картинки'],
  ['data', 'ch03', 'чужие файлы сначала просмотрите сами'],
  ['data', 'ch03', 'отвечает в вашем отделе за защиту данных']
];

test('a rule that a memo repeats has the words of the chapter', () => {
  const textOf = value => (typeof value === 'string' ? plain(value) : value && typeof value === 'object' ? Object.values(value).map(textOf).join(' ') : '');
  for (const [id, chapterId, phrase] of SAME) {
    assert.ok(plain(memo(id).html).toLowerCase().includes(phrase.toLowerCase()), `memo ${id}: ${phrase}`);
    const chapter = Course.chapters.find(item => item.id === chapterId);
    assert.ok(textOf(chapter).toLowerCase().includes(phrase.toLowerCase()), `${chapterId}: ${phrase}`);
  }
});

test('the memo about checking, 9.4 and 11.5 say the same about dangerous words and an empty diff', () => {
  const { words, danger, empty } = Course.reviewRules;
  const stepOf = (chapterId, id) => JSON.stringify(Course.chapters.find(item => item.id === chapterId).steps.find(step => step.id === id));
  const [start, end] = danger('|').split('|').map(text => JSON.stringify(text).slice(1, -1));
  for (const text of [stepOf('ch09', 'diff'), stepOf('ch11', 'check'), JSON.stringify(memo('check').html)]) {
    for (const phrase of [start, end, JSON.stringify(empty).slice(1, -1)]) assert.ok(text.includes(phrase), phrase);
  }
  // The words must not raise a false alarm: neither the script nor the right solution has them.
  const list = words.flatMap(([, codes]) => plain(codes).split(', ')).filter(word => !word.startsWith('open(')).filter(word => word !== '"w")');
  assert.ok(list.length >= 8);
  for (const name of ['practice/find_software.py', 'reference/solution.py']) {
    const script = fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
    for (const word of list) assert.ok(!script.includes(word), `${name}: ${word}`);
  }
});

test('the agent may change only the script: the rules of the practice project and the request of 11.4 agree', () => {
  const rules = fs.readFileSync(path.join(__dirname, '..', 'practice', 'AGENTS.md'), 'utf8');
  const request = plain(JSON.stringify(Course.chapters.find(({ id }) => id === 'ch11').steps.find(({ id }) => id === 'talk')));
  assert.match(rules, /Меняйте только `find_software\.py`\. .*`expected\.md`.* меняет человек/);
  assert.match(request, /Менять только find_software\.py\. Файл с ожидаемыми результатами и тесты не трогать/);
  for (const text of [rules, request]) assert.match(text, /без сети и без записи файлов/);
});

test('the template names the file of the logs and closes the others', () => {
  assert.match(memo('request').copy, /^Запусти скрипт на файле \[имя файла\] с вымышленными записями, другие логи не открывай\. Покажи команду и её полный вывод\.$/m);
});

test('the memo about Git covers a new folder, the pager, and an agent that made a snapshot by itself', () => {
  const text = plain(memo('git').html);
  for (const phrase of ['git status -u', 'Нажмите q', 'git log --oneline', 'git restore --source=HEAD --staged --worktree find_software.py', 'вместо 0e52 хеш вашего коммита']) assert.ok(text.includes(phrase), phrase);
  assert.ok(text.indexOf('git init') < text.indexOf('git status'), 'the history begins before the first snapshot');
});

test('the memo about data says what the binding rules say', () => {
  const text = plain(memo('data').html);
  for (const phrase of ['Можно', 'Нельзя', 'Сначала спросить', 'Кого спросить', 'Реальный лог, даже одну строку']) assert.ok(text.includes(phrase), phrase);
});

test('the template has the pieces of the request in ch06 in the same order', () => {
  const { pieces } = Course.chapters.find(({ id }) => id === 'ch06').steps.find(({ id }) => id === 'whole').scene.props;
  const { copy, about } = memo('request');
  // What only this piece has: the reason, the rule, the answers, the border of the work, the output.
  const signs = [/Результат нужен, чтобы/, /Сообщай только о/, /вымышленные записи и верные ответы/, /Меняй только/, /Покажи команду и её полный вывод/];
  const places = signs.map(sign => copy.search(sign));
  assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), String(places));
  assert.equal(pieces.length, signs.length);
  for (const { title } of pieces) assert.ok(plain(about).toLowerCase().includes(title.toLowerCase()), title);
});

test('memos and general links are found by the search and lead to their pages', () => {
  const found = query => Course.siteSearch(query).map(({ href }) => href);
  assert.ok(found('шаблон запроса').includes('#/memos/request'));
  for (const query of ['чеклист', 'чек-лист', 'чек-лист проверки', 'чеклиста']) assert.equal(found(query)[0], '#/memos/check', query);
  for (const query of ['ссылки', 'ссылка']) assert.equal(found(query)[0], '#/links', query);
  assert.deepEqual(found('памятка').slice(0, 6), ['#/memos', '#/memos/git', '#/memos/request', '#/memos/tests', '#/memos/check', '#/memos/data']);
  assert.ok(found('запросы на тесты').includes('#/memos/tests'));
  assert.ok(found('Pro Git').includes('#/links/pro-git'));
});
