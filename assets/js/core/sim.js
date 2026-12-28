// Imitates find_software.py: the correct one, the original one and the ones with a known fault.
// A record is { host, name, version, status }; version may be null.
// status is 0 after a successful installation; the text '0' means the same, as in the practice project.
(function (Course) {
  'use strict';

  const PROGRAM = 'NetPult';
  const SAFE = '5.2';

  // '5.1.3' -> [5, 1, 3]; null when the text is not a version.
  function parse(version) {
    const text = String(version ?? '').trim();
    return /^\d+(\.\d+)*$/.test(text) ? text.split('.').map(Number) : null;
  }

  // Less than zero when the first version is older. A missing part counts as zero: 5.2 and 5.2.0 are the same.
  function compare(one, other) {
    const length = Math.max(one.length, other.length);
    for (let i = 0; i < length; i += 1) {
      const difference = (one[i] || 0) - (other[i] || 0);
      if (difference) return difference;
    }
    return 0;
  }

  const byNumbers = version => {
    const parts = parse(version);
    return parts && compare(parts, parse(SAFE)) < 0;
  };
  const byNumbersWithBorder = version => {
    const parts = parse(version);
    return parts && compare(parts, parse(SAFE)) <= 0;
  };
  const byText = version => (version ? String(version) < SAFE : null);

  // isOld answers true, false or null («cannot tell»); unknown is where the last ones go.
  const CORRECT = { checksStatus: true, isOld: byNumbers, unknown: 'manual' };
  const SCRIPTS = {
    original: { checksStatus: false, isOld: () => true, unknown: 'silent' },
    correct: CORRECT,
    'text-compare': { ...CORRECT, isOld: byText },
    'ignore-status': { ...CORRECT, checksStatus: false },
    'include-boundary': { ...CORRECT, isOld: byNumbersWithBorder },
    'drop-unknown': { ...CORRECT, unknown: 'silent' },
    'agent-first': { checksStatus: false, isOld: byText, unknown: 'silent' }
  };

  const isInstalled = status => String(status) === '0';

  function decide(script, { name, version, status }) {
    if (name !== PROGRAM) return 'silent';
    if (script.checksStatus && !isInstalled(status)) return 'silent';
    const isOld = script.isOld(version);
    if (isOld === null) return script.unknown;
    return isOld ? 'report' : 'silent';
  }

  // Returns the two sections of the output: names of computers in the order of the records, without repeats.
  function run(variant, records) {
    if (!Object.hasOwn(SCRIPTS, variant)) throw new Error(`unknown script: ${variant}`);
    const hosts = section => [...new Set(records.filter(record => decide(SCRIPTS[variant], record) === section).map(({ host }) => host))];
    const report = hosts('report');
    return { report, manual: hosts('manual').filter(host => !report.includes(host)) };
  }

  Course.sim = { run, isInstalled };
})(globalThis.Course = globalThis.Course || {});
