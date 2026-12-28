// Further reading: { id, title, url, lang, level, why, chapter }. Every chapter adds its own with Course.links.push(…).
(function (Course) {
  'use strict';

  Course.links = [];
})(globalThis.Course = globalThis.Course || {});
