// Windows or macOS: commands differ. Both texts are on the page, the attribute data-os of <html> shows one of them
// (see components.css), so a change of the system redraws nothing. The page «Подготовка» has the same switch.
(function (Course) {
  'use strict';

  const SYSTEMS = { windows: 'Windows', macos: 'macOS' };
  let current = 'windows';

  function switchHtml() {
    return `<div class="segments system-switch" role="radiogroup" aria-label="Ваш компьютер">${Object.entries(SYSTEMS).map(([id, name]) => `<label class="segment">
      <input class="sr-only" type="radio" name="os" value="${id}"${id === current ? ' checked' : ''}><span>${name}</span></label>`).join('')}</div>`;
  }

  function show(os) {
    current = os;
    document.documentElement.dataset.os = os;
  }

  // One listener for every switch on the site.
  function mount(root, store) {
    root.addEventListener('change', ({ target }) => {
      if (!target.matches('input[name="os"]')) return;
      store.update(state => { state.os = target.value; });
      show(target.value);
    });
  }

  Course.system = { ids: Object.keys(SYSTEMS), switchHtml, show, mount };
})(globalThis.Course = globalThis.Course || {});
