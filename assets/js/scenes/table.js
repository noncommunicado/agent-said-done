// A table on a panel. In a narrow place every row becomes a small list: a phone has no room for three columns of words.
// props: { title, badge, columns: ['Запись', …], rows: [{ cells: ['HTML', …], accent }] }   accent: the row the step is about; badge is optional
(function (Course) {
  'use strict';

  Course.scene.register('table', ({ title, badge = '', columns, rows }) => {
    for (const { cells } of rows) if (cells.length !== columns.length) throw new Error(`table: ${cells.length} cells for ${columns.length} columns`);
    return Course.ui.panel({ title, pill: badge, look: 'panel--table' }, Course.lesson.tableHtml({ columns, rows }));
  });
})(globalThis.Course = globalThis.Course || {});
