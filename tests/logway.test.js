'use strict';

// The scene «logway»: its three views, both states of the way, the words for a screen reader, and the button in a real browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadCourse } = require('./helpers/load.js');

const root = path.join(__dirname, '..');
const Course = loadCourse();
const [cleared, way, drawer] = ['case', 'path', 'records'].map(id => Course.chapters.find(chapter => chapter.id === 'elk').steps.find(step => step.id === id).scene.props);
const draw = (props, narrow = false, state = {}) => Course.scene.draw({ type: 'logway', props }, narrow, state);
const words = html => [...html.matchAll(/<(?:text|tspan)[^>]*>([^<]+)</g)].map(([, text]) => text);
const count = (list, text) => list.filter(item => item === text).length;
const description = html => html.match(/<desc[^>]*>([^<]*)/)[1];
const outlines = html => (html.match(/ink__lost/g) || []).length;

test('the scene is registered and an unknown view is an error that names it', () => {
  assert.ok(Course.scene.types().includes('logway'));
  assert.throws(() => draw({ view: 'map' }), /logway: no view "map"/);
});

test('every view and state is drawn on a wide and on a narrow stage, with a name and a description', () => {
  for (const narrow of [false, true]) {
    for (const [props, state] of [[cleared, {}], [way, {}], [way, { erased: true }], [drawer, {}]]) {
      const html = draw(props, narrow, state);
      assert.doesNotMatch(html, /NaN|undefined|Infinity|null/, `${props.view}, narrow: ${narrow}`);
      assert.match(html, /<svg[^>]* role="img" aria-labelledby="[^"]+" aria-describedby="[^"]+"/);
      assert.equal(html.match(/<title[^>]*>([^<]*)/)[1], props.title);
      assert.ok(description(html).startsWith((narrow && props.descNarrow) || props.desc), description(html));
      assert.doesNotMatch(html, /<animate|<style|style=/);
    }
  }
});

test('the erased journal: outlines instead of old records, only what came later is left', () => {
  for (const narrow of [false, true]) {
    const html = draw(cleared, narrow);
    assert.equal(outlines(html), cleared.gone);
    assert.ok(words(html).join(' ').includes(cleared.captions.gone), 'the caption, in one line or in two');
    for (const text of [...cleared.records, cleared.server]) assert.equal(count(words(html), text), 1, text);
    assert.equal(count(words(html), cleared.captions.person), narrow ? 0 : 1, 'no person on a phone');
  }
});

test('erasing the journal takes nothing out of ELK', () => {
  for (const narrow of [false, true]) {
    const [before, after] = [draw(way, narrow), draw(way, narrow, { erased: true })];
    // every record is in the journal and in the cabinet
    assert.equal(count(words(before), 'Неудачный вход'), 4);
    assert.equal(count(words(before), 'Вход'), 2);
    assert.equal(count(words(before), way.erased), 0);
    assert.equal(outlines(before), 0);
    // only the copies are left, and the new record is in both places
    assert.equal(count(words(after), 'Неудачный вход'), 2);
    assert.equal(count(words(after), 'Вход'), 1);
    assert.equal(count(words(after), way.erased), 2);
    assert.equal(outlines(after), way.records.length);
    [before, after].forEach((html, i) => {
      assert.match(description(html), new RegExp(way.status[i]));
      assert.ok(html.includes(`<p class="logway__status" role="status">${way.status[i]}</p>`));
      assert.match(html, new RegExp(`<button[^>]* data-once [^>]*>${way.button[i]}</button>`));
      for (const name of [way.collector, way.store, way.screen, way.server]) assert.ok(words(html).includes(name), name);
    });
    // one accent at a time: the arrow, then the drawer
    assert.match(before, /iso__path--accent/);
    assert.doesNotMatch(before, /iso--accent/);
    assert.doesNotMatch(after, /iso__path--accent/);
    assert.match(after, /iso--accent/);
  }
});

test('a record shows its fields, and the code of the event is marked', () => {
  for (const narrow of [false, true]) {
    const html = draw(drawer, narrow);
    for (const field of drawer.fields) assert.equal(count(words(html), field.text || field), 1);
    for (const name of [...drawer.drawers, drawer.captions.index, drawer.captions.code]) assert.ok(words(html).includes(name), name);
    assert.equal((html.match(/art__plate--accent/g) || []).length, 1);
  }
});

test('a phone is told about the things that are drawn there', () => {
  assert.ok(description(draw(way, true)).startsWith(way.descNarrow));
  const arrows = html => [...html.matchAll(/data-from="(\w+)" data-to="(\w+)"/g)].map(([, from, to]) => `${from} ${to}`);
  assert.deepEqual(arrows(draw(way)), ['collector cabinet', 'second cabinet', 'cabinet screen']);
  assert.deepEqual(arrows(draw(way, true)), ['collector cabinet', 'cabinet screen']);
  for (const narrow of [false, true]) assert.deepEqual(arrows(draw(drawer, narrow)), ['cabinet record']);
});

test('nothing in the scene moves by itself', () => {
  const css = fs.readFileSync(path.join(root, 'assets/css/components.css'), 'utf8') + fs.readFileSync(path.join(root, 'assets/css/layout.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]*logway[^{}]*)\{([^}]*)\}/g)];
  assert.ok(rules.length > 3);
  for (const [, selector, body] of rules) assert.doesNotMatch(body, /animation|transition/, selector);
});

test('the button in a browser: it keeps the focus, a double click is one click, the arrows touch their things, and the state stays when the stage changes', t => {
  const run = spawnSync(process.execPath, [path.join(root, 'tools', 'layout_audit.mjs'), '--inject', path.join(__dirname, 'fixtures', 'logway-behaviour.js'),
    '--routes', ['path', 'records'].map(id => Course.stepHref('elk', id)).join(), '--widths', '320,1280,1366x640', '--themes', 'dark'], { encoding: 'utf8' });
  if (run.status === 2) return t.skip(run.stderr.trim());
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stderr, /^0 violations, 24 views checked/); // two pages, the erased journal and five checks at three widths
});
