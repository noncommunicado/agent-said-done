// The task of a chapter: draws it, reads the answer, keeps the draft and shows the result.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const grading = Course.grading;

  // ---------- Kinds of tasks ----------

  const kinds = new Map();

  // How a kind of task looks. All functions return HTML or text and get cleaned answers:
  //   fields(part, answer, { name, items, wrong })  the controls; name is unique for the part, items are in the order to show,
  //                                                 wrong is a Map from item id to its why, empty before the first check
  //   read(el, part)          the answer that is in the controls now
  //   pending(part, answer)   why the answer is not complete yet, or ''
  //   summary(result, part)   one sentence about a wrong answer, without the solution
  //   review(part, answer, items)   the explained solution
  //   bind(el, part, change)  optional: adds behaviour; change(answer) saves a new answer and draws the part again
  function register(kind, view) {
    kinds.set(kind, view);
  }

  const why = text => `<p class="why">${icon('cross')}<span>${text}</span></p>`;

  function reviewRow(text, verdict, reason, isGood = true) {
    return `<li class="review__item"><div class="review__text">${text}</div>
      <p class="review__verdict${isGood ? ' review__verdict--good' : ''}">${icon(isGood ? 'check' : 'cross')}<span>${verdict}</span></p>
      <p class="review__why">${reason}</p></li>`;
  }

  register('select', {
    fields: (part, answer, { name, items, wrong }) => `<ul class="choices">${items.map(item => `<li class="choice${wrong.has(item.id) ? ' is-wrong' : ''}" data-item>
      <label class="choice__label"><input class="check" type="checkbox" name="${name}" value="${esc(item.id)}"${answer.includes(item.id) ? ' checked' : ''}>
        <span>${item.text}</span></label>${wrong.has(item.id) ? why(wrong.get(item.id)) : ''}</li>`).join('')}</ul>`,
    read: el => [...el.querySelectorAll('input:checked')].map(input => input.value),
    pending: (part, answer) => (answer.length ? '' : 'Отметьте хотя бы одну строку'),
    summary: ({ wrong, missed }) => [
      wrong.length ? `Лишних отметок: ${wrong.length}, пояснения под ними.` : 'Лишних отметок нет.',
      missed ? `Не хватает отметок: ${missed}.` : 'Остальное отмечено верно.'
    ].join(' '),
    review: (part, answer, items) => items.map(item => reviewRow(item.text, item.correct ? 'Нужно отметить' : 'Отмечать не нужно', item.why, item.correct)).join('')
  });

  register('assign', {
    fields: (part, answer, { name, items, wrong }) => `<ul class="sorting">${items.map((item, index) => {
      const id = `${name}-${index}`;
      return `<li class="sorting__item${wrong.has(item.id) ? ' is-wrong' : ''}" data-item data-id="${esc(item.id)}">
        <div class="sorting__row" role="radiogroup" aria-labelledby="${id}">
          <p class="sorting__text" id="${id}">${item.text}</p>
          <div class="segments">${part.buckets.map(bucket => `<label class="segment"><input class="sr-only" type="radio" name="${id}" value="${esc(bucket)}"${answer[item.id] === bucket ? ' checked' : ''}><span>${esc(bucket)}</span></label>`).join('')}</div>
        </div>${wrong.has(item.id) ? why(wrong.get(item.id)) : ''}</li>`;
    }).join('')}</ul>`,
    read: el => Object.fromEntries([...el.querySelectorAll('input:checked')].map(input => [input.closest('[data-id]').dataset.id, input.value])),
    pending(part, answer) {
      const left = part.items.length - Object.keys(answer).length;
      return left ? `Ответьте на все пункты: осталось ${left}` : '';
    },
    summary: ({ wrong }, part) => `Не на своём месте: ${wrong.length} из ${part.items.length}. Пояснения под карточками.`,
    review: (part, answer, items) => items.map(item => reviewRow(item.text, esc(item.bucket), item.why)).join('')
  });

  // ---------- The task on the page ----------

  const isDraftSent = entry => Array.isArray(entry.lastAnswer) && (entry.draft === undefined || grading.isSame(entry.draft, entry.lastAnswer));

  // Draws the task of a step into `el`. onSolved() is called when the chapter gets its credit or is solved again.
  function mount(el, { chapter, task, store, onSolved = () => {} }) {
    const saved = store.get().chapters[chapter.id] || {};
    const count = task.variants.length;
    let entry = { ...saved, variant: (saved.variant || 0) % count, attempts: saved.attempts || 0 };

    el.innerHTML = `<form class="task" novalidate>
      <header class="task__head"><h3 class="title" tabindex="-1" data-title></h3><p class="muted" data-variant></p></header>
      <div class="task__scroll">
        <div class="task__result" aria-live="polite" data-result></div>
        <div class="task__parts" data-parts></div>
      </div>
      <footer class="task__foot"><p class="message message--bad" role="status" data-pending></p><div class="actions" data-actions></div></footer>
    </form>`;
    const find = name => el.querySelector(`[data-${name}]`);
    const form = el.querySelector('form');

    // Another tab may have saved something meanwhile, for example the credit for this chapter.
    function save(next) {
      const { done, attempts, variant, lastAnswer, draft } = next;
      store.update(state => {
        const stored = state.chapters[chapter.id] || {};
        state.chapters[chapter.id] = { ...stored, attempts, variant, lastAnswer, draft, done: stored.done === true || done === true };
      });
      entry = { ...next };
    }

    const parts = () => task.variants[entry.variant].parts;
    const answerTo = (part, index, list) => grading.clean(part, Array.isArray(list) ? list[index] : undefined);
    const partEl = index => find('parts').querySelector(`[data-part="${index}"]`);
    const readAll = () => parts().map((part, index) => grading.clean(part, kinds.get(part.kind).read(partEl(index), part)));
    const itemsOf = (part, index) => (!part.items || part.keepOrder ? part.items || [] : grading.shuffle(part.items, `${chapter.id}/${entry.variant}/${entry.attempts}/${index}`));

    function partHtml(part, index, content) {
      return `<section class="task__part" data-part="${index}">${part.title ? `<h4 class="task__part-title">${part.title}</h4>` : ''}${content}</section>`;
    }

    function drawHead(title) {
      find('title').textContent = title;
      find('variant').textContent = count > 1 ? `Вариант ${entry.variant + 1}` : '';
      find('pending').textContent = '';
    }

    // Without `run` the button sends the answer.
    function drawAction({ label, isMain = false, run = null }) {
      find('actions').innerHTML = `<button class="button${isMain ? ' button--primary' : ''}" type="${run ? 'button' : 'submit'}">${label}</button>`;
      if (run) find('actions').firstElementChild.addEventListener('click', run);
    }

    function resultHtml(kind, title, text, more = '') {
      return `<div class="result result--${kind}" tabindex="-1" data-focus-here>
        <p class="result__title">${icon({ ok: 'check', bad: 'cross', note: 'info' }[kind])}<span>${title}</span></p>${text ? `<p>${text}</p>` : ''}</div>${more}`;
    }

    // ---------- The three looks of a task ----------

    function draw() {
      const results = isDraftSent(entry) ? parts().map((part, index) => grading.check(part, answerTo(part, index, entry.lastAnswer))) : null;
      if (results && results.every(result => result.ok)) drawSolved();
      else drawForm(results);
    }

    function drawForm(results) {
      const list = entry.draft === undefined ? entry.lastAnswer : entry.draft;
      drawHead('Ваш ответ');
      find('parts').innerHTML = parts().map((part, index) => partHtml(part, index, '')).join('');
      parts().forEach((part, index) => drawPart(part, index, answerTo(part, index, list), results && results[index]));

      const help = grading.helpFor(entry.attempts);
      const sentences = (results || []).map((result, index) => {
        const { title, kind } = parts()[index];
        const text = result.ok ? 'Верно.' : kinds.get(kind).summary(result, parts()[index]);
        return results.length > 1 ? `<span class="result__part"><strong>${title || `Часть ${index + 1}`}.</strong> ${text}</span>` : text;
      });
      const buttons = [
        help !== 'none' ? '<button class="button" type="button" data-hint aria-expanded="false">Показать подсказку</button>' : '',
        help === 'solution' ? '<button class="button" type="button" data-solution>Показать разбор</button>' : ''
      ].join('');
      const more = buttons ? `<div class="actions" data-help>${buttons}</div>` : '';
      find('result').innerHTML = results ? resultHtml('bad', 'Пока не сходится', sentences.join(' '), more) : more;
      if (find('hint')) find('hint').addEventListener('click', showHint);
      if (find('solution')) find('solution').addEventListener('click', showSolution);
      drawAction({ label: 'Проверить', isMain: true });
    }

    function drawPart(part, index, answer, result = null) {
      const kind = kinds.get(part.kind);
      const box = partEl(index);
      const name = `part-${index}`;
      const wrong = new Map((result ? result.wrong : []).map(item => [item.id, item.why]));
      const title = box.querySelector('.task__part-title');
      box.innerHTML = kind.fields(part, answer, { name, items: itemsOf(part, index), wrong });
      if (title) box.prepend(title);
      if (title) {
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', title.textContent);
      }
      if (kind.bind) {
        kind.bind(box, part, next => {
          saveDraft(index, next);
          drawPart(part, index, grading.clean(part, next));
        });
      }
    }

    function saveDraft(index, answer) {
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
      find('result').innerHTML = resultHtml('ok', 'Верно, глава зачтена', '');
      find('parts').innerHTML = reviewHtml(entry.lastAnswer);
      drawAction({ label: 'Решить ещё раз', run: startNext });
    }

    // The next variant is saved at once: reopening the page must not bring back a task whose solution has been read.
    function showSolution() {
      drawHead('Разбор');
      find('result').innerHTML = resultHtml('note', 'Верные ответы и причины', 'Прочитайте и решите похожий вариант: за него глава и засчитается.');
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

    function showHint() {
      const button = find('hint');
      button.setAttribute('aria-expanded', 'true');
      button.hidden = true;
      find('help').insertAdjacentHTML('beforebegin', `<div class="callout" tabindex="-1" data-hint-text><p class="tag">Подсказка</p><p>${task.hint}</p></div>`);
      if (!find('solution')) find('help').remove();
      moveTo(find('hint-text'));
    }

    // Shows the element at the top of the task and gives it the focus, so a screen reader starts from it.
    function moveTo(target) {
      el.querySelector('.task__scroll').scrollTop = 0;
      target.focus();
    }

    function submit() {
      const answers = readAll();
      const messages = parts().map((part, index) => kinds.get(part.kind).pending(part, answers[index]));
      const first = messages.findIndex(Boolean);
      if (first >= 0) {
        const { title } = parts()[first];
        find('pending').textContent = `${parts().length > 1 ? `${title || `Часть ${first + 1}`}: ` : ''}${messages[first]}`;
        return;
      }
      const { state, ok } = grading.submit(entry, task.variants[entry.variant], answers);
      save(state);
      draw();
      moveTo(find('focus-here'));
      if (ok) onSolved();
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      submit();
    });
    form.addEventListener('input', event => {
      // The explanation belongs to the answer that has just been changed.
      const item = event.target.closest('.is-wrong');
      if (item) {
        item.classList.remove('is-wrong');
        item.querySelector('.why').remove();
      }
      saveDraft();
    });
    draw();
  }

  Course.tasks = { register, mount };
})(globalThis.Course = globalThis.Course || {});
