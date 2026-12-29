// ch05. Reading a script as input, condition and output. The code is quoted from practice/find_software.py.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'input', ru: 'вход', en: 'input', aliases: ['входные данные', 'ввод'], chapter: 'ch05',
      text: 'Данные, которые скрипт получает для работы.',
      example: 'У <code>find_software.py</code> на входе файл с логами. Его имя пишут после <span class="keep"><code>--input</code>.</span>'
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
      example: 'Два поля одной записи: имя компьютера и версия.', json: { 'host.name': 'PC-014', 'package.version': '5.10' }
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
    title: 'Как устроен скрипт',
    minutes: 15,
    steps: [
      {
        id: 'parts', tag: 'Устройство', title: 'Вход, условие, выход',
        body: `<p>Откуда берутся логи, вы уже знаете. Теперь посмотрим, что с ними делает скрипт. Знать каждое слово в коде для этого не нужно: достаточно найти в нём <strong>три места</strong>.</p>
          <p>Вспомните проходную. Вы показываете пропуск, охранник сверяет его со списком, турникет открывается или остаётся закрытым. В скрипте то же самое:</p>
          <ul><li><a data-term="input">вход</a> (input): что скрипт получает. У нас это файл с записями;</li><li><a data-term="condition">условие</a> (condition): вопрос, на который можно ответить «да» или «нет»;</li><li><a data-term="output">выход</a> (output): что скрипт отдаёт. У нас это отчёт.</li></ul>
          <p>Почти любой рабочий скрипт устроен так. Когда вы получаете новый, задайте три вопроса: <strong>откуда он берёт данные, что проверяет и куда пишет результат</strong>. Если на какой-то из них ответа не нашлось, спросите агента.</p>`,
        scene: {
          type: 'scheme',
          props: {
            title: 'Вход, условие и выход: на проходной и в скрипте', gap: [34, 52],
            nodes: [
              { id: 'pass', at: [1, 1], small: [1, 1], tone: 'dark', title: 'Пропуск', lines: ['Вы показываете'] },
              { id: 'list', at: [2, 1], small: [1, 2], tone: 'dark', title: 'Вы в списке?', lines: ['Сверяет охранник'] },
              { id: 'gate', at: [3, 1], small: [1, 3], tone: 'dark', title: 'Можно пройти', lines: ['Или нет'] },
              { id: 'input', at: [1, 2], small: [1, 4], title: 'Вход', lines: ['Записи из файла'] },
              { id: 'condition', at: [2, 2], small: [1, 5], tone: 'accent', title: 'Условие', lines: ['Версия ниже\u00a05.2?'] },
              { id: 'output', at: [3, 2], small: [1, 6], title: 'Выход', lines: ['Строка в отчёте'] }
            ],
            links: [{ from: 'pass', to: 'list' }, { from: 'list', to: 'gate' }, { from: 'input', to: 'condition', accent: true }, { from: 'condition', to: 'output', accent: true }]
          }
        }
      },
      {
        id: 'record', tag: 'Вход', title: 'Одна запись лога',
        body: `<p>На входе у нашего скрипта записи в формате <a data-term="json">JSON</a>. Он похож на анкету: слева <strong>имя поля</strong>, справа <strong>значение</strong>. Кавычки и двоеточие нужны программе, чтобы не перепутать одно с другим.</p>
          <p>В файле запись занимает одну длинную строку. Здесь каждое поле стоит на своей строке, чтобы было удобнее читать. Прочитайте запись вслух: «2\u00a0марта на PC-014 успешно установили NetPult версии\u00a05.10».</p>
          <p>Для нашей задачи важны четыре поля:</p>
          <ul><li>имя компьютера: о нём пойдёт речь в отчёте;</li><li>название программы: это NetPult или что-то другое;</li><li>версия;</li><li>результат установки: ноль означает успех, другое число — ошибку.</li></ul>
          <p>Время записи скрипт не читает, а код события проверяет: о нём на следующем шаге.</p>`,
        note: 'В реальных логах поля могут называться иначе. Смысл ищите тот же: какой компьютер, какая программа, какая версия, чем закончилось.',
        scene: {
          type: 'json',
          props: {
            title: 'Вымышленная запись',
            value: {
              '@timestamp': '2026-03-02T09:14:00Z', 'host.name': 'PC-014', 'event.code': '1033',
              'package.name': 'NetPult', 'package.version': '5.10', 'install.status': 0
            },
            fields: {
              '@timestamp': 'Когда: 2\u00a0марта 2026 года, 09:14 по UTC, в\u00a0офисе 12:14',
              'host.name': 'На каком компьютере',
              'event.code': 'Событие Windows: установка закончилась',
              'package.name': 'Какую программу ставили',
              'package.version': 'Какую версию',
              'install.status': '0 — успешно, другое число — ошибка'
            }
          }
        }
      },
      {
        id: 'condition', tag: 'Условие', title: 'Код можно пересказать словами',
        body: `<p>Это часть исправного скрипта: таким он станет в конце. Она отвечает на вопрос <strong>«это успешная установка NetPult?»</strong> Попробуйте прочитать код как обычный текст.</p>
          <ul><li><code>=</code> — «запомнить под именем»: слева имя, справа значение;</li><li><code>==</code> — «равно?», это уже вопрос;</li><li><code>and</code> — «и»: должны совпасть все части;</li><li><code>return</code> — «ответить».</li></ul>
          <p>Первые три строки берут из записи название программы, код события и результат. Последняя задаёт вопрос. Если <strong>хотя бы одно</strong> значение не совпало, ответ «нет», и скрипт переходит к следующей записи. До версии дело уже не дойдёт.</p>
          <p>Непонятное слово в коде — не повод останавливаться. Ищите знакомые: имена полей из записи и числа из правила.</p>`,
        code: {
          title: 'С чем сравнивают', lang: 'python',
          lines: ['PROGRAM = "netpult"', 'INSTALLED = "1033"', 'SUCCESS = "0"'],
          explain: 'Эти значения записаны в начале скрипта. Строчные буквы в <code>netpult</code> — не ошибка: название из записи скрипт сам приводит к строчным. А вот Kibana различает прописные и строчные буквы и по такому значению ничего бы не нашла.'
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
        body: `<p>Осталось сравнить версии, и здесь ошибся агент. Он сравнил их <strong>как текст</strong>, знак за знаком. Пятёрки и точки совпали, а дальше «1» идёт раньше «2». Вот и вышло, что 5.10 «меньше»\u00a05.2.</p>
          <p>Так же сортирует Excel, если числа записаны как текст: «10» оказывается раньше, чем «2».
          <p>Исправный скрипт делит версию по точкам на <strong>целые числа</strong> и сравнивает их слева направо:</p>
          <ol><li>первые части: 5 и 5, равны, смотрим дальше;</li><li>вторые части: 10 и 2, десять больше.</li></ol>
          <p>Значит, 5.10 <strong>новее</strong>\u00a05.2, и в отчёте ей не место.</p>
          <p>Эта ошибка встречается очень часто, и не только у агентов. Если в вашей задаче есть версии, первым делом проверьте, как скрипт их сравнивает.</p>`,
        code: {
          title: 'В скрипте', lang: 'python',
          lines: ['SAFE_VERSION = (5, 2)', 'return tuple(int(part) for part in parts)'],
          explain: 'Вторая строка превращает части версии в числа: из <code>5.10</code> получается <code>(5, 10)</code>.'
        },
        scene: {
          type: 'scheme',
          props: {
            title: 'Версии сравнивают по частям, слева направо', gap: [40, 34],
            nodes: [
              { id: 'left', at: [1, 1], small: [1, 1], tone: 'plain', title: 'Версия\u00a05.10' },
              { id: 'a1', at: [2, 1], small: [1, 2], title: '5', lines: ['Первая часть'] },
              { id: 'a2', at: [3, 1], small: [1, 3], tone: 'accent', title: '10', lines: ['Вторая часть'] },
              { id: 'right', at: [1, 2], small: [2, 1], tone: 'plain', title: 'Версия\u00a05.2' },
              { id: 'b1', at: [2, 2], small: [2, 2], title: '5', lines: ['Первая часть'] },
              { id: 'b2', at: [3, 2], small: [2, 3], title: '2', lines: ['Вторая часть'] },
              { id: 'same', at: [2, 3], small: false, tone: 'ghost', title: 'Равны', lines: ['Смотрим дальше'] },
              { id: 'more', at: [3, 3], small: [1, 4, 2, 1], tone: 'ghost', title: '10 больше\u00a02', lines: ['5.10 новее'] }
            ],
            links: [{ from: 'b1', to: 'same' }, { from: 'b2', to: 'more', accent: true }]
          }
        }
      },
      {
        id: 'output', tag: 'Выход', title: 'Что выводит скрипт',
        body: `<p>Скрипт запускают командой в <a data-term="terminal">терминале</a> (terminal): это окно, где команды набирают текстом. Такой способ работы называется <a data-term="cli">командной строкой</a> (CLI). В Windows для этого есть программа PowerShell.</p>
          <p>Команда читается слева направо: <strong>чем</strong> запустить (<code>python</code>), <strong>что</strong> запустить (<code>find_software.py</code>) и <strong>с какими данными</strong> (<span class="keep"><code>--input example.jsonl</code>).</span></p>
          <p>В ответ исправный скрипт выводит два раздела с именами компьютеров:</p>
          <ul><li><code>REPORT</code> — уязвимые, их нужно обновить;</li><li><code>CHECK MANUALLY</code> — те, с которыми скрипт не смог разобраться сам.</li></ul>
          <p>Об остальных он <strong>молчит</strong>. Молчание тоже ответ: значит, сообщать об этих компьютерах не нужно. Поэтому, проверяя скрипт, смотрите и на то, что он вывел, и на то, чего в выводе нет.</p>`,
        scene: {
          type: 'lines',
          props: {
            title: 'Запуск и вывод',
            rows: [
              { code: 'python find_software.py --input example.jsonl', text: 'Запустить скрипт. После <code class="keep">--input</code> указан вход: файл с вымышленными записями' },
              { code: ['REPORT', ...PRINTED.report].join('\n'), text: `Сообщить: установлена версия ниже${NB}5.2`, accent: true },
              { code: ['CHECK MANUALLY', ...PRINTED.manual].join('\n'), text: 'Проверить вручную: сам скрипт решить не смог', accent: true }
            ]
          }
        }
      },
      {
        id: 'unknown', tag: 'Спорный случай', title: 'Правило выбирает человек',
        body: `<p>Бывает, что версии в записи нет или её нельзя прочитать: сборщик не разобрал строку, поле осталось пустым. Что должен сделать скрипт?</p>
          <ul><li><strong>Сообщить.</strong> Тревога может оказаться ложной, и кто-то зря потратит время.</li><li><strong>Промолчать.</strong> Можно пропустить уязвимый компьютер, и об этом никто не узнает.</li></ul>
          <p>Что хуже, зависит от работы отдела, а не от программирования. Скрипт этого не знает, <strong>агент тоже</strong>. Если вы не решите, он выберет за вас и, скорее всего, не скажет об этом.</p>
          <p>Допустим, вы решили выводить такие компьютеры <strong>в отдельный раздел</strong> и проверять вручную. Они не потеряются и не смешаются с точными ответами.</p>
          <p>Полезная привычка: для каждого правила спрашивать «а если данных нет?»</p>`,
        code: {
          title: 'То же правило в скрипте', lang: 'python',
          lines: ['if version is None:', '    manual.add(host)', 'elif version < SAFE_VERSION:', '    report.add(host)'],
          highlight: [1, 2],
          explain: 'Если версии нет, компьютер идёт в список для ручной проверки. Иначе, если версия ниже безопасной, он идёт в отчёт.'
        },
        scene: {
          type: 'sorter',
          props: {
            frames: [{ lines: ['Версия', 'есть?'], accent: true }, { lines: ['Ниже', '5.2?'] }],
            records: [{ version: '5.1' }, { version: null, stop: 1 }],
            aside: ['Проверить', 'вручную'], asideMark: 'ask'
          }
        }
      },
      {
        id: 'file', tag: 'Источник', title: 'Пусть скрипт читает записи из файла',
        body: `<p>Рабочий скрипт может брать записи прямо из <a data-term="elk">ELK</a>. Проверять его в таком виде неудобно, а давать агенту опасно: скрипт откроет ему реальные данные.</p>
          <p>Поэтому первым делом попросите агента добавить <strong>чтение из файла</strong>. Условия останутся прежними, изменится только вход. Это удобно по трём причинам:</p>
          <ul><li>скрипт можно запускать на <strong>вымышленных записях</strong>, не подключаясь к ELK;</li><li>одну и ту же проверку можно <strong>повторить</strong> сколько угодно раз;</li><li>агент работает в своей папке и <strong>не касается</strong> боевой системы.</li></ul>
          <p>Когда скрипт проверен, вы сами запустите его на реальных данных. Для этого агент не нужен.</p>`,
        note: 'До этого спросите ответственного за защиту данных, можно ли показать агенту код: в нём бывают адреса серверов и ключи.',
        scene: {
          type: 'scheme',
          props: {
            title: 'Скрипт читает вымышленные записи из файла, а не из ELK', gap: [80, 40],
            nodes: [
              { id: 'elk', at: [1, 1], small: [1, 1], tone: 'ghost', icon: 'lock', title: 'Боевой ELK', lines: ['Не подключён'] },
              { id: 'file', at: [1, 2], small: [1, 2], tone: 'accent', icon: 'file', title: 'Файл', lines: ['Вымышленные записи'] },
              { id: 'script', at: [2, 2], small: [1, 3], title: 'Скрипт', lines: ['Условия те же'] },
              { id: 'report', at: [2, 3], small: [1, 4], title: 'Отчёт', lines: ['Можно показать агенту'] }
            ],
            links: [{ from: 'file', to: 'script', accent: true }, { from: 'script', to: 'report' }]
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Предскажите ответ скрипта',
        body: `<p>Перед вами пять вымышленных записей. Проведите каждую через условия исправного скрипта и решите, что он сделает: сообщит, промолчит или отправит на ручную проверку.</p>
          <p>Код показан под описанием, он вам уже знаком. Слово <code>continue</code> в нём означает «перейти к следующей записи», <code>add</code> — «добавить в раздел».</p>`,
        code: {
          title: 'Путь записи', lang: 'python',
          lines: [
            'if not is_installed(record):', '    continue', 'host = record["host.name"].strip()', 'version = parse_version(record.get("package.version"))',
            'if version is None:', '    manual.add(host)', 'elif version < SAFE_VERSION:', '    report.add(host)'
          ],
          explain: '<code>is_installed</code> задаёт вопрос «Это успешная установка NetPult?», <code>not</code> значит «не». <code>parse_version</code> делит версию на числа.'
        },
        task: {
          prompt: '<p>Куда попадёт каждая запись?</p><p><strong>REPORT</strong>: сообщить.</p><p><strong>CHECK MANUALLY</strong>: проверить вручную.</p><p><strong>молчать</strong>: скрипт ничего не выведет.</p>',
          hint: 'Идите по порядку. Это NetPult? Установка успешна? Только после двух «да» смотрите на версию: можно ли её прочитать, и если можно, ниже ли она 5.2.',
          variants: [FIRST, SECOND]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Что запомнить', takeaway: true,
        body: `<p>Вы предсказали ответ скрипта по записям и его условиям. Писать код для этого не понадобилось: хватило <strong>входа, условия и выхода</strong>.</p>
          <p>Правило для записи без версии тоже выбрали вы. Но агент о нём не знает, как не знал и о неудачных установках.</p>
          <p>Как поставить задачу, чтобы ему не пришлось гадать?</p>`
      }
    ],
    takeaway: {
      thought: 'В любом скрипте ищите три места: вход, условие, выход.',
      action: 'Если скрипт можно показывать агенту, попросите: «Перескажи условия этого скрипта простыми словами. Покажи на вымышленной записи, что приходит на вход и что будет на выходе».',
      links: ['doka-json', 'msi-events']
    }
  });
})(globalThis.Course = globalThis.Course || {});
