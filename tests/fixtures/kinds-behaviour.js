// How the task kinds of ch08 and ch09 behave in a real browser. Injected by kinds-page.test.js.
// Every check is a state for the layout audit: a check that throws is reported by the tool.
(function (Course) {
  'use strict';

  const { frames, go } = window.auditWait;
  const [TALK, VERDICT] = ['ch08', 'ch09'].map(id => Course.stepHref(id, 'task'));
  const find = selector => document.querySelector(selector);
  const ok = (value, what) => { if (!value) throw new Error(`expected: ${what}`); };
  const isPhone = () => window.innerWidth < 900; // there the page scrolls, not the task
  const box = () => find('.task__scroll');
  const topOf = selector => find(selector).getBoundingClientRect().top;

  async function reopen(hash) {
    await go('#/');
    await go(hash);
  }

  function choose(count) {
    for (let i = 0; i < count; i += 1) find('[data-option]').click();
  }

  function atLastChoice(count) {
    const choices = [...document.querySelectorAll('[data-choice]')];
    ok(choices.length === count, `${count} saved choices, got ${choices.length}`);
    ok(!box().contains(document.activeElement), 'the focus stays outside the conversation');
    const jump = find('[data-jump]');
    ok(jump.checkVisibility() === isPhone(), 'the way to the last answer is offered on a phone only');
    if (isPhone()) {
      ok(window.scrollY === 0, `a phone opens the step at its text, scrolled by ${window.scrollY}`);
      jump.click();
      const { top } = choices.at(-1).getBoundingClientRect();
      const header = find('.header').getBoundingClientRect().bottom;
      ok(top >= header && top < window.innerHeight / 2, `the button leads to the last answer: ${top} under ${header}`);
      ok(document.activeElement === choices.at(-1), 'the focus goes with it');
      return;
    }
    const [frame, last] = [box(), choices.at(-1)].map(el => el.getBoundingClientRect());
    ok(last.top >= frame.top - 1 && last.top < frame.bottom - 48, `the last choice is on the screen: ${last.top} in ${frame.top}-${frame.bottom}`);
  }

  async function returns(count) {
    choose(count);
    await reopen(TALK);
    atLastChoice(count);
  }

  // Scrolls so that the element stands in the middle of what scrolls here.
  function centre(selector) {
    find(selector).scrollIntoView({ block: 'center' });
  }

  function tabsAreInSight() {
    const tab = find('[data-tab="B"]').getBoundingClientRect();
    const { top } = find('.verdict__tabs').getBoundingClientRect();
    const limit = isPhone() ? find('.header').getBoundingClientRect().bottom : box().getBoundingClientRect().top;
    ok(Math.abs(top - limit) <= 1, `the tabs stick to the edge ${limit}, got ${top}`);
    const hit = document.elementFromPoint(tab.left + tab.width / 2, tab.top + tab.height / 2);
    ok(hit && hit.closest('[data-tab="B"]'), 'nothing lies over the tabs');
    ok(isPhone() || getComputedStyle(box()).maskImage.split('gradient').length <= 2, 'no fade over the tabs');
  }

  const CHECKS = {
    [TALK]: {
      'an unfinished conversation opens at the last choice': () => returns(2),
      'a finished conversation that is not sent opens at the last choice': () => returns(4),
      async 'an untouched conversation opens at its beginning'() {
        await reopen(TALK);
        ok(box().scrollTop === 0, 'not scrolled');
        ok(!find('[data-jump]'), 'no way to an answer that is not there');
      },
      async 'after an error the main button begins the conversation anew'() {
        const main = () => find('[data-actions] .button--primary');
        choose(2);
        ok(find('[data-note]').textContent.endsWith('развилок:\u00a02') && find('[data-note]').checkVisibility(), 'how much of the conversation is left');
        ok(document.activeElement.matches('[data-choice]') && document.activeElement.getBoundingClientRect().top >= 0, 'what was sent, with the answer of the agent under it, is in sight');
        choose(1);
        const { forks } = Course.chapters.find(({ id }) => id === 'ch08').steps.find(({ task }) => task).task.variants[0].parts[0];
        find(`[data-option="${forks[3].options.find(({ correct }) => !correct).id}"]`).click();
        ok(find('[data-note]').textContent === '' && main().matches('[type=submit]'), 'the end: the answer can be sent');
        main().click();
        ok(main().textContent === 'Начать разговор заново', `the main button after an error, got ${main().textContent}`);
        ok(find('[data-restart]').checkVisibility() === isPhone(), 'the same button at the top on a phone only');
        main().click();
        ok(!find('[data-choice]') && find('[data-option]'), 'the conversation from its beginning');
        ok(main().matches('[type=submit]') && document.activeElement.matches('.chat'), 'the button sends again, the focus is on the conversation');
        await frames();
      },
      async 'a conversation with errors opens at the result'() {
        choose(4);
        find('.task [type=submit]').click();
        await reopen(TALK);
        ok(find('[data-restart]') || find('.result--ok'), 'the errors are shown');
        ok(box().scrollTop === 0, 'not scrolled');
      }
    },
    [VERDICT]: {
      async 'the same line of the next solution stands at the same place'() {
        for (const line of ['PC-119', 'PC-123']) {
          find('[data-tab="A"]').click();
          centre(`[value="A/${line}"]`);
          await frames();
          tabsAreInSight();
          const before = topOf(`[value="A/${line}"]`);
          find('[data-tab="C"]').click();
          await frames();
          tabsAreInSight();
          const after = topOf(`[value="C/${line}"]`);
          ok(Math.abs(after - before) <= 1, `${line} stays at ${before}, got ${after}`);
        }
      }
    }
  };

  Course.auditStates ||= [];
  for (const [route, checks] of Object.entries(CHECKS)) {
    for (const [name, run] of Object.entries(checks)) Course.auditStates.push({ route, name: `check: ${name}`, run });
  }
})(globalThis.Course);
