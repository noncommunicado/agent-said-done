// Checks answers and counts attempts. No DOM and no texts for the reader.
// An answer to a task is a list with one answer per part.
(function (Course) {
  'use strict';

  const HINT_AFTER = 2;
  const SOLUTION_AFTER = 3;

  const kinds = new Map();

  // check(part, answer) returns { ok, wrong: [{ id, why }], …anything the kind needs }.
  // progress is one such thing: a whole number, how far the answer has got. The first answer that gets further than all
  // the previous ones in this variant is not an error.
  // needsHints: false says that only something is left to do and a list of hints would not help.
  // judged: false says that the answer is not complete or cannot be read: it earns nothing, but it is not an error either.
  // clean(value, part) turns any JSON value, also a damaged one, into a valid answer.
  function register(kind, check, { clean = value => value } = {}) {
    kinds.set(kind, { check, clean });
  }

  function kindOf(part) {
    const kind = kinds.get(part.kind);
    if (!kind) throw new Error(`unknown kind of task: ${part.kind}`);
    return kind;
  }

  function clean(part, value) {
    return kindOf(part).clean(value, part);
  }

  function check(part, answer) {
    return kindOf(part).check(part, clean(part, answer));
  }

  const reason = ({ id, why }) => ({ id, why });

  // The answer is a list of marked ids. A missed item is only counted: naming it would give the answer away.
  register('select', (part, answer) => {
    const wrong = part.items.filter(item => answer.includes(item.id) && !item.correct).map(reason);
    const missed = part.items.filter(item => !answer.includes(item.id) && item.correct).length;
    return { ok: !wrong.length && !missed, wrong, missed };
  }, {
    clean: (value, part) => (Array.isArray(value) ? part.items.map(item => item.id).filter(id => value.includes(id)) : [])
  });

  // The answer is { itemId: bucket }.
  register('assign', (part, answer) => {
    const wrong = part.items.filter(item => Object.hasOwn(answer, item.id) && answer[item.id] !== item.bucket).map(reason);
    const missed = part.items.filter(item => !Object.hasOwn(answer, item.id)).length;
    return { ok: !wrong.length && !missed, wrong, missed };
  }, {
    clean(value, part) {
      if (typeof value !== 'object' || value === null) return {};
      const known = part.items.filter(({ id }) => Object.hasOwn(value, id) && part.buckets.includes(value[id]));
      return Object.fromEntries(known.map(({ id }) => [id, value[id]]));
    }
  });

  // The same text for equal answers, whatever the order of keys.
  function print(value) {
    return JSON.stringify(value, (key, item) => (typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item));
  }

  const isSame = (one, other) => print(one) === print(other);

  function helpFor(attempts) {
    if (attempts >= SOLUTION_AFTER) return 'solution';
    return attempts >= HINT_AFTER ? 'hint' : 'none';
  }

  // The one wrong item the reader is told about. Naming all of them would lead to the answer without thinking.
  function firstWrong(results) {
    for (const [part, { wrong }] of results.entries()) if (wrong.length) return { part, ...wrong[0] };
    return null;
  }

  // After three errors the variant takes no more answers: the solution and a similar variant follow.
  // The only variant of the final chapter stays open.
  function isClosed(attempts, variantCount) {
    return variantCount > 1 && helpFor(attempts) === 'solution';
  }

  function submit(chapterState, variant, answers) {
    const cleaned = variant.parts.map((part, index) => clean(part, Array.isArray(answers) ? answers[index] : undefined));
    const results = variant.parts.map((part, index) => check(part, cleaned[index]));
    const ok = results.every(result => result.ok);
    const before = chapterState.attempts || 0;
    const isError = results.some(result => !result.ok && result.judged !== false);
    const progress = results.reduce((sum, result) => sum + (result.progress || 0), 0);
    const isStep = progress > (Number.isInteger(chapterState.best) ? chapterState.best : 0);
    // Pressing the button again without a change is not a new error.
    const attempts = !isError || isStep || isSame(chapterState.lastAnswer, cleaned) ? before : before + 1;
    return {
      state: { ...chapterState, done: chapterState.done === true || ok, attempts, lastAnswer: cleaned, draft: cleaned, ...(isStep ? { best: progress } : {}) },
      ok,
      wrong: results.flatMap((result, part) => result.wrong.map(item => ({ part, ...item }))),
      results,
      help: ok ? 'none' : helpFor(attempts)
    };
  }

  // The reader has seen the solution: the next variant starts from zero attempts.
  function afterSolution(chapterState, variantCount) {
    const { lastAnswer, draft, best, hints, ...rest } = chapterState;
    return { ...rest, attempts: 0, variant: ((chapterState.variant || 0) + 1) % variantCount };
  }

  // The same seed always gives the same order, so a list does not jump when the page is drawn again.
  function shuffle(list, seed) {
    let hash = 2166136261;
    for (const char of seed) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    const random = () => {
      hash = (hash + 0x6d2b79f5) | 0;
      let mixed = Math.imul(hash ^ (hash >>> 15), 1 | hash);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
    const result = [...list];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const other = Math.floor(random() * (i + 1));
      [result[i], result[other]] = [result[other], result[i]];
    }
    return result;
  }

  Course.grading = { register, kinds: () => [...kinds.keys()], clean, check, isSame, helpFor, firstWrong, isClosed, submit, afterSolution, shuffle };
})(globalThis.Course = globalThis.Course || {});
