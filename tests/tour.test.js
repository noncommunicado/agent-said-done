'use strict';

// The guide to the site: when it opens, what it says, and that it does not come back by itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const { withChrome } = require('./helpers/chrome.js');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const { tour } = Course;
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test('the guide is for a reader without progress who has not closed it yet', () => {
  assert.equal(tour.isFirstVisit({ chapters: {} }), true);
  assert.equal(tour.isFirstVisit({ chapters: {}, tour: true }), false);
  assert.equal(tour.isFirstVisit({ chapters: { ch01: { step: 2 } } }), false);
});

test('the number of chapters is that of the course, and every card can be left', () => {
  assert.ok(plain(tour.cardHtml(0)).includes(`${Course.outline.length} глав`));
  tour.cards.forEach((card, index) => {
    const html = tour.cardHtml(index);
    assert.ok(html.includes('data-tour="close"') && html.includes(card.title), card.title);
    assert.doesNotMatch(html, /undefined|NaN|null/);
  });
});

test('a reset does not show the guide again', () => {
  const saved = {};
  const memory = { getItem: key => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; }, removeItem: key => { delete saved[key]; } };
  const store = Course.createStore(memory);
  store.update(state => { state.tour = true; state.chapters.ch01 = { done: true }; });
  store.reset();
  assert.deepEqual([store.get().chapters, store.get().tour], [{}, true]);
});

test('the first visit opens the guide, a closed one stays closed until the reader asks for it', async t => {
  const done = await withChrome(async open => {
    const memo = await open('#/memos', { firstVisit: true });
    assert.equal(await memo.evaluate(`document.querySelector('.tour') === null`), true, 'a link to a memo opens the memo');
    const page = await open('#/', { firstVisit: true });
    const isOpen = () => page.evaluate(`document.querySelector('.tour:modal') !== null`);
    assert.equal(await isOpen(), true);
    await page.evaluate(`document.querySelector('.tour .button--primary').click()`);
    assert.equal(await page.evaluate(`document.activeElement.id + ' ' + document.querySelector('.tour .tag').textContent`), `tour-title 2 из ${tour.cards.length}`);
    await page.evaluate(`document.querySelector('.tour [data-tour=close]').click(); new Promise(resolve => setTimeout(resolve, 50))`);
    assert.equal(await isOpen(), false);
    await page.reload();
    assert.equal(await isOpen(), false);
    await page.evaluate(`document.querySelector('[data-open-tour]').click()`);
    assert.equal(await isOpen(), true);
    return true;
  });
  if (!done) t.skip('Google Chrome not found');
});
