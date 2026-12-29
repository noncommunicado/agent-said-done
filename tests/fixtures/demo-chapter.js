// A chapter for tests and pictures only. It is never loaded by the site:
// node tools/layout_audit.mjs --inject tests/fixtures/demo-chapter.js --routes "#/99/1"
(function (Course) {
  'use strict';

  // Not a chapter of the course: a number far from the others, the same however many there are.
  Course.outline.push({ id: 'demo', number: 99, title: 'Образец: сортировка посылок', question: 'Как выглядят все части главы?' });
  Course.glossary.push({ id: 'demo-term', ru: 'условие', en: 'condition', text: 'Правило с ответом «да» или «нет».', example: 'Вес больше пяти.', aliases: [], chapter: 'demo' });
  Course.links.push(
    { id: 'demo-ru', title: 'Как читать инструкции по порядку', url: 'https://example.org/ru', lang: 'ru', level: 'начальный', why: 'Короткий пример с картинками.', chapter: 'demo' },
    { id: 'demo-en', title: 'Sorting rules explained', url: 'https://example.org/en', lang: 'en', level: 'средний', why: 'Подробнее о правилах сортировки.', chapter: 'demo' }
  );

  // A parcel goes through a gate and leaves by one of two ways.
  Course.scene.register('demo-gate', ({ passes }, { iso }) => {
    const parcel = iso.box({ at: [0, 0, 0], size: [1, 1, 0.8], label: '7' });
    const scales = iso.box({ at: [2.7, 0, 0], size: [0.6, 1, 1.6], tone: 'accent' });
    const store = iso.box({ at: [5.4, 0, 0], size: [1, 1, 0.5], tone: passes ? 'dark' : 'ghost' });
    const pickup = iso.box({ at: [4, 2.8, 0], size: [1, 1, 0.5], tone: passes ? 'ghost' : 'dark' });
    return iso.drawing({
      title: 'Посылка проходит через весы',
      desc: passes ? 'Тяжёлая посылка едет на склад' : 'Лёгкая посылка едет в отдел выдачи',
      items: [
        iso.box({ at: [-0.4, -0.4, 0], size: [7.2, 1.8, 0], tone: 'floor' }),
        iso.box({ at: [3.6, 1.4, 0], size: [1.8, 2.8, 0], tone: 'floor' }),
        iso.path([[1.12, 0.5, 0], [2.08, 0.5, 0]]),
        iso.path(passes ? [[3.42, 0.5, 0], [4.78, 0.5, 0]] : [[3.42, 0.5, 0], [4.5, 0.5, 0], [4.5, 2.18, 0]], { accent: true }),
        parcel, scales, store, pickup,
        iso.callout({ to: parcel, text: 'Вход: посылка' }),
        iso.callout({ to: scales, text: 'Условие: тяжелее 5 кг', accent: true }),
        iso.callout({ to: store, text: 'Склад' }),
        iso.callout({ to: pickup, text: 'Отдел выдачи' })
      ]
    });
  });

  Course.scene.register('demo-shelf', (props, { iso }) => iso.drawing({
    title: 'Полка с посылками',
    items: [
      iso.box({ at: [0, 0, 0], size: [6, 2, 0.3], tone: 'floor' }),
      [0, 1, 2, 3, 4].map(i => iso.box({ at: [0.2 + i * 1.15, 0.5, 0.3], size: [0.9, 0.9, 0.4 + (i % 3) * 0.4], tone: i === 3 ? 'accent' : 'paper' })),
      ['Письмо без номера: спросите отправителя', 'Обычная коробка', 'Большая коробка едет отдельной машиной', 'Посылка с меткой «Срочно»', 'Коробка для архива'].map((text, i) => iso.callout({
        to: [0.65 + i * 1.15, 0.95, 0.7 + (i % 3) * 0.4], text, accent: i === 3
      })),
      iso.callout({ to: [5.9, 1.9, 0.3], text: 'SHELF-14', side: 'bottom' })
    ]
  }));

  Course.scene.register('demo-flock', (props, { iso }) => iso.drawing({
    title: 'Стадо в загоне',
    desc: 'Белая овца, овца с меткой, чёрная овца с номером 11 и волк под овечьей шкурой',
    items: [
      iso.box({ at: [0, 0, 0], size: [3.2, 3.2, 0], tone: 'floor' }),
      iso.sheep([0.7, 1.7, 0], { size: 1.5, facing: 'left' }),
      iso.sheep([1.7, 0.7, 0], { size: 1.5, mark: true, facing: 'left' }),
      iso.sheep([2.7, 1.6, 0], { size: 1.5, black: true, number: 11 }),
      iso.sheep([1.6, 2.7, 0], { size: 1.5, wolf: true, facing: 'left' }),
      iso.callout({ to: [1.7, 0.7, 1.1], text: 'С меткой', accent: true }),
      iso.callout({ to: [1.6, 2.7, 0.2], text: 'Кто это?' })
    ]
  }));

  Course.scene.register('demo-table', () => `<div class="table-box"><table class="table">
    <thead><tr><th>Посылка</th><th>Вес</th><th>Город</th></tr></thead>
    <tbody>
      <tr><td><code>BOX-01</code></td><td>7 кг</td><td>Вологда</td></tr>
      <tr><td><code>BOX-02</code></td><td>5 кг</td><td>Кострома</td></tr>
      <tr><td><code>BOX-03</code></td><td>12 кг</td><td>Тверь</td></tr>
    </tbody></table></div>`);

  const select = (rows, extra = {}) => ({ kind: 'select', ...extra, items: rows.map(([id, text, correct, why]) => ({ id, text, correct, why })) });
  const assign = (buckets, rows, extra = {}) => ({ kind: 'assign', buckets, ...extra, items: rows.map(([id, text, bucket, why]) => ({ id, text, bucket, why })) });

  Course.addChapter({
    id: 'demo',
    title: 'Образец: сортировка посылок',
    minutes: 15,
    steps: [
      {
        id: 'gate', tag: 'Начало', title: 'Посылка встаёт на весы',
        body: '<p>Каждая посылка проходит через одно <a data-term="demo-term">условие</a> (condition). Весы отвечают только «да» или «нет».</p><p>Посылка тяжелее 5 кг едет на склад.</p>',
        note: 'Ровно 5 кг тоже нужно куда-то отнести. Правило для границы выбирает человек.',
        scene: { type: 'demo-gate', props: { passes: true } },
        facts: { title: 'Сегодня', rows: [['Посылок', '48'], ['Тяжелее 5 кг', '11'], ['Без веса', '2, проверить вручную']] }
      },
      {
        id: 'light', tag: 'Другой путь', title: 'Лёгкая посылка сворачивает',
        body: 'Если ответ «нет», посылка едет в отдел выдачи. Программа записывает это правило в две строки.',
        scene: { type: 'demo-gate', props: { passes: false } },
        code: {
          title: 'Условие в программе', lang: 'python', highlight: [3],
          lines: ['# куда едет посылка', 'def route(parcel):', '    if parcel["weight"] > 5:', '        return "warehouse"', '    return "pickup"  # всё остальное едет в отдел выдачи'],
          explain: 'Третья строка спрашивает, больше ли вес пяти.'
        }
      },
      {
        id: 'shelf', tag: 'Подробности', title: 'Подписей может быть много',
        body: 'Когда подписи не помещаются рядом с рисунком, они становятся списком с номерами.',
        scene: { type: 'demo-shelf' }
      },
      {
        id: 'flock', tag: 'Пример', title: 'Стадо похоже на список',
        body: 'Овцы стоят вместе, но отличаются метками. Чтобы найти нужную, сначала договоритесь, что искать.',
        note: 'Одна из овец не овца.',
        scene: { type: 'demo-flock' }
      },
      {
        id: 'table', tag: 'Запись', title: 'Одна строка на посылку',
        body: 'Журнал хранит то же самое, что и таблица. Каждая посылка занимает одну строку.',
        scene: { type: 'demo-table' },
        code: {
          title: 'Строка журнала', lang: 'json',
          lines: ['{"@timestamp": "2026-03-02T09:14:00Z", "parcel": "BOX-01", "weight": 7, "city": "Вологда", "fragile": false}'],
          explain: 'Поле <code>weight</code> хранит вес в килограммах.'
        }
      },
      {
        id: 'change', tag: 'Правка', title: 'Что изменилось в правиле',
        body: 'Строку с минусом убрали, строку с плюсом добавили. Остальное осталось прежним.',
        scene: { type: 'demo-gate', props: { passes: true } },
        code: { title: 'Изменение', lang: 'diff', lines: [' def route(parcel):', '-    if parcel["weight"] > 5:', '+    if parcel["weight"] >= 5:', '         return "warehouse"'] }
      },
      {
        id: 'rule', tag: 'Правило', title: 'Проверьте на примерах',
        body: 'Возьмите три посылки: лёгкую, тяжёлую и ровно 5 кг. Запишите ожидаемый ответ до запуска.',
        scene: { type: 'demo-table' }
      },
      {
        id: 'task', tag: 'Проверьте себя', title: 'Разложите посылки',
        body: 'Весы сломались, и решать придётся вам.',
        task: {
          prompt: 'Отметьте или разложите посылки по правилу: на склад едут посылки <strong>тяжелее 5\u00a0кг</strong>.',
          hint: 'Сравните вес с границей из <a data-term="demo-term">условия</a>. Ровно 5\u00a0кг не тяжелее пяти.',
          variants: [
            { parts: [select([
              ['heavy', '<code>BOX-01</code>, 7 кг, Вологда', true, 'Семь больше пяти.'],
              ['edge', '<code>BOX-02</code>, 5 кг, Кострома', false, 'Пять не больше пяти: это граница <a data-term="demo-term">условия</a>.'],
              ['big', '<code>BOX-03</code>, 12 кг, Тверь, хрупкое, доставить до пятницы', true, 'Двенадцать больше пяти.'],
              ['small', '<code>BOX-04</code>, 1 кг, Псков', false, 'Один килограмм меньше пяти.'],
              ['almost', '<code>BOX-05</code>, 4,9 кг, Тула', false, 'Четыре и девять десятых меньше пяти.']
            ])] },
            { parts: [assign(['Склад', 'Отдел выдачи', 'Проверить вручную'], [
              ['a', '<code>BOX-11</code>, 9 кг', 'Склад', 'Девять больше пяти.'],
              ['b', '<code>BOX-12</code>, 5 кг', 'Отдел выдачи', 'Пять не больше пяти.'],
              ['c', '<code>BOX-13</code>, вес не указан', 'Проверить вручную', 'Без веса условие проверить нельзя.'],
              ['d', '<code>BOX-14</code>, 5,1 кг, Кострома', 'Склад', 'Пять и одна десятая больше пяти.'],
              ['e', '<code>BOX-15</code>, 2 кг', 'Отдел выдачи', 'Два меньше пяти.'],
              ['f', '<code>BOX-16</code>, вместо веса стоит прочерк', 'Проверить вручную', 'Прочерк не число.']
            ])] },
            { parts: [
              select([
                ['l1', '<code>if weight &gt; 5:</code>', true, 'Так записано правило.'],
                ['l2', '<code>if weight &gt;= 5:</code>', false, 'Здесь граница попадает на склад.'],
                ['l3', '<code>if weight &lt; 5:</code>', false, 'Это правило для лёгких посылок.'],
                ['l4', '<code>if weight == 5:</code>', false, 'Это правило только для границы.']
              ], { title: 'Какая строка верна', keepOrder: true }),
              assign(['да', 'нет'], [
                ['x', '6 кг едет на склад', 'да', 'Шесть больше пяти.'],
                ['y', '5 кг едет на склад', 'нет', 'Пять не больше пяти.'],
                ['z', '12 кг едет на склад', 'да', 'Двенадцать больше пяти.'],
                ['u', '1 кг едет на склад', 'нет', 'Один меньше пяти.'],
                ['v', '5,1 кг едет на склад', 'да', 'Пять и одна десятая больше пяти.'],
                ['w', '4,9 кг едет на склад', 'нет', 'Четыре и девять десятых меньше пяти.']
              ], { title: 'Верно ли это' })
            ] }
          ]
        }
      },
      {
        id: 'takeaway', tag: 'Итог', title: 'Что запомнить', takeaway: true,
        body: 'Правило работает, когда граница названа вслух. В следующей главе то же правило прочитает программа.'
      }
    ],
    takeaway: {
      thought: 'Сначала договоритесь о границе, потом сортируйте.',
      action: 'Для каждого правила запишите три примера: «да», «нет» и ровно на границе.',
      links: ['demo-ru', 'demo-en']
    }
  });
})(globalThis.Course);
