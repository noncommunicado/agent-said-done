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

// change(src, code): other code for a script, for a course that differs from the one on the site.
function loadCourse(change = (src, code) => code) {
  globalThis.Course = {};
  for (const src of scriptPaths()) {
    if (path.basename(src) === 'app.js') continue; // app.js needs a DOM
    const file = path.join(root, src);
    vm.runInThisContext(change(src, fs.readFileSync(file, 'utf8')), { filename: file });
  }
  return globalThis.Course;
}

// The address of the task of a chapter, by its id.
function taskHref(id) {
  const { stepHref, chapters } = globalThis.Course;
  return stepHref(id, chapters.find(chapter => chapter.id === id).steps.find(step => step.task).id);
}

module.exports = { loadCourse, taskHref };
