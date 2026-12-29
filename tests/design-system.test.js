'use strict';

// Colours, sizes, shadows and durations live only in tokens.css.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function files(dir, extension) {
  return fs.readdirSync(path.join(root, dir), { recursive: true })
    .filter(name => name.endsWith(extension))
    .map(name => path.join(dir, name))
    .filter(name => path.basename(name) !== 'tokens.css');
}

function read(name) {
  return fs.readFileSync(path.join(root, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
}

const styles = files('assets/css', '.css');
const scripts = files('assets/js', '.js');
const COLOUR = /(?<!&)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(/gi;
const NAMED = /(?:color|background|fill|stroke|border[\w-]*|outline)\s*[:=]\s*["']?[^;"']*\b(?:white|black|red|green|blue|gr[ae]y|orange|yellow)\b/gi;

function declarations(css) {
  return [...css.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)].map(m => [m[1], m[2].trim()]);
}

test('there are files to check', () => {
  assert.ok(styles.length >= 2);
  assert.ok(scripts.length >= 6);
});

test('no colours outside tokens.css', () => {
  for (const name of [...styles, ...scripts, 'index.html']) {
    const text = read(name);
    assert.deepEqual([...(text.match(COLOUR) || []), ...(text.match(NAMED) || [])], [], name);
  }
});

test('text sizes, spacing and radii come from tokens', () => {
  const property = /^(font-size|font|padding|margin|gap|row-gap|column-gap|border-radius|border-[\w-]+-radius|(?:padding|margin)-[\w-]+)$/;
  for (const name of styles) {
    for (const [key, value] of declarations(read(name))) {
      if (!property.test(key)) continue;
      const literal = (value.match(/-?\d*\.?\d+(?:px|rem|em)\b/g) || []).filter(v => !/^-?[01]px$/.test(v));
      assert.deepEqual(literal, [], `${name}: ${key}: ${value}`);
    }
  }
});

test('widths of the window are in em, so that larger text in the browser changes the layout', () => {
  for (const name of [...styles, 'assets/css/tokens.css', ...scripts]) {
    for (const [query] of read(name).matchAll(/(?:@media|matchMedia)[^{;]*(?:width|height)[^{;]*/g)) assert.doesNotMatch(query, /\d(?:px|rem)/, `${name}: ${query}`);
  }
});

test('shadows and durations come from tokens', () => {
  for (const name of styles) {
    for (const [key, value] of declarations(read(name))) {
      if (key === 'box-shadow') assert.match(value, /^(none|var\(--[\w-]+\))$/, `${name}: ${value}`);
      if (/^(transition|animation)/.test(key)) assert.doesNotMatch(value, /\d+m?s\b/, `${name}: ${value}`);
    }
  }
});

test('strokes, dashes, opacity and weights come from tokens', () => {
  for (const name of styles) {
    for (const [key, value] of declarations(read(name))) {
      if (/^(stroke-width|stroke-dasharray|font-weight)$/.test(key)) assert.match(value, /^(none|var\(--[\w-]+\))$/, `${name}: ${key}: ${value}`);
      if (/opacity$/.test(key)) assert.match(value, /^([01]|var\(--[\w-]+\))$/, `${name}: ${key}: ${value}`);
    }
  }
});

test('every variable that is used is defined in tokens.css', () => {
  const tokens = fs.readFileSync(path.join(root, 'assets/css/tokens.css'), 'utf8');
  const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  for (const name of [...styles, ...scripts]) {
    for (const [, variable] of read(name).matchAll(/var\((--[\w-]+)/g)) assert.ok(defined.has(variable), `${name}: ${variable}`);
  }
});

test('scripts and the page have no inline colours or text sizes', () => {
  for (const name of [...scripts, 'index.html']) {
    const inline = [...read(name).matchAll(/style\s*=\s*\\?["'`]([^"'`]*)/g)].map(m => m[1]);
    for (const value of inline) assert.doesNotMatch(value, /color|background|fill|stroke|font|\d(px|rem|em)/, name);
  }
});

// Chrome shows all of this well, so neither the audit nor the browser tests would notice.
test('what Safari on an iPhone shows differently', () => {
  for (const name of [...styles, ...scripts]) assert.doesNotMatch(read(name).replace(/\/\/.*$/gm, ''), /(?:dominant|alignment)-baseline/, name); // labels above their places
  const components = read('assets/css/components.css');
  assert.match(components, /\.art \{ width: 100%;/); // a sheep as wide as the card, over the text
  assert.match(components, /select\.field\s*\{[^}]*appearance: none/); // lists 23 px high
  assert.match(components, /@media \(pointer: coarse\)\s*\{\s*:root \.field \{ font-size: var\(--size-md\); \}/); // the page grows when a field is touched
});

test('every line of text in a drawing is moved from its middle down to its baseline', () => {
  const { chapters, scene, iso } = require('./helpers/load.js').loadCourse();
  let lines = 0;
  for (const step of chapters.flatMap(({ steps }) => steps).filter(item => item.scene)) {
    for (const narrow of [false, true]) {
      const drawn = [...scene.draw(step.scene, narrow).matchAll(/<(?:tspan|text(?=[^>]* y=))[^>]*>/g)].map(([tag]) => tag);
      for (const tag of drawn) assert.ok(tag.includes(` dy="${iso.TO_BASELINE}"`), `${step.id}: ${tag}`);
      lines += drawn.length;
    }
  }
  assert.ok(lines > 300, `${lines} lines`);
});
