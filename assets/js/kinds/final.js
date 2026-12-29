// The task «final» of ch11: the output of the reader's own script on the control logs, and a checklist of the way there.
// part: { kind: 'final', checklist: [{ id, text, href, step }], places: { agent, run, report } }
//   href, step: where the chapter explains the item; places: links (HTML) to the steps about the agent, the run and the report of an error.
// The answer is { output, checklist: [ids of ticked items] }. The right output is Course.controlAnswer.
// Nothing here names a computer: the reader learns how many are missing or extra, and what is wrong with a text that is no output.
(function (Course) {
  'use strict';

  const { esc, icon } = Course.ui;
  const MAX = 20000; // characters; of a longer text the end is kept: the last output is there
  const TRAINING = ['pc-011', 'pc-017']; // both are in every report on the training logs and never in the control ones

  // ---------- Checking ----------

  function problemOf(parsed) {
    if (parsed.message) return parsed.message; // it is newer than the output before it
    if (parsed.problem) return parsed.problem;
    if (TRAINING.every(name => parsed.report.includes(name))) return 'training-logs';
    return Course.compare.isWritten(parsed, Course.controlWithoutList) ? 'without-list' : null;
  }

  Course.grading.register('final', (part, { output, checklist }) => {
    const parsed = Course.compare.parse(output);
    const { ok: isRight, missing, extra } = Course.compare.check(parsed, Course.controlAnswer);
    const problem = isRight ? null : problemOf(parsed);
    const left = part.checklist.map(({ id }) => id).filter(id => !checklist.includes(id));
    return { ok: isRight && !left.length, judged: !isRight && !problem, wrong: [], problem, isRight, missing, extra, left, needsHints: !isRight };
  }, {
    clean(value, part) {
      const { output, checklist } = typeof value === 'object' && value !== null ? value : {};
      return {
        output: typeof output === 'string' ? output.slice(-MAX) : '',
        checklist: part.checklist.map(({ id }) => id).filter(id => Array.isArray(checklist) && checklist.includes(id))
      };
    }
  });

  // ---------- What is said about a text ----------

  // A link to a step at the end of a sentence: the full stop stays with it.
  const last = place => `<span class="keep">${place}.</span>`;

  // { title, text(places) }. The texts explain a message, they do not repeat the text of the reader.
  const PROBLEMS = {
    'no-report-header': {
      title: 'Здесь нет вывода скрипта',
      text: ({ run }) => `Не нашлась строка <code>REPORT</code>. Скопируйте вывод целиком: от неё до последнего имени. Команда для запуска: ${last(run)}`
    },
    'no-manual-header': {
      title: 'Вывод вставлен не до конца',
      text: ({ agent }) => `Не нашлась строка <code>CHECK MANUALLY</code>. Скопируйте всё до последнего имени. Если её нет и в терминале, агент изменил вид вывода. Верните ему работу: ${last(agent)}`
    },
    'changed-lines': {
      title: 'Вид вывода изменился',
      text: ({ agent }) => `В строке, кроме имени компьютера, есть что-то ещё. Скрипт должен выводить только имена, по одному на строку. Если вы вставили вывод как есть, верните работу агенту и попросите сохранить прежний вид: ${last(agent)}`
    },
    'cannot-read': {
      title: 'Скрипт не смог прочитать файл',
      text: ({ run }) => `Имя файла стоит в сообщении после слов <code>Cannot read</code>. Проверьте, на месте ли сам файл и нет ли в его имени лишнего, например <span class="keep"><code>(1)</code>.</span> Где должен лежать файл: ${last(run)}`
    },
    traceback: {
      title: 'Скрипт остановился <span class="keep">из-за</span> ошибки',
      text: ({ report }) => `<code>Traceback</code> — это сообщение Python о сбое. Запустите скрипт на <code>logs/training.jsonl</code>. Сбой повторился? Покажите агенту этот новый вывод. Не повторился? Опишите сбой своими словами: ${last(report)}`
    },
    'unknown-option': {
      title: 'Скрипт не знает параметра из команды',
      text: ({ agent }) => `<code>unrecognized arguments</code> значит «незнакомые параметры». Проверьте, в той ли папке открыт терминал. Если в той, параметра <code class="keep">--allowed</code> в скрипте ещё нет: ${last(agent)}`
    },
    'no-script': {
      title: 'В этой папке нет скрипта',
      text: ({ run }) => `Python не нашёл файл <code>find_software.py</code>. Перейдите в терминале в папку проекта и повторите команду: ${last(run)}`
    },
    'no-python': {
      title: 'Терминал не нашёл программу',
      text: () => 'Проверьте первое слово команды. В Windows вместо <code>python</code> бывает нужно <code>py</code>, в macOS пишите <code>python3</code>. Поможет страница <a href="#/prepare">«Подготовка»</a>.'
    },
    'without-list': {
      title: 'Похоже, список не подействовал',
      text: ({ agent }) => `Такой вывод получается без списка администраторов. Проверьте, что команда заканчивается словами <code><span class="keep">--allowed</span> allowed_hosts.txt</code>. Если так и есть, верните работу агенту: ${last(agent)}`
    },
    'training-logs': {
      title: 'Это вывод по учебным логам',
      text: ({ run }) => `Для итоговой проверки нужен запуск на файле <code>control-logs.jsonl</code>: ${last(run)}`
    }
  };

  function leftHtml(left, checklist) {
    const items = checklist.filter(({ id }) => left.includes(id));
    return `<p>Осталось пунктов:\u00a0${left.length}.</p><ul class="final__left">${items.map(({ text, href, step }) => `<li>${text} <a class="keep" href="${href}">Шаг\u00a0${step}</a></li>`).join('')}</ul>`;
  }

  function summary({ problem, isRight, missing, extra, left }, { checklist, places }) {
    if (problem) return PROBLEMS[problem].text(places);
    if (isRight) return leftHtml(left, checklist);
    return `<p>Не хватает компьютеров:\u00a0${missing}. Лишних:\u00a0${extra}.${missing && extra ? ' Компьютер, попавший не в свой раздел, учтён в обоих числах.' : ''}</p>
      <p>Сами имена сайт не показывает. Как найти причину и рассказать о ней агенту: ${last(places.report)}</p>`;
  }

  function message({ problem, isRight }) {
    if (problem) return { look: 'note', title: PROBLEMS[problem].title };
    return isRight ? { look: 'note', title: 'Вывод сошёлся, отметьте оставшиеся пункты' } : { look: 'bad', title: 'Пока не сходится' };
  }

  // ---------- The controls ----------

  // After the credit the reader sees what the control logs were testing.
  const TRAPS = [
    ['Похожие имена', '<code>ADM-011</code> начинается так же, как <code>ADM-01</code>, но это другой компьютер. Сравнивать нужно имя целиком.'],
    ['Заглавные и строчные буквы', '<code>adm-01</code> и <code>ADM-01</code> — один компьютер.'],
    ['Имя с доменом', '<code>ADM-01.runo.example</code> и <code>ADM-01</code> — тоже один компьютер.'],
    ['Пустая строка в списке', 'Это не имя компьютера, и из-за неё остальные компьютеры не должны пропасть из отчёта.']
  ];

  Course.tasks.register('final', {
    isSecret: true,
    fields: ({ checklist }, answer, { name }) => `<div class="final">
      <div class="final__output">
        <label class="title title--small" for="${name}-output">Вывод скрипта</label>
        <textarea class="field final__text" id="${name}-output" name="output" rows="9" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="${name}-note">${esc(answer.output)}</textarea>
        <p class="muted" id="${name}-note">Вставьте вывод как есть, ничего в нём не исправляя.</p>
      </div>
      <div role="group" aria-labelledby="${name}-list">
        <p class="title title--small final__title" id="${name}-list">Что вы сделали</p>
        <ul class="choices">${checklist.map(({ id, text }) => `<li class="choice"><label class="choice__label">
          <input class="check" type="checkbox" name="checklist" value="${id}"${answer.checklist.includes(id) ? ' checked' : ''}><span>${text}</span></label></li>`).join('')}</ul>
      </div>
    </div>`,
    read: el => ({
      output: el.querySelector('[name=output]').value,
      checklist: [...el.querySelectorAll('[name=checklist]:checked')].map(input => input.value)
    }),
    pending: (part, { output }) => (output.trim() ? '' : 'Вставьте вывод скрипта'),
    summary,
    message,
    review: () => TRAPS.map(([title, why]) => `<li class="review__item"><div><strong>${title}</strong></div>
      <p class="review__verdict review__verdict--good">${icon('check')}<span>Скрипт справился</span></p><p class="review__why">${why}</p></li>`).join('')
  });
})(globalThis.Course = globalThis.Course || {});
