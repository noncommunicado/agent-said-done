// ch04. Snapshots in Git, and the way back to the script that worked.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'git', ru: 'Git', en: 'git', aliases: ['гит', 'система контроля версий'], chapter: 'ch04',
      text: 'Программа, которая хранит историю папки: что изменилось, когда и с каким описанием. Она работает на вашем компьютере, сервер ей не обязателен.',
      example: 'Агент испортил скрипт. Git возвращает файл таким, каким он был до правки.'
    },
    {
      id: 'repository', ru: 'репозиторий', en: 'repository', aliases: ['репо', 'repo'], chapter: 'ch04',
      text: 'Папка проекта вместе с её историей в Git.',
      example: 'Команда <code class="keep">git init</code> превращает обычную папку в репозиторий.'
    },
    {
      id: 'commit', ru: 'снимок', en: 'commit', aliases: ['коммит', 'сохранение'], chapter: 'ch04',
      text: 'Сохранённое состояние файлов проекта. У снимка есть описание, время и номер. Программисты говорят «коммит».',
      example: '<code>git commit -m "до работы агента"</code> делает снимок с этим описанием.'
    },
    {
      id: 'branch', ru: 'ветка', en: 'branch', aliases: ['бранч', 'дорожка'], chapter: 'ch04',
      text: 'Отдельная цепочка снимков. Она начинается от выбранного снимка и не меняет основную ветку.',
      example: 'Агент работает на ветке. Если результат не подошёл, ветку удаляют, а основная остаётся прежней.'
    },
    {
      id: 'diff', ru: 'разница', en: 'diff', aliases: ['дифф', 'изменения'], chapter: 'ch04',
      text: 'Список строк, которые изменились между двумя версиями файла. Минусом отмечены убранные строки, плюсом — добавленные.',
      example: 'Команда <code class="keep">git diff</code> показывает правки, которые вы ещё не добавили в снимок.'
    },
    {
      id: 'restore', ru: 'откат', en: 'restore', aliases: ['возврат', 'вернуть файл'], chapter: 'ch04',
      text: 'Замена файла его копией из снимка. Правки, которых нет ни в одном снимке, при этом пропадают.',
      example: '<code>git restore --source=0e52 find_software.py</code> берёт файл из снимка 0e52.'
    },
    {
      id: 'merge-request', ru: 'запрос на слияние', en: 'merge request', aliases: ['мерж-реквест', 'MR', 'pull request'], chapter: 'ch04',
      text: 'Предложение влить ветку в основную. Коллеги видят разницу и пишут замечания до слияния. В GitLab это называется merge request, в GitHub — pull request.',
      example: 'Вы предлагаете правку скрипта, коллега замечает лишнюю строку, и вы убираете её до слияния.'
    }
  );

  Course.links.push(
    {
      id: 'pro-git-about', title: 'Pro Git: о системе контроля версий', url: 'https://git-scm.com/book/ru/v2/%D0%92%D0%B2%D0%B5%D0%B4%D0%B5%D0%BD%D0%B8%D0%B5-%D0%9E-%D1%81%D0%B8%D1%81%D1%82%D0%B5%D0%BC%D0%B5-%D0%BA%D0%BE%D0%BD%D1%82%D1%80%D0%BE%D0%BB%D1%8F-%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D0%B9', lang: 'ru', level: 'начальный', chapter: 'ch04',
      why: 'Первый раздел бесплатной книги о Git. Объясняет, зачем хранить историю файлов, и обходится без команд.'
    },
    {
      id: 'pro-git-undo', title: 'Pro Git: операции отмены', url: 'https://git-scm.com/book/ru/v2/%D0%9E%D1%81%D0%BD%D0%BE%D0%B2%D1%8B-Git-%D0%9E%D0%BF%D0%B5%D1%80%D0%B0%D1%86%D0%B8%D0%B8-%D0%BE%D1%82%D0%BC%D0%B5%D0%BD%D1%8B', lang: 'ru', level: 'средний', chapter: 'ch04',
      why: 'Прочитайте раздел «Откат изменённого файла с помощью git restore». Там же предупреждают, почему эта команда опасна.'
    },
    {
      id: 'vscode-commits', title: 'Staging and committing changes', url: 'https://code.visualstudio.com/docs/sourcecontrol/staging-commits', lang: 'en', level: 'средний', chapter: 'ch04',
      why: 'Показывает, как сделать снимок и отменить правки кнопками VS Code, без команд.'
    }
  );

  // ---------- The task ----------

  const record = (host, name, version) => ({ host, name, version, status: 0 });
  const outputOf = (variant, records) => Course.sim.run(variant, records).report;
  // The edit of the agent: versions are compared as text, and the name of the program is not checked any more.
  const afterAgent = records => outputOf('agent-first', records.map(item => ({ ...item, name: 'NetPult' }))).sort();

  const host = name => `<span class="keep">${name}</span>`; // a name of a computer is not split between lines

  // Lines are shown without their indentation: on a phone it takes half of the row.
  const diffLine = (id, code, why, correct = false) => ({
    id, correct, why, text: `<code class="diff-line code__line--${code[0] === '+' ? 'added' : 'removed'}">${Course.lesson.lineHtml(code, 'diff')}</code>`
  });
  const snapshot = (id, message, output, why, correct = false) => ({
    id, correct, why,
    text: `<span class="record"><code>${id}</code> <span>«${message}»</span> <span class="record__status">вывод: ${output.map(host).join(', ')}</span></span>`
  });

  function variantOf(records, lines, snapshots) {
    const expected = outputOf('original', records).sort();
    return {
      facts: {
        title: 'Вымышленные записи',
        rows: [
          ...records.map(({ host, name, version }) => [`<code>${host}</code>`, `${name}${NB}${version}`]),
          ['Ожидание', `<strong>${expected.map(host).join(', ')}</strong>`]
        ]
      },
      parts: [
        { kind: 'select', title: '1. Какие правки лишние', keepOrder: true, items: lines },
        { kind: 'select', title: `2. К какому снимку вернуться, если ожидание: ${expected.join(', ').replaceAll('-', '\u2011')}`, keepOrder: true, items: snapshots }
      ]
    };
  }

  const FIRST = [record('PC-011', 'NetPult', '5.1'), record('PC-017', 'NetPult', '5.1.3'), record('PC-021', 'Zip', '1.0')];
  const SECOND = [record('PC-041', 'NetPult', '5.0'), record('PC-058', 'Zip', '3.1'), record('PC-052', 'NetPult', '4.8')];

  const firstVariant = variantOf(FIRST, [
    diffLine('safe', '+ SAFE_VERSION = "5.2"', `Здесь записана граница, версия${NB}5.2. Без неё просьбу не выполнить.`),
    diffLine('doc-old', '- """Находит все установки NetPult."""', 'Это пояснение для человека. После правки оно стало бы неверным, поэтому его заменили.'),
    diffLine('doc-new', '+ """Находит установки NetPult ниже 5.2."""', 'Новое пояснение повторяет просьбу. На работу скрипта оно не влияет.'),
    diffLine('name', '- if record.get("package.name") == PROGRAM:', 'Строка отбирала для отчёта только NetPult. Убирать её не просили, и теперь в отчёт попадают другие программы.', true),
    diffLine('version', '+ version = str(record.get("package.version"))', 'Скрипт берёт из записи версию. Чтобы отбирать по версии, её нужно прочитать.'),
    diffLine('compare', '+ if version < SAFE_VERSION:', 'Это и есть условие о версии, о нём просили. Версии здесь сравниваются как текст, эту ошибку исправим позже.')
  ], [
    snapshot('7b20', 'первая версия', outputOf('original', FIRST).reverse(), 'Вывод верный, снимок рабочий. Но после него есть ещё один рабочий снимок.'),
    snapshot('c94e', 'имена по алфавиту', outputOf('original', FIRST), 'Вывод совпал с ожиданием, а в следующих снимках появился лишний компьютер.', true),
    snapshot('1fd8', 'только версии ниже\u00a05.2', afterAgent(FIRST), `В выводе есть ${host('PC-021')}, а на нём Zip. Вывод не совпал с ожиданием.`),
    snapshot('a6b3', 'готово, всё проверено', afterAgent(FIRST), `Описание звучит уверенно, но в выводе остался ${host('PC-021')} с программой Zip.`)
  ]);

  const secondVariant = variantOf(SECOND, [
    diffLine('safe', '+ SAFE_VERSION = "5.2"', `Здесь записана граница, версия${NB}5.2. Без неё просьбу не выполнить.`),
    diffLine('doc-old', '- """Возвращает компьютеры с NetPult."""', 'Это пояснение для человека. После правки оно стало бы неверным, поэтому его заменили.'),
    diffLine('doc-new', '+ """Возвращает компьютеры с NetPult ниже 5.2."""', 'Новое пояснение повторяет просьбу. На работу скрипта оно не влияет.'),
    diffLine('name', '- name = record.get("package.name")', 'Скрипт читал здесь название программы. Без названия не отличить NetPult от Zip, а убирать его не просили.', true),
    diffLine('check', '- if name != PROGRAM:', 'Условие отсеивало другие программы. Просьба была о версиях, и это условие должно было остаться.', true),
    diffLine('version', '+ version = str(record.get("package.version"))', 'Скрипт берёт из записи версию. Чтобы отбирать по версии, её нужно прочитать.'),
    diffLine('compare', '+ if version >= SAFE_VERSION:', 'Это и есть условие о версии, о нём просили. Версии здесь сравниваются как текст, эту ошибку исправим позже.')
  ], [
    snapshot('e07b', 'первая версия', outputOf('original', SECOND.slice(0, 2)), `В выводе нет ${host('PC-052')}, хотя NetPult на нём есть. Вывод не совпал с ожиданием.`),
    snapshot('35ac', 'читать файл до конца', outputOf('original', SECOND), 'Вывод верный, снимок рабочий. Но после него есть ещё один рабочий снимок.'),
    snapshot('d218', 'убрать лишние пробелы', outputOf('original', SECOND), 'Вывод совпал с ожиданием, а в следующем снимке появился лишний компьютер.', true),
    snapshot('60f9', 'только версии ниже\u00a05.2', afterAgent(SECOND), `В выводе есть ${host('PC-058')}, а на нём Zip. Вывод не совпал с ожиданием.`)
  ]);

  // ---------- The chapter ----------

  // The project folder and its copy in the snapshot: the same three files.
  const FILES = ['.py', '.md', '.txt'];
  const folder = (id, x, tone, text, accent) => [
    { id, at: [x, 0, 0], size: [1.6, 4.1, 0.2], tone: 'dark', text, side: accent ? 'bottom' : 'top', accent, point: accent ? undefined : [x + 1.5, 0.1, 0.2] },
    ...FILES.map((label, i) => ({ id: `${id}${label}`, at: [x + 0.2, 0.2 + i * 1.25, 0.2], size: [1.2, 1.2, 0.35], tone, label }))
  ];

  Course.addChapter({
    id: 'ch04',
    title: 'Git: снимки и откат',
    minutes: 15,
    steps: [
      {
        id: 'snapshot', tag: 'Снимок', title: 'Git запоминает всю папку',
        body: `<p>Агент испортил скрипт, и его нужно восстановить. Можно было бы хранить копии: «скрипт новый», «скрипт новый 2», «скрипт точно последний». Через неделю в них не разобраться.</p>
          <p>Для этого есть <a data-term="git">Git</a>, программа, которая хранит <strong>историю папки</strong>. По вашей команде она запоминает файлы проекта такими, какие они сейчас. Это <a data-term="commit">снимок</a>, или коммит (commit).</p>
          <p>Что важно знать о снимке:</p>
          <ul><li>он хранит <strong>все отслеживаемые файлы сразу</strong>, а не один скрипт;</li><li>он делается <strong>только по команде</strong>, сам Git ничего не сохраняет;</li><li>готовый снимок не меняется, сколько бы вы ни правили файлы потом.</li></ul>
          <p>Папка вместе со своей историей называется <a data-term="repository">репозиторием</a> (repository). История лежит на вашем компьютере, в интернет она сама не уходит.</p>`,
        scene: {
          type: 'blocks',
          props: {
            title: 'Снимок хранит все файлы папки',
            blocks: [...folder('now', 0, 'paper', 'Папка сейчас', false), ...folder('commit', 3.6, 'accent', 'Снимок: те же файлы', true)],
            links: [{ from: 'now.md', to: 'commit.md', accent: true }]
          }
        }
      },
      {
        id: 'history', tag: 'История', title: 'Снимки складываются в историю',
        body: `<p>Новый снимок встаёт после предыдущего. Получается <strong>цепочка</strong>, похожая на сохранения в игре: вернуться можно к любому.</p>
          <p>У каждого снимка есть две приметы:</p>
          <ul><li><strong>Номер</strong>, например <code>0e52</code>. Его даёт Git. По номеру вы скажете программе, какой снимок вам нужен.</li><li><strong>Описание.</strong> Его пишете вы. Укажите, что изменилось: «отчёт без повторов», «до работы агента».</li></ul>
          <p>По описаниям вы потом будете искать нужный снимок, поэтому «правки» или «исправил» через месяц ничего не скажут.</p>
          <p>Как часто делать снимки? Удобное правило: <strong>каждый раз, когда всё работает</strong>, и обязательно перед тем, как отдать папку агенту.</p>`,
        scene: {
          type: 'timeline',
          props: { snapshots: [{ id: '4a79', text: 'Первая версия' }, { id: 'b310', text: 'Без повторов' }, { id: '0e52', text: 'Вы здесь', accent: true }] }
        }
      },
      {
        id: 'branch', tag: 'Ветка', title: 'Пробуйте правки на отдельной ветке',
        body: `<p>Иногда правку хочется опробовать, не трогая рабочую версию. Для этого от снимка отводят <a data-term="branch">ветку</a> (branch): <strong>отдельную цепочку снимков</strong>, которая начинается от выбранного места.</p>
          <p>Пока вы работаете на ветке, <strong>основная не меняется</strong>. В любой момент можно переключиться обратно и увидеть прежние файлы. Дальше есть два пути:</p>
          <ul><li>правка удалась: ветку <strong>вливают</strong> в основную;</li><li>правка не удалась: ветку <strong>удаляют</strong>, и основная об этом не узнает.</li></ul>
          <p>Агенту удобно поручать работу именно на отдельной ветке. Он может ошибаться сколько угодно, а у вас всегда есть рабочая версия.</p>
          <p>Для небольшого личного скрипта ветка не обязательна: хватит снимка перед началом работы.</p>`,
        scene: {
          type: 'timeline',
          props: {
            snapshots: [{ id: '4a79', text: 'Основная ветка' }, { id: 'b310' }, { id: '0e52' }],
            branch: { from: 1, snapshots: [{ id: '91fb', accent: true }, { id: '2c07', accent: true }], text: 'Ветка для пробы' }
          }
        }
      },
      {
        id: 'diff', tag: 'Разница', title: 'Что именно изменилось',
        body: `<p>После работы агента перечитывать весь файл не нужно. Команда <code class="keep">git diff</code> покажет <a data-term="diff">разницу</a> (diff) между файлом и последним снимком: <strong>только то, что изменилось</strong>, и по паре строк вокруг.</p>
          <p>Читать её можно, даже не зная языка:</p>
          <ul><li>красная строка со знаком\u00a0<code>-</code> была, и её <strong>убрали</strong>;</li><li>зелёная строка со знаком\u00a0<code>+</code> <strong>появилась</strong>;</li><li>строка без знака осталась прежней, она показана для ориентира.</li></ul>
          <p>Исправленная строка видна дважды: старая красным, новая зелёным.</p>
          <p>О каждой цветной строке спросите: <strong>«Просили ли об этом?»</strong> Агент иногда заодно «улучшает» соседние места. Такая правка может сломать то, что работало, а в отчёте агента о ней не будет ни слова.</p>`,
        facts: Course.agentSwitch.facts('diff'),
        scene: {
          type: 'lines',
          props: {
            title: 'Просьба: «Выводи имена по алфавиту»',
            lang: 'diff',
            rows: [
              { code: '  report = set()', text: 'Строка без знака осталась прежней' },
              { code: '  for record in records:', text: 'И эта тоже' },
              { code: '- return list(report)', text: '<strong>Убрали.</strong> Имена шли в любом порядке', accent: true },
              { code: '+ return sorted(report)', text: '<strong>Добавили.</strong> Имена идут по алфавиту', accent: true }
            ]
          }
        }
      },
      {
        id: 'before', tag: 'До агента', title: 'Сначала снимок, потом агент',
        body: `<p>Снимок делаете <strong>вы сами</strong>, до начала работы агента. Он решает сразу две задачи:</p>
          <ul><li>потом видно, <strong>что изменил агент</strong>: <code class="keep">git status -u</code> покажет изменённые и новые файлы, <code class="keep">git diff</code> покажет правки в прежних;</li><li>есть <strong>к чему вернуться</strong>, если результат не понравится.</li></ul>
          <p>Если история в папке уже ведётся, хватит трёх команд. Первая показывает, что изменилось. Вторая отмечает, какие изменения войдут в снимок: точка значит «все». Третья делает снимок, а в кавычках вы пишете описание.</p>
          <p>Команды набирают в терминале, о нём расскажет глава\u00a0${Course.chapterNumber('ch05')}. То же самое умеют кнопки VS Code в разделе Source Control: их названия совпадают с командами.</p>
          <p>Возьмите за привычку: <strong>нет снимка — нет задачи агенту</strong>. Это занимает полминуты.</p>`,
        note: 'Перед второй командой прочитайте список файлов. Паролей и реальных логов в снимке быть не должно.',
        scene: {
          type: 'lines',
          props: {
            title: 'Снимок перед работой агента',
            rows: [
              { code: 'git status -u', text: 'Показать, какие файлы изменились или появились. С <code class="keep">-u</code> видны и файлы внутри новых папок' },
              { code: 'git add .', text: 'Добавить в снимок все изменения в папке' },
              { code: 'git commit -m "до агента"', text: 'Сделать снимок с описанием «до агента»', accent: true }
            ]
          }
        }
      },
      {
        id: 'back', tag: 'Откат', title: 'Как вернуть файл из снимка',
        body: `<p>Агент всё испортил, а снимок у вас есть. <a data-term="restore">Верните</a> (restore) из него файл и запустите скрипт на вымышленных записях.</p>
          <ul><li>Вывод совпал с ожиданием? Снимок <strong>рабочий</strong>, можно продолжать с него.</li><li>Не совпал? Ошибка появилась раньше. <strong>Берите снимок постарше</strong> и проверяйте снова.</li></ul>
          <p>Обратите внимание: рабочий ли снимок, решает <strong>запуск</strong>, а не описание. Агент мог подписать снимок «всё проверено» и ошибиться.</p>
          <p>Если вы взяли файл из старого снимка, сделайте новый с описанием вроде «вернул версию 0e52». Он встанет в конец цепочки, и вся история сохранится: будет видно и ошибку, и возврат.</p>`,
        note: 'Правки, которых нет ни в одном снимке, после отката пропадут насовсем. Сначала посмотрите <span class="keep"><code>git diff</code>.</span>',
        code: {
          title: 'Две команды отката', lang: 'text',
          lines: ['git restore find_software.py', 'git restore --source=0e52 find_software.py'],
          explain: 'Первая возвращает файл к последнему снимку, если после правки вы не делали <span class="keep"><code>git add</code>.</span> Вторая берёт файл из снимка 0e52. Номера покажет <span class="keep"><code>git log --oneline</code>.</span>'
        },
        scene: {
          type: 'timeline',
          props: {
            snapshots: [{ id: 'b310' }, { id: '0e52', text: 'Работает', accent: true }, { id: '534a', text: 'После агента', dim: true }],
            back: 2,
            backText: 'git restore'
          }
        }
      },
      {
        id: 'review', tag: 'Слияние', title: 'Коллега проверяет правку до слияния',
        body: `<p>Общие репозитории команда хранит на сервере, например в GitLab. Чтобы правка попала к остальным, ветку отправляют на сервер и просят влить её в основную. Это <a data-term="merge-request">запрос на слияние</a> (merge request).</p>
          <p>До слияния правку смотрит <strong>другой человек</strong>. Он видит тот же diff, что и вы, и пишет замечания прямо у строк. Пока замечания не сняты, правка остаётся на ветке и никому не мешает.</p>
          <p>Зачем это нужно, если вы уже всё проверили? Со стороны проще увидеть то, что вы пропустили. А если правку писал агент, свежий взгляд нужен вдвойне.</p>
          <p>Коллеге легче помочь, если вы приложите <strong>три вещи</strong>: что просили у агента, на каких примерах проверили и что вывел скрипт.</p>`,
        note: 'Что можно отправлять на сервер и кто проверяет, решают правила вашей компании.',
        scene: {
          type: 'timeline',
          props: {
            snapshots: [{ id: 'b310', text: 'Основная ветка' }, { id: '0e52' }, { id: '8e35', text: 'Правка принята' }],
            branch: { from: 1, snapshots: [{ id: '6d18' }], text: 'Ваша ветка', merge: 'Проверка коллеги' }
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Найдите лишние правки',
        body: `<p>Правка агента уже попала в снимки, и отчёт снова неверный. Нужно понять, <strong>что агент сделал лишнего</strong> и <strong>к какому снимку вернуться</strong>.</p>
          <p>В задании показана разница между снимками до и после его работы, а ниже — история с выводом скрипта при каждом снимке. Снимки идут от старого к новому, записи вымышленные. Словарик слов из кода стоит под описанием.</p>`,
        code: {
          title: 'Слова в коде', lang: 'text',
          lines: ['package.name: название программы', 'package.version: её версия', 'PROGRAM: программа, которую ищем', 'SAFE_VERSION: первая безопасная версия', '==, !=: «равно», «не равно»', '<, >=: «ниже», «не ниже»', '"""…""": пояснение, его меняют вместе с кодом']
        },
        task: {
          prompt: `<p>Агента просили: «В отчёте должны остаться только версии NetPult ниже${NB}5.2».</p>
            <p>1. Отметьте в diff изменения, которые <strong>для этой просьбы не нужны</strong>.</p>
            <p>2. Отметьте <strong>последний рабочий</strong> снимок: при нём скрипт выводит ровно те компьютеры, что в ожидании.</p>`,
          hint: 'В diff прочитайте красные строки: что скрипт делал раньше и должен ли делать это сейчас? У снимков смотрите на вывод, а не на описание. Из тех, что сошлись с ожиданием, нужен самый поздний.',
          variants: [firstVariant, secondVariant]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Что запомнить', takeaway: true,
        body: `<p>Вы нашли правку, о которой не просили, и снимок, к которому можно вернуться. Скрипт снова показывает все установки NetPult, без чужих программ.</p>
          <p>Заметьте, что для этого не пришлось писать код. Хватило <strong>вывода скрипта, ожидания и истории снимков</strong>.</p>
          <p>Просьбу о версиях агенту придётся повторить. Но сначала разберёмся, откуда берутся логи, которые читает скрипт. Кто их собирает и зачем? Об этом следующая глава.</p>`
      }
    ],
    takeaway: {
      thought: 'Если снимок сделан до работы агента, испорченный файл можно вернуть одной командой.',
      action: 'Перед работой агента сделайте снимок. После неё посмотрите в <span class="keep"><code>git status -u</code>,</span> нет ли новых файлов. Затем откройте <code class="keep">git diff</code> и о каждой строке спросите: «Просили ли об этом?»',
      links: ['pro-git-about', 'pro-git-undo', 'vscode-commits']
    }
  });
})(globalThis.Course = globalThis.Course || {});
