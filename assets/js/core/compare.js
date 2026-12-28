// Compares the pasted output of the script with the right one. No DOM and no texts for the reader.
// The result holds numbers only: names would tell the reader the answer.
(function (Course) {
  'use strict';

  const NAME = /^[a-z]{2,}-\d+(?:\.[a-z0-9-]+)*$/i; // pc-101 or adm-01.runo.example
  // What a chat, an editor or a terminal puts around a line: quotes, marks of lists and tables, commas, a caret.
  const AROUND = /^[\s"'`«»“”„*_#>|[\](){}<,;:•·^=~.\\-]+|[\s"'`«»“”„*_#>|[\](){}<,;:•·^=~.\\-]+$/g;
  const LINE_NUMBER = /^\d+(?:\s*[.:)|]\s*|\s+)(?=\D)/;

  // Messages instead of an output. The first match wins.
  const MESSAGES = [
    ['traceback', /Traceback \(most recent call last\)/i],
    ['unknown-option', /unrecognized arguments/i],
    ['no-script', /can't open file/i],
    ['cannot-read', /Cannot read /i],
    ['no-python', /not found|not recognized|не найден|не распознан|не является внутренней/i]
  ];

  // Leftovers of UTF-16, a file that PowerShell writes with «>», colours of a terminal, unusual hyphens.
  const repair = text => text
    .replace(/^ÿþ/, '')
    .replace(/[\0\ufeff\ufffd\u200b-\u200f]/g, '')
    .replace(/\u001b\[[\d;]*m/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    // «PC-116REPORT»: the first output was copied without its last line break
    .replace(/([a-z0-9])(?=REPORT[ \t]*(?:[\r\n]|$))/gi, '$1\n')
    // «R E P O R T»: zeros that became spaces
    .replace(/^ ?(?:\S )+(?: {2}(?:\S )+)*\S? ?$/gm, line => (/\S \S \S/.test(line) ? line.trimStart().replace(/(.) /g, '$1') : line));

  const bare = text => text.replace(AROUND, '');

  // A computer has one name, however it is written: pc-101, PC-101 and PC-101.runo.example.
  const shortName = name => name.toLowerCase().split('.')[0];

  function headingOf(line) {
    const words = line.toLowerCase().replace(/[\s([:]*\d+$/, '').replace(/[\s_]+/g, ' ');
    return { report: 'report', 'check manually': 'manual' }[words] || null;
  }

  // The names of a line, or none when it holds anything else. isChanged: a name with something behind it,
  // the script prints a name alone in its line.
  function namesOf(line) {
    const words = line.split(/[\s,;]+/).map(bare).filter(Boolean);
    const isPlain = words.every(word => NAME.test(word));
    return { names: isPlain ? words : [], isChanged: !isPlain && NAME.test(words[0]) };
  }

  // «PC-014 ~ %», «[PC-014 practice]$ git status»: the terminal waits for the next command.
  const PROMPT = /^\W*[a-z]{2,}-\d+\S*\s.*[>$%#](?:\s|$)/i;

  const messageIn = text => (MESSAGES.find(([, pattern]) => pattern.test(text)) || [null])[0];

  // Every heading REPORT starts a new run: a reader may copy the whole window of the terminal.
  function runsOf(text) {
    const runs = [];
    let run = null;
    let tail = []; // what stands after the last heading REPORT
    for (const raw of text.split(/\r\n|[\r\n\u2028\u2029]/)) {
      const line = bare(bare(raw).replace(LINE_NUMBER, ''));
      const heading = headingOf(line);
      tail.push(raw);
      if (heading === 'report') {
        run = { report: [], manual: [], section: 'report', isWhole: false, isChanged: false };
        runs.push(run);
        tail = [];
      } else if (run && heading === 'manual') {
        run.section = 'manual';
        run.isWhole = true;
      } else if (run && !PROMPT.test(raw)) {
        const { names, isChanged } = namesOf(line);
        run[run.section].push(...names);
        run.isChanged ||= isChanged;
      }
    }
    return { runs, message: messageIn(tail.join('\n')) };
  }

  const nothing = (problem, message = null) => ({ report: [], manual: [], written: { report: [], manual: [] }, problem, message });

  // report and manual: short names; written: the same names as they stand in the text.
  // problem: null, 'empty', 'no-report-header', 'no-manual-header', 'changed-lines' or the kind of a message from MESSAGES.
  // message: the kind of a message after the last output, or null: a later run has failed.
  function parse(text) {
    const clean = repair(String(text ?? ''));
    if (!clean.trim()) return nothing('empty');
    const { runs, message } = runsOf(clean);
    const run = runs.findLast(item => item.isWhole) || runs.at(-1);
    if (!run) return nothing(message || 'no-report-header', message);
    const { report, manual } = run;
    const problem = !run.isWhole ? 'no-manual-header' : run.isChanged ? 'changed-lines' : null;
    const unique = list => [...new Set(list.map(shortName))];
    return { report: unique(report), manual: unique(manual), written: { report, manual }, problem, message };
  }

  const keys = ({ report, manual }, spell = shortName) => new Set([...report.map(name => `report ${spell(name)}`), ...manual.map(name => `manual ${spell(name)}`)]);

  // Both sections are counted together, so a computer in the wrong section is missing and extra at once.
  function check(parsed, expected) {
    const fact = keys(parsed);
    const right = keys(expected);
    const missing = [...right].filter(key => !fact.has(key)).length;
    const extra = [...fact].filter(key => !right.has(key)).length;
    return { ok: !parsed.problem && !missing && !extra, missing, extra };
  }

  // Letter by letter: tells a script that ignores the list from a script that uses it badly.
  function isWritten(parsed, expected) {
    const print = lists => [...keys(lists, name => name)].sort().join('\n');
    return !parsed.problem && print(parsed.written) === print(expected);
  }

  Course.compare = { parse, check, isWritten };
})(globalThis.Course = globalThis.Course || {});
