// The list of chapters and the rules every chapter has to follow. The messages are for authors.
(function (Course) {
  'use strict';

  const STEPS = { min: 6, max: 9 };
  const MAX_WORDS = 60;
  const FINAL_CHAPTER = 11; // its task has one variant

  Course.chapters = [];

  Course.addChapter = function addChapter(chapter) {
    if (Course.chapters.some(item => item.id === chapter.id)) throw new Error(`chapter ${chapter.id} is already added`);
    Course.chapters.push(chapter);
  };

  const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);
  const isFilled = value => typeof value === 'string' && value.trim() !== '';
  const listOf = value => (Array.isArray(value) ? value : []);
  const hasRepeats = list => new Set(list).size !== list.length;

  function wordCount(html) {
    const text = String(html).replace(/<[^>]*>/g, ' ').replace(/&\w+;/g, ' ');
    return text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
  }

  // Calls visit(value, key, path) for everything inside a chapter.
  function walk(value, visit, path = '') {
    for (const [key, item] of Object.entries(value)) {
      const place = path ? `${path}.${key}` : key;
      visit(item, key, place);
      if (typeof item === 'object' && item !== null) walk(item, visit, place);
    }
  }

  function checkPart(part, where, fail) {
    if (!isObject(part) || !Course.grading.kinds().includes(part.kind)) {
      fail(`${where}: unknown kind "${part && part.kind}"`);
      return;
    }
    if (!['select', 'assign'].includes(part.kind)) return; // other kinds are covered by the tests of their chapters

    const items = listOf(part.items).filter(isObject);
    if (!items.length || items.some(item => !isFilled(item.id)) || hasRepeats(items.map(item => item.id))) fail(`${where}: item ids are empty or repeat`);
    for (const item of items) {
      if (!isFilled(item.text)) fail(`${where}, ${item.id}: no text`);
      if (!('why' in item)) fail(`${where}, ${item.id}: no why`);
    }
    if (part.kind === 'select') {
      const correct = items.filter(item => item.correct === true).length;
      if (!correct || correct === items.length) fail(`${where}: some items have to be correct and some not`);
      return;
    }
    const buckets = listOf(part.buckets);
    if (buckets.length < 2 || !buckets.every(isFilled) || hasRepeats(buckets)) fail(`${where}: at least two different buckets are needed`);
    for (const item of items) if (!buckets.includes(item.bucket)) fail(`${where}, ${item.id}: unknown bucket "${item.bucket}"`);
    if (new Set(items.map(item => item.bucket)).size < 2) fail(`${where}: all items lie in one bucket`);
  }

  function checkTask(task, chapter, where, fail) {
    if (!isFilled(task.prompt)) fail(`${where}: no prompt`);
    else if (wordCount(task.prompt) > MAX_WORDS) fail(`${where}: the prompt has ${wordCount(task.prompt)} words, at most ${MAX_WORDS} allowed`);
    if (!isFilled(task.hint)) fail(`${where}: no hint`);
    const variants = listOf(task.variants);
    const needed = chapter.number === FINAL_CHAPTER ? 1 : 2;
    if (variants.length < needed) fail(`${where}: ${variants.length} variants, at least ${needed} needed`);
    variants.forEach((variant, index) => {
      const parts = listOf(variant && variant.parts);
      if (!parts.length) fail(`${where}, variant ${index + 1}: no parts`);
      parts.forEach((part, number) => checkPart(part, `${where}, variant ${index + 1}, part ${number + 1}`, fail));
    });
  }

  function checkStep(step, chapter, scenes, fail) {
    const where = `step ${step.id}`;
    for (const key of ['tag', 'title', 'body']) if (!isFilled(step[key])) fail(`${where}: no ${key}`);
    const words = wordCount(step.body || '');
    if (words > MAX_WORDS) fail(`${where}: the body has ${words} words, at most ${MAX_WORDS} allowed`);
    if (step.scene) {
      if (!isFilled(step.scene.type)) fail(`${where}: the scene has no type`);
      else if (scenes && !scenes.includes(step.scene.type)) fail(`${where}: unknown scene "${step.scene.type}"`);
    } else if (!step.task && !step.takeaway) fail(`${where}: no scene`);
    if (step.task) checkTask(step.task, chapter, `${where}, task`, fail);
  }

  // Returns a list of problems, empty for a correct chapter.
  // terms and links are lists of known ids; scenes is an optional list of known scene types.
  Course.validateChapter = function validateChapter(chapter, { terms = [], links = [], scenes = null } = {}) {
    const found = [];
    const fail = text => { found.push(text); };
    if (!isObject(chapter)) return ['the chapter is not an object'];

    for (const key of ['id', 'title']) if (!isFilled(chapter[key])) fail(`no ${key}`);
    for (const key of ['number', 'minutes']) if (!Number.isInteger(chapter[key]) || chapter[key] < 1) fail(`${key} is not a whole number`);

    const steps = listOf(chapter.steps).filter(isObject);
    if (steps.length < STEPS.min || steps.length > STEPS.max) fail(`${steps.length} steps, a chapter has ${STEPS.min} to ${STEPS.max} steps`);
    if (steps.some(step => !isFilled(step.id)) || hasRepeats(steps.map(step => step.id))) fail('step ids are empty or repeat');
    for (const step of steps) checkStep(step, chapter, scenes, fail);

    const last = steps.at(-1);
    const tasks = steps.filter(step => step.task);
    if (tasks.length !== 1) fail(`${tasks.length} tasks, a chapter has exactly one task`);
    if (last && last.task) fail('the task cannot be the last step');
    if (!last || !last.takeaway || steps.filter(step => step.takeaway).length !== 1) fail('the last step, and only it, has to be the takeaway');

    const takeaway = isObject(chapter.takeaway) ? chapter.takeaway : {};
    for (const key of ['thought', 'action']) if (!isFilled(takeaway[key])) fail(`no takeaway.${key}`);
    if (!Array.isArray(takeaway.links)) fail('takeaway.links is not a list');
    for (const id of listOf(takeaway.links)) if (!links.includes(id)) fail(`takeaway: unknown link "${id}"`);

    walk(chapter, (value, key, place) => {
      if (key === 'why' && !isFilled(value)) fail(`${place}: the why is empty`);
      if (typeof value !== 'string') return;
      for (const [, , id] of value.matchAll(/data-term\s*=\s*(["'])(.*?)\1/g)) if (!terms.includes(id)) fail(`${place}: unknown term "${id}"`);
    });
    return found;
  };
})(globalThis.Course = globalThis.Course || {});
