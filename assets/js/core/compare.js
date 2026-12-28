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
    // «R E P O R T»: zeros that became spaces
    .replace(/^ ?(?:\S )+(?: {2}(?:\S )+)*\S? ?$/gm, line => (/\S \S \S/.test(line) ? line.trimStart().replace(/(.) /g, '$1') : line));

  const bare = text => text.replace(AROUND, '');

  // A computer has one name, however it is written: pc-101, PC-101 and PC-101.runo.example.
  const shortName = name => name.toLowerCase().split('.')[0];

  function headingOf(line) {
    const words = line.toLowerCase().replace(/[\s([:]*\d+$/, '').replace(/[\s_]+/g, ' ');
    return { report: 'report', 'check manually': 'manual' }[words] || null;
  }

  // The names of a line, or none when it holds anything else.
  function namesOf(line) {
    const words = line.split(/[\s,;]+/).map(bare).filter(Boolean);
    return words.every(word => NAME.test(word)) ? words : [];
  }

  // Every heading REPORT starts a new run: a reader may copy the whole window of the terminal.
  function runsOf(text) {
    const runs = [];
    let run = null;
    for (const raw of text.split(/\r\n|[\r\n\u2028\u2029]/)) {
      const line = bare(bare(raw).replace(LINE_NUMBER, ''));
      const heading = headingOf(line);
      if (heading === 'report') {
        run = { report: [], manual: [], section: 'report', isWhole: false };
        runs.push(run);
      } else if (run && heading === 'manual') {
        run.section = 'manual';
        run.isWhole = true;
      } else if (run) {
        run[run.section].push(...namesOf(line));
      }
    }
    return runs;
  }

  const nothing = problem => ({ report: [], manual: [], written: { report: [], manual: [] }, problem });

  // report and manual: short names; written: the same names as they stand in the text.
  // problem: null, 'empty', 'no-report-header', 'no-manual-header' or the kind of a message from MESSAGES.
  function parse(text) {
    const clean = repair(String(text ?? ''));
    if (!clean.trim()) return nothing('empty');
    const runs = runsOf(clean);
    const run = runs.findLast(item => item.isWhole) || runs.at(-1);
    if (!run) {
      const message = MESSAGES.find(([, pattern]) => pattern.test(clean));
      return nothing(message ? message[0] : 'no-report-header');
    }
    const { report, manual } = run;
    const unique = list => [...new Set(list.map(shortName))];
    return { report: unique(report), manual: unique(manual), written: { report, manual }, problem: run.isWhole ? null : 'no-manual-header' };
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
