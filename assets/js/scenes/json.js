// A record in JSON, and what its fields mean.
// props: { title, value, fields: { name: HTML } }   value: the record itself; fields: in the order of the record
(function (Course) {
  'use strict';

  const { esc, panel } = Course.ui;

  Course.scene.register('json', ({ title, value, fields }) => {
    for (const name of Object.keys(fields)) if (!Object.hasOwn(value, name)) throw new Error(`json: no field "${name}"`);
    return panel({ title }, `<div class="fields">${Course.lesson.jsonHtml(value)}
      <dl class="fields__list">${Object.entries(fields).map(([name, text]) => `<div><dt><code>${esc(name)}</code></dt><dd>${text}</dd></div>`).join('')}</dl></div>`);
  });
})(globalThis.Course = globalThis.Course || {});
