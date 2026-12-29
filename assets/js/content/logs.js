// Words about the invented logs: the clock of the office, the codes of events, and what the task «search» says.
// The records themselves are in the chapter. Times are handled by core/search.js.
(function (Course) {
  'use strict';

  Course.logs = {
    utcOffset: 3, // the office is three hours ahead of UTC

    // text: beside the code in a record and in a list; short: in the list instead, where a phone has no room; fact: a sentence about a record that should not be there
    events: {
      4624: { text: 'успешный вход', fact: 'Код 4624 — это успешный вход.' },
      4625: { text: 'неудачный вход', fact: 'Код 4625 — это неудачный вход.' },
      1033: { text: 'установка закончилась', short: 'установка', fact: 'Код 1033: установщик закончил установку.' },
      1102: { text: 'журнал очищен', fact: 'Код 1102: журнал безопасности очищен.' }
    },

    fields: { 'host.name': 'Компьютер', 'event.code': 'Событие', 'user.name': 'Учётная запись', 'package.name': 'Программа' },

    // text: in a list; short: on a button (\u2060 keeps the hours in one line); empty: after «Ничего не найдено». A period with a name has its times, in UTC
    periods: {
      '15m': { text: 'Последние 15\u00a0минут', short: '15\u00a0минут', empty: 'за последние 15\u00a0минут' },
      '24h': { text: 'Последние 24\u00a0часа', short: '24\u00a0часа', empty: 'за последние 24\u00a0часа' },
      '7d': { text: 'Последние 7\u00a0дней', short: '7\u00a0дней', empty: 'за последние 7\u00a0дней' },
      night: { from: '2026-03-02T23:00:00Z', to: '2026-03-03T01:00:00Z', text: 'Ночь, 3\u00a0марта, 02:00–04:00', short: 'Ночь, 02:00\u2060–\u206004:00', empty: 'за эту ночь' }
    },

    // What the task says about a wrong answer. None of these names the right period, the right code or the number of records.
    task: {
      screen: 'Поиск в Kibana',
      summary: {
        nothing: 'Ничего не найдено.',
        extra: 'Среди найденных есть лишние записи.',
        missed: 'Нашлись не все нужные записи.'
      },
      nothing: 'Под эти условия не подошла ни одна запись. Проверьте период, потом убирайте условия по одному.',
      twice: 'Одно поле не может быть равно двум значениям сразу.',
      missed: 'Лишних записей нет, но нашлись не все нужные. Одно из условий отсекает часть нужных.',
      host: host => `Эта запись с ${host}. В задании названа другая машина.`,
      event: fact => `${fact} Сверьте с тем, что нужно найти.`,
      field: name => `Поле ${name} в этой записи не то, что нужно.`,
      time: (office, utc) => `В офисе было ${office.date}, ${office.clock}. По UTC это ${utc.date}, ${utc.clock}.`
    }
  };
})(globalThis.Course = globalThis.Course || {});
