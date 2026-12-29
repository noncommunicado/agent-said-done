// The task «catch»: the reader invents records, writes down the expected answers, and the set has to give away
// every faulty script. part: { kind: 'catch', mutants: [names of faulty scripts from core/sim.js] }
// The answer is a list of records { name, version, status, expected }; '' is a field that is not filled in yet.
(function (Course) {
  'use strict';

  const { esc, icon, recordHtml } = Course.ui;
  const { START_HERE, reviewRow } = Course.tasks;

  const MAX = 8;
  const MAX_IDLE = 4; // records that catch nothing in a set that still counts as a step forward
  const NAMES = ['NetPult', 'Zip'];
  const VERSIONS = ['4.9', '4.10', '5.1', '5.1.3', '5.2', '5.2.1', '5.3', '5.10', '5.12', '6.0', null];
  const STATUSES = { 0: 'успешно', 1603: 'ошибка' };
  const EXPECTED = { report: 'сообщить', silent: 'молчать', manual: 'проверить вручную' };

  // What every script does wrong. Neither text is shown before the script is caught or the solution is open.
  // blind: the kind of case the set does not cover; example: a record that catches the script.
  const SCRIPTS = {
    'text-compare': {
      fault: 'Сравнивает версии как текст.',
      blind: 'Не проверено, сравнивает ли он версии как числа.',
      example: ['5.10', 0], why: 'Он сравнивает версии как текст и считает, что 5.10 ниже 5.2.'
    },
    'ignore-status': {
      fault: 'Не смотрит на результат установки.',
      blind: 'Не проверено, смотрит ли он на результат установки.',
      example: ['4.9', 1603], why: 'Он не смотрит на результат установки. Версия старая, поэтому молчать здесь есть только одна причина: сбой.'
    },
    'include-boundary': {
      fault: 'Считает уязвимой и саму версию 5.2.',
      blind: 'Не проверено, что он отвечает на самой границе.',
      example: ['5.2', 0], why: 'Он считает уязвимой и саму версию 5.2.'
    },
    'drop-unknown': {
      fault: 'Молчит, когда версии нет.',
      blind: 'Не проверено, что он делает, если в записи не хватает данных.',
      example: [null, 0], why: 'Он молчит, когда версии нет, и такой компьютер никто не проверит.'
    }
  };

  const REASONS = {
    '4.9': 'Версия 4.9 ниже 5.2: четыре меньше пяти.',
    '4.10': 'Версия 4.10 ниже 5.2: первая часть решает, четыре меньше пяти.',
    '5.1': 'Версия 5.1 ниже 5.2: первые части равны, дальше один меньше двух.',
    '5.1.3': 'Версия 5.1.3 ниже 5.2: первые части равны, дальше один меньше двух.',
    '5.2': 'Версия ровно 5.2 не ниже 5.2. Уязвимость есть только в версиях до неё.',
    '5.2.1': 'Версия 5.2.1 новее 5.2: первые две части равны, но есть ещё третья.',
    '5.3': 'Версия 5.3 новее 5.2: первые части равны, дальше три больше двух.',
    '5.10': 'Версия 5.10 новее 5.2: десять больше двух.',
    '5.12': 'Версия 5.12 новее 5.2: двенадцать больше двух.',
    '6.0': 'Версия 6.0 новее 5.2: шесть больше пяти.'
  };

  const scriptName = index => `Скрипт\u00a0${'АБВГ'[index]}`;
  // A record is named by what is in it: its number changes when another one is removed.
  const recordName = ({ name, version, status }) => `${name}${version === null ? ' без версии' : `\u00a0${version}`}, ${STATUSES[status]}`;

  // ---------- Checking ----------

  function decide(script, record) {
    const { report, manual } = Course.sim.run(script, [{ ...record, host: 'PC' }]);
    return report.length ? 'report' : manual.length ? 'manual' : 'silent';
  }

  const answersWrongly = (script, record) => decide(script, record) !== decide('correct', record);
  const isFilled = record => Object.values(record).every(value => value !== '');

  function whyExpected({ name, version, status }) {
    if (name !== NAMES[0]) return 'Это другая программа, а правило говорит только о NetPult.';
    if (!Course.sim.isInstalled(status)) return 'Установка закончилась ошибкой, программы на компьютере нет.';
    if (version === null) return 'Это успешная установка NetPult, но версии в записи нет. Сравнить её с 5.2 нельзя.';
    return REASONS[version];
  }

  // A record that would catch the script if it had no second reason to be passed over.
  const FIXES = [{ name: NAMES[0] }, { status: 0 }, { version: '4.9' }, { name: NAMES[0], status: 0 }, { name: NAMES[0], version: '4.9' }];
  const isNearMiss = (script, record) => FIXES.some(fix => answersWrongly(script, { ...record, ...fix }));

  function whyMissed(script, records) {
    const near = records.find(record => isNearMiss(script, record));
    return `Он верно ответил на все ваши записи. ${near
      ? `Похожая запись есть: «${recordName(near)}». Но в ней две особенности сразу, и одна скрывает другую. Оставьте одну.`
      : SCRIPTS[script].blind}`;
  }

  function check({ mutants }, answer) {
    const records = answer.filter(isFilled);
    const expectations = answer.flatMap((record, index) => (isFilled(record) && record.expected !== decide('correct', record)
      ? [{ id: `record-${index}`, why: whyExpected(record) }] : []));
    const missed = mutants.flatMap((script, index) => (records.some(record => answersWrongly(script, record))
      ? [] : [{ id: `script-${index}`, why: whyMissed(script, records) }]));
    // A step forward is not an error, see submit in core/grading.js. Eight records taken at random are not such a step.
    const idle = records.filter(record => !mutants.some(script => answersWrongly(script, record))).length;
    return {
      ok: records.length > 0 && records.length === answer.length && !expectations.length && !missed.length,
      wrong: [...expectations, ...missed], // an expectation comes first: with a wrong one the scripts cannot be judged
      expectations: expectations.length,
      progress: expectations.length || idle > MAX_IDLE ? 0 : mutants.length - missed.length,
      missed: missed.length
    };
  }

  function clean(value) {
    if (!Array.isArray(value)) return [];
    const known = (list, item) => (list.includes(item) ? item : '');
    return value.filter(item => typeof item === 'object' && item !== null && !Array.isArray(item)).slice(0, MAX).map(({ name, version, status, expected }) => ({
      name: known(NAMES, name),
      version: known(VERSIONS, version),
      status: known(Object.keys(STATUSES).map(Number), status),
      expected: known(Object.keys(EXPECTED), expected)
    }));
  }

  Course.grading.register('catch', check, { clean });

  // ---------- The builder ----------

  const NEW = { name: NAMES[0], version: '', status: 0, expected: '' };
  const NO_VERSION = 'none'; // the value of the option «нет версии»

  const CHOICES = [
    { key: 'name', label: 'Программа', options: NAMES.map(name => [name, name]) },
    { key: 'version', label: 'Версия', options: VERSIONS.map(version => (version === null ? [NO_VERSION, 'нет версии'] : [version, version])) },
    { key: 'status', label: 'Установка', options: Object.entries(STATUSES) },
    { key: 'expected', label: 'Ожидание', options: Object.entries(EXPECTED) }
  ];
  const ASK = { name: 'выберите программу', version: 'выберите версию', status: 'выберите результат установки', expected: 'запишите ожидание' };

  const valueOf = (key, record) => (record[key] === null ? NO_VERSION : String(record[key]));

  function recordRow(record, index, { name, named, canRemove }) {
    const id = `${name}-record-${index}`;
    const isNamed = named === `record-${index}`;
    return `<li class="catch__record${isNamed ? ' is-wrong' : ''}" data-item data-record${isNamed ? ' data-named' : ''}>
      <div class="catch__row" role="group" aria-labelledby="${id}">
        <p class="catch__number tag" id="${id}"><span>Запись</span> ${index + 1}</p>
        ${CHOICES.map(({ key, label, options }) => `<label class="catch__choice"><span class="catch__label tag">${label}</span>
          <select class="field" data-field="${key}" data-key="${key}-${index}">
            <option value=""${record[key] === '' ? ' selected' : ''}>выберите</option>
            ${options.map(([value, text]) => `<option value="${value}"${valueOf(key, record) === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}
          </select></label>`).join('')}
        <button class="button button--icon catch__remove" type="button" data-remove="${index}" data-key="remove-${index}" aria-label="Убрать запись ${index + 1}"${canRemove ? '' : ' disabled'}>${icon('close')}</button>
      </div>${isNamed ? START_HERE : ''}</li>`;
  }

  // How a caught script gave itself away: the first record on which its answer is not the expected one.
  function evidence(script, records) {
    const record = records.find(item => answersWrongly(script, item));
    return `${recordName(record)}: ожидание «${EXPECTED[record.expected]}», факт «${EXPECTED[decide(script, record)]}».`;
  }

  // The scripts are run only on a set whose expectations are right.
  function scriptCards(part, records, { isChecked, named = null }) {
    const { expectations, wrong } = check(part, records);
    return part.mutants.map((script, index) => {
      const id = `script-${index}`;
      const isRun = isChecked && !expectations;
      const isCaught = isRun && !wrong.some(item => item.id === id);
      const state = !isRun ? 'ещё не проверен' : isCaught ? `${icon('check')}<span>пойман</span>` : `${icon('cross')}<span>не пойман</span>`;
      const look = !isRun ? '' : isCaught ? ' catch__state--ok' : ' catch__state--bad';
      return `<li class="catch__script${named === id ? ' is-wrong' : ''}" data-item>
        <p class="catch__name">${scriptName(index)}</p>
        <p class="catch__state${look}">${state}</p>
        ${isCaught ? `<p class="catch__evidence">${evidence(script, records)}</p>` : ''}
        ${named === id ? START_HERE : ''}</li>`;
    }).join('');
  }

  function read(el) {
    return [...el.querySelectorAll('[data-record]')].map(row => {
      const value = key => row.querySelector(`[data-field="${key}"]`).value;
      return {
        name: value('name'),
        version: value('version') === NO_VERSION ? null : value('version'),
        status: value('status') === '' ? '' : Number(value('status')),
        expected: value('expected')
      };
    });
  }

  function bind(el, part, change) {
    const place = el.parentElement; // stays when the part is drawn again
    const scripts = el.querySelector('[data-scripts]');
    // A closed variant points at nothing but still shows what the last set has caught.
    if (el.closest('fieldset').disabled) scripts.innerHTML = scriptCards(part, read(el), { isChecked: true });

    // In a list Enter sends the form in some browsers: too easy to spend an attempt on a half-ready set.
    el.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('select')) event.preventDefault();
    });
    // The states belong to the set that was checked, not to the changed one.
    el.addEventListener('input', () => { scripts.innerHTML = scriptCards(part, [], { isChecked: false }); });
    el.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const records = read(el);
      const rows = [...el.querySelectorAll('[data-record]')];
      const marked = rows.findIndex(row => row.matches('.is-wrong'));
      const index = button.dataset.remove === undefined ? -1 : Number(button.dataset.remove);
      // «Начните с этого» is about one record as it was sent. It goes when that record is removed, or was changed before this click.
      const named = rows.findIndex(row => 'named' in row.dataset);
      if (named >= 0 && (named === index || named !== marked)) place.closest('.task').querySelector('.result__named')?.remove();
      if (index < 0) {
        change([...records, NEW], marked < 0 ? null : `record-${marked}`);
        place.querySelector(`[data-key="version-${records.length}"]`).focus();
        return;
      }
      change(records.filter((record, i) => i !== index), marked < 0 || marked === index ? null : `record-${marked - (index < marked ? 1 : 0)}`);
      // The same button may be disabled now: one record always stays.
      place.querySelector(`[data-key="version-${Math.min(index, records.length - 2)}"]`).focus();
    });
  }

  // ---------- The solution ----------

  const ORDINARY = [
    [{ name: NAMES[0], version: '5.1', status: 0 }, 'Обычный случай. Показывает, что скрипт вообще находит уязвимую версию.'],
    [{ name: NAMES[1], version: '5.1', status: 0 }, 'Другая программа с той же версией. Показывает, что скрипт смотрит на название.']
  ];

  // Solved: what the reader's own set has caught. Otherwise: a good set, with the reason for every record.
  function review(part, answer) {
    if (check(part, answer).ok) {
      return part.mutants.map((script, index) => reviewRow(`<strong>${scriptName(index)}</strong>`, 'Пойман', `${SCRIPTS[script].fault} ${evidence(script, answer)}`)).join('');
    }
    const catching = part.mutants.map((script, index) => {
      const { example: [version, status], why } = SCRIPTS[script];
      return [{ name: NAMES[0], version, status }, `Ловит скрипт\u00a0${'АБВГ'[index]}. ${why}`];
    });
    return [...ORDINARY, ...catching].map(([record, why], index) => reviewRow(
      recordHtml({ ...record, host: `PC-10${index + 1}` }), `Ожидание: ${EXPECTED[decide('correct', record)]}`, why
    )).join('');
  }

  Course.tasks.register('catch', {
    fields(part, answer, { name, named }) {
      const records = answer.length ? answer : [NEW];
      return `<div class="catch">
        <ul class="catch__scripts" aria-label="Неисправные скрипты" data-scripts>${scriptCards(part, records, { isChecked: named !== null, named })}</ul>
        <ol class="catch__records" aria-label="Ваши записи">${records.map((record, index) => recordRow(record, index, { name, named, canRemove: records.length > 1 })).join('')}</ol>
        <div class="catch__foot"><button class="button" type="button" data-key="add"${records.length < MAX ? '' : ' disabled'}>Добавить запись</button>
          <p class="muted">Записей:\u00a0${records.length} из\u00a0${MAX}</p></div>
      </div>`;
    },
    read,
    pending(part, answer) {
      const index = answer.findIndex(record => !isFilled(record));
      return index < 0 ? '' : `Запись\u00a0${index + 1}: ${ASK[CHOICES.find(({ key }) => answer[index][key] === '').key]}`;
    },
    summary: ({ expectations, missed }, { mutants }) => (expectations
      ? `Неверных ожиданий:\u00a0${expectations}. Скрипты проверим, когда все ожидания будут верны.`
      : `Ожидания верны. Поймано скриптов:\u00a0${mutants.length - missed} из\u00a0${mutants.length}.`),
    review,
    label(part, id, answer) {
      const [what, index] = id.split('-');
      return what === 'script' ? scriptName(Number(index)) : recordName(answer[index]);
    },
    bind
  });

  Course.catchTask = { NAMES, VERSIONS };
})(globalThis.Course = globalThis.Course || {});
