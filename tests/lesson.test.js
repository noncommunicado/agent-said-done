'use strict';

// The parts of the lesson page that need no browser. Its behaviour is checked in lesson-page.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadCourse } = require('./helpers/load.js');

const root = path.join(__dirname, '..');
const demo = path.join(__dirname, 'fixtures', 'demo-chapter.js');
const Course = loadCourse();
const { paint, codeHtml, turn, takeawayHtml } = Course.lesson;
const strip = html => html.replace(/<[^>]*>/g, '');

test('the demo chapter follows every rule and is not part of the site', () => {
  vm.runInThisContext(fs.readFileSync(demo, 'utf8'), { filename: demo });
  const chapter = Course.chapters.find(item => item.id === 'demo');
  assert.deepEqual(Course.validateChapter(chapter, {
    terms: Course.glossary.map(item => item.id), links: Course.links.map(item => item.id), scenes: Course.scene.types()
  }), []);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), /tests\/|tools\/|demo/);
});

test('program text is coloured but never changed', () => {
  const lines = ['x = "a # b"  # c < d & "e"', "if a['1'] >= 5.10 and not None:", '', 'classic = define', '"не закрыта'];
  for (const lang of ['python', 'json', 'text', 'diff']) {
    for (const line of lines) assert.equal(strip(paint(line, lang)), Course.ui.esc(line), `${lang}: ${line}`);
  }
  assert.match(paint('# if 5', 'python'), /^<span class="code__comment"># if 5<\/span>$/);
  assert.match(paint('if x', 'python'), /code__word">if</);
  assert.doesNotMatch(paint('classic', 'python'), /code__word/);
  assert.match(paint('{"a": "b"}', 'json'), /code__key">&quot;a&quot;<\/span>: <span class="code__string">&quot;b&quot;/);
});

test('a text without blocks becomes a paragraph, blocks are left alone', () => {
  const { paragraphs } = Course.ui;
  assert.equal(paragraphs('Это <a data-term="diff">diff</a>.'), '<p>Это <a data-term="diff">diff</a>.</p>');
  for (const html of ['<p>а</p>', '<pre>x</pre>', '<section>а</section>', ' <dl></dl>', 'Список: <ul><li>а</li></ul>', '<blockquote>а</blockquote>']) assert.equal(paragraphs(html), html);
});

test('code: marked lines, a diff, and a logs block that wraps', () => {
  const python = codeHtml({ lang: 'python', lines: ['a', 'b'], highlight: [2] });
  assert.equal((python.match(/code__line--marked/g) || []).length, 1);
  assert.match(python, /code--wrap code--hang/);
  const diff = codeHtml({ lang: 'diff', lines: [' a', '-b', '+c'] });
  assert.match(diff, /code__line--removed">-b/);
  assert.match(diff, /code__line--added">\+c/);
});

test('JSON stands in a block of code, a field on a line', () => {
  const html = Course.lesson.jsonHtml({ a: { b: 1 } });
  assert.match(html, /<pre class="code code--wrap/);
  const lines = html.split('<span class="code__line"').slice(1).map(line => line.slice(line.indexOf('>') + 1).split('</code>')[0].replace(/<[^>]*>/g, '').replaceAll('&quot;', '"'));
  assert.deepEqual(lines, ['{', '  "a": {', '    "b": 1', '  }', '}']);
});

test('code wraps between words: a line knows its indentation, options and names of computers stay whole', () => {
  const python = codeHtml({ lang: 'python', lines: ['if x:', '    y = f(a.get("b")).strip()', ''] });
  assert.deepEqual(python.match(/--code-indent: \d+/g), ['--code-indent: 4']);
  assert.match(python, /f\(<wbr>a\.get\(<wbr>.*\)\)<wbr>\.strip/);
  const text = codeHtml({ lang: 'text', lines: ['git restore --source=0e52 a.py', 'PC-021'] });
  assert.match(text, /code--hang/); // the end of a long command does not look like the next command
  for (const whole of ['--source=0e52', 'PC-021']) assert.ok(text.includes(`<span class="keep">${whole}</span>`), whole);
});

test('arrow keys turn steps inside the chapter only', () => {
  const chapters = [{ number: 3, steps: [1, 2, 3] }];
  const at = step => ({ chapters, route: { view: 'step', chapter: 3, step } });
  const free = { closest: () => null };
  const key = (name, more = {}) => ({ key: name, target: free, ...more });
  assert.deepEqual(turn(key('ArrowRight'), at(1)), { view: 'step', chapter: 3, step: 2 });
  assert.equal(turn(key('ArrowLeft'), at(1)), null);
  assert.equal(turn(key('ArrowRight'), at(3)), null);
  assert.equal(turn(key('ArrowUp'), at(2)), null);
  assert.equal(turn(key('ArrowRight', { altKey: true }), at(2)), null);
  assert.equal(turn(key('ArrowRight', { target: { closest: () => ({}) } }), at(2)), null);
  assert.equal(turn(key('ArrowRight'), { chapters, route: { view: 'home' } }), null);
});

test('the takeaway leaves out links that do not exist', () => {
  const html = takeawayHtml({ thought: 'Мысль', action: 'Приём', links: ['demo-ru', 'nothing'] });
  assert.equal((html.match(/<a /g) || []).length, 1);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('a table keeps its roles and names its cells for a narrow place, where it is drawn as a list', () => {
  const html = Course.lesson.tableHtml({ columns: ['Запись', '<Факт>'], rows: [{ cells: ['<code>PC-1</code>', 'да'], accent: true }] });
  for (const [tag, role, count] of [['table', 'table', 1], ['tr', 'row', 2], ['th', 'columnheader', 2], ['td', 'cell', 2]]) {
    const tags = html.match(new RegExp(`<${tag}\\b[^>]*>`, 'g'));
    assert.equal(tags.length, count, tag);
    assert.ok(tags.every(item => item.includes(`role="${role}"`)), tag);
  }
  assert.match(html, /data-label="&lt;Факт&gt;"><div>да/);
  assert.match(html, /<div><code>PC-1<\/code><\/div>/);
});

// ---------- The scene kit ----------

const labels = count => Array.from({ length: count }, (_, i) => Course.iso.callout({ to: [i, 0, 1], text: `Подпись номер ${i + 1}` }));
const blocks = count => Array.from({ length: count }, (_, i) => Course.iso.box({ at: [i, 0, 0], size: [0.8, 1, 1] }));

test('a drawing has a name, a description with all labels, and a plate for each of them', () => {
  const svg = Course.iso.drawing({ title: 'Рисунок <1>', desc: 'Описание', items: [blocks(2), labels(2), null] });
  assert.match(svg, /role="img" aria-labelledby="(art-\d+)-title" aria-describedby="\1-desc"/);
  assert.match(svg, /<title id="[^"]+">Рисунок &lt;1&gt;<\/title>/);
  assert.match(svg, /Описание; Подпись номер 1; Подпись номер 2<\/desc>/);
  assert.equal((svg.match(/<rect[^>]*data-plate/g) || []).length, 2);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
});

test('plates of one row keep their distance; too many labels become a numbered list', () => {
  for (const narrow of [false, true]) {
    const { drawing } = Course.scene.kit(narrow);
    for (let count = 1; count <= 9; count += 1) {
      const svg = drawing({ title: 'Рисунок', items: [blocks(count), labels(count)] });
      const width = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
      const plates = [...svg.matchAll(/<rect[^>]*data-plate x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)"/g)].map(match => match.slice(1).map(Number));
      const numbers = (svg.match(/<circle class="art__number/g) || []).length;
      assert.ok(plates.length === count || numbers === 2 * count, `${count} labels, narrow ${narrow}`);
      for (const [x, y, w] of plates) {
        assert.ok(x >= 0 && x + w <= width, `${count}: plate ${x}+${w} in ${width}`);
        for (const [x2, y2] of plates) assert.ok(y2 !== y || x2 <= x || x2 >= x + w + 9, `${count}: plates touch`);
      }
    }
  }
});

test('long texts are split between words', () => {
  const { wrap, measure } = Course.iso;
  const lines = wrap('Сначала проверьте вручную, потом сообщите', 160);
  assert.ok(lines.length > 1);
  assert.equal(lines.join(' '), 'Сначала проверьте вручную, потом сообщите');
  assert.deepEqual(wrap('Неделимоеоченьдлинноеслово', 20), ['Неделимоеоченьдлинноеслово']);
  assert.ok(measure('шире') > measure('ш'));
});

test('blocks that are farther away are drawn first, whatever their order in the list', () => {
  const far = Course.iso.box({ at: [0, 0, 0], size: [1, 1, 1], tone: 'accent' });
  const near = Course.iso.box({ at: [2, 0, 0], size: [1, 1, 1] });
  const floor = Course.iso.box({ at: [0, 0, 0], size: [4, 4, 0], tone: 'floor' });
  const svg = Course.iso.drawing({ title: 'Порядок', items: [near, far, floor] });
  const order = [...svg.matchAll(/class="iso iso--(\w+)"/g)].map(match => match[1]);
  assert.deepEqual(order, ['floor', 'accent', 'paper']);
});

test('the sheep: every option changes the picture, the number is escaped', () => {
  const plain = Course.sheep(0, 0);
  const all = [{ mark: true }, { black: true }, { wolf: true }, { number: 11 }, { facing: 'left' }, { size: 40 }].map(options => Course.sheep(0, 0, options));
  assert.equal(new Set([plain, ...all]).size, 7);
  assert.match(Course.sheep(0, 0, { number: '<1' }), />&lt;1<\/text>/);
  assert.doesNotMatch(all.join(''), /NaN|undefined/);
});
