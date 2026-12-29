// The invented logs of the chapter about ELK: the night on SRV-02 and both variants of the task, as in the method.
// Loaded by tests in Node and, before search-chapter.js, in the browser. The site never loads it.
(function (Course) {
  'use strict';

  const OFFICE = 3; // hours ahead of UTC; written here once more, so that a wrong offset of the course is noticed

  // '03.03 02:31' by the clock of the office -> '2026-03-02T23:31:00Z'
  function utc(text) {
    const [day, month, hour, minute] = text.split(/[. :]/).map(Number);
    return new Date(Date.UTC(2026, month - 1, day, hour - OFFICE, minute)).toISOString().replace('.000Z', 'Z');
  }

  const record = ([id, time, host, code, user, program, address]) => {
    const [, name, version] = program ? program.match(/^(.*) ([\d.]+)$/) : [];
    return {
      id, '@timestamp': utc(time), 'host.name': host, 'event.code': code,
      ...(user ? { 'user.name': user } : {}), ...(name ? { 'package.name': name, 'package.version': version } : {}), ...(address ? { 'source.ip': address } : {})
    };
  };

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

  const FIRST = [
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
  ].map(record);

  const SECOND = [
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
  ].map(record);

  const CODES = ['4624', '4625', '1033', '1102'];
  const PROGRAMS = ['Zip', 'NetPult', 'netpult'];
  const hour = (id, from, to) => ({ id, from: utc(from), to: utc(to) });

  const PARTS = [
    {
      kind: 'search', records: FIRST, now: utc('05.03 10:00'),
      goal: 'Неудачные входы на сервер <span class="keep">SRV-05</span>. Время: 4\u00a0марта, с\u00a022:00 до\u00a023:00 по\u00a0UTC.',
      periods: ['15m', hour('as-is', '04.03 22:00', '04.03 23:00'), hour('office', '05.03 01:00', '05.03 02:00'), '24h'],
      values: { 'host.name': ['SRV-05', 'SRV-06', 'PC-066'], 'event.code': CODES, 'user.name': ['admin', 'farm-admin', 'svc-backup'], 'package.name': PROGRAMS },
      right: {
        period: 'office', conditions: [{ field: 'host.name', value: 'SRV-05' }, { field: 'event.code', value: '4625' }],
        reasons: {
          period: '22:00 по\u00a0UTC плюс три часа — 01:00 следующего дня. Значит, 5\u00a0марта, 01:00–02:00.',
          'host.name': 'В\u00a0тот же час входили и на\u00a0другие машины. Их убирает условие <code>host.name</code>.',
          'event.code': 'На\u00a0сервере были ещё и успешный вход, и установка программы. Их убирает условие <code>event.code</code>.'
        }
      }
    },
    {
      kind: 'search', records: SECOND, now: utc('10.03 10:00'),
      goal: 'Успешные входы на сервер <span class="keep">SRV-08</span>. Время: 9\u00a0марта, с\u00a021:00 до\u00a022:00 по\u00a0UTC.',
      periods: ['15m', hour('as-is', '09.03 21:00', '09.03 22:00'), hour('office', '10.03 00:00', '10.03 01:00'), '24h'],
      values: { 'host.name': ['SRV-08', 'SRV-07', 'PC-075'], 'event.code': CODES, 'user.name': ['farm-admin', 'svc-report', 'svc-backup'], 'package.name': PROGRAMS },
      right: {
        period: 'office', conditions: [{ field: 'host.name', value: 'SRV-08' }, { field: 'event.code', value: '4624' }],
        reasons: {
          period: '21:00 по\u00a0UTC плюс три часа — полночь. Значит, 10\u00a0марта, 00:00–01:00.',
          'host.name': 'В\u00a0тот же час входили и на\u00a0другие машины. Их убирает условие <code>host.name</code>.',
          'event.code': 'На\u00a0сервере были ещё неудачные входы и установка программы. Их убирает условие <code>event.code</code>.'
        }
      }
    }
  ];

  const screen = { title: 'Поиск в Kibana', badge: 'Вымышленный пример', records: NIGHT, now: utc('03.03 10:00') };

  const SCENES = {
    time: { ...screen, periods: ['15m', 'night', '24h', '7d'], period: '15m', scope: { text: 'Сервер: SRV-02', field: 'host.name', value: 'SRV-02' }, show: 'chart' },
    narrow: {
      ...screen, period: 'night', show: 'rows', switches: [
        { id: 'host', field: 'host.name', value: 'SRV-02', text: 'Только сервер SRV-02' },
        { id: 'backup', field: 'user.name', value: 'svc-backup', not: true, text: 'Без svc-backup' },
        { id: 'login', field: 'event.code', value: '4624', text: 'Только успешные входы' }
      ]
    },
    empty: {
      ...screen, period: '7d', show: 'check',
      queries: [
        { id: 'agent', text: 'Запрос агента', conditions: [{ field: 'package.name', value: 'netpult' }] },
        { id: 'fixed', text: 'Исправленный', conditions: [{ field: 'package.name', value: 'NetPult' }] }
      ],
      known: { text: 'Проверить на PC-074', back: 'Искать на всех компьютерах', field: 'host.name', value: 'PC-074' },
      says: {
        agent: [
          'Ничего не найдено. NetPult не ставили или ошибка в запросе? Пока неизвестно.',
          'Ничего не найдено, хотя NetPult на PC-074 есть. Ошибка в запросе.'
        ],
        fixed: [
          'Запрос нашёл установки. Теперь проверьте его на PC-074.',
          'Найдена та самая запись, значит, запрос работает. Но нашёл ли он всё, это ещё не доказывает: в другой записи название может быть написано иначе.'
        ]
      },
      reply: 'Агенту напишите: «Запрос не\u00a0находит установку, о\u00a0которой я точно знаю. Название пишется NetPult».'
    }
  };

  Course.searchData = { utc, NIGHT, now: screen.now, PARTS, SCENES };
})(globalThis.Course = globalThis.Course || {});
