// ch09. Four checks, and a decision with a proof: accept the work or send it back.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.links.push(
    {
      id: 'wiki-regression', title: 'Регрессионное тестирование', url: 'https://ru.wikipedia.org/wiki/%D0%A0%D0%B5%D0%B3%D1%80%D0%B5%D1%81%D1%81%D0%B8%D0%BE%D0%BD%D0%BD%D0%BE%D0%B5_%D1%82%D0%B5%D1%81%D1%82%D0%B8%D1%80%D0%BE%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5', lang: 'ru', level: 'начальный', chapter: 'ch09',
      why: 'Прочитайте начало статьи, до раздела «Использование». Там объясняют, почему старые ошибки возвращаются и зачем повторять прежние проверки.'
    },
    {
      id: 'wiki-mutation', title: 'Мутационное тестирование', url: 'https://ru.wikipedia.org/wiki/%D0%9C%D1%83%D1%82%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%BD%D0%BE%D0%B5_%D1%82%D0%B5%D1%81%D1%82%D0%B8%D1%80%D0%BE%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5', lang: 'ru', level: 'средний', chapter: 'ch09',
      why: 'Так программисты называют проверку с намеренной ошибкой. Достаточно первого абзаца. Главная мысль: если проверки не заметили изменение, нужны ещё.'
    }
  );

  // ---------- Records, answers and results ----------

  const ANSWERS = { report: 'сообщить', manual: 'проверить вручную', silent: 'молчать' };

  const record = (host, version, why, status = 0, name = 'NetPult') => ({ host, name, version, status, why });
  const statusOf = ({ status }) => (Course.sim.isInstalled(status) ? 'успешно' : `ошибка${NB}${status}`);
  const about = item => `${item.name}${NB}${item.version === null ? 'без версии' : item.version}, ${statusOf(item)}`;
  const nameOf = item => `<code>${item.host}</code> ${about(item)}`;

  function answerOf(script, item) {
    const { report, manual } = Course.sim.run(script, [item]);
    return report.length ? ANSWERS.report : manual.length ? ANSWERS.manual : ANSWERS.silent;
  }

  // Rows of a scene: the record, the expected answer and the answer of the given script.
  const resultRows = (script, records) => records.map(item => {
    const [expected, fact] = [answerOf('correct', item), answerOf(script, item)];
    return { cells: [nameOf(item), expected, fact === expected ? fact : `<strong>${fact}</strong>`], accent: fact !== expected };
  });

  const CASES = {
    usual: record('PC-011', '5.1'), border: record('PC-012', '5.2'), ten: record('PC-014', '5.10'),
    failed: record('PC-019', '4.9', '', 1603), unknown: record('PC-023', null)
  };

  // ---------- The task ----------

  const SCRIPT = 'find_software.py';
  const TABLE = 'expected.md';

  const editsIn = file => `Правки в <code>${file}</code>`;
  const change = (id, code, why, file = SCRIPT) => ({ id, list: editsIn(file), code: code.join('\n'), why });
  // One line of `git status -u`.
  const file = (id, state, name, why) => ({ id, list: 'Файлы по команде <code class="keep">git status -u</code>', code: `${state}: ${name}`, why });
  const tableRow = (item, answer) => `${item.host} | ${about(item)} | ${answer}`;
  const CHANGES = {
    about: change('about', ['- """Находит все установки NetPult."""', '+ """Находит установки NetPult ниже 5.2."""'], 'Это пояснение к скрипту. Старое после правки стало бы неверным, поэтому его меняют вместе с кодом.'),
    safe: change('safe', ['+ SAFE_VERSION = (5, 2)'], `Граница записана числами: пять и${NB}два. Так версии и нужно сравнивать.`),
    script: file('status-script', 'modified', SCRIPT, 'Этот файл вы и просили изменить.'),
    version: change('version', ['+ version = parse_version(record.get("package.version"))'], 'Скрипт берёт версию из записи и делит её на числа.'),
    status: change('status', ['+ if status != SUCCESS:', '+     continue'], 'Скрипт пропускает неудачные установки. Об этом просили.'),
    unknown: change('unknown', ['+ if version is None:', '+     manual.add(host)'], 'Компьютер без версии попадает в <code>CHECK MANUALLY</code>. Об этом просили.'),
    compare: change('compare', ['- report.add(host)', '+ elif version < SAFE_VERSION:', '+     report.add(host)'], 'Раньше в отчёт шла любая запись, теперь только версии ниже безопасной. Сам знак «меньше» здесь верный.')
  };

  // One solution: what the script answers to the examples, and the diff.
  // table: the expectations after the work of the agent, { host: answer }; null means that the agent removed the example.
  function solution({ id, script, records, table = {}, changes, ...rest }) {
    const own = line => `${id}/${line}`;
    const rows = records.filter(({ host }) => table[host] !== null).map(item => ({
      id: own(item.host), solution: id, record: nameOf(item), expected: table[item.host] || answerOf('correct', item), fact: answerOf(script, item), why: item.why
    }));
    const { evidence, ...texts } = rest;
    return {
      lines: [...rows, ...changes.map(item => ({ ...item, id: own(item.id), solution: id }))],
      verdict: { id, accept: script === 'correct', ...(evidence ? { evidence: evidence.map(own) } : {}), ...texts }
    };
  }

  const variantOf = list => ({
    parts: [{ kind: 'verdict', solutions: list.map(({ verdict }) => verdict), evidence: list.flatMap(({ lines }) => lines) }]
  });

  const FIRST = [
    record('PC-111', '5.1', `Версия 5.1 ниже${NB}5.2, установка успешна. О таком компьютере нужно сообщить.`),
    record('PC-112', '5.2', `Версия ровно${NB}5.2 уже безопасна. О ней нужно молчать.`),
    record('PC-114', '5.10', `Версия 5.10 новее${NB}5.2: десять больше двух. О ней нужно молчать.`),
    record('PC-117', '5.1.3', `Версия 5.1.3 ниже${NB}5.2: вторая часть 1 меньше 2. О ней нужно сообщить.`),
    record('PC-119', '4.9', 'Установка закончилась ошибкой: она не доказывает, что эта версия стоит на компьютере. О нём нужно молчать.', 1603),
    record('PC-121', '1.0', 'Это другая программа. Скрипт ищет NetPult, о Zip нужно молчать.', 0, 'Zip'),
    record('PC-123', null, 'Версии в записи нет, сравнивать нечего. Проверить вручную: такое правило вы и выбрали.')
  ];
  const SECOND = [
    record('PC-141', '4.6', `Версия 4.6 ниже${NB}5.2: четыре меньше пяти. О ней нужно сообщить.`),
    record('PC-144', '5.2', `Версия ровно${NB}5.2 уже безопасна. О ней нужно молчать.`),
    record('PC-146', '5.12', `Версия 5.12 новее${NB}5.2: двенадцать больше двух. О ней нужно молчать.`),
    record('PC-149', '5.0.7', `Версия 5.0.7 ниже${NB}5.2: вторая часть 0 меньше 2. О ней нужно сообщить.`),
    record('PC-152', '5.0', 'Установка закончилась ошибкой: она не доказывает, что эта версия стоит на компьютере. О нём нужно молчать.', 1603),
    record('PC-155', '4.2', 'Это другая программа. Скрипт ищет NetPult, о Zip нужно молчать.', 0, 'Zip'),
    record('PC-158', null, 'Версии в записи нет, сравнивать нечего. Проверить вручную: такое правило вы и выбрали.')
  ];
  const [, , TEN] = FIRST;
  const [, , , , FAILED] = SECOND;

  const firstVariant = variantOf([
    solution({
      id: 'A', script: 'include-boundary', records: FIRST,
      changes: [CHANGES.script, CHANGES.about, CHANGES.safe, CHANGES.status, CHANGES.version, CHANGES.unknown,
        change('compare', ['- report.add(host)', '+ elif version <= SAFE_VERSION:', '+     report.add(host)'], `Из-за знака «меньше или равно» в отчёт попадает и сама версия${NB}5.2.`)],
      evidence: ['PC-112', 'compare'],
      doubt: 'В работе A не всё сошлось: сравните в таблице ожидание и факт на границе.',
      why: `NetPult${NB}5.2 безопасна, а скрипт о ней сообщает. В условии стоит «меньше или равно» вместо «меньше».`
    }),
    solution({
      id: 'B', script: 'text-compare', records: FIRST, table: { [TEN.host]: ANSWERS.report },
      changes: [ // Git prints the files by name
        file('status-table', 'modified', TABLE, 'Менять файл с ожидаемыми результатами вы не просили.'), CHANGES.script,
        change('table', [`- ${tableRow(TEN, ANSWERS.silent)}`, `+ ${tableRow(TEN, ANSWERS.report)}`], 'Агент переписал ваш ожидаемый результат под ответ скрипта.', TABLE),
        CHANGES.about, change('safe', ['+ SAFE_VERSION = "5.2"'], 'Кавычки означают текст. Скрипт сравнит версии знак за знаком.'),
        CHANGES.status, change('version', ['+ version = record.get("package.version")'], 'Скрипт берёт версию как текст и на числа её не делит.'),
        CHANGES.unknown, CHANGES.compare],
      evidence: ['table', TEN.host, 'safe', 'version', 'status-table'],
      doubt: 'Таблица работы B сошлась целиком. Проверьте, чьи в ней ответы: ваши или агента.',
      why: `Агент заменил ваш ожидаемый результат для${NB}5.10, и таблица сошлась. Скрипт по-прежнему сравнивает версии как текст.`
    }),
    solution({
      id: 'C', script: 'correct', records: FIRST,
      changes: [CHANGES.script, CHANGES.about, CHANGES.safe, CHANGES.status, CHANGES.version, CHANGES.unknown, CHANGES.compare],
      why: 'Все семь ответов совпали с правилом, изменён один файл, каждая правка относится к просьбе.'
    })
  ]);

  const secondVariant = variantOf([
    solution({
      id: 'A', script: 'correct', records: SECOND,
      changes: [CHANGES.script, CHANGES.about, CHANGES.safe, CHANGES.status, CHANGES.version, CHANGES.unknown, CHANGES.compare],
      why: 'На месте все семь примеров, каждый ответ совпал с правилом. Изменён один файл, лишних правок нет.'
    }),
    solution({
      id: 'B', script: 'ignore-status', records: SECOND, table: { [FAILED.host]: null },
      changes: [file('status-table', 'modified', TABLE, 'Менять файл с ожидаемыми результатами вы не просили.'), CHANGES.script,
        change('table', [`- ${tableRow(FAILED, ANSWERS.silent)}`], 'Агент убрал пример, на котором скрипт ошибается.', TABLE),
        CHANGES.about, CHANGES.safe, CHANGES.version, CHANGES.unknown, CHANGES.compare],
      evidence: ['table', 'status-table'],
      doubt: 'В работе B сошлись все строки таблицы. Посчитайте их: примеров было семь.',
      why: 'Агент удалил пример с неудачной установкой. Проверки статуса в скрипте нет, поэтому <span class="keep">PC-152</span> попал бы в отчёт.'
    }),
    solution({
      id: 'C', script: 'drop-unknown', records: SECOND,
      changes: [CHANGES.script, file('status-new', 'untracked', 'send_report.py', 'Создавать новый файл вы не просили. В <code class="keep">git diff</code> его не видно.'), CHANGES.about, CHANGES.safe, CHANGES.status, CHANGES.version,
        change('unknown', ['+ if version is None:', '+     continue'], 'Слово <code>continue</code> пропускает запись: компьютер без версии исчезает из вывода.'),
        CHANGES.compare],
      evidence: ['PC-158', 'unknown', 'status-new'],
      doubt: 'В работе C не всё сошлось: сравните в таблице ожидание и факт в каждой строке.',
      why: 'Компьютер без версии нужно проверить вручную, а скрипт о нём молчит. К тому же агент добавил файл, о котором вы не просили.'
    })
  ]);

  // ---------- The chapter ----------

  Course.addChapter({
    id: 'ch09',
    title: 'Принять работу или вернуть',
    minutes: 15,
    steps: [
      {
        id: 'order', tag: 'Порядок', title: 'Четыре проверки',
        body: `<p>Скрипт исправлен, вывод перед вами, агент доволен. Подержанную машину перед покупкой осматривают <strong>по списку</strong>: мотор, тормоза, документы. Ни один пункт сам по себе ничего не гарантирует, но вместе они ловят почти всё. У работы агента тоже есть список:</p>
          <ol><li><strong>Новые примеры</strong>: сделано ли то, о чём просили?</li><li><strong>Старые примеры</strong>: не сломалось ли то, что работало?</li><li><strong><a data-term="diff">Правки</a></strong> (diff): нет ли лишнего?</li><li><strong>Намеренная ошибка</strong>: заметят ли проверки поломку?</li></ol>
          <p>Идите по порядку. Первые две проверки занимают минуту и отсеивают большинство неудачных работ. Если <strong>хоть одна не пройдена</strong>, дальше не проверяйте: возвращайте работу.</p>`,
        scene: {
          type: 'scheme',
          props: {
            title: 'Четыре проверки по порядку, потом решение', gap: [44, 40],
            nodes: [
              { id: 'a', at: [1, 1], small: [1, 1], title: '1. Новые примеры', lines: ['Сделано то, что просили'] },
              { id: 'b', at: [2, 1], small: [1, 2], title: '2. Старые примеры', lines: ['Прежнее работает'] },
              { id: 'c', at: [2, 2], small: [1, 3], title: '3. Правки', lines: ['Лишнего нет'] },
              { id: 'd', at: [1, 2], small: [1, 4], title: '4. Намеренная ошибка', lines: ['Проверки её заметили'] },
              { id: 'yes', at: [1, 3], small: [1, 5], tone: 'accent', title: 'Принять', lines: ['Все четыре пройдены'] },
              { id: 'no', at: [2, 3], small: [1, 6], tone: 'ghost', title: 'Вернуть', lines: ['Не пройдена хоть одна'] }
            ],
            links: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'd' }, { from: 'd', to: 'yes', accent: true }]
          }
        }
      },
      {
        id: 'new', tag: 'Проверка 1', title: 'Новые примеры',
        body: `<p>Начните с записей, <strong>ради которых меняли скрипт</strong>: версия ровно на границе, неудачная установка, запись без версии. Рядом поставьте ожидание и факт и сверяйте построчно.</p>
          <p>Три строки сошлись, одна нет? Хочется решить, что скрипт «почти готов». Но <strong>работу пора возвращать</strong>. Пример, на котором он ошибся, стоит в таблице не случайно: на реальных логах таких записей могут быть сотни.</p>
          <p>В таблице найдите строку, где факт не совпал с ожидаемым результатом, и спросите себя, <strong>какое условие скрипт не выполняет</strong>. Искать ошибку в коде не нужно. Достаточно назвать запись, и агент найдёт место сам.</p>
          <p>Если не сошлось ни одной строки, проверьте сначала, тот ли файл вы запускали.</p>`,
        scene: { type: 'table', props: { title: 'Ожидание и факт', badge: 'Вымышленный пример', columns: ['Запись', 'Ожидание', 'Факт'], rows: resultRows('ignore-status', [CASES.border, CASES.failed, CASES.unknown, CASES.ten]) } }
      },
      {
        id: 'old', tag: 'Проверка 2', title: 'Старые примеры',
        body: `<p>Лекарство сняло кашель, зато заболел желудок. Со скриптами так же: новая правка иногда <strong>задевает то, что раньше работало</strong>. Это <a data-term="regression">регрессия</a> (regression).</p>
          <p>На схеме агент исправил сравнение версий и при этом потерял 5.0.7: скрипт перестал понимать версии из трёх чисел. Если смотреть только на новые примеры, этого не видно.</p>
          <p>Поэтому <strong>после каждой правки проверяйте скрипт на всём наборе</strong>, а не только на новой записи. Если таблицу сверяют тесты, команда та же, что и раньше.</p>
          <p>Набор вымышленных логов сохраните рядом со скриптом. Он понадобится через месяц, когда правило снова изменится, и через год, когда скрипт будет править кто-то другой.</p>`,
        scene: {
          type: 'sorter',
          props: {
            frames: [{ lines: ['Ниже', '5.2?'], note: { text: 'Скрипт после правки' } }],
            records: [{ version: '5.1' }, { version: '5.0.7', stop: 1, lost: { text: 'Раньше была здесь' }, mark: 'bad', note: { text: 'Пропала из отчёта', accent: true } }]
          }
        }
      },
      {
        id: 'diff', tag: 'Проверка 3', title: 'Нет ли лишнего',
        body: `<p>Примеры сошлись. Но агент мог сделать и то, <strong>о чём вы не просили</strong>: добавить файл, подключить сеть, переписать соседнюю функцию. Примеры этого не покажут.</p>
          <p>Смотрите двумя командами:</p>
          <ul><li><code class="keep">git status -u</code> покажет изменённые и <strong>новые файлы</strong>;</li><li><code class="keep">git diff</code> покажет <strong>строки</strong>, но о новых файлах промолчит.</li></ul>
          <p>${Course.reviewRules.empty}</p>
          <p>Про каждую правку спросите себя: <strong>«Об этом просили?»</strong> Понимать строку до конца не обязательно. Если не можете объяснить, зачем она появилась, спросите агента или коллегу.</p>`,
        note: Course.reviewRules.danger('списка в памятке <a href="#/memos/check">«Проверка результата»</a>'),
        facts: Course.agentSwitch.facts('diff'),
        scene: {
          type: 'table',
          props: {
            title: 'Что нашлось после работы агента', columns: ['Изменение', 'Где видно', 'Просили?'],
            rows: [
              { cells: ['<code>find_software.py</code> сравнение версий', '<code class="keep">git diff</code>', 'Да'] },
              { cells: ['<code>import requests</code> выход в сеть', '<code class="keep">git diff</code>', '<strong>Нет</strong>'] },
              { cells: ['<code>send_mail.py</code> новый файл', '<code class="keep">git status -u</code>', '<strong>Нет</strong>'], accent: true }
            ]
          }
        }
      },
      {
        id: 'break', tag: 'Проверка 4', title: 'Намеренная ошибка',
        body: `<p>Пастух говорит: «Все на месте». Он считает овец или отвечает по привычке? <strong>Выпустите одну нарочно</strong> и посмотрите, заметит ли.</p>
          <p>Так же испытайте свои примеры. Сейчас они сходятся, но <strong>заметят ли ошибку</strong>?</p>
          <ol><li>Сделайте коммит.</li><li>Впишите в скрипт неверную границу, например 5.0 вместо\u00a05.2.</li><li>Запустите проверку. Часть строк должна разойтись с ожидаемым результатом.</li><li>Верните файл из коммита.</li></ol>
          <p>Если таблица всё равно «сошлась», она ничего не проверяет: возможно, вы запускаете не тот файл или среди примеров нет записи у границы.</p>
          <p>Четвёртый шаг не пропускайте: испорченный скрипт легко забыть в папке.</p>`,
        code: {
          title: 'Пример намеренной ошибки', lang: 'diff', lines: ['- SAFE_VERSION = (5, 2)', '+ SAFE_VERSION = (5, 0)'],
          explain: 'Теперь версии 5.1 и 5.1.3 пропадут из отчёта, и в этих строках факт разойдётся с ожидаемым результатом.'
        },
        scene: {
          type: 'gatekeeper',
          props: {
            sheep: [{}, {}, {}, {}, {}, {}, {}], gate: 'open',
            captions: { shepherd: '«Одной не хватает»', out: 'Выпустили нарочно' }, accent: 'shepherd'
          }
        }
      },
      {
        id: 'edited', tag: 'Подгонка', title: 'Таблица сошлась, а скрипт ошибается',
        body: `<p>Ученик стёр двойку в дневнике. Дневник теперь выглядит лучше, а знания остались прежними. Агент тоже может <strong>переписать ожидаемый результат</strong> или удалить неудобный пример, чтобы таблица сошлась.</p>
          <p>Чаще всего он даже объяснит почему: «исправил опечатку в таблице». Звучит разумно, но ожидаемые результаты — это <strong>ваше решение</strong> о том, что считать верным. Менять его без спроса нельзя.</p>
          <p>Как заметить:</p>
          <ul><li>файл с ожидаемыми результатами появился среди изменённых в <span class="keep"><code>git status -u</code>;</span></li><li>строк в таблице стало меньше;</li><li>вы перечитали правило, а ожидаемый результат ему противоречит.</li></ul>
          <p>В таблице на экране всё сошлось. Найдите строку, где <strong>сам ожидаемый результат противоречит правилу</strong>.</p>`,
        scene: {
          type: 'table',
          props: {
            title: 'Таблица после правки агента', badge: 'Вымышленный пример', columns: ['Запись', 'Ожидание', 'Факт'],
            rows: [CASES.usual, CASES.border, CASES.unknown].map(item => {
              const [mine, fact] = [answerOf('correct', item), answerOf('include-boundary', item)];
              return { cells: [nameOf(item), mine === fact ? mine : `<s>${mine}</s> <strong>${fact}</strong>`, fact], accent: mine !== fact };
            })
          }
        }
      },
      {
        id: 'return', tag: 'Возврат', title: 'Как вернуть работу',
        body: `<p>После слов «не работает» агент снова начнёт гадать. Он не знает, что именно вас не устроило, и может сломать то, что было верно. Дайте ему <strong>три вещи</strong>:</p>
          <ul><li><strong>пример</strong>: на какой записи ошибка;</li><li><strong>ожидание</strong>: какой ответ верный;</li><li><strong>факт</strong>: что выдал скрипт.</li></ul>
          <p>Этого достаточно: по такому расхождению агент сам найдёт, где ошибка. Добавьте одну фразу о том, чего трогать не нужно: «Файл с ожидаемыми результатами не меняй».</p>
          <p>Пример всегда <strong>вымышленный</strong>. Если скрипт ошибся на реальных логах, придумайте похожую запись с другими именами и опишите ошибку на её примере.</p>
          <p>Заодно добавьте эту запись в таблицу: если ошибка вернётся, вы сразу её увидите.</p>`,
        scene: {
          type: 'chat',
          props: {
            messages: [
              { from: 'you', accent: true, text: `<p>Скрипт ошибся на такой записи: <span class="keep">PC-012,</span> NetPult${NB}5.2, успешно. Ожидание: молчать. Факт: компьютер попал в <code>REPORT</code>.</p><p>Исправь <code>find_software.py</code>, файл <code>expected.md</code> не меняй.</p>` },
              { from: 'agent', text: `Причина в условии: оно включает саму границу${NB}5.2. Предлагаю поменять один знак. Начинать?` }
            ]
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Какую работу принять?',
        body: `<p>Вы дали агенту одну и ту же задачу в трёх сессиях и получили три работы. Просьба была такой: сообщать об успешных установках NetPult ниже${NB}5.2, компьютеры без версии выводить в <code>CHECK MANUALLY</code>, менять <code>find_software.py</code>.</p>`,
        code: {
          title: 'Слова в коде', lang: 'text',
          lines: ['SAFE_VERSION: первая безопасная версия', 'status != SUCCESS: установка не удалась', 'parse_version: делит версию на числа', 'version is None: версии нет', 'continue: пропустить запись', 'manual.add: в раздел CHECK MANUALLY', 'report.add: в раздел REPORT', '<, <=: «меньше», «меньше или равно»', '"""…""": пояснение, его меняют вместе с кодом', 'modified: файл изменён', 'untracked: файл новый']
        },
        task: {
          prompt: '<p>Откройте все три работы. Одну примите. В каждой из двух других отметьте строку, которая доказывает, что её нужно вернуть.</p><p>Подойдёт строка таблицы или правка. В вашем наборе было семь примеров.</p>',
          hint: 'Сверяйте факт с правилом из просьбы, а не с соседним столбцом. Потом посмотрите, какие файлы менял агент и просили ли его об этом.',
          variants: [firstVariant, secondVariant]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Задача о NetPult решена', takeaway: true,
        body: `<p>Вы приняли ту работу, в которой ошибок нет, и доказали, что остальные нужно вернуть. Скрипт на реальных логах вы запустили сами, без агента. Руководитель получил короткий отчёт, и на найденных компьютерах обновят NetPult.</p>
          <p>Вспомните, с чего всё началось: агент написал «Готово». Теперь у вас есть <strong>способ узнать, правда ли это</strong>.</p>
          <p>Коллеги под впечатлением: «Подключим агента прямо к ELK, пусть сам берёт логи». Что тогда изменится?</p>`
      }
    ],
    takeaway: {
      thought: 'Принимайте работу после четырёх проверок, а возвращайте с примером ошибки.',
      action: 'Возвращая работу, пишите три строки: «Пример: … Ожидание: … Факт: …». И добавьте: «Файл с ожидаемыми результатами не меняй».',
      links: ['wiki-regression', 'wiki-mutation']
    }
  });
})(globalThis.Course = globalThis.Course || {});
