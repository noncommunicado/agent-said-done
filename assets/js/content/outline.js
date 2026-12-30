// The table of contents. It is complete even while some chapters have no content yet.
// The number of a chapter is its place here and is written nowhere else. An id never changes: the saved progress is kept by it.
(function (Course) {
  'use strict';

  Course.outline = [
    { id: 'ch01', title: 'Агент сказал «Готово»', question: 'Верить ли слову «Готово»?' },
    { id: 'ch02', title: 'Как агент видит мир', question: 'Что агент знает, а о чём догадывается?' },
    { id: 'ch03', title: 'Что нельзя показывать агенту', question: 'Что можно показать, а что нельзя?' },
    { id: 'ch04', title: 'Git: коммиты и откат', question: 'Как вернуть то, что работало?' },
    { id: 'elk', title: 'ELK: как искать в логах', question: 'Откуда берутся логи и как найти нужную запись?' },
    { id: 'ch05', title: 'Как устроен скрипт', question: 'Как понять скрипт, не умея программировать?' },
    { id: 'ch06', title: 'Как поставить задачу', question: 'Что написать, чтобы агент не гадал?' },
    { id: 'ch07', title: 'Примеры с известным ответом', question: 'Как проверить скрипт, не читая код?' },
    { id: 'tests', title: 'Тесты, которые пишет агент', question: 'Что попросить у агента и когда верить его тестам?' },
    { id: 'ch08', title: 'Разговор с агентом', question: 'Как направлять агента и не принять плохой ответ?' },
    { id: 'ch09', title: 'Принять работу или вернуть', question: 'Как принять решение и обосновать его?' },
    { id: 'ch10', title: 'MCP: что подключать к агенту', question: 'Что изменится, если дать агенту доступ к вашим системам?' },
    { id: 'skills', title: 'Скиллы: инструкции для агента', question: 'Как не объяснять агенту одно и то же?' },
    { id: 'subagents', title: 'Саб-агенты: помощники агента', question: 'Когда поручать работу ещё одному агенту и верить ли ему?' },
    { id: 'ch11', title: 'Итоговое задание', question: 'Справитесь ли вы сами?' }
  ];
  Course.outline.forEach((row, index) => { row.number = index + 1; });

  Course.chapterNumber = function chapterNumber(id) {
    const row = Course.outline.find(item => item.id === id);
    if (!row) throw new Error(`no chapter "${id}" in Course.outline`);
    return row.number;
  };

  // The address of a step by the ids of the chapter and the step; without a step, of the first one.
  // A chapter can name steps only of the chapters that are loaded before it.
  Course.stepHref = function stepHref(chapterId, stepId) {
    const number = Course.chapterNumber(chapterId);
    const { steps = [] } = Course.chapters.find(({ id }) => id === chapterId) || {};
    const step = stepId === undefined ? 1 : steps.findIndex(({ id }) => id === stepId) + 1;
    if (!step) throw new Error(`no step "${stepId}" in ${chapterId}, or the chapter is not loaded yet`);
    return Course.router.href({ view: 'step', chapter: number, step });
  };
})(globalThis.Course = globalThis.Course || {});
