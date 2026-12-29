// The task of a chapter: draws it, reads the answer, keeps the draft and shows the result.
(function (Course) {
  'use strict';

  const { esc, icon, paragraphs, keepFocus } = Course.ui;
  const grading = Course.grading;

  // ---------- Kinds of tasks ----------

  const kinds = new Map();

  // How a kind of task looks. All functions return HTML or text and get cleaned answers:
  //   fields(part, answer, { name, items, named })  the controls; name is unique for the part, items are in the order to show,
  //                                                 named is the id of the wrong item to point at, or null
  //   read(el, part)          the answer that is in the controls now
  //   pending(part, answer)   why the answer is not complete yet, or ''
  //   note(part, answer)      optional: what stands beside the button all the time, '' for nothing
  //   summary(result, part)   how many errors there are, without naming them
  //   message(result, part)   optional: { look: 'bad' | 'note', title } of the result, by default «Пока не сходится»
  //   review(part, answer, items)   the explained solution
  //   restart                 optional: the words of a button that begins the answer anew. For answers that cannot be corrected:
  //                           after an error it is the main button. The fields hold a button with data-restart that does it
  //   isSecret                optional: true when the solution is never offered; review is shown only after a right answer
  //   label(part, id, answer) optional: the text of a wrong item for the result; by default the text of the item
  //   beside(id)              optional: true when the item itself shows why it is wrong. Where the task scrolls inside the window
  //                           the result does not repeat the reason for the eye, and the item is brought into sight
  //   bind(el, part, change)  optional: adds behaviour. It is called after every draw with a new element, so listeners go
  //                           on `el` or inside it, never outside. change(answer) saves an answer and draws the part again;
  //                           the focus returns to the control with the same data-key, id or name.
  //                           change(answer, named) also keeps the mark on the wrong item with this id
  function register(kind, view) {
    kinds.set(kind, view);
  }

  const START_HERE = `<p class="mark">${icon('cross')}<span>Начните с этого</span></p>`;

  function reviewRow(text, verdict, reason, isGood = true) {
    return `<li class="review__item"><div>${text}</div>
      <p class="review__verdict${isGood ? ' review__verdict--good' : ''}">${icon(isGood ? 'check' : 'cross')}<span>${verdict}</span></p>
      <p class="review__why">${reason}</p></li>`;
  }

  register('select', {
    fields: (part, answer, { name, items, named }) => `<ul class="choices">${items.map(item => `<li class="choice${named === item.id ? ' is-wrong' : ''}" data-item>
      <label class="choice__label"><input class="check" type="checkbox" name="${name}" value="${esc(item.id)}"${answer.includes(item.id) ? ' checked' : ''}>
        <span>${item.text}</span></label>${named === item.id ? START_HERE : ''}</li>`).join('')}</ul>`,
    read: el => [...el.querySelectorAll('input:checked')].map(input => input.value),
    pending: (part, answer) => (answer.length ? '' : 'Отметьте хотя бы одну строку'),
    summary: ({ wrong, missed }) => [
      wrong.length ? `Лишних отметок:\u00a0${wrong.length}.` : 'Лишних отметок нет.',
      missed ? `Не хватает отметок:\u00a0${missed}.` : ''
    ].join(' ').trim(),
    review: (part, answer, items) => items.map(item => reviewRow(item.text, item.correct ? 'Нужно отметить' : 'Отмечать не нужно', item.why, item.correct)).join('')
  });

  register('assign', {
    fields: (part, answer, { name, items, named }) => `<ul class="sorting">${items.map((item, index) => {
      const id = `${name}-${index}`;
      return `<li class="sorting__item${named === item.id ? ' is-wrong' : ''}" data-item data-id="${esc(item.id)}">
        <div class="sorting__row" role="radiogroup" aria-labelledby="${id}">
          <p class="sorting__text" id="${id}">${item.text}</p>
          <div class="segments">${part.buckets.map(bucket => `<label class="segment"><input class="sr-only" type="radio" name="${id}" value="${esc(bucket)}"${answer[item.id] === bucket ? ' checked' : ''}><span>${esc(bucket)}</span></label>`).join('')}</div>
        </div>${named === item.id ? START_HERE : ''}</li>`;
    }).join('')}</ul>`,
    read: el => Object.fromEntries([...el.querySelectorAll('input:checked')].map(input => [input.closest('[data-id]').dataset.id, input.value])),
    pending(part, answer) {
      const left = part.items.length - Object.keys(answer).length;
      return left ? `Ответьте на все пункты: осталось\u00a0${left}` : '';
    },
    summary: ({ wrong }, part) => `Неверных ответов:\u00a0${wrong.length} из\u00a0${part.items.length}.`,
    review: (part, answer, items) => items.map(item => reviewRow(item.text, esc(item.bucket), item.why)).join('')
  });

  // ---------- The task on the page ----------

  const isDraftSent = entry => Array.isArray(entry.lastAnswer) && (entry.draft === undefined || grading.isSame(entry.draft, entry.lastAnswer));

  // Draws the task of a step into `el`. onSolved() is called when the chapter gets its credit or is solved again,
  // onVariant(variant) every time a variant is drawn.
  function mount(el, { chapter, task, store, onSolved = () => {}, onVariant = () => {} }) {
    const saved = store.get().chapters[chapter.id] || {};
    const count = task.variants.length;
    const HINTS = Array.isArray(task.hint) ? task.hint : null; // several hints are opened one by one
    let entry = { ...saved, variant: (saved.variant || 0) % count, attempts: saved.attempts || 0, hints: Number.isInteger(saved.hints) ? Math.max(saved.hints, 0) : 0 };

    el.innerHTML = `<form class="task" novalidate>
      <header class="task__head"><h3 class="title" id="task-title" tabindex="-1" data-title></h3><p class="muted" data-variant></p></header>
      <div class="task__scroll">
        <div class="task__result" aria-live="polite" data-result></div>
        <fieldset class="task__parts" aria-labelledby="task-title" data-parts></fieldset>
      </div>
      <footer class="task__foot"><p class="message message--bad" role="status" data-pending></p><p class="muted task__note" data-note></p><div class="actions" data-actions></div></footer>
    </form>`;
    const find = name => el.querySelector(`[data-${name}]`);
    const form = el.querySelector('form');

    // Another tab may have saved something meanwhile: the credit for this chapter, or a reset that took it away.
    // So the credit is taken from the store, and only a right answer adds it.
    function save(next, isCredit = false) {
      const { attempts, variant, lastAnswer, draft, best, hints } = next;
      store.update(state => {
        const stored = state.chapters[chapter.id] || {};
        state.chapters[chapter.id] = { ...stored, attempts, variant, lastAnswer, draft, best, hints, done: stored.done === true || isCredit };
      });
      entry = { ...next };
    }

    const parts = () => task.variants[entry.variant].parts;
    const answerTo = (part, index, list) => grading.clean(part, Array.isArray(list) ? list[index] : undefined);
    const fieldsOf = index => find('parts').querySelector(`[data-part="${index}"] > [data-fields]`);
    const isClosed = () => grading.isClosed(entry.attempts, count);
    const readAll = () => parts().map((part, index) => grading.clean(part, kinds.get(part.kind).read(fieldsOf(index), part)));
    const itemsOf = (part, index) => (!part.items || part.keepOrder ? part.items || [] : grading.shuffle(part.items, `${chapter.id}/${entry.variant}/${entry.attempts}/${index}`));

    function partHtml(part, index, content) {
      const title = part.title ? `<h4 class="task__part-title" id="part-title-${index}">${part.title}</h4>` : '';
      return `<section data-part="${index}"${title ? ` role="group" aria-labelledby="part-title-${index}"` : ''}>${title}<div data-fields>${content}</div></section>`;
    }

    function drawHead(title) {
      onVariant(task.variants[entry.variant]);
      find('title').textContent = title;
      find('variant').textContent = count > 1 ? `Вариант ${entry.variant + 1}` : '';
      find('pending').textContent = '';
    }

    function drawNote() {
      find('note').textContent = isClosed() ? '' : parts().map((part, index) => {
        const { note } = kinds.get(part.kind);
        return note ? note(part, answerTo(part, index, entry.draft || entry.lastAnswer)) : '';
      }).join(' ').trim();
    }

    // Without `run` the button sends the answer.
    function drawAction({ label, isMain = false, run = null, name = 'main' }) {
      find('actions').innerHTML = `<button class="button${isMain ? ' button--primary' : ''}" type="${run ? 'button' : 'submit'}" data-once data-${name}>${label}</button>`;
      if (run) find('actions').firstElementChild.addEventListener('click', run);
    }

    function resultHtml(kind, title, content = '') {
      return `<div class="result result--${kind}" tabindex="-1" data-focus-here>
        <p class="result__title">${icon({ ok: 'check', bad: 'cross', note: 'info' }[kind])}<span>${title}</span></p>${content}</div>`;
    }

    // ---------- The three looks of a task ----------

    function draw() {
      const isGraded = Array.isArray(entry.lastAnswer) && (isDraftSent(entry) || isClosed());
      const results = isGraded ? parts().map((part, index) => grading.check(part, answerTo(part, index, entry.lastAnswer))) : null;
      if (results && results.every(result => result.ok)) drawSolved();
      else drawForm(results);
    }

    function drawForm(results) {
      const closed = isClosed();
      const list = closed || entry.draft === undefined ? entry.lastAnswer : entry.draft;
      const first = results && grading.firstWrong(results);
      const named = closed ? null : first; // a closed variant explains the error but marks nothing: it cannot be changed
      drawHead('Ваш ответ');
      find('parts').disabled = closed;
      find('parts').innerHTML = parts().map((part, index) => partHtml(part, index, '')).join('');
      parts().forEach((part, index) => drawPart(part, index, answerTo(part, index, list), named && named.part === index ? named.id : null));
      drawResult(results, first, closed);
      drawMainAction();
    }

    // An answer that was wrong and has not been touched since cannot earn anything when it is sent again.
    function drawMainAction() {
      drawNote();
      const restart = isDraftSent(entry) && parts().map(part => kinds.get(part.kind).restart).find(Boolean);
      if (isClosed()) drawAction({ label: 'Показать разбор', isMain: true, run: showSolution, name: 'solution' });
      else if (restart) drawAction({ label: restart, isMain: true, run: () => find('parts').querySelector('[data-restart]').click(), name: 'again' });
      else drawAction({ label: 'Проверить', isMain: true });
    }

    function drawResult(results, first, closed) {
      const isSecret = parts().some(part => kinds.get(part.kind).isSecret);
      const help = grading.helpFor(entry.attempts);
      const buttons = closed || HINTS ? '' : [
        help !== 'none' ? '<button class="button" type="button" data-once data-hint>Показать подсказку</button>' : '',
        help === 'solution' && !isSecret ? '<button class="button" type="button" data-once data-solution>Показать разбор</button>' : ''
      ].join('');
      const actions = buttons ? `<div class="actions" data-help>${buttons}</div>` : '';
      const counts = (results || []).map((result, index) => {
        const { title, kind } = parts()[index];
        const text = result.ok ? 'Верно.' : kinds.get(kind).summary(result, parts()[index]);
        return `${results.length > 1 ? `<p><strong>${title || `Часть ${index + 1}`}.</strong> ${text}</p>` : paragraphs(text)}`;
      });
      if (first) counts.push(namedHtml(first, closed));
      // On a phone the main button is far below, so the message has its own one.
      if (closed) counts.push('<p>Посмотрите разбор, затем решите похожий вариант.</p><p class="task__shortcut"><button class="button" type="button" data-once data-solution>Показать разбор</button></p>');
      const { look, title } = messageOf(results);
      find('result').innerHTML = (results || closed ? resultHtml(look, title, counts.join('')) : '') + actions + (HINTS ? '<div class="flow" data-hints></div>' : '');
      if (find('hint')) find('hint').addEventListener('click', showHint);
      if (find('solution')) find('solution').addEventListener('click', showSolution);
      if (HINTS) drawHints();
    }

    function messageOf(results) {
      const index = (results || []).findIndex(result => !result.ok);
      const { message } = index < 0 ? {} : kinds.get(parts()[index].kind);
      return message ? message(results[index], parts()[index]) : { look: 'bad', title: 'Пока не сходится' };
    }

    // One wrong item with its reason. The others are only counted.
    function namedHtml({ part: index, id, why }, closed) {
      const part = parts()[index];
      const { label, beside } = kinds.get(part.kind);
      const text = label ? label(part, id, answerTo(part, index, entry.lastAnswer)) : part.items.find(item => item.id === id).text;
      return `<div class="result__named${!closed && beside?.(id) ? ' result__named--beside' : ''}"><p>${closed ? 'Что не сошлось:' : 'Начните с этого:'}</p><div><strong>${text}</strong></div><p>${why}</p></div>`;
    }

    // The controls get a new element every time, so listeners of the previous ones go away with them.
    function drawPart(part, index, answer, named = null) {
      const kind = kinds.get(part.kind);
      keepFocus(fieldsOf(index), () => {
        const fresh = document.createElement('div');
        fresh.dataset.fields = '';
        fresh.innerHTML = kind.fields(part, answer, { name: `part-${index}`, items: itemsOf(part, index), named });
        fieldsOf(index).replaceWith(fresh);
        if (kind.bind) {
          kind.bind(fresh, part, (next, marked = null) => {
            saveDraft(index, next);
            drawPart(part, index, answerTo(part, index, entry.draft), marked);
            drawMainAction();
          });
        }
        return fresh;
      });
    }

    function saveDraft(index, answer) {
      if (isClosed()) return;
      const draft = readAll();
      if (answer !== undefined) draft[index] = grading.clean(parts()[index], answer);
      save({ ...entry, draft });
      find('pending').textContent = '';
    }

    function reviewHtml(list) {
      return parts().map((part, index) => partHtml(part, index,
        `<ul class="review">${kinds.get(part.kind).review(part, answerTo(part, index, list), itemsOf(part, index))}</ul>`)).join('');
    }

    function drawSolved() {
      drawHead('Ответ принят');
      find('note').textContent = '';
      find('result').innerHTML = resultHtml('ok', 'Верно, глава пройдена');
      find('parts').innerHTML = reviewHtml(entry.lastAnswer);
      drawAction({ label: 'Решить ещё раз', run: startNext });
    }

    // The next variant is saved at once: reopening the page must not bring back a task whose solution has been read.
    function showSolution() {
      const next = count > 1 ? 'похожий вариант' : 'задание ещё раз';
      const isDone = Course.progress.status(store.get(), chapter.id) === 'done';
      drawHead('Разбор');
      find('result').innerHTML = resultHtml('note', 'Верные ответы с пояснениями', `<p>${isDone
        ? `Глава уже пройдена. Если хотите, решите ${next}.`
        : `Прочитайте их и решите ${next}, чтобы глава засчиталась.`}</p>`);
      find('parts').innerHTML = reviewHtml(entry.lastAnswer);
      save(grading.afterSolution(entry, count));
      drawAction({ label: count > 1 ? 'Решить похожий вариант' : 'Решить ещё раз', isMain: true, run: startAnew });
      moveTo(find('focus-here'));
    }

    function startNext() {
      save(grading.afterSolution(entry, count));
      startAnew();
    }

    function startAnew() {
      drawForm(null);
      moveTo(find('title'));
    }

    const hintHtml = (text, title) => `<div class="callout" tabindex="-1" data-hint-text><p class="tag">${title}</p>${paragraphs(text)}</div>`;

    // A list of hints is offered from the first error on. Those already opened stay, also after a new visit.
    function drawHints() {
      const opened = HINTS.slice(0, entry.hints);
      const hasMore = entry.attempts > 0 && opened.length < HINTS.length;
      const isOver = Array.isArray(entry.lastAnswer) && parts().every((part, index) => grading.check(part, answerTo(part, index, entry.lastAnswer)).needsHints === false);
      find('hints').hidden = isOver || (!opened.length && !hasMore);
      if (isOver) return;
      find('hints').innerHTML = opened.map((text, index) => hintHtml(text, `Подсказка ${index + 1} из ${HINTS.length}`)).join('')
        + (hasMore ? `<div class="actions"><button class="button" type="button" data-once data-hint>${opened.length ? 'Показать следующую подсказку' : 'Показать подсказку'}</button></div>` : '');
      if (hasMore) find('hint').addEventListener('click', () => {
        save({ ...entry, hints: opened.length + 1 });
        drawHints();
        find('hints').querySelectorAll('[data-hint-text]')[opened.length].focus();
      });
    }

    function showHint() {
      find('hint').remove();
      find('help').insertAdjacentHTML('beforebegin', hintHtml(task.hint, 'Подсказка'));
      if (!find('solution')) find('help').remove();
      moveTo(find('hint-text'));
    }

    // Shows the element at the top of the task and gives it the focus, so a screen reader starts from it.
    function moveTo(target) {
      el.querySelector('.task__scroll').scrollTop = 0;
      target.focus();
    }

    // The wrong item that explains itself, where only the box of the task scrolls. A page would leave the message.
    function showNamed() {
      if (!el.querySelector('.result__named--beside') || getComputedStyle(el.querySelector('.task__scroll')).overflowY !== 'auto') return;
      find('parts').querySelector('.is-wrong').scrollIntoView({ block: 'nearest' });
    }

    function submit() {
      if (isClosed()) return; // Enter in a field
      const answers = readAll();
      const messages = parts().map((part, index) => kinds.get(part.kind).pending(part, answers[index]));
      const first = messages.findIndex(Boolean);
      if (first >= 0) {
        const { title } = parts()[first];
        find('pending').textContent = `${parts().length > 1 ? `${title || `Часть ${first + 1}`}: ` : ''}${messages[first]}`;
        return;
      }
      const { state, ok } = grading.submit(entry, task.variants[entry.variant], answers);
      save(state, ok);
      draw();
      moveTo(find('focus-here'));
      showNamed();
      if (ok) onSolved();
    }

    // Enter in a list or on a mark sends the form in some browsers: too easy to spend an attempt on a half-ready answer.
    form.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('select, [type=checkbox], [type=radio]')) event.preventDefault();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      submit();
    });
    form.addEventListener('input', event => {
      // The mark belongs to the answer that has just been changed.
      const item = event.target.closest('.is-wrong');
      if (item) {
        item.classList.remove('is-wrong');
        item.querySelector('.mark').remove();
      }
      saveDraft();
    });
    draw();
  }

  Course.tasks = { register, mount, START_HERE, reviewRow, view: kind => kinds.get(kind) };
})(globalThis.Course = globalThis.Course || {});
