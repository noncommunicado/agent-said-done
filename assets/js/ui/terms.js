// Everything that helps to find a term: the search over the course, the lists for the glossary page,
// the popover on a term inside a text, and the search field in the header and in the drawer.
(function (Course) {
  'use strict';

  const { esc, quote, showEdges } = Course.ui;
  const href = route => Course.router.href(route);

  // ---------- Words (no DOM) ----------

  const words = text => String(text).normalize('NFC').toLowerCase().replaceAll('ё', 'е').match(/\p{N}+(?:\.\p{N}+)*|\p{L}+/gu) || [];
  const plain = html => String(html || '').replace(/<[^>]*>|&\w+;/g, ' ');

  // Endings of nouns, with the English plural, and endings of adjectives, with the unfinished «ог» and «ег».
  // An adjective ending needs a longer stem: «им» belongs to the word in «режим».
  const NOUN = ['иями', 'ями', 'ами', 'иях', 'иям', 'ием', 'ией', 'ов', 'ев', 'ей', 'ой', 'ий', 'ии', 'ие', 'ия', 'ию', 'ью', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ы', 'и', 'а', 'я', 'о', 'е', 'у', 'ю', 'ь', 'й', 's'];
  const ADJECTIVE = ['ыми', 'ими', 'ого', 'его', 'ому', 'ему', 'ый', 'ая', 'яя', 'ое', 'ее', 'ые', 'ую', 'юю', 'ым', 'им', 'ых', 'их', 'ог', 'ег'];
  const LETTER = '[бвгджзклмнпрстфхцчшщ]';
  const FLEETING = new RegExp(`(?<=${LETTER})[ое](?=${LETTER}$)`); // снимок, овец
  const CLUSTER = new RegExp(`(?<=${LETTER})(?=[кнц]$)`); // снимк-и, овц-ы

  // The word itself and everything that is left when an ending is cut off.
  function stems(word) {
    const cut = (endings, min) => endings.filter(ending => word.endsWith(ending) && word.length - ending.length >= min).map(ending => word.slice(0, -ending.length));
    return [word, ...cut(NOUN, 3), ...cut(ADJECTIVE, 4)];
  }

  // The words of the course do not change, so each of them is taken apart once.
  const known = new Map();
  function parts(word) {
    if (!known.has(word)) {
      const own = stems(word);
      known.set(word, {
        stems: new Set(word.length > 3 ? [...own, word.replace(FLEETING, '')] : own),
        longer: own.filter(stem => CLUSTER.test(stem)).flatMap(stem => ['о', 'е'].map(vowel => stem.replace(CLUSTER, vowel))) // снимки: снимок
      });
    }
    return known.get(word);
  }

  const isForm = (asked, word) => word === asked || stems(asked).some(stem => parts(word).stems.has(stem));

  // How far a word of a text is from a word of the query: the same, begins with it, is another form of it.
  function distance(asked, word) {
    if (word === asked) return 0;
    if (word.startsWith(asked)) return 1;
    return isForm(asked, word) || (asked.length > 2 && parts(word).longer.some(form => form.startsWith(asked))) ? 2 : Infinity;
  }

  // ---------- Search (no DOM) ----------

  const MAX_RESULTS = 8;
  const IN_TEXT = 100; // any number of matches in names is better than one in a text
  const SMALL = new Set(words('без где для если же или как какая какие какой когда ли на не об от по при про со такая такие такое такой чем что чтобы это the and for how what with'));

  // The words that an entry should hold, and the small ones that only help to choose between equal entries.
  function split(query) {
    const all = [...new Set(words(query))];
    const isLong = word => word.length > 2 || /\d/.test(word);
    const needed = [all.filter(word => isLong(word) && !SMALL.has(word)), all.filter(word => !SMALL.has(word)), all].find(list => list.length) || [];
    return { needed, extra: all.filter(word => !needed.includes(word)) };
  }

  const nearest = (word, list) => Math.min(Infinity, ...list.map(other => distance(word, other)));

  // One letter, or a number without a dot shorter than three digits, is in almost every text, so it is looked for in names only.
  const isTelling = word => (/\d/.test(word) ? word.length > 2 : word.length > 1);

  // How many of the needed words the entry lacks, and how good the others fit: less is better.
  function rate({ names, texts }, needed, extra) {
    const places = needed.map(word => {
      const inNames = nearest(word, names);
      return inNames < Infinity || !isTelling(word) ? inNames : IN_TEXT + nearest(word, texts);
    });
    const found = places.filter(place => place < Infinity);
    const isChance = needed.some(isTelling) && !needed.some((word, index) => isTelling(word) && places[index] < Infinity); // only the «1» of a longer query fits
    return { misses: isChance ? Infinity : places.length - found.length, score: found.reduce((sum, place) => sum + place, 0) + extra.filter(word => !names.includes(word)).length };
  }

  // The longest name of a term, a memo or a page that stands in the query as a whole: how many words it has and where it begins.
  function typedName({ whole = [] }, asked) {
    const typed = whole.map(name => words(name).filter(word => !SMALL.has(word)).map(word => asked.findIndex(other => isForm(other, word))))
      .filter(places => places.length && !places.includes(-1)).map(places => ({ size: places.length, place: Math.min(...places) }));
    return typed.sort((a, b) => b.size - a.size || a.place - b.place)[0] || null;
  }

  // Entries whose name was typed come first, then the best of the others; equal ones keep their order. When no entry holds
  // every word, those that hold the most are shown: the last word may be unfinished, and the result must not vanish while it is typed.
  function rank(entries, query) {
    const { needed, extra } = split(query);
    const rated = entries.map(entry => ({
      entry, typed: typedName(entry, words(query)),
      ...rate({ names: words(entry.names.join(' ')), texts: words(entry.texts.join(' ')) }, needed, extra)
    }));
    const misses = Math.min(...rated.map(item => item.misses));
    if (misses >= needed.length) return [];
    const byName = (a, b) => (a && b ? b.size - a.size || a.place - b.place : Boolean(b) - Boolean(a));
    return rated.filter(item => item.misses === misses || item.typed).sort((a, b) => byName(a.typed, b.typed) || a.score - b.score);
  }

  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
  const hasTwoNames = ({ ru, en }) => !ru.toLowerCase().includes(en.toLowerCase()); // «Git» and «формат JSON» need no second name
  const PAGES = [['memos', 'Памятки'], ['glossary', 'Словарь'], ['links', 'Ссылки']];
  // whole: names that put the entry first when they are typed
  function termEntry(term) {
    const names = [term.ru, term.en, ...(term.aliases || [])];
    return { term, names, whole: names, texts: [plain(term.text)] };
  }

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
    const pages = PAGES.map(([view, title]) => ({ type: 'page', title, label: 'Раздел', href: href({ view }), names: [title], whole: [title], texts: [] }));
    const memos = (Course.memos || []).map(({ id, title, html, aliases = [] }) => ({
      type: 'memo', title, label: 'Памятка', href: href({ view: 'memos', id }),
      names: [title, 'памятка', ...aliases], whole: [title, ...aliases], texts: [plain(html)]
    }));
    const links = (Course.links || []).map(({ id, title, why }) => ({
      type: 'link', title, label: 'Ссылка', href: href({ view: 'links', id }), names: [title], texts: [plain(why)]
    }));
    return [...terms, ...pages, ...chapters, ...steps, ...memos, ...links];
  }

  Course.siteSearch = function siteSearch(query) {
    return rank(allEntries(), query).slice(0, MAX_RESULTS)
      .map(({ entry: { type, title, label, href: address } }) => ({ type, title, label, href: address }));
  };

  // ---------- Lists for the glossary page (no DOM) ----------

  // All terms for an empty query. A match in a name leaves matches in explanations out.
  function find(query) {
    if (!query.trim()) return Course.glossary;
    const found = rank(Course.glossary.map(termEntry), query);
    const named = found.filter(item => item.typed || item.score < IN_TEXT);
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
    document.addEventListener('pointerout', ({ pointerType, relatedTarget }) => {
      if (pointerType !== 'mouse' || relatedTarget) return;
      clearTimeout(timer); // the mouse has left the window
      if (by === 'mouse') close();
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

  function goTo({ href: address }) {
    if (window.location.hash === address) window.dispatchEvent(new HashChangeEvent('hashchange')); // the page scrolls to the place again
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
      found = Course.siteSearch(query);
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
