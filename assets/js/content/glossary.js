// Terms: { id, ru, en, text, example, aliases, chapter }. Every chapter adds its own with Course.glossary.push(…).
(function (Course) {
  'use strict';

  Course.glossary = [];
})(globalThis.Course = globalThis.Course || {});
