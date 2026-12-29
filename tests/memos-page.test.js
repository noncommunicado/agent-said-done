'use strict';

// Prints and copies the memos in headless Chrome, from file://. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const { withChrome, pageCount } = require('./helpers/chrome.js');
const { loadCourse } = require('./helpers/load.js');

const { memos } = loadCourse();
const NO_CHROME = 'Google Chrome not found';

// Every system has its own font, and a memo has to fit with the widest of them.
// Verdana and DejaVu Sans are the widest: where one is installed, the margins of 0.9 in show how much room is left.
test('every memo fits one sheet, A4 and Letter, with any font of the system and wide margins', async t => {
  const done = await withChrome(async open => {
    for (const { id } of memos) {
      for (const [font, margins] of [['', [undefined, 0.75]], ['Arial', [0.75]], ['Verdana', [0.75, 0.9]], ['DejaVu Sans', [0.75, 0.9]]]) {
        const page = await open(`#/memos/${id}`, { font });
        if (!page) continue; // no such font here
        for (const paper of ['A4', 'Letter']) {
          for (const margin of margins) assert.equal(pageCount(await page.print({ paper, margin })), 1, `${id}, ${font || 'the font of the system'}, ${paper}, margin ${margin ?? 'of the browser'}`);
        }
      }
    }
    // The count itself: a long page takes several sheets.
    assert.ok(pageCount(await (await open('#/links')).print({ paper: 'A4' })) > 1);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('on paper there is only the memo, black on white in both themes', async t => {
  const done = await withChrome(async open => {
    for (const theme of ['dark', 'light']) {
      const { evaluate, media } = await open('#/memos/request', { theme });
      await media('print');
      const found = await evaluate(`(() => {
        const style = selector => getComputedStyle(document.querySelector(selector));
        return {
          shell: ['.header', '.sidebar', '.memo__actions', '.memo__back'].filter(selector => style(selector).display !== 'none'),
          colours: [style('html').backgroundColor, style('.memo').backgroundColor, style('.memo').color, style('.memo__blank').color]
        };
      })()`);
      assert.deepEqual(found, { shell: [], colours: ['rgb(255, 255, 255)', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)'] }, theme);
    }
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('the template is copied from a file, with and without the new clipboard', async t => {
  const template = memos.find(({ id }) => id === 'request').copy;
  // The old way copies what is selected at that moment, so the selection is taken, not the text of the field.
  const press = `(async () => {
    window.addEventListener('copy', ({ target }) => { window.copied = target.matches('textarea') ? target.value.slice(target.selectionStart, target.selectionEnd) : String(getSelection()); });
    document.querySelector('[data-copy]').focus();
    document.querySelector('[data-copy]').click();
    const message = document.querySelector('[data-message]');
    while (!message.textContent) await new Promise(resolve => { setTimeout(resolve, 10); });
    return { copied: window.copied, text: message.textContent, role: message.getAttribute('role'), selected: String(getSelection()).trim(), focus: document.activeElement.hasAttribute('data-copy') };
  })()`;
  const done = await withChrome(async open => {
    const fresh = await open('#/memos/request');
    await fresh.evaluate('navigator.clipboard.writeText = async text => { window.copied = text; }');
    const old = await open('#/memos/request');
    await old.evaluate('navigator.clipboard.writeText = async () => { throw new Error("not allowed"); }');
    for (const page of [fresh, old]) {
      const { copied, text, role, selected, focus } = await page.evaluate(press);
      assert.equal(copied, template);
      assert.match(text, /^Шаблон скопирован/);
      assert.deepEqual([role, selected, focus], ['status', '', true]);
    }

    const closed = await open('#/memos/request');
    await closed.evaluate('navigator.clipboard.writeText = async () => { throw new Error("not allowed"); }; document.execCommand = () => false; 0');
    const { text, selected } = await closed.evaluate(press);
    assert.match(text, /Ctrl\+C/);
    const lines = text => text.replaceAll('\u00a0', ' ').split('\n').map(line => line.trim()).filter(Boolean);
    assert.deepEqual(lines(selected), lines(template), 'the reader copies the whole template');
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});

test('every request for tests is copied alone, from a file, with and without the new clipboard', async t => {
  const { requests } = memos.find(({ id }) => id === 'tests');
  assert.equal(requests.length, 6);
  const press = index => `(async () => {
    const box = document.querySelector('[data-request="${index}"]');
    window.copied = undefined;
    box.querySelector('[data-copy-request]').focus();
    box.querySelector('[data-copy-request]').click();
    const message = box.querySelector('[data-request-message]');
    while (!message.textContent) await new Promise(resolve => { setTimeout(resolve, 10); });
    return { copied: window.copied, text: message.textContent, shown: box.querySelector('[data-request-text]').textContent,
      messages: [...document.querySelectorAll('[data-request-message]')].filter(el => el.textContent).length,
      selected: String(getSelection()).trim(), focus: document.activeElement.closest('[data-request]') === box };
  })()`;
  const OLD = `navigator.clipboard.writeText = async () => { throw new Error("not allowed"); };
    window.addEventListener('copy', ({ target }) => { window.copied = target.matches('textarea') ? target.value.slice(target.selectionStart, target.selectionEnd) : ''; }); 0`;
  const done = await withChrome(async open => {
    const fresh = await open('#/memos/tests');
    await fresh.evaluate('navigator.clipboard.writeText = async text => { window.copied = text; }');
    const old = await open('#/memos/tests');
    await old.evaluate(OLD);
    for (const page of [fresh, old]) {
      for (const [index, { text }] of requests.entries()) {
        const { copied, text: said, shown, messages, focus } = await page.evaluate(press(index));
        assert.deepEqual([copied, shown, messages, focus], [text, text, 1, true]);
        assert.match(said, /^Запрос скопирован/);
      }
    }
    const closed = await open('#/memos/tests');
    await closed.evaluate('navigator.clipboard.writeText = async () => { throw new Error("not allowed"); }; document.execCommand = () => false; 0');
    const { text: said, selected } = await closed.evaluate(press(2));
    assert.match(said, /запретил копирование/);
    assert.equal(selected, requests[2].text);
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
