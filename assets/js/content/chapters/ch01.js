// Chapter 1. The agent says it is done, and the reader finds two wrong rows in the report.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'agent', ru: 'ИИ-агент', en: 'agent', aliases: ['агент', 'ии-агент', 'ai agent'], chapter: 'ch01',
      text: 'Программа с искусственным интеллектом, которая выполняет задачу по шагам. Она сама читает файлы, меняет их и запускает команды.',
      example: 'Вы пишете «Исправь отчёт», а агент открывает скрипт и меняет в нём строки. Так работают Codex и Claude Code.'
    },
    {
      id: 'script', ru: 'скрипт', en: 'script', aliases: ['программа', 'сценарий'], chapter: 'ch01',
      text: 'Небольшая программа для одной задачи. Обычно это текстовый файл с командами.',
      example: '<code>find_software.py</code> читает логи и выводит компьютеры, на которых стоит NetPult.'
    },
    {
      id: 'expected-result', ru: 'ожидание', en: 'expected result', aliases: ['ожидаемый результат', 'правильный ответ'], chapter: 'ch01',
      text: 'Верный ответ, который известен до запуска скрипта. Его сравнивают с фактом, то есть с тем, что скрипт выдал.',
      example: `NetPult 4.6 установлен успешно. Ожидание: компьютер попадёт в${NB}отчёт.`
    }
  );

  Course.links.push(
    {
      id: 'semver', title: 'Семантическое версионирование', url: 'https://semver.org/lang/ru/', lang: 'ru', level: 'начальный', chapter: 'ch01',
      why: 'Прочитайте только пункт\u00a02 спецификации. В нём пример, как версии идут по порядку: 1.9.0, 1.10.0, 1.11.0.'
    },
    {
      id: 'claude-best-practices', title: 'Лучшие практики для Claude Code', url: 'https://code.claude.com/docs/ru/best-practices#give-claude-a-check-to-run', lang: 'ru', level: 'средний', chapter: 'ch01',
      why: 'Прочитайте раздел «Дайте Claude проверку для запуска». Он о том же случае: агент сказал, что закончил, но проверить себя не мог.'
    }
  );

  // ---------- The records ----------

  const record = (host, version, status, why = '') => ({ host, name: 'NetPult', version, status, why });
  const reportOf = (variant, records) => Course.sim.run(variant, records).report;

  // The example of step 5: the expected answer and what the script of the agent does.
  const EXAMPLE = record('PC-001', '4.6', 0);
  const isExpected = reportOf('correct', [EXAMPLE]).length > 0;
  const isReported = reportOf('agent-first', [EXAMPLE]).length > 0;

  // One variant of the task: the logs, and the report of the first script of the agent.
  // A row is extra when the correct script would not report it.
  function variantOf(records) {
    const inReport = reportOf('agent-first', records);
    const expected = reportOf('correct', records);
    return {
      facts: {
        title: `Записей в логах: ${records.length}, в отчёте: ${inReport.length}`,
        rows: records.map(({ host, version, status }) => [
          `<code>${host}</code>`,
          `${version}, ${Course.sim.isInstalled(status) ? 'успешно' : `ошибка${NB}${status}`}${inReport.includes(host) ? '' : `, <strong>нет${NB}в${NB}отчёте</strong>`}`
        ])
      },
      parts: [{
        kind: 'select',
        title: 'Отчёт скрипта',
        keepOrder: true,
        items: records.filter(({ host }) => inReport.includes(host)).map(item => ({
          id: item.host, text: Course.ui.recordHtml(item), correct: !expected.includes(item.host), why: item.why
        }))
      }]
    };
  }

  const FIRST = [
    record('PC-011', '5.1', 0, '5.1 ниже 5.2, установка успешна. Строка на своём месте.'),
    record('PC-012', '5.2', 0),
    record('PC-014', '5.10', 0, '5.10 новее 5.2: десять больше двух. Скрипт сравнил версии как текст: знак «1» идёт раньше «2».'),
    record('PC-016', '5.0', 0, '5.0 ниже 5.2, установка успешна. Строка на своём месте.'),
    record('PC-019', '4.9', 1603, 'Установка закончилась ошибкой, программы на компьютере нет. Скрипт не посмотрел на результат установки.'),
    record('PC-026', '4.7', 0, '4.7 ниже 5.2: четыре меньше пяти. Установка успешна, строка на своём месте.')
  ];

  const SECOND = [
    record('PC-042', '4.9', 0, '4.9 ниже 5.2: четыре меньше пяти. Установка успешна, строка на своём месте.'),
    record('PC-045', '5.0', 1603, 'Установка закончилась ошибкой, программы на компьютере нет. Скрипт не посмотрел на результат установки.'),
    record('PC-048', '5.1', 0, '5.1 ниже 5.2, установка успешна. Строка на своём месте.'),
    record('PC-053', '5.12', 0, '5.12 новее 5.2: двенадцать больше двух. Скрипт сравнил версии как текст: знак «1» идёт раньше «2».'),
    record('PC-057', '4.6', 0, '4.6 ниже 5.2: четыре меньше пяти. Установка успешна, строка на своём месте.'),
    record('PC-061', '5.3', 0)
  ];

  // ---------- The chapter ----------

  Course.addChapter({
    id: 'ch01',
    number: 1,
    title: 'Агент сказал «Готово»',
    minutes: 10,
    steps: [
      {
        id: 'case', tag: 'Дело', title: 'Уязвимость в NetPult',
        body: `<p>Вы работаете в отделе ИБ «Золотого руна». Компания разводит овец, а компьютерами на фермах управляет через NetPult, программу удалённого доступа. В версиях ниже${NB}5.2 нашли уязвимость.</p>
          <p>Установки ищет <a data-term="script">скрипт</a> (script), небольшая программа для одной задачи. Он читает логи. Одна строка лога называется записью. В отчёт идут все записи о${NB}NetPult, даже о${NB}безопасных версиях. Их слишком много.</p>`,
        scene: {
          type: 'sorter',
          props: {
            frames: [{ lines: ['Это', 'NetPult?'], accent: true }],
            records: [{ version: '5.1' }, { version: '6.0' }, { name: 'Zip', version: '1.0', stop: 1 }],
            notes: { report: { text: `Безопасная${NB}6.0 тоже здесь`, accent: true } }
          }
        }
      },
      {
        id: 'rule', tag: 'Правило', title: 'Какие записи нужны в отчёте',
        body: `<p>Руководитель отдела просит: «Оставьте только успешные установки версий ниже${NB}5.2». Значит, скрипту нужны ещё два условия.</p>
          <p>Версии сравнивают по частям, как числа. Например, 3.12 новее 3.9, потому что 12 больше 9.</p>
          <p>Кто добавит условия в скрипт?</p>`,
        scene: {
          type: 'sorter',
          props: {
            frames: [{ lines: ['Это', 'NetPult?'], wide: true }, { lines: ['Успешно?'], accent: true }, { lines: ['Ниже', '5.2?'], accent: true }],
            records: [
              { version: '5.1', outcome: 'ok' }, { name: 'Zip', version: '1.0', stop: 1 },
              { version: '4.9', outcome: 'failed', stop: 2 }, { version: '6.0', outcome: 'ok', stop: 3 }
            ]
          }
        }
      },
      {
        id: 'done', tag: 'Ответ агента', title: 'Агент пишет «Готово»',
        body: `<p>Правку вы поручаете <a class="keep" data-term="agent">ИИ-агенту</a> (agent). Это программа, которая по вашей просьбе сама читает файлы и меняет их.</p>
          <p>Агент ответил уверенно. Но какие записи он проверил и что получилось? Об этом ни слова.</p>
          <p>Отправите отчёт руководителю, поверив этому ответу?</p>`,
        scene: {
          type: 'chat',
          props: {
            messages: [
              { from: 'you', text: 'Исправь <code>find_software.py</code>: в отчёте должны остаться только версии NetPult ниже\u00a05.2.' },
              { from: 'agent', text: 'Открываю скрипт и меняю условие.' },
              { from: 'agent', accent: true, text: '<p><strong>Готово.</strong> Скрипт сообщает только об уязвимых версиях. Все проверки пройдены.</p>' }
            ]
          }
        }
      },
      {
        id: 'flock', tag: 'Пример', title: 'Овец никто не посчитал',
        body: '<p>Вечером пастух спрашивает: «Все на месте?» Ему отвечают: «Да». Его не обманывали, но и овец никто не считал.</p><p>С агентом так же. «Готово» значит, что он закончил работу. По этому слову не понять, верен ли результат. Как тогда проверить?</p>',
        scene: {
          type: 'flock',
          props: {
            sheep: [{}, {}, {}, {}, {}, {}, { out: true }],
            shepherd: true,
            gate: 'open',
            captions: { shepherd: '«Все на месте?»', flock: 'Ответ: «Да»', out: 'Седьмая ушла' },
            accent: 'out'
          }
        }
      },
      {
        id: 'proof', tag: 'Доказательство', title: 'Пример с известным ответом',
        body: `<p>Возьмите вымышленную запись, для которой верный ответ знаете сами. Например, NetPult${NB}4.6 установлен успешно. Версия ниже${NB}5.2, поэтому запись должна попасть в отчёт. Это <a data-term="expected-result">ожидание</a> (expected result).</p>
          <p>Скрипт её туда и отправил. Это факт. Ожидание и факт совпали, код читать не пришлось.</p><p>Но одного примера мало.</p>`,
        scene: {
          type: 'sorter',
          props: {
            frames: [{ lines: ['Скрипт', 'агента'] }],
            records: [{ version: EXAMPLE.version, outcome: 'ok', stop: isReported ? undefined : 1, mark: isReported === isExpected ? 'ok' : 'bad' }],
            list: { title: 'Ожидание', rows: [isExpected ? 'в отчёте' : 'не в отчёте'], person: true },
            notes: { [isReported ? 'report' : 'aside']: { text: `Факт: ${isReported ? '' : 'не '}в${NB}отчёте`, accent: true } }
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Найдите лишние строки',
        body: '<p>Перед вами вымышленные логи и отчёт скрипта по ним. Верить отчёту на слово не нужно: правило вы знаете.</p>',
        task: {
          prompt: `Сверьте каждую строку отчёта с правилом: установка <strong>успешна</strong> и версия <strong>ниже${NB}5.2</strong>. Отметьте лишние строки.`,
          hint: 'Проверьте условия по очереди. Сначала посмотрите, чем закончилась установка. Потом сравните версии по частям: после точки стоит целое число, а не отдельные цифры.',
          variants: [variantOf(FIRST), variantOf(SECOND)]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Унесите с собой', takeaway: true,
        body: '<p>Агент написал «Готово», а в отчёте остались лишние строки. Чтобы их найти, хватило правила и нескольких записей.</p><p>Про неудачные установки агенту никто не сказал. Почему же он был так уверен? В следующей главе посмотрим на задачу его глазами.</p>'
      }
    ],
    takeaway: {
      thought: '«Готово» ещё ничего не доказывает. Доказывают примеры с известным ответом.',
      action: 'Придумайте несколько записей и запишите верные ответы. Потом попросите агента: «Покажи, что скрипт ответил на эти вымышленные записи».',
      links: ['semver', 'claude-best-practices']
    }
  });
})(globalThis.Course = globalThis.Course || {});
