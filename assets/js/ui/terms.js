// Everything that helps to find a term: the search over the course, the lists for the glossary page,
// the popover on a term inside a text, and the search field in the header and in the drawer.
(function (Course) {
  'use strict';

  const { esc, quote, showEdges } = Course.ui;
  const href = route => Course.router.href(route);

  // ---------- Words (no DOM) ----------

  // Endings of nouns and adjectives, and the English plural.
  const ENDINGS = /(?:иями|ями|ами|ыми|ими|ого|его|ому|ему|иях|иям|ием|ией|ов|ев|ей|ой|ий|ый|ая|яя|ое|ее|ые|ие|ия|ию|ую|юю|ом|ем|ым|им|ых|их|ам|ям|ах|ях|ы|и|а|я|о|е|у|ю|ь|й|s)$/;
  const FLEETING = /[ое](?=[бвгджзклмнпрстфхцчшщ]$)/; // овец and овцы, снимок and снимки
  const MIN_STEM = 3;

  const words = text => String(text).normalize('NFC').toLowerCase().replaceAll('ё', 'е').match(/\p{N}+(?:\.\p{N}+)*|\p{L}+/gu) || [];
  const plain = html => String(html || '').replace(/<[^>]*>|&\w+;/g, ' ');

  function stem(word) {
    const short = word.replace(ENDINGS, '');
    return (short.length < MIN_STEM ? word : short).replace(FLEETING, '');
  }

  // How far a word of a text is from a word of the query: the same, begins with it, differs only in the ending.
  function distance(asked, word) {
    if (word === asked) return 0;
    if (word.startsWith(asked)) return 1;
    return stem(word) === stem(asked) ? 2 : Infinity;
  }

  // ---------- Search (no DOM) ----------

  const MAX_RESULTS = 8;
  const IN_TEXT = 100; // any number of matches in names is better than one in a text
  const MIN_IN_TEXT = 3; // letters; shorter words are looked for only in names

  // The sum over the words of the query. Infinity: at least one of them is not in the entry.
  function score(asked, { names, texts }) {
    const nearest = (word, list) => Math.min(Infinity, ...words(list.join(' ')).map(other => distance(word, other)));
    return asked.reduce((sum, word) => {
      const inNames = nearest(word, names);
      if (inNames < Infinity || word.length < MIN_IN_TEXT) return sum + inNames;
      return sum + IN_TEXT + nearest(word, texts);
    }, 0);
  }

  // Entries that hold every word of the query, the best first. Equal ones keep their order.
  function rank(entries, query) {
    const asked = words(query);
    if (!asked.length) return [];
    return entries.map(entry => ({ entry, score: score(asked, entry) }))
      .filter(item => item.score < Infinity)
      .sort((a, b) => a.score - b.score);
  }

  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
  const hasTwoNames = ({ ru, en }) => !ru.toLowerCase().includes(en.toLowerCase()); // «Git» and «формат JSON» need no second name
  const termEntry = term => ({ term, names: [term.ru, term.en, ...(term.aliases || [])], texts: [plain(term.text)] });

  // Hints and solutions are left out: the search must not give the answers away.
  function allEntries() {
    const terms = Course.glossary.map(term => ({
      ...termEntry(term), type: 'term', label: 'Термин', href: href({ view: 'glossary', id: term.id }),
      title: capital(term.ru) + (hasTwoNames(term) ? ` (${term.en})` : '')
    }));
    const chapters = Course.chapters.map(({ id, number, title }) => ({
      type: 'chapter', title, label: `Глава ${number}`, href: href({ view: 'step', chapter: number, step: 1 }),
      names: [title, `глава ${number}`], texts: [(Course.outline.find(item => item.id === id) || {}).question || '']
    }));
    const steps = Course.chapters.flatMap(({ number, steps: list }) => list.map((step, index) => ({
      type: 'step', title: step.title, label: `Глава ${number}, шаг ${index + 1}`, href: href({ view: 'step', chapter: number, step: index + 1 }),
      names: [step.title, step.tag], texts: [step.body, step.note, step.task && step.task.prompt].map(plain)
    })));
    const memos = (Course.memos || []).map(({ id, title, html }) => ({
      type: 'memo', title, label: 'Памятка', href: href({ view: 'memos', id }), names: [title], texts: [plain(html)]
    }));
    const links = (Course.links || []).map(({ title, url, why }) => ({
      type: 'link', title, label: 'Ссылка', href: url, names: [title], texts: [plain(why)]
    }));
    return [...terms, ...chapters, ...steps, ...memos, ...links];
  }

  Course.search = function search(query) {
    return rank(allEntries(), query).slice(0, MAX_RESULTS)
      .map(({ entry: { type, title, label, href: address } }) => ({ type, title, label, href: address }));
  };

  // ---------- Lists for the glossary page (no DOM) ----------

  // All terms for an empty query. A match in a name leaves matches in explanations out.
  function find(query) {
    if (!query.trim()) return Course.glossary;
    const found = rank(Course.glossary.map(termEntry), query);
    const named = found.filter(item => item.score < IN_TEXT);
    return (named.length ? named : found).map(({ entry }) => entry.term);
  }

  const LATIN = 'A–Z';

  // [{ letter, terms }], by the Russian name. Names in Latin letters share the last group.
  function groups(terms) {
    const { compare } = new Intl.Collator('ru');
    const letterOf = ({ ru }) => (/^\p{Script=Cyrillic}/u.test(ru) ? ru[0].toUpperCase().replace('Ё', 'Е') : LATIN);
    const byLetter = new Map();
    for (const term of terms) byLetter.set(letterOf(term), [...(byLetter.get(letterOf(term)) || []), term]);
    return [...byLetter].sort(([a], [b]) => (a === LATIN) - (b === LATIN) || compare(a, b))
      .map(([letter, list]) => ({ letter, terms: list.sort((a, b) => compare(a.ru, b.ru)) }));
  }

  // The chapter of a term, at the step that mentions it first. No address: the chapter has no content yet.
  function explainedIn(term, chapters) {
    const { number, title } = Course.outline.find(item => item.id === term.chapter);
    const chapter = chapters.find(item => item.id === term.chapter);
    const isHere = value => (typeof value === 'string' ? value.includes(`data-term="${term.id}"`) : Boolean(value) && typeof value === 'object' && Object.values(value).some(isHere));
    const step = chapter ? Math.max(chapter.steps.findIndex(isHere), 0) + 1 : null;
    return { label: `Глава ${number}, ${quote(title)}`, href: step && href({ view: 'step', chapter: number, step }) };
  }

  // ---------- The popover on a term ----------
  // Only for the eyes: a screen reader takes the same explanation from the hidden list, see describeTerms.
  // A mouse or the keyboard focus opens it, and a click or Enter follows the link to the glossary.
  // A finger opens it with the first tap; the button inside, or a second tap on the word, leads to the glossary.

  const OPEN_DELAY = 150;
  const CLOSE_DELAY = 200; // enough to move the mouse from the word into the popover
  const GAP = 8; // between the word and the popover, and between the popover and the edge of the window

  const termAt = target => (target instanceof Element ? target.closest('a[data-term]') : null);

  // aria-describedby of every term points here. The attribute is set together with the address, see linkTerms in shell.js.
  function describeTerms(root) {
    const list = document.createElement('div');
    list.hidden = true;
    list.innerHTML = Course.glossary.map(({ id, text }) => `<p id="about-${esc(id)}">${text}</p>`).join('');
    root.append(list);
  }

  function mountPopover(root) {
    const box = document.createElement('div');
    box.className = 'popover';
    box.popover = 'manual';
    root.append(box);
    showEdges(box);

    let term = null; // the word with the open popover
    let by = ''; // 'mouse', 'focus' or 'touch'
    let line = 0; // the line under the pointer, when the word takes two
    let pointer = ''; // the last one used
    let timer;
    const redrawn = new MutationObserver(() => { if (term && !term.isConnected) close(); });

    function close() {
      clearTimeout(timer);
      redrawn.disconnect();
      term = null;
      if (box.matches(':popover-open')) box.hidePopover();
    }

    function open(next, how, y) {
      clearTimeout(timer);
      const item = Course.glossary.find(({ id }) => id === next.dataset.term);
      if (!item || !next.isConnected) return;
      term = next;
      by = how;
      line = Math.max([...term.getClientRects()].findIndex(({ top, bottom }) => y >= top && y <= bottom), 0);
      box.innerHTML = `<p class="popover__name">${esc(capital(item.ru))}${hasTwoNames(item) ? ` <span class="muted" lang="en">${esc(item.en)}</span>` : ''}</p>
        <p>${item.text}</p>
        ${how === 'touch' ? `<p><a class="button" href="${href({ view: 'glossary', id: item.id })}">Открыть в словаре</a></p>` : ''}`;
      if (!box.matches(':popover-open')) box.showPopover();
      place();
      redrawn.observe(root, { childList: true, subtree: true });
    }

    // Above the word, so that the rest of the sentence stays readable; below it when there is no room above.
    function place() {
      const word = term.getBoundingClientRect();
      const { left } = term.getClientRects()[line] || word;
      const above = word.top - 2 * GAP;
      const below = window.innerHeight - word.bottom - 2 * GAP;
      box.style.maxHeight = '';
      const isAbove = box.offsetHeight <= above || (box.offsetHeight > below && above > below);
      box.style.maxHeight = `${Math.max(isAbove ? above : below, 0)}px`;
      box.style.top = `${isAbove ? word.top - GAP - box.offsetHeight : word.bottom + GAP}px`;
      box.style.left = `${Math.max(Math.min(left, document.documentElement.clientWidth - box.offsetWidth - GAP), GAP)}px`;
    }

    // The word may leave the window, its scrolling box, or go under a bar that stays in place.
    function follow(event) {
      if (!term || event.target === box) return;
      const { left, right, top, bottom } = term.getClientRects()[line] || term.getBoundingClientRect();
      if (termAt(document.elementFromPoint((left + right) / 2, (top + bottom) / 2)) === term) place();
      else close();
    }

    document.addEventListener('pointerover', ({ target, pointerType, clientY }) => {
      if (pointerType !== 'mouse') return;
      clearTimeout(timer);
      const next = termAt(target);
      if (next && next !== term) timer = setTimeout(() => open(next, 'mouse', clientY), OPEN_DELAY);
      else if (!next && term && by === 'mouse' && !box.contains(target)) timer = setTimeout(close, CLOSE_DELAY);
    });
    document.addEventListener('pointerdown', ({ target, pointerType }) => {
      pointer = pointerType;
      if (term && termAt(target) !== term && !box.contains(target)) close();
    });
    document.addEventListener('click', event => {
      const next = termAt(event.target);
      if (!next || !pointer || pointer === 'mouse' || (next === term && by === 'touch')) return;
      event.preventDefault();
      open(next, 'touch', event.clientY);
    });
    box.addEventListener('mousedown', event => event.preventDefault()); // the focus stays on the word
    document.addEventListener('focusin', ({ target }) => {
      const next = termAt(target);
      if (next && next.matches(':focus-visible')) open(next, 'focus');
      else if (term && next !== term && !box.contains(target)) close();
    });
    document.addEventListener('focusout', ({ target, relatedTarget }) => {
      if (target === term && by === 'focus' && !box.contains(relatedTarget)) close();
    });
    document.addEventListener('keydown', ({ key }) => {
      pointer = '';
      if (key === 'Escape') close();
    });
    document.addEventListener('scroll', follow, { capture: true, passive: true });
    window.addEventListener('resize', follow);
    window.addEventListener('hashchange', close);
  }

  // ---------- The search field ----------

  function goTo({ type, href: address }) {
    if (type === 'link') window.open(address, '_blank', 'noopener');
    else if (window.location.hash === address) window.dispatchEvent(new HashChangeEvent('hashchange')); // the page scrolls to the place again
    else window.location.hash = address;
  }

  // A field with a list of results: the focus stays in the field, the arrows move along the list.
  // In the header the list lies over the page; in the drawer it stands under the field.
  function mountSearch(form) {
    const input = form.querySelector('input');
    const panel = form.querySelector('[data-panel]');
    const list = form.querySelector('[role=listbox]');
    const empty = form.querySelector('[data-empty]');
    const status = form.querySelector('[role=status]');
    const drawer = form.closest('dialog');
    let found = [];
    let active = -1;
    if (!drawer) {
      panel.popover = 'manual';
      showEdges(panel);
    }

    const isOpen = () => (drawer ? !panel.hidden : panel.matches(':popover-open'));

    function toggle(isShown) {
      if (drawer) panel.hidden = !isShown;
      else panel.togglePopover(isShown);
      input.setAttribute('aria-expanded', String(isShown && found.length > 0));
      if (isShown) return;
      choose(-1);
      status.textContent = '';
    }

    function choose(index) {
      active = index;
      [...list.children].forEach((option, place) => option.setAttribute('aria-selected', String(place === active)));
      const option = list.children[active];
      if (!option) {
        input.removeAttribute('aria-activedescendant');
        return;
      }
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }

    function show() {
      const query = input.value.trim();
      found = Course.search(query);
      list.innerHTML = found.map(({ title, label }, index) => `<li class="search__option" role="option" id="${list.id}-${index}">
        <span class="search__title">${esc(title)}</span> <span class="tag">${esc(label)}</span></li>`).join('');
      list.hidden = !found.length;
      empty.hidden = found.length > 0;
      empty.querySelector('[data-query]').textContent = quote(query);
      toggle(Boolean(query));
      choose(-1);
      if (query) status.textContent = found.length ? `Найдено: ${found.length}` : 'Ничего не нашлось';
    }

    function clear() {
      input.value = '';
      toggle(false);
    }

    function follow(result) {
      clear();
      if (drawer) drawer.close();
      goTo(result);
    }

    input.addEventListener('input', show);
    input.addEventListener('focus', () => { if (input.value.trim() && !isOpen()) show(); });
    input.addEventListener('keydown', event => {
      if (event.isComposing) return;
      const shift = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (shift && input.value.trim()) {
        event.preventDefault();
        if (!isOpen()) show();
        const count = found.length;
        if (count) choose(active < 0 ? (shift > 0 ? 0 : count - 1) : (active + shift + count) % count);
      } else if (event.key === 'Escape' && isOpen()) {
        event.preventDefault(); // the first Esc closes the list, the next one is for the field or the drawer
        toggle(false);
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!isOpen() && input.value.trim()) show();
      const result = found[Math.max(active, 0)];
      if (result && input.value.trim()) follow(result);
    });
    list.addEventListener('mousedown', event => event.preventDefault()); // the focus stays in the field
    list.addEventListener('click', event => {
      const option = event.target.closest('[role=option]');
      if (option) follow(found[[...list.children].indexOf(option)]);
    });

    if (drawer) {
      drawer.addEventListener('close', clear); // a phone takes the focus away with the keyboard, so there the list stays
      return;
    }
    input.addEventListener('blur', () => toggle(false));
    window.addEventListener('resize', () => { if (!input.checkVisibility()) toggle(false); });
  }

  // «/» moves to the search. In the Russian layout the same key types a full stop.
  function bindSlash(root) {
    document.addEventListener('keydown', event => {
      const { key, code, target } = event;
      if (!(key === '/' || (code === 'Slash' && !event.shiftKey)) || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]')) return;
      const dialog = document.querySelector('dialog:modal');
      if (dialog && !dialog.querySelector('[data-search]')) return;
      event.preventDefault();
      const visible = () => [...root.querySelectorAll('[data-search] input')].find(input => input.checkVisibility());
      if (!visible()) root.querySelector('[data-menu]').click();
      visible().focus();
    });
  }

  function mount(root) {
    describeTerms(root);
    mountPopover(root);
    root.querySelectorAll('[data-search]').forEach(mountSearch);
    bindSlash(root);
  }

  Course.terms = { mount, find, groups, explainedIn, capital, hasTwoNames };
})(globalThis.Course = globalThis.Course || {});
