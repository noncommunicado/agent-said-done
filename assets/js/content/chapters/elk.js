// elk. How a record gets into ELK and how to find it: the period, the query, the empty answer.
// The invented records are here; every search in the texts, on the pictures and in the task is made by core/search.js.
(function (Course) {
  'use strict';

  const NB = '\u00a0';

  Course.glossary.push(
    {
      id: 'elk', ru: 'система логов ELK', en: 'ELK', aliases: ['Elasticsearch', 'Logstash', 'Elastic Stack', 'эластик'], chapter: 'elk',
      text: 'Система, которая собирает логи со многих компьютеров в одном месте и ищет по ним. Название составлено из первых букв программ Elasticsearch, Logstash и Kibana.',
      example: 'На сервере очистили журнал, но копии записей остались в ELK. Это реальные данные, агенту их показывать нельзя.'
    },
    {
      id: 'log-collector', ru: 'сборщик логов', en: 'Elastic Agent', aliases: ['Beats', 'Winlogbeat', 'Filebeat', 'Fleet'], chapter: 'elk',
      text: 'Программа на компьютере или сервере, которая читает журналы и отправляет новые записи в ELK. С <span class="keep">ИИ-агентом</span> её роднит только слово Agent.',
      example: 'Сборщик на сервере остановился. Новых записей в ELK нет, хотя сам сервер работает.'
    },
    {
      id: 'kibana', ru: 'Kibana', en: 'Kibana', aliases: ['кибана', 'Discover'], chapter: 'elk',
      text: 'Страница в браузере, через которую ищут записи в ELK и смотрят графики. Поиск по записям находится в разделе Discover.',
      example: 'Вы открываете Discover, выбираете период и пишете запрос.'
    },
    {
      id: 'event-code', ru: 'код события', en: 'event code', aliases: ['event id', 'eventid', 'ид события', '4624', '4625', '1102', '1033'], chapter: 'elk',
      text: 'Номер, по которому видно, что произошло. В журналах Windows у каждого вида событий свой код.',
      example: '4624 — успешный вход, 4625 — неудачный. Код 1033 бывает у разных программ, записи установщика Windows узнают по источнику MsiInstaller.'
    },
    {
      id: 'index', ru: 'индекс', en: 'index', aliases: ['data stream', 'поток данных', 'data view', 'набор данных', 'срок хранения'], chapter: 'elk',
      text: 'Хранилище записей с именем внутри Elasticsearch. Для каждого индекса можно задать свой срок хранения и свои права.',
      example: 'Например, записи журнала безопасности лежат в одном индексе, журнала приложений — в другом. Где искать, в Kibana выбирают в списке наборов данных (data view).'
    },
    {
      id: 'kql', ru: 'язык запросов KQL', en: 'KQL', aliases: ['Kibana Query Language', 'запрос в Kibana'], chapter: 'elk',
      text: 'Язык, на котором пишут условия поиска в Kibana: поле, двоеточие, значение.',
      example: '<code>host.name: "SRV-02" and event.code: "4625"</code> находит неудачные входы на сервер <span class="keep">SRV-02.</span>'
    },
    {
      id: 'utc', ru: 'время UTC', en: 'UTC', aliases: ['всемирное время', 'часовой пояс', 'GMT'], chapter: 'elk',
      text: 'Единое время, от которого считают часовые пояса. По нему хранят записи, чтобы события с разных компьютеров вставали по порядку.',
      example: 'В Москве на три часа больше: 23:31 по UTC — это 02:31 следующего дня.'
    }
  );

  Course.links.push(
    {
      id: 'discover-classic', title: "Search and filter with KQL, Lucene, and filters in Discover's classic mode",
      url: 'https://www.elastic.co/docs/explore-analyze/discover/search-and-filter-classic', lang: 'en', level: 'начальный', chapter: 'elk',
      why: 'Посмотрите снимки экрана: на них видно, где в Kibana выбирают набор данных и куда пишут запрос. Дальше раздела «Search with KQL or Lucene» можно не читать.'
    },
    {
      id: 'kql-reference', title: 'Kibana Query Language (KQL) syntax reference',
      url: 'https://www.elastic.co/docs/reference/query-languages/kql', lang: 'en', level: 'средний', chapter: 'elk',
      why: 'Посмотрите таблицу в начале страницы: в ней по одному примеру на каждый вид условия. Остальное открывайте, когда понадобится.'
    },
    {
      id: 'event-1102', title: '1102: The audit log was cleared',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-1102', lang: 'en', level: 'средний', chapter: 'elk',
      why: 'Прочитайте последний раздел. Microsoft советует следить за этим событием и выяснять, почему журнал очистили.'
    }
  );

  // ---------- The records ----------

  // '03.03 02:31' by the clock of the office -> '2026-03-02T23:31:00Z'
  function utc(text) {
    const [day, month, hour, minute] = text.split(/[. :]/).map(Number);
    return new Date(Date.UTC(2026, month - 1, day, hour - Course.logs.utcOffset, minute)).toISOString().replace('.000Z', 'Z');
  }

  // program: the name and the version, 'NetPult Viewer 2.0'
  function record([id, time, host, code, user, program, address]) {
    const [, name, version] = program ? program.match(/^(.*) ([\d.]+)$/) : [];
    return {
      id, '@timestamp': utc(time), 'host.name': host, 'event.code': code,
      ...(user && { 'user.name': user }), ...(name && { 'package.name': name, 'package.version': version }), ...(address && { 'source.ip': address })
    };
  }

  // The night on SRV-02. The address is not shown anywhere: by day farm-admin comes from another one than at night.
  const NIGHT = [
    ['r00', '27.02 17:30', 'SRV-02', '4624', 'farm-admin', '', '192.0.2.10'],
    ['r01', '01.03 21:10', 'SRV-03', '4624', 'svc-backup'],
    ['r02', '02.03 08:05', 'PC-031', '4624', 'a.ovechkina'],
    ['r03', '02.03 08:12', 'PC-074', '4625', 'user-074'],
    ['r04', '02.03 08:13', 'PC-074', '4624', 'user-074'],
    ['r05', '02.03 11:26', 'PC-071', '1033', '', 'NetPult 5.1'],
    ['r06', '02.03 11:52', 'PC-072', '1033', '', 'NetPult 5.2'],
    ['r07', '02.03 12:38', 'PC-074', '1033', '', 'NetPult 5.10'],
    ['r08', '02.03 16:20', 'PC-031', '1033', '', 'NetPult Viewer 2.0'],
    ['r09', '02.03 17:45', 'SRV-02', '4624', 'farm-admin', '', '192.0.2.10'],
    ['r10', '03.03 02:00', 'SRV-02', '4624', 'svc-backup', '', '192.0.2.5'],
    ['r11', '03.03 02:05', 'SRV-01', '4624', 'svc-backup', '', '192.0.2.5'],
    ['r12', '03.03 02:31', 'SRV-02', '4625', 'farm-admin', '', '192.0.2.47'],
    ['r13', '03.03 02:32', 'SRV-02', '4625', 'farm-admin', '', '192.0.2.47'],
    ['r14', '03.03 02:33', 'SRV-02', '4625', 'farm-admin', '', '192.0.2.47'],
    ['r15', '03.03 02:35', 'SRV-02', '4625', 'farm-admin', '', '192.0.2.47'],
    ['r16', '03.03 02:36', 'SRV-02', '4625', 'farm-admin', '', '192.0.2.47'],
    ['r17', '03.03 02:41', 'SRV-02', '4624', 'farm-admin', '', '192.0.2.47'],
    ['r18', '03.03 02:52', 'SRV-02', '1033', '', 'NetPult 5.1'],
    ['r19', '03.03 02:58', 'SRV-02', '1102', 'farm-admin'],
    ['r20', '03.03 03:10', 'PC-040', '4625', 'user-040'],
    ['r21', '03.03 08:04', 'PC-031', '4624', 'a.ovechkina'],
    ['r22', '03.03 09:10', 'SRV-02', '4624', 'farm-admin', '', '192.0.2.10']
  ].map(record);

  const screen = { title: 'Поиск в Kibana', badge: 'Вымышленный пример', records: NIGHT, now: utc('03.03 10:00') };

  const is = (field, value) => ({ field, value });
  const countWeek = conditions => Course.search.run(NIGHT, { now: screen.now, period: '7d', conditions }).length;
  const queryRow = (conditions, why, accent = false) => ({ cells: [Course.finder.queryHtml(conditions), String(countWeek(conditions)), why], accent });

  const BY_AGENT = [is('package.name', 'netpult')];
  const REPAIRED = [is('package.name', 'NetPult')];

  // ---------- The pictures of the way ----------

  const LOG = ['Журнал', 'безопасности'];

  const CLEARED = {
    view: 'cleared', title: 'Журнал безопасности на сервере очистили', desc: 'Сервер SRV-02 и его журнал безопасности. Записей до 02:58 нет. Остались запись об очистке и утренний вход',
    server: 'SRV-02', log: LOG, gone: 3, records: ['02:58 Журнал очищен', '09:10 Вход'], question: ['Кто входил', 'ночью?'],
    captions: { gone: 'Записей до 02:58 нет', person: 'Вы' }
  };

  const WAY = {
    view: 'path', title: 'Как запись попадает в ELK', desc: 'Сборщики на ноутбуке PC-031 и сервере SRV-02 отправляют копии записей в картотеку Elasticsearch, экран Kibana их показывает',
    descNarrow: 'Сборщик отправляет копии записей с ноутбука PC-031 и сервера SRV-02 в картотеку Elasticsearch, экран Kibana их показывает',
    server: 'SRV-02', log: LOG, records: ['Неудачный вход', 'Неудачный вход', 'Вход'], erased: 'Журнал очищен',
    collector: 'Сборщик', store: 'Elasticsearch', screen: 'Kibana',
    button: ['Очистить журнал безопасности', 'Вернуть записи'],
    status: ['В журнале безопасности три записи, в ELK их копии', 'В журнале безопасности осталась одна запись, об очистке. В ELK все четыре']
  };

  const DRAWER = {
    view: 'drawer', title: 'Запись в ящике картотеки ELK',
    desc: 'Картотека ELK, открыт ящик «Безопасность». Из него вынута запись: 3 марта, 02:41, сервер SRV-02, событие 4624, учётная запись farm-admin',
    store: 'ELK', drawers: ['Приложения', 'Безопасность'], out: 2, others: ['4625', '1102'],
    fields: ['03.03 02:41', 'SRV-02', { text: '4624', accent: true }, 'farm-admin'],
    captions: { index: 'Индекс', record: 'Одна запись', code: 'Код события' }
  };

  // ---------- The task ----------

  const CODES = ['4624', '4625', '1033', '1102'];
  const PROGRAMS = ['Zip', 'NetPult', 'netpult'];
  const hour = (id, from, to) => ({ id, from: utc(from), to: utc(to) });
  const OTHER_HOSTS = `В${NB}тот же час входили и на${NB}другие машины. Их убирает условие <code>host.name</code>.`;

  const FIRST = {
    kind: 'search', now: utc('05.03 10:00'),
    records: [
      ['a01', '04.03 14:10', 'SRV-05', '4625', 'farm-admin'],
      ['a02', '04.03 22:15', 'SRV-05', '4625', 'svc-report'],
      ['a03', '04.03 22:16', 'SRV-05', '4624', 'svc-report'],
      ['a04', '05.03 01:05', 'SRV-06', '4624', 'svc-backup'],
      ['a05', '05.03 01:12', 'SRV-05', '4625', 'admin'],
      ['a06', '05.03 01:13', 'SRV-05', '4625', 'admin'],
      ['a07', '05.03 01:15', 'SRV-06', '4625', 'admin'],
      ['a08', '05.03 01:17', 'SRV-05', '4625', 'farm-admin'],
      ['a09', '05.03 01:18', 'SRV-06', '4625', 'farm-admin'],
      ['a10', '05.03 01:21', 'SRV-05', '4625', 'farm-admin'],
      ['a11', '05.03 01:30', 'SRV-05', '4624', 'svc-backup'],
      ['a12', '05.03 01:34', 'PC-066', '4625', 'user-066'],
      ['a13', '05.03 01:40', 'SRV-05', '1033', '', 'Zip 1.0'],
      ['a14', '05.03 08:15', 'PC-066', '4624', 'user-066'],
      ['a15', '05.03 09:02', 'SRV-05', '4625', 'farm-admin'],
      ['a16', '05.03 09:50', 'PC-070', '1033', '', 'NetPult 5.3']
    ].map(record),
    goal: `Неудачные входы на сервер <span class="keep">SRV-05.</span> Время: 4${NB}марта, с${NB}22:00 до${NB}23:00 по${NB}UTC.`,
    periods: ['15m', hour('as-is', '04.03 22:00', '04.03 23:00'), hour('office', '05.03 01:00', '05.03 02:00'), '24h'],
    values: { 'host.name': ['SRV-05', 'SRV-06', 'PC-066'], 'event.code': CODES, 'user.name': ['admin', 'farm-admin', 'svc-backup'], 'package.name': PROGRAMS },
    right: {
      period: 'office', conditions: [is('host.name', 'SRV-05'), is('event.code', '4625')],
      reasons: {
        period: `22:00 по${NB}UTC плюс три часа — 01:00 следующего дня. Значит, 5${NB}марта, 01:00–02:00.`,
        'host.name': OTHER_HOSTS,
        'event.code': `На${NB}сервере были ещё и успешный вход, и установка программы. Их убирает условие <code>event.code</code>.`
      }
    }
  };

  const SECOND = {
    kind: 'search', now: utc('10.03 10:00'),
    records: [
      ['b01', '09.03 11:30', 'SRV-08', '4624', 'farm-admin'],
      ['b02', '09.03 21:10', 'SRV-08', '4624', 'svc-report'],
      ['b03', '09.03 21:40', 'SRV-08', '4624', 'farm-admin'],
      ['b04', '10.03 00:04', 'SRV-08', '4624', 'svc-backup'],
      ['b05', '10.03 00:09', 'SRV-07', '4624', 'svc-backup'],
      ['b06', '10.03 00:14', 'SRV-08', '4625', 'farm-admin'],
      ['b07', '10.03 00:15', 'SRV-08', '4624', 'farm-admin'],
      ['b08', '10.03 00:21', 'SRV-07', '4624', 'farm-admin'],
      ['b09', '10.03 00:26', 'SRV-08', '1033', '', 'Zip 1.0'],
      ['b10', '10.03 00:38', 'SRV-08', '4625', 'svc-report'],
      ['b11', '10.03 00:39', 'SRV-08', '4624', 'svc-report'],
      ['b12', '10.03 00:52', 'PC-075', '4624', 'user-075'],
      ['b13', '10.03 00:55', 'SRV-08', '4624', 'farm-admin'],
      ['b14', '10.03 08:10', 'PC-075', '4624', 'user-075'],
      ['b15', '10.03 09:20', 'SRV-08', '4624', 'farm-admin'],
      ['b16', '10.03 09:48', 'PC-078', '1033', '', 'NetPult 5.1']
    ].map(record),
    goal: `Успешные входы на сервер <span class="keep">SRV-08.</span> Время: 9${NB}марта, с${NB}21:00 до${NB}22:00 по${NB}UTC.`,
    periods: ['15m', hour('as-is', '09.03 21:00', '09.03 22:00'), hour('office', '10.03 00:00', '10.03 01:00'), '24h'],
    values: { 'host.name': ['SRV-08', 'SRV-07', 'PC-075'], 'event.code': CODES, 'user.name': ['farm-admin', 'svc-report', 'svc-backup'], 'package.name': PROGRAMS },
    right: {
      period: 'office', conditions: [is('host.name', 'SRV-08'), is('event.code', '4624')],
      reasons: {
        period: `21:00 по${NB}UTC плюс три часа — полночь. Значит, 10${NB}марта, 00:00–01:00.`,
        'host.name': OTHER_HOSTS,
        'event.code': `На${NB}сервере были ещё неудачные входы и установка программы. Их убирает условие <code>event.code</code>.`
      }
    }
  };

  // ---------- The chapter ----------

  Course.addChapter({
    id: 'elk',
    title: 'ELK: как искать в логах',
    minutes: 15,
    steps: [
      {
        id: 'case', tag: 'Ситуация', title: 'На сервере очистили журнал',
        body: `<p>Скрипт читает логи, но сам их не собирает. Посмотрим, кто это делает и зачем. Утром 3${NB}марта на сервере <span class="keep">SRV-02</span> нашли NetPult, которого там быть не должно. Кто входил на сервер ночью?</p>
          <p>Входы Windows записывает в журнал безопасности, это один из её логов. На сервере его очистили. Но копии записей остались в <a data-term="elk">ELK</a>, системе, которая собирает логи со многих компьютеров.</p>`,
        scene: { type: 'logway', props: CLEARED }
      },
      {
        id: 'path', tag: 'Устройство', title: 'Как запись попадает в ELK',
        body: `<p>На компьютерах и серверах работает <a data-term="log-collector">сборщик логов</a> (Elastic Agent). Он читает журналы и сразу отправляет копии новых записей в Elasticsearch. Там они хранятся, там же по ним ищут. Запросы вы пишете в <a data-term="kibana">Kibana</a>, она открывается в браузере.</p>
          <p>Все записи лежат в одном месте, поэтому искать можно сразу по всем машинам. Очистите на рисунке журнал безопасности. Что станет с копиями?</p>`,
        note: `ELK${NB}— первые буквы программ Elasticsearch, Logstash и Kibana. Logstash обрабатывает записи по пути, он есть не везде. Elastic Agent${NB}— обычная программа, с <span class="keep">ИИ-агентом</span> он не связан.`,
        scene: { type: 'logway', props: WAY }
      },
      {
        id: 'records', tag: 'Записи', title: 'Что лежит в ELK',
        body: `<p>Поля записи говорят, когда, на каком компьютере и что случилось. Вид события обозначен числом, это <a data-term="event-code">код события</a> (event code). Код ставит программа, которая сделала запись: сама Windows или, например, её установщик.</p>
          <p>Записи хранятся в <a data-term="index">индексах</a> (index): например, журнал безопасности в одном, журнал приложений в другом. Индекс похож на подписанный ящик картотеки. Старые записи удаляются, срок хранения задаёт ваша компания.</p>`,
        facts: {
          title: 'Четыре кода этой главы',
          rows: [['<code>4624</code>', 'успешный вход'], ['<code>4625</code>', 'неудачный вход'], ['<code>1033</code>', 'установщик Windows закончил установку'], ['<code>1102</code>', 'журнал безопасности очищен']]
        },
        scene: { type: 'logway', props: DRAWER }
      },
      {
        id: 'time', tag: 'Время', title: 'Сначала выберите период',
        body: `<p>Kibana ищет только за выбранный период. Обычно сначала выбраны последние 15${NB}минут, и ночных записей вы не увидите.</p>
          <p>Время в ELK хранится по <a data-term="utc">UTC</a>, а Kibana обычно показывает его по часам вашего компьютера. В офисе на три часа больше: 23:31 2${NB}марта по${NB}UTC — это уже 02:31 3${NB}марта.</p>
          <p>Допустим, сейчас 3${NB}марта, 10:00. Найдите период, в который попала ночь.</p>`,
        note: `Если время вам назвали, уточните: это${NB}UTC или местное?`,
        scene: {
          type: 'search',
          props: { ...screen, show: 'chart', periods: ['15m', 'night', '24h', '7d'], period: '15m', scope: { text: 'Сервер: SRV-02', ...is('host.name', 'SRV-02') } }
        }
      },
      {
        id: 'query', tag: 'Запрос', title: 'Поле, двоеточие, значение',
        body: `<p>Запрос пишут на языке <a data-term="kql">KQL</a>: поле, двоеточие, значение в кавычках. Слово <code>and</code> соединяет условия, слово <code>not</code> исключает лишние записи.</p>
          <p>Имена, коды и названия программ сравниваются точно, вплоть до прописных и строчных букв. Поэтому копируйте значение из найденной записи, а не набирайте по памяти.</p>`,
        note: `В вашем ELK название программы может лежать в другом поле. Откройте любую запись 1033 и посмотрите, в каком. Если вместо строки поиска открылся редактор <span class="keep">ES|QL,</span> переключитесь в классический режим.`,
        scene: {
          type: 'table',
          props: {
            title: 'Поиск за семь дней', badge: 'Вымышленный пример', columns: ['Запрос', 'Найдено', 'Почему'],
            rows: [
              queryRow(REPAIRED, `Название совпало точно. Одна из четырёх записей: 2${NB}марта NetPult поставили на <span class="keep">PC-074</span>`),
              queryRow(BY_AGENT, 'Для поиска это другое название', true),
              queryRow([is('package.name', 'NetPult*')], 'Звёздочка — любое продолжение: нашлась ещё программа NetPult Viewer. Со звёздочкой кавычки не ставят'),
              queryRow([is('host.name', 'SRV-02'), is('event.code', '1033')], 'Верны оба условия')
            ]
          }
        }
      },
      {
        id: 'narrow', tag: 'Сужение', title: 'Добавляйте условия по одному',
        body: `<p>Поищем на всех компьютерах: за ту же ночь нашлось 11${NB}записей. Оставьте сервер <span class="keep">SRV-02.</span> Потом исключите учётную запись <span class="keep">svc-backup</span>: её вход в${NB}02:00 вы проверили, это обычное резервное копирование.</p>
          <p>Прочитайте остальные восемь по порядку. После пяти неудачных попыток под <span class="keep">farm-admin</span> вошли. Потом на сервер установили NetPult, а затем очистили журнал. Всё вместе похоже на подбор пароля.</p>`,
        note: 'Пять ошибок бывают и у того, кто забыл пароль. Кто сидел за клавиатурой, логи не скажут. Пример сокращён: на настоящем сервере записей 4624 гораздо больше, их создают и службы, и сетевые подключения. Kibana обычно показывает новые записи сверху, здесь сверху старые.',
        scene: {
          type: 'search',
          props: {
            ...screen, show: 'rows', period: 'night',
            switches: [
              { id: 'host', ...is('host.name', 'SRV-02'), text: 'Только сервер SRV-02' },
              { id: 'backup', ...is('user.name', 'svc-backup'), not: true, text: 'Без svc-backup' },
              { id: 'login', ...is('event.code', '4624'), text: 'Только успешные входы' }
            ]
          }
        }
      },
      {
        id: 'empty', tag: 'Пустой ответ', title: 'Проверьте запрос на известном ответе',
        body: `<p>Запрос может написать и агент. По его запросу не нашлось ни одной установки NetPult. Значит, программу никто не ставил? Проверьте запрос на записи, которую уже видели в ELK: 2${NB}марта NetPult поставили на <span class="keep">PC-074.</span></p>
          <p>Если запрос не находит и её, дело в нём самом. Сравните запрос агента с исправленным: чем они отличаются?</p>`,
        note: 'Результаты поиска агенту не показывайте: это реальные логи. Названия полей — только если их разрешили показывать.',
        facts: {
          title: 'Запрос верный, а записей нет?',
          rows: [
            ['Период', 'событие было раньше или позже'],
            ['Набор данных', 'в Kibana выбраны не те индексы (data view)'],
            ['Компьютер', 'перестал присылать записи. Поищите любые записи с него за тот же период'],
            ['Срок хранения', 'старые записи уже удалены'],
            ['Событие', 'его не было или Windows его не записала: например, у программы свой установщик']
          ]
        },
        scene: {
          type: 'search',
          props: {
            ...screen, show: 'check', period: '7d',
            queries: [{ id: 'agent', text: 'Запрос агента', conditions: BY_AGENT }, { id: 'fixed', text: 'Исправленный', conditions: REPAIRED }],
            known: { text: 'Проверить на PC-074', back: 'Искать на всех компьютерах', ...is('host.name', 'PC-074') },
            says: { // without the known record, with it
              agent: [
                'Ничего не найдено. NetPult не ставили или ошибка в запросе? Пока неизвестно.',
                'Ничего не найдено, хотя NetPult на <span class="keep">PC-074</span> есть. Ошибка в запросе: агент не видел логов и написал название строчными буквами.'
              ],
              fixed: [
                'Запрос нашёл установки. Теперь проверьте его на <span class="keep">PC-074.</span>',
                'Найдена та самая запись, значит, запрос работает. Но нашёл ли он всё, это ещё не доказывает: в другой записи название может быть написано иначе.'
              ]
            },
            reply: `Агенту напишите: «Запрос не${NB}находит установку, о${NB}которой я точно знаю. Название пишется NetPult».`
          }
        }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Найдите нужные записи',
        body: '<p>Перед вами вымышленные логи двух серверов и нескольких компьютеров. Сейчас 10:00 по времени офиса. Выбирайте период, поля и значения: запрос сложится сам, а список найденных записей сразу обновится.</p>',
        task: {
          prompt: '<p>Составьте запрос, который найдёт <strong>все</strong> нужные записи и ни одной лишней. Что искать, написано в блоке «Что нужно найти». Kibana показывает время офиса, оно на три часа больше, чем UTC.</p>',
          hint: 'Начните с периода. Прибавьте к времени UTC три часа и проверьте, не сменилась ли дата. Потом посмотрите на лишние записи: чем они отличаются от нужных, компьютером или кодом события?',
          variants: [{ parts: [FIRST] }, { parts: [SECOND] }]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Что запомнить', takeaway: true,
        body: `<p>Журнал на сервере очистили, но в ELK вы нашли, когда и под какой учётной записью на него входили.</p>
          <p>Поиск показал и установки NetPult на всех компьютерах. Но нужны только версии ниже${NB}5.2, а поиск обычно сравнивает версии как текст и примет 5.10 за старую. Поэтому версии сравнивает скрипт. Как он устроен? Разберём в следующей главе.</p>`
      }
    ],
    takeaway: {
      thought: '«Ничего не найдено» — ещё не ответ. Сначала проверьте, находит ли запрос запись, которую вы уже видели в ELK.',
      action: 'Найдите в Kibana свой сегодняшний вход в Windows. Компьютер и время вы знаете, значит, знаете и ответ. Записей может быть несколько: Windows пишет 4624 и при разблокировке экрана. Не нашли? Проверьте период, название поля и приходят ли с вашего компьютера хоть <span class="keep">какие-то</span> записи.',
      links: ['discover-classic', 'kql-reference', 'event-1102']
    }
  });
})(globalThis.Course = globalThis.Course || {});
