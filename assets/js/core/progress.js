// Read-only questions about a saved state.
(function (Course) {
  'use strict';

  function status(state, id) {
    const chapter = state.chapters[id];
    if (!chapter) return 'new';
    return chapter.done ? 'done' : 'started';
  }

  function summary(state, ids) {
    const done = ids.filter(id => status(state, id) === 'done').length;
    const total = ids.length;
    return { done, total, percent: total ? Math.round(done / total * 100) : 0 };
  }

  // The chapter to continue with: where the reader stopped, if it is still unfinished,
  // otherwise the first unfinished one. Null when everything is done.
  function next(state, ids) {
    const unfinished = ids.filter(id => status(state, id) !== 'done');
    const last = state.last && state.last.chapter;
    if (unfinished.includes(last)) return last;
    return unfinished.length ? unfinished[0] : null;
  }

  Course.progress = { status, summary, next };
})(globalThis.Course = globalThis.Course || {});
