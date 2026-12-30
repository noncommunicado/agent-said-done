// Where to find the same eight things in Codex and in Claude Code. Names of buttons and modes stay in English, as on the screen.
// Checked against the official documentation on the date in checkedOn; open the pages again before changing a name.
// Course.agents[id]: { name, app, checkedOn, items: [{ topic, title, later, checkedOn, where: { app, vscode }, links: { app, vscode }, json: { app, vscode }, url }] }
// where: HTML, a short instruction for the desktop app and for the VS Code extension. Each one is also shown alone,
// so it never points at another one («там же»); links: the pages it comes from;
// json: what to write into the settings file, shown as a block of code under the words; null: nothing;
// url: the main page of the topic;
// later: the topic has a chapter of its own after the list of all buttons (the scene «where»), so the list leaves it out;
// checkedOn of a topic: only when it was checked on another day than the rest.
(function (Course) {
  'use strict';

  const CLAUDE = 'https://code.claude.com/docs/ru/';
  const CODEX = 'https://learn.chatgpt.com/docs/';
  const VSCODE = 'https://code.visualstudio.com/docs/sourcecontrol/staging-commits';

  const TITLES = {
    plan: 'Режим плана',
    permissions: 'Разрешения',
    limits: 'Доступ к папкам',
    diff: 'Что изменилось',
    'rules-file': 'Файл с правилами',
    'new-session': 'Новая сессия',
    skills: 'Скиллы',
    subagents: 'Саб-агенты'
  };
  const LATER = { skills: '30.12.2026', subagents: '30.12.2026' }; // the days of the check

  const LIMITS = { permissions: { blockReadsOutsideWorkingDirectories: true } }; // for Claude Code

  const item = (topic, app, vscode) => ({
    topic, title: TITLES[topic], url: app.link, later: topic in LATER, checkedOn: LATER[topic],
    where: { app: app.text, vscode: vscode.text }, json: { app: app.json, vscode: vscode.json },
    links: { app: app.link, vscode: vscode.link }
  });
  const place = (text, link, json = null) => ({ text, link, json });

  Course.agents = {
    codex: {
      name: 'Codex',
      app: 'Приложение ChatGPT, раздел Codex',
      checkedOn: '28.12.2026',
      items: [
        item('plan',
          place('Наберите <code>/plan</code> в поле запроса. Повторите команду, чтобы выйти из режима.', `${CODEX}reference/slash-commands`),
          place('Команда <code>/plan</code> в поле запроса Codex.', `${CODEX}developer-commands?surface=ide`)),
        item('permissions',
          place('Переключатель под полем запроса. <strong>Ask for approval</strong>: решаете вы. <strong>Approve for me</strong>: решает другой ИИ.', `${CODEX}permission-modes`),
          place('Переключатель под полем запроса. Набор режимов может отличаться.', `${CODEX}permission-modes`)),
        item('limits',
          place('В файле <code>config.toml</code> задайте профиль доступа: <code>":root" = "deny"</code> закрывает все папки, <code>":workspace_roots"</code> открывает проект.', `${CODEX}permissions`),
          place('Профиль доступа в файле <code>config.toml</code>. Готовый образец есть в документации.', `${CODEX}permissions`)),
        item('diff',
          place('Вкладка изменений (review): <strong>Ctrl+Shift+G</strong>.', `${CODEX}code-review?surface=app`),
          place('Раздел <strong>Source Control</strong> в VS Code.', VSCODE)),
        item('rules-file',
          place('Файл <code>AGENTS.md</code> в папке проекта. Черновик создаёт команда <code>/init</code>.', `${CODEX}agent-configuration/agents-md`),
          place('Файл <code>AGENTS.md</code> в папке проекта. Его можно открыть рядом с кодом.', `${CODEX}agent-configuration/agents-md`)),
        item('new-session',
          place('Кнопка <strong>New chat</strong> (новый разговор) в вашем проекте или <strong>Ctrl+N</strong>.', `${CODEX}projects`),
          place('<strong>Ctrl+N</strong>, когда открыта панель Codex.', `${CODEX}developer-commands?surface=ide`)),
        item('skills',
          place('Наберите <code>$</code> и имя скилла в поле запроса. Скиллы проекта лежат в папке <code>.agents/skills</code>.', `${CODEX}build-skills`),
          place('Наберите <code>$</code> и имя скилла или команду <code>/skills</code>. Скиллы проекта лежат в папке <code>.agents/skills</code>.', `${CODEX}build-skills`)),
        item('subagents',
          place('У каждого саб-агента своя ветка разговора (thread). Откройте её, чтобы увидеть, что он делал.', `${CODEX}agent-configuration/subagents`),
          place('Список работающих саб-агентов стоит над полем запроса. Раскройте его и откройте нужного.', `${CODEX}agent-configuration/subagents`))
      ]
    },
    claude: {
      name: 'Claude Code',
      app: 'Приложение Claude, вкладка Code',
      checkedOn: '28.12.2026',
      items: [
        item('plan',
          place('Список режимов под полем запроса, пункт <strong>Plan</strong> (план).', `${CLAUDE}desktop#choose-a-permission-mode`),
          place('Нажмите название режима внизу поля запроса и выберите <strong>Plan</strong>.', `${CLAUDE}vs-code-guide#review-a-plan`)),
        item('permissions',
          place('Список режимов под полем запроса. <strong>Manual</strong>: решаете вы. <strong>Auto</strong>: решает другой ИИ.', `${CLAUDE}desktop#choose-a-permission-mode`),
          place('Название режима внизу поля запроса. Новый разговор обычно начинается с <strong>Auto</strong>.', `${CLAUDE}vs-code-guide#switch-permission-modes`)),
        item('limits',
          place('В файле <code>.claude/settings.json</code> в папке проекта:', 'https://code.claude.com/docs/en/permissions#block-file-tool-reads-and-writes-outside-the-working-directories', LIMITS),
          place('В файле <code>.claude/settings.json</code>, его можно открыть рядом с кодом:', 'https://code.claude.com/docs/en/permissions#block-file-tool-reads-and-writes-outside-the-working-directories', LIMITS)),
        item('diff',
          place('Кнопка <strong>Changes</strong> (изменения) вверху сессии.', `${CLAUDE}desktop#review-changes-with-diff-view`),
          place('<strong>Ctrl+Shift+P</strong>, <strong>Claude Code: Review Session Changes</strong>. Может показать не все файлы, поэтому сверьтесь с <span class="keep"><code>git status -u</code>.</span>', `${CLAUDE}vs-code-guide#review-a-sessions-changes`)),
        item('rules-file',
          place('Файл <code>CLAUDE.md</code> в папке проекта. Если его нет, агент читает <code>AGENTS.md</code>.', `${CLAUDE}memory#claude-md-files`),
          place('Файл <code>CLAUDE.md</code> в папке проекта. Его можно открыть рядом с кодом.', `${CLAUDE}memory#claude-md-files`)),
        item('new-session',
          place('Кнопка <strong>New session</strong> (новая сессия) сбоку или <strong>Ctrl+N</strong>.', `${CLAUDE}desktop#work-in-parallel-with-sessions`),
          place('<strong>Ctrl+Shift+P</strong>, затем <strong>Claude Code: Open in New Tab</strong>.', `${CLAUDE}vs-code-guide#run-multiple-conversations`)),
        item('skills',
          place('Наберите <code>/</code> и имя скилла или нажмите <strong>+</strong> и выберите <strong>Slash commands</strong>. Скиллы проекта лежат в папке <code>.claude/skills</code>.', `${CLAUDE}desktop#use-skills`),
          place('Наберите <code>/</code> и имя скилла в поле запроса. Скиллы проекта лежат в папке <code>.claude/skills</code>.', `${CLAUDE}skills#where-skills-live`)),
        item('subagents',
          place('Панель <strong>Background tasks</strong> (фоновые задачи). Нажмите на строку, чтобы увидеть работу саб-агента.', `${CLAUDE}desktop#arrange-your-workspace`),
          place('Команда <code>/tasks</code> в поле запроса.', `${CLAUDE}vs-code-guide`))
      ]
    }
  };
})(globalThis.Course = globalThis.Course || {});
