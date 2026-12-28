// The page «Подготовка». Its contents are in content/prepare.js.
// Both systems are on the page, the attribute data-os shows one of them, so the switch redraws nothing.
(function (Course) {
  'use strict';

  const { esc, icon, badge } = Course.ui;
  const SYSTEMS = { windows: 'Windows', macos: 'macOS' };

  // ---------- Blocks ----------

  function commandHtml({ command, expect, maybe, note = '' }) {
    return `<div class="flow">${Course.copy.html(command)}
      ${expect ? `<div class="answer"><p class="tag">${maybe ? 'Может появиться' : 'Должно появиться'}</p>${Course.lesson.codeHtml({ lines: expect })}</div>` : ''}
      ${note ? `<p class="muted">${note}</p>` : ''}</div>`;
  }

  const linksHtml = links => `<dl class="facts">${links.map(({ name, url, text, note }) => `<div class="facts__row"><dt>${esc(name)}</dt>
    <dd><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a><p>${note}</p></dd></div>`).join('')}</dl>`;

  const helpHtml = items => `<details class="help"><summary>${icon('info')}<span>Если вышло иначе</span></summary>
    <ul class="flow">${items.map(({ html, command, os }) => `<li class="flow"${os ? ` data-for-os="${os}"` : ''}><p>${html}</p>${command ? Course.copy.html(command) : ''}</li>`).join('')}</ul></details>`;

  function blockHtml(block) {
    const inner = block.command ? commandHtml(block)
      : block.links ? linksHtml(block.links)
        : block.help ? helpHtml(block.help)
          : block.download ? `<div class="actions"><a class="button button--primary" href="${esc(block.download.href)}" download>${esc(block.download.text)}</a></div>`
            : `<div class="prose">${block.html}</div>`;
    return block.os ? `<div data-for-os="${block.os}">${inner}</div>` : inner;
  }

  // ---------- The page ----------

  const badgeOf = (index, isDone) => badge({ status: isDone ? 'done' : 'new', number: index + 1 });

  function stepHtml({ id, title, tick, blocks }, index, isDone) {
    return `<section class="card prepare__step" aria-labelledby="prepare-${id}">
      <h2 class="title prepare__title" id="prepare-${id}"><span data-badge>${badgeOf(index, isDone)}</span><span><span class="sr-only">Шаг ${index + 1}. </span>${esc(title)}</span></h2>
      ${blocks.map(blockHtml).join('')}
      <label class="choice choice__label"><input class="check" type="checkbox" name="prepared" value="${id}"${isDone ? ' checked' : ''}><span>${esc(tick)}</span></label>
    </section>`;
  }

  // The ticks that belong to a step of the page: a saved file may hold others.
  const done = state => Course.prepare.steps.filter(({ id }) => state.prepared.includes(id));

  function summaryHtml(state, chapters) {
    const { steps } = Course.prepare;
    const count = done(state).length;
    if (count < steps.length) return `Готово шагов: ${count} из ${steps.length}`;
    const last = chapters.find(({ number }) => number === 11);
    return `Всё готово. ${last ? '<a href="#/11/1">Перейти к главе\u00a011</a>' : ''}`;
  }

  function page(el, ctx) {
    const { steps, control, checkedOn } = Course.prepare;
    const state = ctx.store.get();
    el.innerHTML = `<div class="prepare" data-os="${state.os}">
      <section class="card prepare__step">
        <h1 class="title title--page">Подготовка к итоговому делу</h1>
        <p>Для глав\u00a01–10 ничего устанавливать не нужно. В главе\u00a011 вы работаете с настоящим агентом, и для этого понадобятся Git, Python и сам агент.</p>
        <div class="callout"><p>На рабочем компьютере программы ставят по правилам компании. Если нужно разрешение, сначала получите его.</p>
          <p>Реальных логов на компьютере с агентом быть не должно. Если убрать их нельзя, спросите ответственного за защиту данных.</p></div>
        <fieldset class="prepare__system"><legend class="tag">Ваш компьютер</legend>
          <div class="segments">${Object.entries(SYSTEMS).map(([id, name]) => `<label class="segment"><input class="sr-only" type="radio" name="os" value="${id}"${id === state.os ? ' checked' : ''}><span>${name}</span></label>`).join('')}</div>
        </fieldset>
        <p class="muted" role="status" data-summary>${summaryHtml(state, ctx.chapters)}</p>
      </section>
      ${steps.map((step, index) => stepHtml(step, index, state.prepared.includes(step.id))).join('')}
      <section class="card prepare__step" aria-labelledby="prepare-control">
        <h2 class="title" id="prepare-control">Файл, который агенту не показывают</h2>
        <div class="prose">${control}</div>
      </section>
      <p class="callout callout--accent" data-summary>${summaryHtml(state, ctx.chapters)}</p>
      <p class="muted">Названия кнопок и ссылки проверены ${checkedOn}. В новой версии программы они могут измениться.</p>
    </div>`;

    const box = el.firstElementChild;
    Course.copy.mount(box);
    box.addEventListener('change', ({ target }) => {
      if (target.name === 'os') {
        ctx.store.update(next => { next.os = target.value; });
        box.dataset.os = target.value;
      }
      if (target.name === 'prepared') {
        ctx.store.update(next => {
          next.prepared = next.prepared.filter(id => id !== target.value);
          if (target.checked) next.prepared.push(target.value);
        });
        const index = steps.findIndex(({ id }) => id === target.value);
        target.closest('section').querySelector('[data-badge]').innerHTML = badgeOf(index, target.checked);
        for (const summary of box.querySelectorAll('[data-summary]')) summary.innerHTML = summaryHtml(ctx.store.get(), ctx.chapters);
      }
    });
  }

  Course.pages.prepare = page;
})(globalThis.Course = globalThis.Course || {});
