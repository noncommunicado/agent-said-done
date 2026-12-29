// A chapter with the scene and the task «search», for tests and pictures only:
// node tools/layout_audit.mjs --inject tests/fixtures/search-data.js --inject tests/fixtures/search-chapter.js --routes "#/98/1"
(function (Course) {
  'use strict';

  const { SCENES, PARTS } = Course.searchData;
  const id = 'demo-search';
  const title = 'Образец: поиск в логах';
  // Not a chapter of the course: a number far from the others, the same however many there are.
  Course.outline.push({ id, number: 98, title, question: 'Как выглядит поиск?' });

  const step = (name, tag, heading, body, props) => ({ id: name, tag, title: heading, body, scene: { type: 'search', props } });

  Course.addChapter({
    id, title, minutes: 15,
    steps: [
      step('time', 'Время', 'Сначала выберите период', '<p>Kibana ищет только за выбранный период. Обычно при открытии это последние 15 минут: ночных записей вы не увидите.</p><p>Время в ELK хранится по UTC, а Kibana обычно показывает его по часам вашего компьютера. В офисе на три часа больше: 23:31 2 марта по UTC — это уже 02:31 3 марта.</p><p>Сейчас 3 марта, 10:00. Меняйте период на экране.</p>', SCENES.time),
      step('narrow', 'Сужение', 'Добавляйте условия по одному', '<p>Поищем на всех компьютерах: за ту же ночь нашлось 11 записей. Оставьте сервер <span class="keep">SRV-02.</span> Потом исключите учётную запись <span class="keep">svc-backup</span>: её вход в 02:00 вы проверили, это обычное резервное копирование.</p>', SCENES.narrow),
      step('empty', 'Пустой ответ', 'Проверьте запрос на известном ответе', '<p>По запросу агента ничего не нашлось. Значит, NetPult никто не ставил? Проверьте запрос на записи, которую вы уже видели в ELK: 2 марта NetPult поставили на <span class="keep">PC-074.</span></p>', SCENES.empty),
      step('again', 'Время', 'Ещё один период', '<p>Тот же экран, но сначала выбрана неделя.</p>', { ...SCENES.time, period: '7d' }),
      {
        id: 'task', tag: 'Проверьте себя', title: 'Найдите нужные записи',
        body: '<p>Перед вами вымышленные логи двух серверов и нескольких компьютеров. Сейчас 10:00 по времени офиса. Выбирайте период, поля и значения: запрос сложится сам, а найденные записи сразу изменятся.</p>',
        task: {
          prompt: '<p>Составьте запрос, который найдёт <strong>все</strong> нужные записи и ни одной лишней. Что искать, написано в блоке «Что нужно найти». Kibana показывает время офиса, оно на три часа больше, чем UTC.</p>',
          hint: 'Начните с периода. Прибавьте к времени UTC три часа и проверьте, не сменилась ли дата. Потом посмотрите на лишние записи: чем они отличаются от нужных, компьютером или кодом события?',
          variants: PARTS.map(part => ({ parts: [part] }))
        }
      },
      { id: 'takeaway', tag: 'Итог', title: 'Что запомнить', body: '<p>Пустой ответ нужно проверить.</p>', takeaway: true }
    ],
    takeaway: { thought: '«Ничего не найдено» — ещё не ответ.', action: 'Найдите в Kibana свой сегодняшний вход в Windows.', links: [] }
  });
})(globalThis.Course);
