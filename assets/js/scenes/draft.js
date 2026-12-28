// A field for the reader's own text with a checklist beside it. Nothing here is graded.
// The text and the ticks are kept as a note of the chapter: see notes in ui/scene.js and core/store.js.
// props: { label, placeholder, warning, saved, title, checks: [{ id, text }] }   warning, saved and text are HTML
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;

  // The browser drops the first line break of a <textarea>, so the markup adds one of its own.
  Course.scene.register('draft', ({ label, placeholder = '', warning, saved, title, checks }, { notes }) => {
    const note = notes.get() || { text: '', checks: [] };
    return `<div class="draft"><div class="draft__columns">
      <div class="draft__main">
        <label class="title title--small" for="draft-text">${esc(label)}</label>
        <p class="draft__warning" id="draft-warning">${icon('info')}<span>${warning}</span></p>
        <textarea class="field draft__field" id="draft-text" rows="9" maxlength="5000" spellcheck="true" placeholder="${esc(placeholder)}" aria-describedby="draft-warning">
${esc(note.text)}</textarea>
        <p class="muted">${saved}</p>
      </div>
      <fieldset class="draft__list"><legend class="title title--small">${esc(title)}</legend>
        ${checks.map(({ id, text }) => `<label class="draft__check"><input class="check" type="checkbox" name="draft-check" value="${esc(id)}"${note.checks.includes(id) ? ' checked' : ''}><span>${text}</span></label>`).join('')}
      </fieldset>
    </div></div>`;
  }, {
    mount(el, props, { notes }) {
      el.addEventListener('input', () => notes.set({
        text: el.querySelector('textarea').value,
        checks: [...el.querySelectorAll('input:checked')].map(input => input.value)
      }));
    }
  });
})(globalThis.Course = globalThis.Course || {});
