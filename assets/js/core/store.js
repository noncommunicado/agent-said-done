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

  // Returns the state stored in `text`, or null when any part of it is invalid.
  // Missing agent, theme and last take their default values. Junk in os and prepared (the page «Подготовка») is only
  // cleaned: it is not worth the progress.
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
    if (!AGENTS.includes(state.agent) || !THEMES.includes(state.theme) || !lastIsValid) return null;
    delete state.notes;
    const notes = cleanNotes(data.notes);
    if (notes) state.notes = notes;
    if (!SYSTEMS.includes(state.os)) state.os = defaults().os;
    state.prepared = Array.isArray(state.prepared) ? [...new Set(state.prepared.filter(id => typeof id === 'string'))] : [];
    return state;
  }

  Course.createStore = function createStore(storage) {
    let persistent = true;
    let state = defaults();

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

    function read() {
      let text;
      try {
        text = storage.getItem(KEY);
      } catch (error) {
        persistent = false;
        return;
      }
      if (text === null) {
        state = defaults();
        return;
      }
      const saved = parse(text);
      if (saved) state = saved;
      else write(BROKEN_KEY, text);
    }

    // Picks up what another tab has saved.
    function refresh() {
      if (persistent) read();
    }

    read();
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
          return { ok: false, error: 'Это не файл прогресса курса или он повреждён. Текущий прогресс не изменён.' };
        }
        state = imported;
        save();
        return { ok: true, error: null };
      },
      reset() {
        state = defaults();
        // Removing also works when the storage is full, so old progress does not return.
        try {
          storage.removeItem(KEY);
        } catch (error) {
          persistent = false;
        }
      },
      reload() {
        refresh();
      }
    };
  };
})(globalThis.Course = globalThis.Course || {});
