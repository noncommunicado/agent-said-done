// The page «Подготовка»: what the reader installs and checks before the final task (ch11).
// Names of buttons were checked against the official documentation on the date in checkedOn.
// Course.prepare: { checkedOn, steps: [{ id, title, tick, blocks }] }; id: kept in state.prepared when the step is ticked.
// A block is one of these; os: 'windows' or 'macos' when it is only for one of them.
//   { html }                       a text
//   { command, expect, maybe, note }   a command with a copy button; expect: lines of the answer, maybe: it does not always come;
//                                  note: HTML about the answer
//   { links: [{ name, url, text, note }] }
//   { help: [{ html, command, os }] }  what to do when it went another way, closed at first
//   { download: { href, text } }
(function (Course) {
  'use strict';

  const NB = '\u00a0';
  const WINDOWS = 'windows';
  const MACOS = 'macos';
  const html = (text, os) => ({ html: text, os });
  const command = (text, { expect = null, maybe = false, note = '', os } = {}) => ({ command: text, expect, maybe, note, os });
  const help = (items, os) => ({ help: items, os });

  // What the practice project answers before any work. tests/prepare.test.js runs it and compares.
  const FIRST_RUN = ['REPORT', 'ADM-01', 'ADM-011', 'ADM-02.runo.example', 'PC-011', 'PC-017', 'CHECK MANUALLY', 'ADM-03', 'PC-023'];
  const RUN_NOTE = 'Сравните каждую строку. Порядок и имена должны совпасть.';
  const TESTS = { expect: ['Ran 9 tests in 0.489s', '', 'OK'], note: `Выше может стоять строка из точек. Время будет другим, важно слово${NB}<code>OK</code>.` };

  Course.prepare = {
    checkedOn: '29.12.2026',
    steps: [
      {
        id: 'tools', title: 'Проверьте Git и Python', tick: 'Обе команды вывели номер версии',
        blocks: [
          html('<p>Откройте терминал: в меню «Пуск» наберите <code>PowerShell</code> и нажмите Enter.</p><p>Команды вводите по одной: скопируйте, вставьте в терминал клавишами Ctrl+V и нажмите Enter.</p>', WINDOWS),
          html('<p>Откройте терминал: нажмите Cmd+Пробел, наберите «Терминал» и нажмите Enter.</p><p>Команды вводите по одной: скопируйте, вставьте в терминал клавишами Cmd+V и нажмите Enter.</p>', MACOS),
          command('git --version', { expect: ['git version 2.56.1.windows.2'], os: WINDOWS }),
          command('git --version', { expect: ['git version 2.39.5 (Apple Git-154)'], os: MACOS }),
          command('python --version', { expect: ['Python 3.15.3'], os: WINDOWS }),
          command('python3 --version', { expect: ['Python 3.15.3'], os: MACOS }),
          html(`<p>Номера могут быть другими. Для курса подойдёт Python${NB}3.9 и новее.</p>`),
          help([
            { html: '<strong>В ответе на <code>git</code> есть слова <code>is not recognized</code> или «не распознано».</strong> Git не установлен. Поможет шаг\u00a02.' },
            { html: '<strong>Открылся Microsoft Store или появилось <code>Python was not found</code>.</strong> Это сработал ярлык Windows: он ведёт в магазин, когда не находит Python. Проверьте другую команду:', command: 'py --version' },
            { html: 'Появился номер? Тогда во всех командах курса пишите <code>py</code> вместо <code>python</code>. Номера нет? Установите Python, это шаг\u00a02.' },
            { html: '<strong>Python установлен, но в ответе всё равно <code>is not recognized</code> или «не распознано».</strong> Закройте терминал и откройте новый. Не помогло? В меню «Пуск» найдите «Управление псевдонимами выполнения приложения» и включите псевдонимы «Python (default)».' },
            { html: '<strong>Встретилось слово PATH.</strong> Это список папок, в которых Windows ищет программы. Если Python предложит добавить туда свою папку, согласитесь: введите <code>y</code> и нажмите Enter.' }
          ], WINDOWS),
          help([
            { html: '<strong>Система предлагает установить инструменты разработчика</strong> (command line developer tools). Согласитесь: вместе с ними появятся и Git, и Python.' },
            { html: '<strong>Появилось <code>command not found</code>.</strong> Программа не установлена. Поможет шаг\u00a02.' }
          ], MACOS)
        ]
      },
      {
        id: 'install', title: 'Установите то, чего не хватает', tick: 'Всё установлено, вход в приложение агента выполнен',
        blocks: [
          html('<p>Скачивайте программы только с официальных страниц. Агент нужен один, Codex или Claude Code: выберите тот, который разрешён в вашей компании.</p>'),
          {
            os: WINDOWS,
            links: [
              { name: 'Git', url: 'https://git-scm.com/install/windows', text: 'Git для Windows', note: 'Настройки установщика можно не менять.' },
              { name: 'Python', url: 'https://www.python.org/downloads/windows/', text: 'Python для Windows', note: 'Вверху страницы откройте <strong>Python install manager</strong>, затем скачайте файл <strong>Installer (MSIX)</strong>.' }
            ]
          },
          {
            os: MACOS,
            links: [
              { name: 'Git', url: 'https://git-scm.com/install/mac', text: 'Git для macOS', note: 'Хватит инструментов Xcode Command Line Tools, команда ниже.' },
              { name: 'Python', url: 'https://www.python.org/downloads/macos/', text: 'Python для macOS', note: 'Возьмите последнюю версию вверху страницы.' }
            ]
          },
          command('xcode-select --install', { note: 'Откроется окно установки. Если инструменты уже стоят, команда так и скажет.', os: MACOS }),
          {
            links: [
              { name: 'Codex', url: 'https://learn.chatgpt.com/docs/quickstart', text: 'Приложение ChatGPT', note: 'Codex выбирают внутри приложения. Для VS Code есть <a href="https://learn.chatgpt.com/docs/ide" target="_blank" rel="noopener noreferrer">расширение Codex</a>.' },
              { name: 'Claude Code', url: 'https://code.claude.com/docs/ru/desktop-quickstart', text: 'Приложение Claude', note: 'Нужна платная подписка. Для VS Code есть <a href="https://code.claude.com/docs/ru/vs-code" target="_blank" rel="noopener noreferrer">расширение Claude Code</a>.' }
            ]
          },
          html('<p>Закройте терминал, откройте новый и повторите шаг\u00a01.</p><p>При первом запуске команда <code>python</code> может сначала установить сам Python или задать вопросы на английском. На вопросы про PATH и про установку (install) введите <code>y</code> и нажмите Enter, на остальные достаточно нажать Enter. Потом повторите команду.</p>', WINDOWS),
          html('<p>Закройте терминал, откройте новый и повторите шаг\u00a01.</p>', MACOS)
        ]
      },
      {
        id: 'project', title: 'Скачайте учебный проект', tick: 'Файл find_software.py нашёлся',
        blocks: [
          { download: { href: 'downloads/practice.zip', text: 'Скачать practice.zip' } },
          html('<p>Откройте папку «Загрузки», нажмите на архив правой кнопкой мыши и выберите «Извлечь все…». Внутри самого архива не работайте: изменения не сохранятся.</p>', WINDOWS),
          html('<p>Откройте архив двойным щелчком. Рядом появится папка <code>practice</code>.</p>', MACOS),
          html('<p>Папка проекта — та, в которой сразу виден файл <code>find_software.py</code>.</p>'),
          html('<p>Windows часто создаёт папку в папке: <code>practice\\practice</code>. Вам нужна внутренняя.</p>', WINDOWS)
        ]
      },
      {
        id: 'terminal', title: 'Откройте терминал в папке проекта', tick: 'Терминал показывает файлы проекта',
        blocks: [
          html('<p>Наберите в терминале <code>cd</code> и пробел. Перетащите папку проекта мышью в окно терминала: путь к ней появится сам. Нажмите Enter и проверьте, где вы:</p>'),
          command('ls', { note: 'В списке должны быть <code>find_software.py</code>, <code>README.md</code> и папка <code>logs</code>.' }),
          help([
            { html: '<strong>В списке только папка <code>practice</code>.</strong> Вы на уровень выше, чем нужно. Перейдите внутрь и снова наберите <code>ls</code>:', command: 'cd practice' },
            { html: '<strong>Перетащить не получилось.</strong> Скопируйте путь к папке и вставьте его после <code>cd</code> в кавычках.' }
          ])
        ]
      },
      {
        id: 'snapshot', title: 'Сделайте первый коммит', tick: 'Коммит «start» сделан',
        blocks: [
          html('<p>К этому коммиту вы вернётесь, если агент испортит скрипт. Сначала превратите папку в репозиторий:</p>'),
          command('git init', { expect: ['Initialized empty Git repository in …/practice/.git/'], note: 'Строки со словом <code>hint</code> рассказывают об имени ветки. Делать с ними ничего не нужно.' }),
          html('<p>Git записывает в каждый коммит имя и почту автора. Если их не задать, он может взять имя из учётной записи компьютера. Для учебного проекта подойдут вымышленные. Эти две команды действуют только в папке проекта и ничего не выводят:</p>'),
          command('git config user.name "Student"'),
          command('git config user.email "you@example.com"'),
          html('<p>Теперь добавьте все файлы и сделайте коммит:</p>'),
          command('git add .', { expect: ["warning: in the working copy of 'README.md', LF will be replaced by CRLF the next time Git touches it"], maybe: true, note: 'Предупреждения безобидны, их может быть несколько. Windows отмечает конец строки двумя знаками, другие системы — одним, и Git об этом напоминает.', os: WINDOWS }),
          command('git add .', { note: 'Команда ничего не выводит.', os: MACOS }),
          command('git commit -m "start"', { expect: ['[master (root-commit) d5ccdbe] start', ' 9 files changed, 532 insertions(+)'], note: 'Хеш коммита будет другим, вместо <code>master</code> может стоять <code>main</code>. Ниже Git перечислит файлы.' }),
          help([
            { html: '<strong><code>Author identity unknown</code>.</strong> Git не знает имени и почты. Повторите обе команды <span class="keep"><code>git config</code>,</span> затем снова сделайте коммит.' },
            { html: '<strong><code>not a git repository</code>.</strong> Терминал открыт в другой папке, или команду <code class="keep">git init</code> вы пропустили. Вернитесь к шагу\u00a04.' },
            { html: '<strong><code>nothing to commit</code>.</strong> Коммит уже сделан, можно идти дальше.' }
          ])
        ]
      },
      {
        id: 'run', title: 'Запустите скрипт', tick: 'Вывод совпал, проверки закончились словом OK',
        blocks: [
          command('python find_software.py --input logs/training.jsonl', { expect: FIRST_RUN, note: RUN_NOTE, os: WINDOWS }),
          command('python3 find_software.py --input logs/training.jsonl', { expect: FIRST_RUN, note: RUN_NOTE, os: MACOS }),
          html('<p>Так скрипт отвечает до начала работы. Рядом лежат готовые проверки, запустите и их:</p>'),
          command('python -m unittest', { ...TESTS, os: WINDOWS }),
          command('python3 -m unittest', { ...TESTS, os: MACOS }),
          help([
            { html: '<strong>В шаге\u00a01 сработала только команда <code>py</code>.</strong> Замените ею первое слово в обеих командах: <code>py</code> вместо <code>python</code>.', os: WINDOWS },
            { html: '<strong><code>can\'t open file</code>.</strong> Терминал открыт в другой папке. Вернитесь к шагу\u00a04.' },
            { html: '<strong><code>Cannot read …: No such file or directory</code>.</strong> Скрипт не нашёл логи. Скопируйте команду целиком ещё раз и проверьте, что в проекте есть папка <code>logs</code>.' },
            { html: '<strong>Вывод другой.</strong> Возможно, файлы изменились. Скачайте архив заново и распакуйте в новую папку.' }
          ])
        ]
      },
      {
        id: 'agent', title: 'Откройте папку в агенте', tick: 'Агент открыт в папке проекта',
        blocks: [
          html(`<p>Открывайте именно папку проекта: так агент сразу найдёт нужные файлы. Чтобы он не выходил за её пределы, задайте рамки в настройках: как это сделать, показано в главе\u00a0${Course.chapterNumber('ch03')}.</p>`),
          {
            links: [
              { name: 'Codex, приложение', url: 'https://learn.chatgpt.com/docs/quickstart', text: 'Quickstart', note: 'В приложении ChatGPT выберите <strong>Codex</strong>, затем папку проекта.' },
              { name: 'Codex в VS Code', url: 'https://learn.chatgpt.com/docs/ide', text: 'Codex IDE extension', note: 'Откройте папку в VS Code и нажмите значок <strong>Codex</strong>.' },
              { name: 'Claude Code, приложение', url: 'https://code.claude.com/docs/ru/desktop-quickstart', text: 'Начало работы с настольным приложением', note: 'Вкладка <strong>Code</strong>, под полем запроса <strong>Local</strong>, затем <strong>Open folder…</strong>' },
              { name: 'Claude Code в VS Code', url: 'https://code.claude.com/docs/ru/vs-code', text: 'Использование Claude Code в VS Code', note: 'Откройте папку, в ней любой файл и нажмите значок <strong>Claude</strong> справа вверху.' }
            ]
          },
          html(`<p>Вас могут спросить, доверяете ли вы этой папке. Учебной папке доверять можно: данные в ней вымышлены. Чужие папки сначала просмотрите.</p><p>Поручать агенту пока ничего не нужно: задача будет в главе${NB}${Course.chapterNumber('ch11')}.</p>`)
        ]
      }
    ],
    control: `<p>В главе${NB}${Course.chapterNumber('ch11')} вы скачаете второй файл, <code>control-logs.jsonl</code>, и положите его рядом с папкой проекта. Записи в нём вымышлены, и только поэтому его можно хранить рядом.</p>
      <p>Запускать скрипт на этом файле нужно в отдельном окне терминала, как в шаге${NB}1. Терминал внутри VS Code или приложения агента не подходит: агент может прочитать его вывод.</p>
      <p>В рабочей задаче реальные логи лежат вне папки проекта, а агенту закрыт доступ за её пределы. Как задать такие рамки и проверить их, показано в главе\u00a0${Course.chapterNumber('ch03')}.</p>`
  };
})(globalThis.Course = globalThis.Course || {});
