'use strict';

// The output of the script as a reader can paste it into chapter 11.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');
const out = require('./fixtures/control-outputs.json');

const Course = loadCourse();
const { parse, check } = Course.compare;
const run = text => check(parse(text), Course.controlAnswer);
const RIGHT = { ok: true, missing: 0, extra: 0 };
const lines = out.solution.trimEnd().split('\n');
const each = change => lines.map(change).join('\n');

test('only the right output matches', () => {
  assert.deepEqual(run(out.solution), RIGHT);
  for (const name of ['substring', 'case', 'domain', 'blank']) assert.equal(run(out[name]).ok, false, name);
});

test('the result holds numbers and no names', () => {
  assert.deepEqual(run(out.substring), { ok: false, missing: 4, extra: 0 });
  assert.deepEqual(run(out.case), { ok: false, missing: 0, extra: 4 });
  assert.deepEqual(run(out.domain), { ok: false, missing: 0, extra: 3 });
  assert.deepEqual(run(out.blank), { ok: false, missing: 13, extra: 0 });
});

test('a computer in the wrong section is missing in one and extra in the other', () => {
  const moved = out.solution.replace('PC-101\n', '').replace('PC-110\n', 'PC-110\nPC-101\n');
  assert.deepEqual(run(moved), { ok: false, missing: 1, extra: 1 });
});

test('the output with the command, spaces, small letters and Windows line ends', () => {
  const messy = 'PS C:\\practice> python find_software.py --input x\r\n' +
    out.solution.replace(/\n/g, '  \r\n').toLowerCase() + '\r\nPS C:\\practice>';
  assert.deepEqual(run(messy), RIGHT);
});

test('commands and prompts of other terminals are not names', () => {
  const before = [
    '$ python3 find_software.py --input ../control-logs.jsonl --allowed allowed_hosts.txt',
    'student@Mac practice % python3 find_software.py --input ../control-logs.jsonl',
    'C:\\Users\\PC-999\\practice>python find_software.py ^\nMore? --input ..\\control-logs.jsonl ^\nMore? --allowed allowed_hosts.txt',
    'PS C:\\practice> python find_software.py `\n>> --input ../control-logs.jsonl `\n>> --allowed allowed_hosts.txt'
  ];
  for (const command of before) assert.deepEqual(run(`${command}\n${out.solution}$ `), RIGHT, command);
});

test('headings in other spellings', () => {
  for (const [report, manual] of [
    ['report', 'Check manually'], ['REPORT:', 'CHECK MANUALLY:'], ['## REPORT', '## CHECK MANUALLY'], ['**REPORT**', '**CHECK MANUALLY**'],
    ['REPORT (10)', 'CHECK  MANUALLY (3)'], ['=== REPORT ===', '=== CHECK MANUALLY ==='], ['[REPORT]', 'CHECK_MANUALLY'], ['REPORT\u00a0', 'CHECK\u00a0MANUALLY']
  ]) assert.deepEqual(run(out.solution.replace('REPORT', report).replace('CHECK MANUALLY', manual)), RIGHT, report);
});

test('what a chat or an editor adds to the lines', () => {
  const changes = {
    tab: line => `\t${line}\t`, dash: line => `- ${line}`, star: line => `* ${line}`, bullet: line => `• ${line}`, quote: line => `> ${line}`,
    quotes: line => `"${line}",`, guillemets: line => `«${line}»`, code: line => `\`${line}\``, bold: line => `- **${line}**`, table: line => `| ${line} |`,
    'number and dot': (line, i) => `${i + 1}. ${line}`, 'number and bar': (line, i) => `${String(i + 1).padStart(3)} | ${line}`,
    'number and colon': (line, i) => `${i + 1}:${line}`, 'number and space': (line, i) => `  ${i + 1}  ${line}`, 'number and tab': (line, i) => `${i + 1}\t${line}`,
    'another hyphen': line => line.replace('-', '\u2011'), 'long dash': line => line.replace('-', '–'), caret: line => `${line} ^`,
    domain: line => line.replace(/^PC-\d+$/, '$&.runo.example')
  };
  for (const [name, change] of Object.entries(changes)) assert.deepEqual(run(each(change)), RIGHT, name);
  assert.deepEqual(run(`\`\`\`text\n${out.solution}\`\`\``), RIGHT);
});

test('names of one section in one line', () => {
  const [report, manual] = out.solution.replace('REPORT\n', '').split('CHECK MANUALLY\n').map(part => part.trim().split('\n'));
  for (const gap of [' ', ', ', '; ']) assert.deepEqual(run(`REPORT\n${report.join(gap)}\nCHECK MANUALLY\n${manual.join(gap)}`), RIGHT);
});

test('a file that PowerShell wrote in UTF-16', () => {
  const wide = Buffer.from(`\ufeff${out.solution.replaceAll('\n', '\r\n')}`, 'utf16le');
  assert.deepEqual(run(wide.toString('utf16le')), RIGHT);
  for (const encoding of ['latin1', 'utf8']) assert.deepEqual(run(wide.toString(encoding)), RIGHT, encoding);
  assert.deepEqual(run(wide.toString('latin1').replaceAll('\0', ' ')), RIGHT, 'spaces instead of zeros');
});

test('the same output pasted twice', () => {
  assert.deepEqual(run(out.solution + out.solution), RIGHT);
  assert.deepEqual(run(`${out.solution}\r\n\r\n${out.solution.toLowerCase()}`), RIGHT);
});

test('of several runs the last whole one counts', () => {
  assert.deepEqual(run(out.case + out.solution), RIGHT);
  assert.equal(run(out.solution + out.case).ok, false);
  assert.deepEqual(run(`${out.solution}REPORT\nADM-011`), RIGHT);
});

test('a word about names in a sentence is not a name', () => {
  assert.deepEqual(run(`Вот вывод для PC-999:\n${out.solution}Компьютер PC-998 проверьте сами.\nPC-997 лишний`), RIGHT);
  assert.deepEqual(parse('REPORT\nPC-1x\nPC101\n10.20.4.31\nPC-7\nCHECK MANUALLY').report, ['pc-7']);
});

test('the kind of the problem with a text', () => {
  const kinds = {
    empty: ['', '  \r\n\t', '\ufeff', undefined, null],
    'no-report-header': ['PC-101', 'Всё сошлось', out.solution.replace('REPORT\n', '')],
    'no-manual-header': ['REPORT\nPC-101', out.solution.split('CHECK')[0]],
    'cannot-read': ['Cannot read ../control-logs.jsonl: No such file or directory'],
    traceback: ['Traceback (most recent call last):\n  File "find_software.py", line 1, in <module>\nKeyError: \'host.name\''],
    'unknown-option': ['usage: find_software.py [-h] --input INPUT\nfind_software.py: error: unrecognized arguments: --allowed allowed_hosts.txt'],
    'no-script': ["python: can't open file 'C:\\\\practice\\\\find_software.py': [Errno 2] No such file or directory"],
    'no-python': ['zsh: command not found: python', 'Python was not found; run without arguments to install from the Microsoft Store', "python : The term 'python' is not recognized as the name of a cmdlet"]
  };
  for (const [problem, texts] of Object.entries(kinds)) {
    for (const text of texts) {
      assert.equal(parse(text).problem, problem, text);
      assert.equal(run(text).ok, false, text);
    }
  }
  assert.equal(parse(out.blank).problem, null);
  assert.equal(parse(out.solution).problem, null);
});
