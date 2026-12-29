'use strict';

// The flat schemes: assets/js/scenes/scheme.js and flow.js, and every scheme of the chapters.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadCourse } = require('./helpers/load.js');

const Course = loadCourse();
const scenes = Course.chapters.flatMap(({ id, steps }) => steps.filter(({ scene }) => scene).map(step => ({ name: `${id} ${step.id}`, scene: step.scene })));

test('every scene of the chapters is drawn without broken numbers on a wide and on a narrow stage', () => {
  for (const { name, scene } of scenes) {
    for (const narrow of [false, true]) assert.doesNotMatch(Course.scene.draw(scene, narrow), /NaN|undefined|Infinity|\[object/, `${name}, narrow: ${narrow}`);
  }
});

test('the links and the zones of a scheme lead to its blocks, and no two blocks share a place', () => {
  const schemes = scenes.filter(({ scene }) => scene.type === 'scheme');
  assert.ok(schemes.length > 20);
  for (const { name, scene: { props } } of schemes) {
    const ids = props.nodes.map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length, name);
    for (const { from, to } of props.links || []) for (const id of [from, to]) assert.ok(ids.includes(id), `${name}: ${id}`);
    for (const { around } of props.zones || []) for (const id of around) assert.ok(ids.includes(id), `${name}: ${id}`);
    for (const key of ['at', 'small']) {
      const places = props.nodes.filter(node => node[key]).map(node => node[key].join());
      assert.equal(new Set(places).size, places.length, `${name}: ${key}`);
    }
  }
});

test('a frame holds only its own blocks, on a wide stage and on a phone', () => {
  const schemes = scenes.flatMap(({ name, scene: { type, props } }) => (type === 'scheme' ? [{ name, props }] : type === 'flow' ? [{ name, props: props.base }] : []));
  for (const { name, props: { nodes, zones = [] } } of schemes) {
    for (const key of ['at', 'small']) {
      const places = new Map(nodes.map((node, i) => [node.id, key === 'small' && node.small === undefined ? [1, i + 1] : node[key]]).filter(([, place]) => place));
      for (const { around, text } of zones) {
        const own = around.map(id => places.get(id)).filter(Boolean);
        if (!own.length) continue;
        const [left, top] = [0, 1].map(i => Math.min(...own.map(place => place[i])));
        const [right, bottom] = [0, 1].map(i => Math.max(...own.map(place => place[i] + (place[i + 2] || 1))));
        for (const [id, [c, r, w = 1, h = 1]] of places) {
          const isInside = c < right && c + w > left && r < bottom && r + h > top;
          assert.equal(isInside, around.includes(id), `${name}, ${key}: «${text}» and ${id}`);
        }
      }
    }
  }
});

test('the blocks of a changing scheme stay in their places', () => {
  for (const { name, scene } of scenes.filter(({ scene: { type } }) => type === 'flow')) {
    for (const narrow of [false, true]) {
      const looks = scene.props.frames.map((_, index) => {
        const html = Course.scene.draw(scene, narrow, { index });
        return [...html.matchAll(/scheme__face" data-plate ([^>]*)/g)].map(match => match[1]).join(';');
      });
      assert.equal(new Set(looks).size, 1, `${name}, narrow: ${narrow}`);
    }
  }
});

test('a phone shows every arrow of a scheme: one that has a block in its way goes round it', () => {
  let around = 0;
  for (const { name, scene } of scenes.filter(({ scene: { type } }) => type === 'scheme')) {
    const { nodes, links = [] } = scene.props;
    const isPlaced = id => nodes.find(node => node.id === id).small !== false;
    const expected = links.filter(({ from, to, small }) => small !== false && isPlaced(from) && isPlaced(to));
    const drawn = Course.scene.draw(scene, true).match(/class="scheme__link[ "]/g) || [];
    assert.equal(drawn.length, expected.length, name);
    around += links.filter(({ small }) => small === 'around').length;
  }
  assert.ok(around, 'no scheme asks for it');
});
