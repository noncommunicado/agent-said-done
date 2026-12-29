// Chapter 5. Reading a script as input, condition and output. The code is quoted from practice/find_software.py.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'input', ru: 'вход', en: 'input', aliases: ['входные данные', 'ввод'], chapter: 'ch05',
      text: 'Данные, которые скрипт получает для работы.',
      example: 'У <code>find_software.py</code> на входе файл с логами. Его имя пишут после <code class="keep">--input</code>.'
    },
    {
      id: 'output', ru: 'выход', en: 'output', aliases: ['вывод', 'результат'], chapter: 'ch05',
      text: 'То, что скрипт выдаёт после работы: текст на экране или файл.',
      example: 'Разделы <code>REPORT</code> и <code>CHECK MANUALLY</code> с именами компьютеров.'
    },
    {
      id: 'condition', ru: 'условие', en: 'condition', aliases: ['проверка', 'if'], chapter: 'ch05',
      text: 'Вопрос, на который скрипт отвечает «да» или «нет». От ответа зависит, что он сделает с записью.',
      example: '<code>version &lt; SAFE_VERSION</code> значит «версия ниже безопасной?».'
    },
    {
      id: 'json', ru: 'формат JSON', en: 'JSON', aliases: ['джейсон', 'jsonl'], chapter: 'ch05',
      text: 'Способ записать данные текстом: имя поля, двоеточие, значение. В файле <code>.jsonl</code> каждая строка содержит одну такую запись.',
      example: '<code>{"host.name": "PC-014", "package.version": "5.10"}</code>'
    },
    {
      id: 'cli', ru: 'командная строка', en: 'CLI', aliases: ['command line', 'консоль'], chapter: 'ch05',
      text: 'Способ управлять программой: вы печатаете команду, программа отвечает текстом.',
      example: '<code>python find_software.py --input logs/training.jsonl</code>'
    },
    {
      id: 'terminal', ru: 'терминал', en: 'terminal', aliases: ['окно команд', 'PowerShell'], chapter: 'ch05',
      text: 'Окно, в котором печатают команды и читают ответы программ.',
      example: 'В VS Code терминал открывается внизу окна, под текстом файла.'
    },
    {
      id: 'elk', ru: 'система логов ELK', en: 'ELK', aliases: ['Elasticsearch', 'Logstash', 'Kibana', 'Elastic Stack', 'эластик'], chapter: 'ch05',
      text: 'Система, которая собирает логи со многих компьютеров в одном месте и ищет по ним. Название составлено из первых букв программ Elasticsearch, Logstash и Kibana.',
      example: 'Рабочий скрипт запрашивает у ELK записи об установках. Это реальные данные, агенту их показывать нельзя.'
    }
  );

  Course.links.push(
    {
      id: 'doka-json', title: 'Дока: JSON', url: 'https://doka.guide/tools/json/', lang: 'ru', level: 'начальный', chapter: 'ch05',
      why: 'Прочитайте разделы «Кратко» и «Как пишется»: там пример записи и виды значений. Остальное нужно программистам.'
    },
    {
      id: 'msi-events', title: 'Ведение журнала событий установщика Windows', url: 'https://learn.microsoft.com/ru-ru/windows/win32/msi/event-logging', lang: 'ru', level: 'средний', chapter: 'ch05',
      why: `Найдите в таблице событие${NB}1033. По нему видно, откуда в записи берутся название программы, версия и результат установки.`
    }
  );

  // ---------- The data ----------

  const record = (host, version, status = 0, name = 'NetPult') => ({ host, name, version, status });

  // The seven cases of the course and what the correct script prints for them.
  const CASES = [
    record('PC-011', '5.1'), record('PC-012', '5.2'), record('PC-014', '5.10'), record('PC-017', '5.1.3'),
    record('PC-019', '4.9', 1603), record('PC-021', '1.0', 0, 'Zip'), record('PC-023', null)
  ];
  const PRINTED = Course.sim.run('correct', CASES);

  const BUCKETS = { report: 'REPORT', manual: 'CHECK MANUALLY', silent: 'молчать' };

  function bucketOf(item) {
    const { report, manual } = Course.sim.run('correct', [item]);
    return report.length ? BUCKETS.report : manual.length ? BUCKETS.manual : BUCKETS.silent;
  }

  const variantOf = list => ({
    parts: [{
      kind: 'assign',
      buckets: Object.values(BUCKETS),
      items: list.map(([item, why]) => ({ id: item.host, text: Course.ui.recordHtml(item), bucket: bucketOf(item), why }))
    }]
  });

  const FIRST = variantOf([
    [record('PC-031', '5.1.3'), 'Первые части равны, дальше 1 меньше\u00a02. Версия\u00a05.1.3 ниже\u00a05.2, третья часть уже не важна.'],
    [record('PC-034', '5.10'), 'Первые части равны, дальше 10\u00a0больше\u00a02. Версия\u00a05.10 новее\u00a05.2.'],
    [record('PC-036', null), 'Это успешная установка NetPult, но сравнивать нечего: версии в записи нет.'],
    [record('PC-038', '2.4', 0, 'Zip'), 'Программа называется Zip. Скрипт ищет NetPult и до версии не доходит.'],
    [record('PC-040', '3.12'), 'Уже первая часть решает: 3 меньше\u00a05. Число после точки не важно.']
  ]);

  const SECOND = variantOf([
    [record('PC-052', '5.2'), 'Версия ровно\u00a05.2 не ниже\u00a05.2. Уязвимость есть только в версиях до неё.'],
    [record('PC-055', null, 1603), 'Установка закончилась ошибкой. Скрипт проверяет это раньше версии, поэтому её отсутствие уже не важно.'],
    [record('PC-057', '4.10'), 'Уже первая часть решает: 4 меньше\u00a05. Число после точки не важно.'],
    [record('PC-060', '5.x'), 'Это успешная установка NetPult, но «x» не число. Такую версию нельзя сравнить с\u00a05.2.'],
    [record('PC-063', '5.0.7'), 'Первые части равны, дальше 0 меньше\u00a02. Версия\u00a05.0.7 ниже\u00a05.2.']
  ]);

  // ---------- The chapter ----------

  Course.addChapter({
    id: 'ch05',
    number: 5,
    title: 'Как устроен скрипт',
    minutes: 15,
    steps: [
      {
        id: 'parts', tag: 'Устройство', title: 'Вход, условие, выход',
        body: `<p>Скрипт снова работает. Чтобы понять, что он делает, не нужно знать каждое слово в коде. Вспомните проходную: вы показываете пропуск, охранник сверяет его со списком, турникет открывается или нет.</p>
          <p>В скрипте ищите те же три места: <a data-term="input">вход</a> (input), <a data-term="condition">условие</a> (condition) и <a data-term="output">выход</a> (output).</p>`,
        scene: {
          type: 'gate',
          props: {
            input: 'Вход',
            conditions: [{ text: 'Условие', accent: true }],
            records: [{ text: 'Да' }, { text: 'Нет', stop: 1 }],
            report: 'Выход',
            aside: 'Запись не прошла'
          }
        }
      },
      {
        id: 'record', tag: 'Вход', title: 'Одна запись лога',
        body: `<p>На входе у нашего скрипта записи в формате <a data-term="json">JSON</a>. Он похож на анкету: слева имя поля, справа значение.</p>
          <p>В файле запись занимает одну строку. Здесь она разделена на поля, чтобы было удобнее читать.</p>`,
        note: 'В реальных логах поля могут называться иначе. Смысл ищите тот же: какой компьютер, какая программа, какая версия, чем закончилось.',
        scene: {
          type: 'lines',
          props: {
            title: 'Вымышленная запись',
            lang: 'json',
            rows: [
              { code: '"@timestamp": "2026-03-02T09:14:00Z"', text: 'Когда: 2 марта 2026 года, 09:14 по UTC' },
              { code: '"host.name": "PC-014"', text: 'На каком компьютере' },
              { code: '"event.code": "1033"', text: 'Событие Windows: установка закончилась' },
              { code: '"package.name": "NetPult"', text: 'Какую программу ставили' },
              { code: '"package.version": "5.10"', text: 'Какую версию' },
              { code: '"install.status": 0', text: '0 — успешно, другое число — ошибка' }
            ]
          }
        }
      },
      {
        id: 'condition', tag: 'Условие', title: 'Код можно пересказать словами',
        body: `<p>Это часть исправного скрипта: таким он станет в конце. Он берёт из записи три значения и задаёт один вопрос.</p>
          <p>Читайте <code>==</code> как «равно», а <code>and</code> — как «и». Если хотя бы одно значение не совпало, скрипт пропускает запись. До версии дело уже не дойдёт.</p>`,
        code: {
          title: 'С чем сравнивают', lang: 'python',
          lines: ['PROGRAM = "netpult"', 'INSTALLED = "1033"', 'SUCCESS = "0"'],
          explain: 'Эти значения записаны в начале скрипта. Название из записи скрипт сам приводит к строчным буквам.'
        },
        scene: {
          type: 'lines',
          props: {
            title: 'Это успешная установка NetPult?',
            lang: 'python',
            rows: [
              { code: 'name = str(record.get("package.name")).strip().lower()', text: 'Взять из записи название программы' },
              { code: 'event = str(record.get("event.code"))', text: 'Взять код события' },
              { code: 'status = str(record.get("install.status"))', text: 'Взять результат установки' },
              { code: 'return name == PROGRAM and event == INSTALLED and status == SUCCESS', text: 'Ответить «да», если это NetPult, <strong>и</strong> установка закончилась, <strong>и</strong> закончилась успешно', accent: true }
            ]
          }
        }
      },
      {
        id: 'version', tag: 'Версия', title: 'Почему 5.10 новее\u00a05.2',
        body: `<p>Осталось сравнить версии. Агент сравнил их как текст. Там знак «1» идёт раньше «2», и версия\u00a05.10 оказалась «меньше»\u00a05.2.</p>
          <p>Исправный скрипт делит версию на числа и сравнивает их слева направо. Пятёрки равны, поэтому решает вторая часть: 10\u00a0больше\u00a02.</p>`,
        code: {
          title: 'В скрипте', lang: 'python',
          lines: ['SAFE_VERSION = (5, 2)', 'return tuple(int(part) for part in parts)'],
          explain: 'Вторая строка превращает части версии в числа: из <code>5.10</code> получается <code>(5, 10)</code>.'
        },
        scene: {
          type: 'blocks',
          props: {
            title: 'Версии\u00a05.10 и 5.2 по частям: высота столбика равна числу',
            blocks: [
              { id: 'new-1', at: [0, 0, 0], size: [1.1, 1.1, 1.25], label: '5', text: `Версия${NB}5.10`, side: 'top' },
              { id: 'new-2', at: [2, 0, 0], size: [1.1, 1.1, 2.5], tone: 'accent', label: '10', text: `10 больше${NB}2`, side: 'top', accent: true },
              { id: 'old-1', at: [0, 2.4, 0], size: [1.1, 1.1, 1.25], label: '5', text: `Версия${NB}5.2`, side: 'bottom' },
              { id: 'old-2', at: [2, 2.4, 0], size: [1.1, 1.1, 0.5], label: '2' }
            ]
          }
        }
      },
      {
        id: 'output', tag: 'Выход', title: 'Что выводит скрипт',
        body: `<p>Скрипт запускают командой в <a data-term="terminal">терминале</a> (terminal), окне для текстовых команд. Такой способ работы называется <a data-term="cli">командной строкой</a> (CLI).</p>
          <p>В ответ исправный скрипт выводит два раздела с именами компьютеров. Об остальных компьютерах он молчит: сообщать о них не нужно.</p>`,
        scene: {
          type: 'lines',
          props: {
            title: 'Запуск и вывод',
            rows: [
              { code: 'python find_software.py --input example.jsonl', text: 'Запустить скрипт. После <code class="keep">--input</code> указан вход, файл с вымышленными записями' },
              { code: ['REPORT', ...PRINTED.report].join('\n'), text: `Сообщить: установлена версия ниже${NB}5.2`, accent: true },
              { code: ['CHECK MANUALLY', ...PRINTED.manual].join('\n'), text: 'Проверить вручную: сам скрипт решить не смог', accent: true }
            ]
          }
        }
      },
      {
        id: 'unknown', tag: 'Спорный случай', title: 'Правило выбирает человек',
        body: `<p>Бывает, что версии в записи нет или её нельзя прочитать. Если сообщить, тревога может оказаться ложной. Если промолчать, можно пропустить уязвимость.</p>
          <p>Что хуже, скрипт не знает. Агент тоже. Решаете вы: такие компьютеры проверяем вручную.</p>`,
        code: {
          title: 'То же правило в скрипте', lang: 'python',
          lines: ['if version is None:', '    manual.add(host)', 'elif version < SAFE_VERSION:', '    report.add(host)'],
          highlight: [1, 2],
          explain: 'Если версии нет, компьютер идёт в список для ручной проверки. Иначе, если версия ниже безопасной, он идёт в отчёт.'
        },
        scene: {
          type: 'gate',
          props: {
            conditions: [{ text: 'Версия есть?', accent: true }, { text: 'Ниже 5.2?' }],
            records: [{ text: '5.1' }, { text: '?', stop: 1 }],
            aside: 'Проверить вручную'
          }
        }
      },
      {
        id: 'file', tag: 'Источник', title: 'Пусть скрипт читает записи из файла',
        body: `<p>Рабочий скрипт может брать записи прямо из <a data-term="elk">ELK</a>, системы, которая собирает логи со многих компьютеров. Там реальные данные, и агенту их показывать нельзя.</p>
          <p>Поэтому первым делом попросите агента добавить чтение из файла. Условия останутся прежними, а проверите вы их на вымышленных записях, без доступа к ELK.</p>`,
        note: 'До этого спросите ответственного за защиту данных, можно ли показать агенту код: в нём бывают адреса серверов и ключи.',
        scene: {
          type: 'blocks',
          props: {
            title: 'Скрипт читает записи из файла, а не из ELK',
            blocks: [
              { id: 'elk', at: [0, 0, 0], size: [1.4, 1.4, 1.1], tone: 'dark', label: 'ELK', text: 'Реальные логи', side: 'top' },
              { id: 'file', at: [0, 2.8, 0], size: [1.5, 1.5, 0.4], tone: 'accent', label: 'Файл', text: 'Вымышленные записи', side: 'bottom', accent: true },
              { id: 'script', at: [3.3, 0, 0], size: [1.8, 4.3, 0.6], label: 'Скрипт', text: 'Условия те же', side: 'top' }
            ],
            links: [{ path: [[1.5, 0.7], [2.6, 0.7]], dashed: true }, { path: [[1.6, 3.55], [2.6, 3.55]], accent: true }]
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Предскажите ответ скрипта',
        body: '<p>Перед вами пять вымышленных записей. Проведите каждую через условия исправного скрипта. Этот код вам уже знаком.</p>',
        code: {
          title: 'Путь записи', lang: 'python',
          lines: [
            'if not is_installed(record):', '    continue', 'host = record["host.name"].strip()', 'version = parse_version(record.get("package.version"))',
            'if version is None:', '    manual.add(host)', 'elif version < SAFE_VERSION:', '    report.add(host)'
          ],
          explain: '<code>is_installed</code> задаёт вопрос «Это успешная установка NetPult?», <code>not</code> значит «не», <code>continue</code> значит «пропустить запись». <code>parse_version</code> делит версию на числа.'
        },
        task: {
          prompt: '<p>Куда попадёт каждая запись?</p><p><strong>REPORT</strong>: сообщить.</p><p><strong>CHECK MANUALLY</strong>: проверить вручную.</p><p><strong>молчать</strong>: скрипт ничего не выведет.</p>',
          hint: 'Идите по порядку. Это NetPult? Установка успешна? Только после двух «да» смотрите на версию: можно ли её прочитать, и если можно, ниже ли она 5.2.',
          variants: [FIRST, SECOND]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Что запомнить', takeaway: true,
        body: '<p>Вы предсказали ответ скрипта по записям и его условиям. Писать код для этого не понадобилось.</p><p>Правило для записи без версии тоже выбрали вы. Но агент о нём не знает. Как поставить задачу, чтобы ему не пришлось гадать?</p>'
      }
    ],
    takeaway: {
      thought: 'В любом скрипте ищите три места: вход, условие, выход.',
      action: 'Если скрипт можно показывать агенту, попросите: «Перескажи условия этого скрипта простыми словами. Покажи на вымышленной записи, что приходит на вход и что будет на выходе».',
      links: ['doka-json', 'msi-events']
    }
  });
})(globalThis.Course = globalThis.Course || {});
