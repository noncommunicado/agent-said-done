// Progress storage: one JSON document in localStorage, with a memory fallback.
(function (Course) {
  'use strict';

  const KEY = 'agent-said-done:v1';
  const BROKEN_KEY = 'agent-said-done:broken';
  const PROBE_KEY = 'agent-said-done:probe';
  const AGENTS = ['codex', 'claude'];
  const THEMES = ['dark', 'light'];
  const MAX_NOTE = 5000; // characters
  const SYSTEMS = ['windows', 'macos'];

  function defaults() {
    return { version: 1, agent: 'codex', theme: 'dark', os: 'windows', prepared: [], last: null, chapters: {} };
  }

  function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  function isCount(value) {
    return Number.isInteger(value) && value >= 0;
  }

  function copy(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function isChapter(entry) {
    return isObject(entry)
      && (entry.done === undefined || typeof entry.done === 'boolean')
      && ['step', 'attempts', 'variant', 'best'].every(key => entry[key] === undefined || isCount(entry[key]));
  }

  // Notes are the reader's own texts: { chapterId: { text, checks: [ids of ticked items] } }. The field is optional,
  // and nothing depends on it, so a damaged note is dropped instead of rejecting the whole progress.
  function cleanNotes(value) {
    if (!isObject(value)) return null;
    const notes = Object.entries(value)
      .filter(([, note]) => isObject(note) && typeof note.text === 'string')
      .map(([id, { text, checks }]) => [id, {
        text: text.slice(0, MAX_NOTE),
        checks: Array.isArray(checks) ? checks.filter(item => typeof item === 'string') : []
      }]);
    return notes.length ? Object.fromEntries(notes) : null;
  }

  // Returns the state stored in `text`, or null when the progress in it is invalid.
  // Missing fields take their default values. Junk in the settings and in prepared (the page «Подготовка») is only
  // replaced: it is not worth the progress.
  function parse(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      return null;
    }
    if (!isObject(data) || data.version !== 1 || !isObject(data.chapters)) return null;
    if (!Object.values(data.chapters).every(isChapter)) return null;

    const state = Object.assign(defaults(), data);
    const last = state.last;
    const lastIsValid = last === null
      || (isObject(last) && typeof last.chapter === 'string' && isCount(last.step));
    if (!lastIsValid) return null;
    if (!isCount(state.began)) delete state.began;
    if (state.tour !== true) delete state.tour;
    delete state.notes;
    const notes = cleanNotes(data.notes);
    if (notes) state.notes = notes;
    for (const [key, values] of [['agent', AGENTS], ['theme', THEMES], ['os', SYSTEMS]]) {
      if (!values.includes(state[key])) state[key] = defaults()[key];
    }
    state.prepared = Array.isArray(state.prepared) ? [...new Set(state.prepared.filter(id => typeof id === 'string'))] : [];
    return state;
  }

  // Every tab has its own copy of localStorage, and news from another tab comes late. So a tab can write an old state over
  // a newer one. This puts together what was read and what this tab knows. Returns { state, isPoorer }: isPoorer means that
  // the storage has lost something and has to be written again.
  // `began` is the time of the last reset or import, 0 before the first one: the later beginning wins as a whole.
  function join(saved, known) {
    const [there, here] = [saved.began || 0, known.began || 0];
    if (there !== here) return there > here ? { state: saved, isPoorer: false } : { state: known, isPoorer: true };
    let isPoorer = false;
    for (const [id, chapter] of Object.entries(known.chapters)) {
      const other = saved.chapters[id];
      if (other && (other.done || !chapter.done)) continue;
      saved.chapters[id] = other ? { ...other, done: true } : chapter;
      isPoorer = true;
    }
    for (const [id, note] of Object.entries(known.notes || {})) {
      if (saved.notes && saved.notes[id]) continue;
      saved.notes = { ...saved.notes, [id]: note };
      isPoorer = true;
    }
    return { state: saved, isPoorer };
  }

  Course.createStore = function createStore(storage) {
    let persistent = true;
    let state = defaults();
    let isDamaged = false;

    // Once a write fails, memory is newer than the storage, so it is not read again.
    function write(key, value) {
      if (!persistent) return;
      try {
        storage.setItem(key, value);
      } catch (error) {
        persistent = false;
      }
    }

    function save() {
      write(KEY, JSON.stringify(state));
    }

    // Returns true when the storage knows less than this tab.
    function read() {
      let text;
      try {
        text = storage.getItem(KEY);
      } catch (error) {
        persistent = false;
        return false;
      }
      if (text === null) {
        state = defaults();
        return false;
      }
      const saved = parse(text);
      if (!saved) {
        write(BROKEN_KEY, text);
        return true;
      }
      const joined = join(saved, state);
      state = joined.state;
      return joined.isPoorer;
    }

    // Picks up what another tab has saved.
    const refresh = () => persistent && read();

    // A state that wins over everything saved before it, also in tabs that are still open.
    function begin(next) {
      refresh(); // another tab may have begun anew a moment ago
      state = { ...next, began: Math.max(Date.now(), (state.began || 0) + 1) };
      isDamaged = false;
      save();
    }

    isDamaged = read();
    try {
      storage.setItem(PROBE_KEY, '1');
      storage.removeItem(PROBE_KEY);
    } catch (error) {
      persistent = false;
    }

    return {
      get persistent() {
        return persistent;
      },
      // The saved progress could not be read at the start. It is kept aside under another key.
      get damaged() {
        return isDamaged;
      },
      get() {
        return copy(state);
      },
      update(change) {
        refresh();
        const next = copy(state);
        change(next);
        // Never save what the next load would reject: that would hide all progress.
        const checked = parse(JSON.stringify(next));
        if (!checked) throw new Error('update produced an invalid state');
        state = checked;
        save();
      },
      export() {
        refresh();
        return JSON.stringify(state, null, 2);
      },
      import(text) {
        const imported = parse(text);
        if (!imported) {
          return { ok: false, error: 'Это не файл с прогрессом курса, либо файл повреждён. Текущий прогресс не изменён.' };
        }
        begin(imported);
        return { ok: true, error: null };
      },
      reset() {
        begin({ ...defaults(), ...(state.tour ? { tour: true } : {}) }); // the reader knows the site already
        if (persistent) return;
        // Removing also works when the storage is full, so old progress does not return.
        try {
          storage.removeItem(KEY);
        } catch (error) {
          // There is nothing to remove from.
        }
      },
      // Another tab has saved something. What it did not know yet goes back into the storage.
      reload() {
        if (refresh()) save();
      }
    };
  };
})(globalThis.Course = globalThis.Course || {});
