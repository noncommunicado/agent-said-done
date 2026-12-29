'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'assets', 'css', 'tokens.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

function block(selector) {
  const start = css.indexOf(selector + ' {');
  assert.notEqual(start, -1, 'no block ' + selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}

const dark = block(':root');
const light = { ...dark, ...block('[data-theme="light"]') };

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const TEXT = [
  ['text', 'bg'], ['text', 'card'], ['text', 'raised'], ['muted', 'bg'], ['muted', 'card'], ['muted', 'raised'],
  ['on-accent', 'accent'], ['on-accent', 'accent-hover'], ['accent-text', 'bg'], ['accent-text', 'card'],
  ['accent-text', 'raised'], ['ok', 'card'], ['bad', 'card'], ['art-ink', 'art-paper'], ['art-ink', 'art-accent'],
  ['text', 'art-floor'], ['art-paper', 'art-dark'], ['art-arrow', 'card'], ['ok', 'bg'], ['bad', 'bg'], ['bad', 'raised'],
  ...['word', 'string', 'number', 'comment'].flatMap(name => [[`code-${name}`, 'bg'], [`code-${name}`, 'raised']]),
  ...['text', 'code-word', 'code-string', 'code-number', 'code-comment'].flatMap(name => [[name, 'code-added'], [name, 'code-removed']])
];
const SHAPES = [['control-line', 'bg'], ['control-line', 'card'], ['focus', 'bg'], ['focus', 'card']];

for (const [name, theme] of Object.entries({ dark, light })) {
  test(`${name}: text contrast is at least 4.5`, () => {
    for (const [front, back] of TEXT) {
      const value = contrast(theme[front], theme[back]);
      assert.ok(value >= 4.5, `${front} on ${back}: ${value.toFixed(2)}`);
    }
  });

  test(`${name}: control borders and focus are at least 3`, () => {
    for (const [front, back] of SHAPES) {
      const value = contrast(theme[front], theme[back]);
      assert.ok(value >= 3, `${front} on ${back}: ${value.toFixed(2)}`);
    }
  });
}

test('an arrow is seen on a shadow too', () => {
  const opacity = Number(css.match(/--art-shadow-opacity:\s*([\d.]+)/)[1]);
  const parts = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  for (const theme of [dark, light]) {
    const [over, under] = [parts(theme['art-hatch']), parts(theme.card)];
    const shadow = `#${over.map((value, i) => Math.round(value * opacity + under[i] * (1 - opacity)).toString(16).padStart(2, '0')).join('')}`;
    for (const front of ['art-arrow', 'accent-text']) assert.ok(contrast(theme[front], shadow) >= 3, `${front} on ${shadow}: ${contrast(theme[front], shadow).toFixed(2)}`);
  }
});

test('the agreed colours are used', () => {
  const expected = {
    bg: '#0c0d10', card: '#15171b', line: '#272a30', text: '#f1efe9', muted: '#9a978f',
    accent: '#e46f52', 'on-accent': '#1c0d09'
  };
  for (const [key, value] of Object.entries(expected)) assert.equal(dark[key], value, key);
  assert.equal(light.bg, '#f6f3ec');
  assert.equal(light.card, '#fffdf8');
  assert.equal(light.text, '#25262a');
});

test('the light theme changes every colour that has to change', () => {
  const own = block('[data-theme="light"]');
  for (const [key, value] of Object.entries(dark)) {
    if (value.startsWith('#') && !['accent', 'on-accent'].includes(key)) assert.ok(own[key], key);
  }
});
