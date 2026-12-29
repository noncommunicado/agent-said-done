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
