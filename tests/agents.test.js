'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const TOPICS = ['plan', 'permissions', 'limits', 'diff', 'rules-file', 'new-session', 'skills', 'subagents'];
const LATER = ['skills', 'subagents']; // they have chapters of their own after the one with the list of all buttons
const OFFICIAL = { codex: ['learn.chatgpt.com', 'developers.openai.com', 'code.visualstudio.com'], claude: ['code.claude.com'] };

test('both agents have all eight topics with an official page and a date', () => {
  assert.deepEqual(Object.keys(Course.agents), ['codex', 'claude']);
  for (const [id, { name, app, checkedOn, items }] of Object.entries(Course.agents)) {
    assert.ok(name && app);
    assert.match(checkedOn, /^\d{2}\.\d{2}\.20\d{2}$/);
    assert.deepEqual(items.map(({ topic }) => topic), TOPICS);
    for (const { topic, title, where, links, url } of items) {
      assert.ok(title && where.app && where.vscode, `${id}: ${topic}`);
      for (const address of [url, links.app, links.vscode]) {
        assert.equal(new URL(address).protocol, 'https:');
        assert.ok(OFFICIAL[id].includes(new URL(address).host), `${id}: ${topic}: ${address}`);
      }
    }
  }
});

test('every hint makes sense alone: a step shows one topic without the others', () => {
  for (const [id, { items }] of Object.entries(Course.agents)) {
    for (const { topic, where } of items) for (const text of Object.values(where)) assert.doesNotMatch(text.replace(/<[^>]*>/g, ''), /^(?:Тот|Та|Там) же/, `${id}: ${topic}`);
  }
});

test('the agents of the site are the ones the progress can store', () => {
  const store = Course.createStore({ getItem: () => null, setItem() {}, removeItem() {} });
  for (const id of Object.keys(Course.agents)) {
    store.update(state => { state.agent = id; });
    assert.equal(store.get().agent, id);
  }
});

test('every hint holds the texts for both agents', () => {
  for (const topic of TOPICS) {
    const html = JSON.stringify(Course.agentSwitch.facts(topic));
    for (const [id, agent] of Object.entries(Course.agents)) {
      assert.ok(html.includes(agent.name) && html.includes(id), topic);
      const { where } = agent.items.find(item => item.topic === topic);
      for (const text of Object.values(where)) assert.ok(html.includes(JSON.stringify(text).slice(1, -1)), topic);
    }
  }
  assert.throws(() => Course.agentSwitch.facts('mcp'), /no topic "mcp"/);
});

test('the scene «where» shows every topic with links, except the ones that are explained later', () => {
  const html = Course.scene.draw({ type: 'where' }, true);
  for (const { items } of Object.values(Course.agents)) for (const { topic, title, links } of items) {
    assert.equal(html.includes(title) && html.includes(links.app.replaceAll('&', '&amp;')), !LATER.includes(topic), topic);
  }
});
