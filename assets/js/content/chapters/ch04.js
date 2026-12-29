// Chapter 4. Snapshots in Git, and the way back to the script that worked.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'git', ru: 'Git', en: 'git', aliases: ['гит', 'система контроля версий'], chapter: 'ch04',
      text: 'Программа, которая хранит историю папки: что изменилось, когда и с какой подписью. Она работает на вашем компьютере, сервер ей не обязателен.',
      example: 'Агент испортил скрипт. Git возвращает файл таким, каким он был до правки.'
    },
    {
      id: 'repository', ru: 'репозиторий', en: 'repository', aliases: ['репо', 'repo'], chapter: 'ch04',
      text: 'Папка проекта вместе с её историей в Git.',
      example: 'Команда <code class="keep">git init</code> превращает обычную папку в репозиторий.'
    },
    {
      id: 'commit', ru: 'снимок', en: 'commit', aliases: ['коммит', 'сохранение'], chapter: 'ch04',
      text: 'Запомненное состояние файлов проекта. У снимка есть подпись, время и номер.',
      example: '<code>git commit -m "до работы агента"</code> делает снимок с этой подписью.'
    },
    {
      id: 'branch', ru: 'ветка', en: 'branch', aliases: ['бранч', 'дорожка'], chapter: 'ch04',
      text: 'Отдельная дорожка снимков. Она начинается от выбранного снимка и не меняет основную ленту.',
      example: 'Агент работает на ветке. Если результат не подошёл, ветку удаляют, а основная лента остаётся прежней.'
    },
    {
      id: 'diff', ru: 'разница', en: 'diff', aliases: ['дифф', 'изменения'], chapter: 'ch04',
      text: 'Список строк, которые изменились между двумя версиями файла. С минусом показано то, что убрали, с плюсом то, что добавили.',
      example: 'Команда <code class="keep">git diff</code> показывает правки, которые вы ещё не отобрали в снимок.'
    },
    {
      id: 'restore', ru: 'возврат', en: 'restore', aliases: ['откат', 'вернуть файл'], chapter: 'ch04',
      text: 'Замена файла его копией из снимка. Правки, которых нет ни в одном снимке, при этом пропадают.',
      example: '<code>git restore --source=0e52 find_software.py</code> берёт файл из снимка 0e52.'
    },
    {
      id: 'merge-request', ru: 'запрос на слияние', en: 'merge request', aliases: ['мерж-реквест', 'MR', 'pull request'], chapter: 'ch04',
      text: 'Предложение влить ветку в основную ленту. Коллеги видят разницу и пишут замечания до слияния. Так это называется в GitLab, в GitHub говорят pull request.',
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
        { kind: 'select', title: '1. Что в diff лишнее', keepOrder: true, items: lines },
        { kind: 'select', title: `2. Какой снимок вернуть, если ожидание: ${expected.join(', ').replaceAll('-', '\u2011')}`, keepOrder: true, items: snapshots }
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
    snapshot('7b20', 'первая версия', outputOf('original', FIRST).reverse(), 'Компьютеры верные, снимок рабочий. Но после него есть ещё один рабочий снимок.'),
    snapshot('c94e', 'имена по алфавиту', outputOf('original', FIRST), 'Вывод совпал с ожиданием, а в следующих снимках появился лишний компьютер.', true),
    snapshot('1fd8', 'только версии ниже\u00a05.2', afterAgent(FIRST), `В выводе есть ${host('PC-021')}, а на нём Zip. Ожидание не сошлось.`),
    snapshot('a6b3', 'готово, всё проверено', afterAgent(FIRST), `Подпись уверенная, но в выводе остался ${host('PC-021')} с программой Zip.`)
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
    snapshot('e07b', 'первая версия', outputOf('original', SECOND.slice(0, 2)), `В выводе нет ${host('PC-052')}, хотя NetPult на нём есть. Ожидание не сошлось.`),
    snapshot('35ac', 'читать файл до конца', outputOf('original', SECOND), 'Компьютеры верные, снимок рабочий. Но после него есть ещё один рабочий снимок.'),
    snapshot('d218', 'убрать лишние пробелы', outputOf('original', SECOND), 'Вывод совпал с ожиданием, а в следующем снимке появился лишний компьютер.', true),
    snapshot('60f9', 'только версии ниже\u00a05.2', afterAgent(SECOND), `В выводе есть ${host('PC-058')}, а на нём Zip. Ожидание не сошлось.`)
  ]);

  // ---------- The chapter ----------

  // The project folder and its copy in the snapshot: the same three files.
  const FILES = ['.py', '.md', '.txt'];
  const folder = (id, x, tone, text, accent) => [
    { id, at: [x, 0, 0], size: [1.6, 4.1, 0.2], tone: 'dark', text, side: accent ? 'bottom' : 'top', accent },
    ...FILES.map((label, i) => ({ id: `${id}${label}`, at: [x + 0.2, 0.2 + i * 1.25, 0.2], size: [1.2, 1.2, 0.35], tone, label }))
  ];

  Course.addChapter({
    id: 'ch04',
    number: 4,
    title: 'Git как кнопка «Назад»',
    minutes: 15,
    steps: [
      {
        id: 'snapshot', tag: 'Снимок', title: 'Git запоминает всю папку',
        body: `<p>Что показывать агенту, вы решили. Теперь вернём скрипт, который он испортил. Для этого есть <a data-term="git">Git</a>, программа, которая хранит историю папки.</p>
          <p>По вашей команде Git запоминает файлы проекта такими, какие они сейчас. Это <a data-term="commit">снимок</a> (commit). Папка вместе с историей называется <a data-term="repository">репозиторием</a> (repository).</p>`,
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
        id: 'history', tag: 'История', title: 'Снимки выстраиваются в ленту',
        body: `<p>Новый снимок встаёт после предыдущего. Получается лента, похожая на сохранения в игре: можно вернуться к любому.</p>
          <p>У снимка есть номер и подпись. Номер даёт Git, подпись пишете вы. Напишите в ней, что изменилось: по подписям вы потом будете искать нужный снимок.</p>`,
        scene: {
          type: 'timeline',
          props: { snapshots: [{ id: '4a79', text: 'Первая версия' }, { id: 'b310', text: 'Без повторов' }, { id: '0e52', text: 'Вы здесь', accent: true }] }
        }
      },
      {
        id: 'branch', tag: 'Ветка', title: 'Проба на отдельной дорожке',
        body: `<p>Правку можно попробовать в стороне. Для этого от снимка отводят <a data-term="branch">ветку</a> (branch), отдельную дорожку со своими снимками.</p>
          <p>Основная лента при этом не меняется. Если проба удалась, ветку вливают в основную ленту. Если нет, ветку удаляют. Агенту удобно давать задачу именно на ветке.</p>`,
        scene: {
          type: 'timeline',
          props: {
            snapshots: [{ id: '4a79', text: 'Основная лента' }, { id: 'b310' }, { id: '0e52' }],
            branch: { from: 1, snapshots: [{ id: '91fb', accent: true }, { id: '2c07', accent: true }], text: 'Ветка для пробы' }
          }
        }
      },
      {
        id: 'diff', tag: 'Разница', title: 'Что именно изменилось',
        body: `<p>Перечитывать весь файл не нужно. Команда <code class="keep">git diff</code> покажет <a data-term="diff">разницу</a> (diff): красным и со\u00a0знаком\u00a0<code>-</code> строки, которые убрали, зелёным и со\u00a0знаком\u00a0<code>+</code> те, что добавили. Исправленная строка видна дважды, старая и новая.</p>
          <p>О каждой строке спросите: «Просили ли об этом?» Лишняя правка может сломать то, что работало.</p>`,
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
        body: `<p>Снимок делаете вы, и делаете до начала работы агента. Тогда <code class="keep">git status -u</code> покажет, какие файлы он изменил или добавил, а <code class="keep">git diff</code> покажет правки в прежних файлах. И вам будет куда вернуться.</p>
          <p>Если история уже ведётся, хватит трёх команд. Их набирают в терминале, о нём расскажет глава\u00a05. То же самое умеют кнопки VS Code в разделе Source Control.</p>`,
        note: 'Перед второй командой прочитайте список файлов. Паролей и реальных логов в снимке быть не должно.',
        scene: {
          type: 'lines',
          props: {
            title: 'Снимок перед работой агента',
            rows: [
              { code: 'git status -u', text: 'Показать, какие файлы изменились или появились. С <code class="keep">-u</code> видны и файлы внутри новых папок' },
              { code: 'git add .', text: 'Отобрать в снимок все изменения в папке' },
              { code: 'git commit -m "до агента"', text: 'Сделать снимок с подписью «до агента»', accent: true }
            ]
          }
        }
      },
      {
        id: 'back', tag: 'Возврат', title: 'Вернуть файл из снимка',
        body: `<p><a data-term="restore">Верните</a> (restore) файл из снимка и запустите скрипт на вымышленных записях. Вывод совпал с ожиданием? Снимок рабочий. Не совпал? Берите снимок постарше.</p>
          <p>Если вы взяли файл из старого снимка, сделайте новый. Он встанет в конец ленты, а история останется целой.</p>`,
        note: 'Правки, которых нет ни в одном снимке, после возврата пропадут насовсем. Сначала посмотрите <code class="keep">git diff</code>.',
        code: {
          title: 'Две команды возврата', lang: 'text',
          lines: ['git restore find_software.py', 'git restore --source=0e52 find_software.py'],
          explain: 'Первая возвращает файл к последнему снимку, если после правки вы не делали <code class="keep">git add</code>. Вторая берёт файл из снимка 0e52. Номера покажет <code class="keep">git log --oneline</code>.'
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
        id: 'review', tag: 'Слияние', title: 'Коллега смотрит до слияния',
        body: `<p>Общие репозитории команда хранит на сервере, например в GitLab. Туда отправляют ветку и просят влить её в основную ленту. Это <a data-term="merge-request">запрос на слияние</a> (merge request).</p>
          <p>Коллега читает тот же diff и пишет замечания. Свежий взгляд замечает то, что вы пропустили.</p>`,
        note: 'Что можно отправлять на сервер и кто проверяет, решают правила вашей компании.',
        scene: {
          type: 'timeline',
          props: {
            snapshots: [{ id: 'b310', text: 'Основная лента' }, { id: '0e52' }, { id: '8e35', text: 'Правка принята' }],
            branch: { from: 1, snapshots: [{ id: '6d18' }], text: 'Ваша ветка', merge: 'Проверка коллеги' }
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Найдите лишнюю правку',
        body: '<p>Правка агента уже попала в снимки. В задании показана разница между снимками до и после неё. Прочитайте её и найдите, куда вернуть скрипт. Снимки идут от старого к новому, записи вымышленные.</p>',
        code: {
          title: 'Слова в коде', lang: 'text',
          lines: ['package.name: название программы', 'package.version: её версия', 'PROGRAM: программа, которую ищем', 'SAFE_VERSION: первая безопасная версия', '==, !=: «равно», «не равно»', '<, >=: «ниже», «не ниже»', '"""…""": пояснение, его меняют вместе с кодом']
        },
        task: {
          prompt: `<p>Агента просили: «В отчёте должны остаться только версии NetPult ниже${NB}5.2».</p>
            <p>1. Отметьте в diff изменения, которые <strong>для этой просьбы не нужны</strong>.</p>
            <p>2. Отметьте <strong>последний рабочий</strong> снимок: в его выводе ровно те компьютеры, что в ожидании.</p>`,
          hint: 'В diff прочитайте красные строки: что скрипт делал раньше и должен ли делать это сейчас? У снимков смотрите на вывод, а не на подпись. Из тех, что сошлись с ожиданием, нужен самый поздний.',
          variants: [firstVariant, secondVariant]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Унесите с собой', takeaway: true,
        body: '<p>Вы нашли правку, о которой не просили, и снимок, к которому можно вернуться. Скрипт снова показывает все установки NetPult, без чужих программ.</p><p>Просьбу о версиях агенту придётся повторить. Но что этот скрипт вообще делает? Прочитаем его в следующей главе.</p>'
      }
    ],
    takeaway: {
      thought: 'Если снимок сделан до работы агента, испорченный файл можно вернуть одной командой.',
      action: 'Перед работой агента сделайте снимок. После неё посмотрите в <code class="keep">git status -u</code>, нет ли новых файлов. Затем откройте <code class="keep">git diff</code> и о каждой строке спросите: «Просили ли об этом?»',
      links: ['pro-git-about', 'pro-git-undo', 'vscode-commits']
    }
  });
})(globalThis.Course = globalThis.Course || {});
