'use strict';

// Loads the site scripts into Node in the same order the browser does.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');

function scriptPaths() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]);
}

function loadCourse() {
  globalThis.Course = {};
  for (const src of scriptPaths()) {
    if (path.basename(src) === 'app.js') continue; // app.js needs a DOM
    const file = path.join(root, src);
    vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
  }
  return globalThis.Course;
}

module.exports = { loadCourse };
