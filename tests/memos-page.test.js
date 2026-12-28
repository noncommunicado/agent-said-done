'use strict';

// Prints and copies the memos in headless Chrome, from file://. Without Chrome the tests are skipped.
const test = require('node:test');
const assert = require('node:assert/strict');
const { withChrome, pageCount } = require('./helpers/print.js');
const { loadCourse } = require('./helpers/load.js');

const { memos } = loadCourse();
const NO_CHROME = 'Google Chrome not found';

test('every memo fits one sheet, A4 and Letter, also with wide margins', async t => {
  const done = await withChrome(async open => {
    for (const { id } of memos) {
      const { print } = await open(`#/memos/${id}`);
      for (const paper of ['A4', 'Letter']) {
        for (const margin of [undefined, 0.75]) assert.equal(pageCount(await print({ paper, margin })), 1, `${id}, ${paper}, margin ${margin ?? 'of the browser'}`);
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
      const { evaluate, media } = await open('#/memos/request', theme);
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
  const press = `(async () => {
    window.addEventListener('copy', event => { window.copied = event.clipboardData.getData('text/plain'); });
    document.querySelector('[data-copy]').focus();
    document.querySelector('[data-copy]').click();
    await new Promise(resolve => { setTimeout(resolve, 100); });
    const message = document.querySelector('[data-message]');
    return { copied: window.copied, text: message.textContent, role: message.getAttribute('role'), selected: String(getSelection()).trim().slice(0, 5), focus: document.activeElement.hasAttribute('data-copy') };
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
    assert.equal(selected, 'Цель:');
    return true;
  });
  if (!done) t.skip(NO_CHROME);
});
