// One step of a chapter: the text, the code and the facts on the right, the scene or the task on the stage.
(function (Course) {
  'use strict';

  const { esc, paragraphs, linkTerms, showEdges } = Course.ui;
  const href = route => Course.router.href(route);

  // ---------- Code ----------

  const PYTHON_WORDS = 'and|as|break|class|continue|def|elif|else|except|False|finally|for|from|if|import|in|is|lambda|None|not|or|pass|raise|return|True|try|while|with|yield';
  const RULES = {
    python: [/#.*/, /[rbf]?(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/, new RegExp(`\\b(?:${PYTHON_WORDS})\\b`), /\b\d+(?:\.\d+)*\b/],
    json: [null, /"(?:[^"\\]|\\.)*"(?!\s*:)/, /\b(?:true|false|null)\b/, /-?\b\d+(?:\.\d+)?\b/, /"(?:[^"\\]|\\.)*"(?=\s*:)/]
  };
  const PAINTS = ['comment', 'string', 'word', 'number', 'key'];
  const PATTERNS = Object.fromEntries(Object.entries(RULES).map(([lang, rules]) => [
    lang, new RegExp(rules.map(rule => `(${rule ? rule.source : '(?!)'})`).join('|'), 'g')
  ]));

  // Marks comments, strings, words of the language and numbers in one line.
  function paint(text, lang) {
    const pattern = PATTERNS[lang];
    if (!pattern) return esc(text);
    let html = '';
    let from = 0;
    for (const match of text.matchAll(pattern)) {
      const kind = PAINTS[match.slice(1).findIndex(group => group !== undefined)];
      html += `${esc(text.slice(from, match.index))}<span class="code__${kind}">${esc(match[0])}</span>`;
      from = match.index + match[0].length;
    }
    return html + esc(text.slice(from));
  }

  const DIFF = { '+': 'added', '-': 'removed' };
  const PROGRAM_TEXT = ['python', 'diff'];

  // One line of code as HTML that wraps in good places: program text after a bracket or before a call,
  // plain text around options (--input) and names of computers (PC-021), not inside them and not before a comma.
  function lineHtml(text, lang) {
    const html = paint(text, lang);
    if (PROGRAM_TEXT.includes(lang)) return html.replaceAll('(', '(<wbr>').replaceAll(').', ')<wbr>.');
    return lang === 'text' ? html.replace(/(?:--[\w-]+(?:=\w+)?|\b[A-Z]{2,}-\d+)[,.;:!?»)]*/g, '<span class="keep">$&</span>') : html;
  }

  // A line that does not fit goes on under itself, a bit to the right.
  // code: { title, lang: 'python' | 'json' | 'text' | 'diff', lines, highlight: [numbers from 1], explain, copy }
  // copy: the lines are a request to the agent: a text in the field of a chat, with a button (only beside a step)
  function codeHtml({ title = '', lang = 'text', lines, highlight = [], explain = '', copy = false }) {
    const list = Array.isArray(lines) ? lines : String(lines).split('\n');
    const rows = list.map((text, index) => {
      const names = ['code__line'];
      if (highlight.includes(index + 1)) names.push('code__line--marked');
      if (lang === 'diff' && DIFF[text[0]]) names.push(`code__line--${DIFF[text[0]]}`);
      if (/\S{30,}/.test(text)) names.push('code__line--long'); // it breaks inside the word, not before it
      const indent = text.trim() ? text.search(/\S/) : 0;
      return `<span class="${names.join(' ')}"${indent ? ` style="--code-indent: ${indent}"` : ''}>${lineHtml(text, lang) || ' '}</span>`;
    });
    const block = `<pre class="code code--wrap code--hang"><code>${rows.join('')}</code></pre>`;
    return `<div class="flow">${title ? `<h3 class="title title--small">${esc(title)}</h3>` : ''}
      ${copy ? Course.copy.requestHtml(list.map(text => `<p>${esc(text)}</p>`).join(''), list.join('\n')) : block}
      ${explain ? `<p class="muted">${explain}</p>` : ''}</div>`;
  }

  // JSON always stands in a block of code, a field on a line: give the value itself, not its text.
  const jsonHtml = value => codeHtml({ lang: 'json', lines: JSON.stringify(value, null, 2) });

  // facts: { title, rows: [[name, value], …] }
  function factsHtml({ title = '', rows }) {
    return `<div class="flow">${title ? `<h3 class="title title--small">${esc(title)}</h3>` : ''}
      <dl class="facts">${rows.map(([name, value]) => `<div class="facts__row"><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl></div>`;
  }

  // columns: plain text; rows: [{ cells: ['HTML', …], accent }]. In a narrow place a row becomes a small list (components.css).
  // There the cells are no table cells for the browser any more, so the roles say what they are.
  function tableHtml({ columns, rows }) {
    const cell = (html, i) => `<td role="cell" data-label="${esc(columns[i])}"><div>${html}</div></td>`;
    return `<div class="table-box"><table class="table" role="table">
      <thead role="rowgroup"><tr role="row">${columns.map(name => `<th scope="col" role="columnheader">${esc(name)}</th>`).join('')}</tr></thead>
      <tbody role="rowgroup">${rows.map(({ cells, accent }) => `<tr role="row"${accent ? ' class="table__row--accent"' : ''}>${cells.map(cell).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  // ---------- The step card ----------

  function noteHtml(note) {
    return `<aside class="callout"><p class="tag">Обратите внимание</p>${paragraphs(note)}</aside>`;
  }

  function cardHtml(step, { chapter, isDone }) {
    const taskStep = chapter.steps.findIndex(item => item.task) + 1;
    return [
      `<h2 class="title" tabindex="-1" data-focus>${esc(step.title)}</h2>`,
      `<div class="prose">${paragraphs(step.body)}</div>`,
      step.note ? noteHtml(step.note) : '',
      step.task ? `<section class="callout callout--accent"><p class="tag">Задание</p>${paragraphs(step.task.prompt)}</section>` : '',
      step.takeaway && !isDone ? `<section class="callout"><p>Задание этой главы ещё не выполнено.</p>
        <p><a href="${href({ view: 'step', chapter: chapter.number, step: taskStep })}">Вернуться к заданию</a></p></section>` : ''
    ].join('');
  }

  function sideHtml(step) {
    return [step.code ? codeHtml(step.code) : '', step.facts ? factsHtml(step.facts) : ''].join('');
  }

  // ---------- The last step ----------

  const LANGUAGES = { ru: 'На русском', en: 'На английском' };

  function takeawayHtml({ thought, action, links }) {
    const found = links.map(id => Course.links.find(item => item.id === id)).filter(Boolean);
    return `<div class="takeaway">
      <section><p class="tag">Главная мысль</p><p class="takeaway__thought">${thought}</p></section>
      <section class="callout callout--accent"><p class="tag">Попробуйте в работе</p>${paragraphs(action)}</section>
      ${found.length ? `<section class="takeaway__links"><p class="tag">Что почитать</p><ul class="flow">${found.map(link => `<li>
        <a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(link.title)}</a>
        <p class="muted">${LANGUAGES[link.lang]}, уровень ${esc(link.level)}. ${link.why}</p></li>`).join('')}</ul></section>` : ''}
    </div>`;
  }

  // ---------- The page ----------

  // The text a reader writes in a scene of this chapter. It has nothing to do with the credit.
  function notesOf(store, id) {
    return {
      get: () => (store.get().notes || {})[id] || null,
      set: note => store.update(state => { state.notes = { ...state.notes, [id]: note }; })
    };
  }

  function page(el, ctx) {
    const { chapters, route, store } = ctx;
    const chapter = chapters.find(item => item.number === route.chapter);
    const step = chapter.steps[route.step - 1];
    const slots = Course.shell.lesson(el, ctx);
    const isDone = Course.progress.status(store.get(), chapter.id) === 'done';

    slots.step.innerHTML = cardHtml(step, { chapter, isDone });
    let side = sideHtml(step);
    slots.side.innerHTML = side;
    Course.copy.mount(slots.side);

    // A task and the takeaway may have a scene above them.
    // A task without a scene scrolls its own list; everything else scrolls as a whole when it does not fit.
    let place = slots.stage;
    if (step.scene || step.takeaway) {
      const isShared = step.task || step.takeaway;
      slots.stage.innerHTML = `<div class="lesson__scroll">${step.scene && isShared ? '<div class="lesson__scene"></div>' : ''}${isShared ? '<div class="lesson__work"></div>' : ''}</div>`;
      const scroll = slots.stage.firstElementChild;
      place = scroll.lastElementChild;
      if (step.scene) Course.scene.render(scroll.firstElementChild || scroll, step.scene, { notes: notesOf(store, chapter.id) });
    }
    if (step.takeaway) place.innerHTML = takeawayHtml(chapter.takeaway);
    if (step.task) {
      // «Проверить» is the main button until the chapter gets its credit.
      slots.next.classList.toggle('button--primary', isDone);
      Course.tasks.mount(place, {
        chapter,
        task: step.task,
        store,
        // The facts of a variant take the place of the facts of the step.
        onVariant({ facts = step.facts }) {
          const html = sideHtml({ ...step, facts });
          if (html !== side) slots.side.innerHTML = html;
          side = html;
        },
        onSolved() {
          slots.next.classList.add('button--primary');
          Course.shell.sync();
        }
      });
    }

    // Tasks and scenes draw themselves again, so new terms are looked for while the step is on the page.
    const lesson = el.firstElementChild;
    linkTerms(lesson);
    new MutationObserver(() => linkTerms(lesson)).observe(lesson, { childList: true, subtree: true });
    for (const box of el.querySelectorAll('.lesson__scroll, .task__scroll, .lesson__side')) showEdges(box);
  }

  // The step an arrow key leads to, or null. Arrows inside fields, dialogs and scrolling code keep their own meaning.
  function turn(event, { chapters, route }) {
    const shift = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!shift || route.view !== 'step' || event.defaultPrevented) return null;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
    if (event.target.closest && event.target.closest('input, select, textarea, [contenteditable], dialog, pre, [data-scroll-x]')) return null;
    const { steps } = chapters.find(item => item.number === route.chapter);
    const step = route.step + shift;
    return step >= 1 && step <= steps.length ? { ...route, step } : null;
  }

  Course.pages.step = page;
  Course.lesson = { turn, paint, lineHtml, codeHtml, jsonHtml, factsHtml, tableHtml, takeawayHtml };
})(globalThis.Course = globalThis.Course || {});
