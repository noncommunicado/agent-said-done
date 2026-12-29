'use strict';

// The page «Подготовка»: every command is run on the archive the reader downloads, so the promised answers cannot go stale.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const { steps } = Course.prepare;
const root = path.join(__dirname, '..');
const stepOf = id => steps.find(step => step.id === id);
const forSystem = (blocks, system) => blocks.filter(block => !block.os || block.os === system);
const commandsOf = (id, system) => forSystem(stepOf(id).blocks, system).filter(({ command }) => command);

const works = command => spawnSync(command, ['--version']).status === 0;
const python = ['python3', 'python'].find(works);

test('steps and blocks are complete, and both systems have the same commands', () => {
  assert.equal(new Set(steps.map(({ id }) => id)).size, steps.length);
  for (const { id, title, tick, blocks } of steps) {
    assert.ok(title && tick && blocks.length, id);
    const [windows, macos] = ['windows', 'macos'].map(system => commandsOf(id, system).map(({ command }) => command.replace('python3', 'python')).filter(command => !command.startsWith('xcode')));
    assert.deepEqual(windows, macos, id);
    for (const { command, expect, note } of blocks) if (command) assert.ok(expect || note || command.startsWith('git config'), `${command}: the answer is not described`);
  }
});

test('links lead only to the official pages', () => {
  const links = JSON.stringify(steps).match(/https?:\/\/[^\s"\\]+/g);
  assert.ok(links.length > 8);
  for (const link of links) assert.match(link, /^https:\/\/(git-scm\.com|www\.python\.org|learn\.chatgpt\.com|code\.claude\.com)\//);
});

test('the name for Git is set before the snapshot, only in the folder, and is not a real address', () => {
  const list = commandsOf('snapshot', 'windows').map(({ command }) => command);
  const [name, mail] = list.filter(command => command.startsWith('git config'));
  assert.ok(list.indexOf('git init') < list.indexOf(name) && list.indexOf(mail) < list.indexOf('git commit -m "start"'));
  assert.doesNotMatch(list.join('\n'), /--global/);
  assert.match(mail, /@example\.com"$/);
});

test('the commands work one after another on the archive and answer as promised', t => {
  if (!python || !works('git')) return t.skip('needs Python and Git');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prepare-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const archive = spawnSync(python, ['-m', 'zipfile', '-e', path.join(root, 'downloads', 'practice.zip'), home], { encoding: 'utf8' });
  assert.equal(archive.status, 0, archive.stderr);
  const folder = path.join(home, 'practice');
  for (const name of ['find_software.py', 'README.md', 'logs']) {
    assert.ok(fs.existsSync(path.join(folder, name)), name);
    assert.match(commandsOf('terminal', 'windows')[0].note, new RegExp(name.replace('.', '\\.')));
  }

  const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'none') };
  const run = command => {
    const result = spawnSync(command.replace(/^python3?\b/, python), { cwd: folder, env, shell: true, encoding: 'utf8' });
    assert.equal(result.status, 0, `${command}\n${result.stdout}${result.stderr}`);
    return `${result.stdout}${result.stderr}`.replace(/\r\n/g, '\n').trimEnd();
  };
  // What differs from one computer to another
  const same = text => text.replace(/in \S.*practice\/\.git\//, 'in practice/.git/').replace(/^\[\S+ (.*?) \w+\]/, '[branch $1 number]').replace(/in [\d.]+s/, 'in 0s');

  for (const { command, expect } of [...commandsOf('snapshot', 'macos'), ...commandsOf('run', 'macos')]) {
    const answer = run(command).split('\n');
    if (command.startsWith('git config') || command === 'git add .') assert.deepEqual(answer, [''], command);
    else if (command.includes('find_software')) assert.deepEqual(answer, expect, command);
    else for (const line of expect) assert.ok(answer.map(same).includes(same(line)), `${command}: no line "${line}" in\n${answer.join('\n')}`);
  }
  assert.equal(run('git log -1 --format=%an,%ae'), 'Student,you@example.com');
  assert.equal(run('git status --short'), '', 'the first run leaves no new files');
});

test('the warning about line ends is the one Git prints', t => {
  if (!works('git')) return t.skip('needs Git');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prepare-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  fs.writeFileSync(path.join(home, 'README.md'), 'a\n');
  spawnSync('git', ['init'], { cwd: home });
  const { stderr } = spawnSync('git', ['-c', 'core.autocrlf=true', 'add', '.'], { cwd: home, encoding: 'utf8' });
  assert.equal(stderr.trim(), commandsOf('snapshot', 'windows').find(({ command }) => command === 'git add .').expect[0]);
});

test('the control file is run away from the agent, and an open folder is not called a protection', () => {
  const readme = fs.readFileSync(path.join(root, 'practice', 'README.md'), 'utf8');
  for (const text of [Course.prepare.control, readme]) {
    assert.match(text, /в отдельном окне терминала/);
    assert.match(text, /Терминал внутри VS Code или приложения агента не подходит/);
  }
  assert.match(JSON.stringify(stepOf('agent')), /рамки в настройках.*в главе/);
});

test('copying uses the clipboard, then the old way, and says when neither worked', async () => {
  const seen = [];
  const good = { writeText: async text => { seen.push(['clipboard', text]); } };
  const bad = { writeText: async () => { throw new Error('refused'); } };
  const fallback = answer => text => { seen.push(['fallback', text]); return answer; };
  assert.equal(await Course.copy.write('a', { clipboard: good, fallback: fallback(true) }), true);
  assert.equal(await Course.copy.write('b', { clipboard: bad, fallback: fallback(true) }), true);
  assert.equal(await Course.copy.write('c', { clipboard: null, fallback: fallback(false) }), false);
  assert.deepEqual(seen, [['clipboard', 'a'], ['fallback', 'b'], ['fallback', 'c']]);
});
