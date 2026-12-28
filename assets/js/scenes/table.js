// A table on a card. On a narrow stage every row becomes a small list: a phone has no room for three columns of words.
// props: { title, badge, columns: ['Запись', …], rows: [{ cells: ['HTML', …], accent }] }   accent: the row the step is about; badge is optional
(function (Course) {
  'use strict';

  const { esc } = Course.ui;

  const wide = (columns, rows) => `<div class="table-box"><table class="table">
    <thead><tr>${columns.map(name => `<th scope="col">${esc(name)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({ cells, accent }) => `<tr${accent ? ' class="table__row--accent"' : ''}>${cells.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  const stacked = (columns, rows) => `<ul class="sheet__list">${rows.map(({ cells: [first, ...rest], accent }) => `<li class="sheet__row${accent ? ' sheet__row--accent' : ''}">
    <p>${first}</p><dl>${rest.map((cell, i) => `<div class="sheet__pair"><dt>${esc(columns[i + 1])}</dt><dd>${cell}</dd></div>`).join('')}</dl></li>`).join('')}</ul>`;

  function draw({ title, badge = '', columns, rows }, { narrow }) {
    for (const { cells } of rows) if (cells.length !== columns.length) throw new Error(`table: ${cells.length} cells for ${columns.length} columns`);
    return `<section class="sheet" aria-label="${esc(title)}">
      <header class="sheet__head"><p class="title title--small">${esc(title)}</p>${badge ? `<p class="pill">${esc(badge)}</p>` : ''}</header>
      ${(narrow ? stacked : wide)(columns, rows)}</section>`;
  }

  Course.scene.register('table', draw);
})(globalThis.Course = globalThis.Course || {});
