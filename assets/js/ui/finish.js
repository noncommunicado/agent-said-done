// The page «Итоги курса»: what the reader can do now, what is left, and how to begin with a real task.
(function (Course) {
  'use strict';

  const { esc, icon, quote } = Course.ui;
  const NB = '\u00a0';

  // Each skill belongs to the chapter whose task has proved it.
  const SKILLS = [
    ['ch02', 'Отличать то, что агент знает, от того, о чём он догадывается.'],
    ['ch03', 'Решать, что можно показать агенту, а что нельзя.'],
    ['elk', 'Находить в ELK нужные записи и проверять запрос, который ничего не нашёл.'],
    ['ch06', 'Писать критерии и добавлять к ним примеры на «да», «нет» и «спорно».'],
    ['ch07', 'Придумывать записи, ответ для которых известен заранее.'],
    ['tests', 'Поручать агенту тесты и замечать, когда им нельзя верить.'],
    ['ch11', 'Запускать скрипт и сравнивать вывод с ожидаемым результатом.'],
    ['ch09', 'Читать diff и замечать правки, о которых не просили.'],
    ['ch04', 'Возвращать рабочую версию файла через Git.'],
    ['skills', 'Записывать повторяющуюся просьбу в скилл и проверять чужой скилл до установки.'],
    ['subagents', 'Давать саб-агенту полное поручение и не принимать его слова за доказательство.'],
    ['ch11', 'Самостоятельно запускать скрипт на реальных логах и описывать агенту ошибку, не показывая ему этих логов.']
  ];

  const MONDAY = [
    ['Спросите, что можно показать агенту.', 'Выберите один небольшой скрипт. Узнайте у ответственного за защиту данных, можно ли дать агенту его код и описание полей.'],
    ['Запишите примеры с ответами.', 'Хватит пяти вымышленных записей: обычные «да» и «нет», граница, сбой и спорный случай.'],
    ['Дайте агенту одну задачу.', 'Перед началом сделайте коммит. После четырёх проверок примите работу или верните её.']
  ];

  const MEMOS = [
    ['git', 'Git на каждый день', 'Пригодится перед работой агента и после неё.'],
    ['request', 'Шаблон запроса', 'Пригодится, когда вы ставите задачу.'],
    ['tests', 'Запросы на тесты', 'Пригодится, когда скрипт будут менять ещё не раз.'],
    ['check', 'Проверка результата', 'Пригодится, когда агент написал «Готово».'],
    ['data', 'Что нельзя показывать агенту', 'Пригодится перед тем, как открыть агенту папку.']
  ];

  // The whole flock is at home, the wolf of ch03 is outside.
  const FLOCK = {
    type: 'flock',
    props: {
      sheep: [{}, { mark: true }, {}, { black: true }, {}, { mark: true }, {}, { wolf: true, out: true }],
      shepherd: true, gate: 'closed', accent: 'shepherd',
      captions: { shepherd: '«Семь. Посчитал сам»', out: 'Волк остался снаружи' }
    }
  };

  const card = (id, title, content) => `<section class="card" aria-labelledby="finish-${id}"><h2 class="title" id="finish-${id}">${title}</h2>${content}</section>`;

  const listHtml = (tag, rows) => `<${tag} class="finish__skills">${rows.map(([mark, text]) => `<li class="finish__skill">${mark}<span>${text}</span></li>`).join('')}</${tag}>`;

  function chaptersHtml(rows) {
    return `<ul class="finish__links">${rows.map(({ number, title, question, href }) => `<li>
      ${href ? `<a href="${href}">` : ''}Глава${NB}${number}. ${esc(quote(title))}${href ? '</a>' : ''}<p class="muted">${esc(question)}</p></li>`).join('')}</ul>`;
  }

  function page(el, ctx) {
    const state = ctx.store.get();
    const left = Course.shell.rows(state, ctx.chapters).filter(({ id }) => Course.progress.status(state, id) !== 'done');
    const done = Course.outline.length - left.length;

    if (!done) {
      el.innerHTML = `<div class="finish"><section class="card">
        <h1 class="title title--page">Итоги курса</h1>
        <p>Здесь появится список того, чему вы научились. Пока ни одна глава не пройдена, подводить итоги рано.</p>
        <div class="actions"><a class="button button--primary" href="#/">К списку глав</a></div>
      </section></div>`;
      return;
    }

    // The case of ch11 is the end of the course, even when an earlier chapter was skipped.
    const isEnd = !left.some(({ id }) => id === 'ch11');
    const closed = left.some(({ id }) => id === 'ch09') ? 'Итоговое задание выполнено.' : 'Вы справились с обеими задачами.'; // ch09 closes the first case
    const skills = SKILLS.filter(([id]) => !left.some(row => row.id === id));
    const sections = [
      `<section class="card">
        <h1 class="title title--page">Итоги курса</h1>
        <p>${isEnd ? `${closed} Теперь вы сами решаете, верить ли слову «Готово», и можете это обосновать.` : `Пройдено глав: ${done} из${NB}${Course.outline.length}. Остальные можно пройти в любое время.`}</p>
        ${isEnd ? '<div data-flock></div><p class="muted">В первой главе овец никто не посчитал. Теперь пастух сначала считает и только потом отвечает.</p>' : ''}
      </section>`,
      skills.length ? card('skills', 'Что вы теперь умеете', listHtml('ul', skills.map(([, text]) => [icon('check'), text]))) : '',
      left.length ? card('left', 'Что ещё не пройдено', chaptersHtml(left)) : '',
      isEnd ? card('monday', 'С чего начать в понедельник', `${listHtml('ol', MONDAY.map(([title, text], index) => [`<span class="badge" aria-hidden="true">${index + 1}</span>`, `<strong>${title}</strong> ${text}`]))}
        <p class="callout">Правила вашей компании важнее советов курса.</p>`) : '',
      card('memos', 'Памятки под рукой', `<ul class="finish__links">${MEMOS.map(([id, title, when]) => `<li><a href="${Course.router.href({ view: 'memos', id })}">${title}</a><p class="muted">${when}</p></li>`).join('')}</ul>`),
      '<div class="actions"><a class="button" href="#/">К списку глав</a></div>'
    ];
    el.innerHTML = `<div class="finish">${sections.join('')}</div>`;
    const flock = el.querySelector('[data-flock]');
    if (flock) Course.scene.render(flock, FLOCK);
  }

  Course.pages.finish = page;
  Course.finish = { SKILLS, MEMOS };
})(globalThis.Course = globalThis.Course || {});
