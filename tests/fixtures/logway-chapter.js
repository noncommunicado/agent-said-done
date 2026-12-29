// The first steps of the chapter about ELK with the scene «logway», for tests and pictures only:
// node tools/layout_audit.mjs --inject tests/fixtures/logway-chapter.js --routes "#/97/1,#/97/2,#/97/3"
(function (Course) {
  'use strict';

  const id = 'demo-logway';
  const number = 97; // not a chapter of the course: a number far from the others, like in demo-chapter.js
  const title = 'Образец: путь записи в ELK';
  const LOG = ['Журнал', 'безопасности'];

  const cleared = {
    view: 'cleared', title: 'Журнал безопасности на сервере очистили', desc: 'Сервер SRV-02 и его журнал безопасности. Записей до 02:58 нет. Остались запись об очистке и утренний вход',
    server: 'SRV-02', log: LOG, gone: 3, records: ['02:58 Журнал очищен', '09:10 Вход'], question: ['Кто входил', 'ночью?'],
    captions: { gone: 'Записей до 02:58 нет', person: 'Вы' }
  };
  const path = {
    view: 'path', title: 'Как запись попадает в ELK', desc: 'Сборщики на ноутбуке PC-031 и сервере SRV-02 отправляют копии записей в картотеку Elasticsearch, экран Kibana их показывает',
    descNarrow: 'Сборщик отправляет копии записей с ноутбука PC-031 и сервера SRV-02 в картотеку Elasticsearch, экран Kibana их показывает',
    server: 'SRV-02', log: LOG, records: ['Неудачный вход', 'Неудачный вход', 'Вход'], erased: 'Журнал очищен',
    collector: 'Сборщик', store: 'Elasticsearch', screen: 'Kibana',
    button: ['Очистить журнал безопасности', 'Вернуть записи'],
    status: ['В журнале безопасности три записи, в ELK их копии', 'В журнале безопасности осталась одна запись, об очистке. В ELK все четыре']
  };
  const drawer = {
    view: 'drawer', title: 'Запись в ящике картотеки ELK',
    desc: 'Картотека ELK, открыт ящик «Безопасность». Из него вынута запись: 3 марта, 02:41, сервер SRV-02, событие 4624, учётная запись farm-admin',
    store: 'ELK', drawers: ['Приложения', 'Безопасность'], out: 2, others: ['4625', '1102'],
    fields: ['03.03 02:41', 'SRV-02', { text: '4624', accent: true }, 'farm-admin'],
    captions: { index: 'Индекс', record: 'Одна запись', code: 'Код события' }
  };
  Course.logwayDemo = { cleared, path, drawer };
  if (!Course.addChapter || !Course.outline) return; // a page with the pictures alone

  Course.outline.push({ id, number, title, question: 'Как запись попадает в ELK?' });
  Course.addChapter({
    id, title, minutes: 15,
    steps: [
      {
        id: 'case', tag: 'Ситуация', title: 'На сервере очистили журнал', scene: { type: 'logway', props: cleared },
        body: '<p>Скрипт читает логи, но сам их не собирает. Посмотрим, кто это делает и зачем. Утром 3 марта на сервере <span class="keep">SRV-02</span> нашли NetPult, которого там быть не должно. Кто входил на сервер ночью?</p><p>Входы Windows записывает в журнал безопасности, это один из её логов. На сервере его очистили. Но копии записей остались в ELK, системе, которая собирает логи со многих компьютеров.</p>'
      },
      {
        id: 'path', tag: 'Устройство', title: 'Как запись попадает в ELK', scene: { type: 'logway', props: path },
        body: '<p>На компьютерах и серверах работает сборщик логов (Elastic Agent). Он читает журналы и сразу отправляет копии новых записей в Elasticsearch. Там они хранятся, там же по ним ищут. Запросы вы пишете в Kibana, она открывается в браузере.</p><p>Все записи лежат в одном месте, поэтому искать можно сразу по всем машинам. Очистите на рисунке журнал безопасности. Что станет с копиями?</p>',
        note: 'ELK — первые буквы программ Elasticsearch, Logstash и Kibana. Logstash обрабатывает записи по пути, он есть не везде. Elastic Agent — обычная программа, с ИИ-агентом он не связан.'
      },
      {
        id: 'records', tag: 'Записи', title: 'Что лежит в ELK', scene: { type: 'logway', props: drawer },
        body: '<p>Поля записи говорят, когда, на каком компьютере и что случилось. Вид события обозначен числом, это код события (event code). Код ставит программа, которая сделала запись: сама Windows или, например, её установщик.</p><p>Записи хранятся в индексах (index): например, журнал безопасности в одном, журнал приложений в другом. Индекс похож на подписанный ящик картотеки. Старые записи удаляются, срок хранения задаёт ваша компания.</p>',
        facts: { title: 'Четыре кода этой главы', rows: [['4624', 'успешный вход'], ['4625', 'неудачный вход'], ['1033', 'установщик Windows закончил установку'], ['1102', 'журнал безопасности очищен']] }
      },
      { id: 'takeaway', tag: 'Итог', title: 'Что запомнить', body: '<p>Копия записи хранится отдельно от машины.</p>', takeaway: true }
    ],
    takeaway: { thought: 'Журнал на машине можно очистить, копию в ELK — нет.', action: 'Найдите в Kibana свой сегодняшний вход в Windows.', links: [] }
  });
})(globalThis.Course);
