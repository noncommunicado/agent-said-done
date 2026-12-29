// Further reading: { id, title, url, lang, level, why, chapter }. Every chapter adds its own with Course.links.push(…).
// Here are only the general ones, with chapter 'general'. Before adding a page open and read it, then run tools/check_links.py.
// An address that leads to the newest version of a page («latest») stays as it is, though the tool says that it moves.
(function (Course) {
  'use strict';

  Course.linksCheckedOn = '29.12.2026';

  Course.links = [
    {
      id: 'pro-git', title: 'Pro Git, вся книга', url: 'https://git-scm.com/book/ru/v2', lang: 'ru', level: 'начальный', chapter: 'general',
      why: 'Бесплатная книга о\u00a0Git. Для ежедневной работы хватит глав\u00a01–3: введение, основы и ветки.'
    },
    {
      id: 'doka-git-cli', title: 'Дока: Git CLI', url: 'https://doka.guide/tools/git-cli/', lang: 'ru', level: 'начальный', chapter: 'general',
      why: 'Короткая статья о командах Git в том порядке, в каком они нужны для одной задачи: от копии репозитория до удаления ветки.'
    },
    {
      id: 'doka-cli', title: 'Дока: интерфейс командной строки', url: 'https://doka.guide/tools/cli/', lang: 'ru', level: 'начальный', chapter: 'general',
      why: 'Прочитайте разделы «Кратко» и «Как понять»: как открыть терминал и что в нём написано. Команды из раздела «На практике» в Windows часто называются иначе.'
    },
    {
      id: 'claude-permission-modes', title: 'Выберите режим разрешений', url: 'https://code.claude.com/docs/ru/permission-modes', lang: 'ru', level: 'средний', chapter: 'general',
      why: 'Пригодится, если вы работаете с Claude Code. Таблица в начале показывает, что в каждом режиме он делает сам, а о чём спрашивает.'
    },
    {
      id: 'claude-vscode-guide', title: 'Использование расширения VS Code', url: 'https://code.claude.com/docs/ru/vs-code-guide', lang: 'ru', level: 'средний', chapter: 'general',
      why: 'Пригодится, если вы работаете с Claude Code. Раздел «Контроль и просмотр правок» объясняет, как прочитать план, посмотреть правки и отменить их.'
    },
    {
      id: 'codex-windows', title: 'Windows sandbox', url: 'https://learn.chatgpt.com/docs/windows/windows-sandbox', lang: 'en', level: 'средний', chapter: 'general',
      why: 'Пригодится, если вы работаете с Codex. Здесь написано, как песочница ограничивает его команды в Windows и что для неё нужно.'
    },
    {
      id: 'mcp-architecture', title: 'MCP: Architecture', url: 'https://modelcontextprotocol.io/specification/latest/architecture', lang: 'en', level: 'средний', chapter: 'general',
      why: 'Раздел Core Components объясняет, за что отвечают хост, клиент и сервер. Остальное нужно разработчикам.'
    }
  ];
})(globalThis.Course = globalThis.Course || {});
