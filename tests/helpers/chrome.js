'use strict';

// Opens pages of the site in headless Chrome, from file:// and with a clean profile.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const PAPERS = { A4: [8.27, 11.69], Letter: [8.5, 11] }; // inches
const TIMEOUT = (Number(process.env.CHROME_TIMEOUT) || 30) * 1000; // the same variables as in tools/layout_audit.mjs
const SLOWDOWN = Number(process.env.CHROME_SLOWDOWN) || 1;
const site = pathToFileURL(path.join(__dirname, '..', '..', 'index.html')).href;

// The same places as in tools/layout_audit.mjs.
function findChrome() {
  const { CHROME_PATH, PROGRAMFILES, LOCALAPPDATA } = process.env;
  if (CHROME_PATH) return fs.existsSync(CHROME_PATH) ? CHROME_PATH : null;
  const windows = [PROGRAMFILES, process.env['PROGRAMFILES(X86)'], LOCALAPPDATA].filter(Boolean)
    .map(folder => path.join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  return [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    ...windows
  ].find(file => fs.existsSync(file)) || null;
}

function limit(promise, what, ms = TIMEOUT) {
  let timer;
  const late = new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// Calls work(open, folder) and returns its result, or null when Chrome is not installed. All pages share one browser, like tabs;
// what they download gets into the folder. open(route, { theme, font, scripts, before, size, touch }) returns a page:
//   evaluate(code)              the value of the code, awaited
//   reload()                    as the reader does it
//   click(selector, { times, pause, after })   real clicks of a mouse at the middle of the element, or taps of a finger. The place
//                               and the pause between them stay the same, whatever the page draws there meanwhile. after: how
//                               long after the click before; Chrome is told these times (ms), nobody waits
//   key(name)                   a real key: 'Enter', 'Space', 'ArrowLeft', 'ArrowRight'
//   choose(selector, file)      gives a file to a file field
//   media(name)                 'print' or 'screen'
//   print({ paper, margin })    the PDF; the margin is in inches, without it Chrome takes its own
// font: texts and code are shown in it, null when Chrome does not know it. scripts: code that runs after every loading of the page,
// before: code that runs before its scripts. size: [width, height] of the window; touch: a phone with a touch screen.
// firstVisit: leave the guide to the site open; otherwise it is closed like a reader does it.
async function withChrome(work) {
  const file = findChrome();
  if (!file) return null;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
  const downloads = path.join(profile, 'downloads');
  const chrome = spawn(file, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-component-update', '--disable-background-networking',
    '--use-mock-keychain', '--password-store=basic', '--disable-features=MacAppCodeSignClone', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise(resolve => { chrome.once('exit', resolve); chrome.once('error', resolve); });
  let socket;
  try {
    const address = await limit(new Promise((resolve, reject) => {
      let log = '';
      chrome.stderr.on('data', data => {
        log += data;
        const match = log.match(/ws:\/\/\S+/);
        if (match) resolve(match[0]);
      });
      gone.then(() => reject(new Error(`Chrome stopped: ${log.slice(-300)}`)));
    }), 'Chrome start');
    socket = new WebSocket(address);
    await limit(new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; }), 'connection to Chrome');
    const waiting = new Map();
    let last = 0;
    socket.onmessage = ({ data }) => {
      const { id, result, error } = JSON.parse(data);
      if (!waiting.has(id)) return;
      const { resolve, reject } = waiting.get(id);
      waiting.delete(id);
      if (error) reject(new Error(error.message));
      else resolve(result);
    };
    const send = (method, params, sessionId) => limit(new Promise((resolve, reject) => {
      last += 1;
      waiting.set(last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params, sessionId }));
    }), method);

    await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    return await work(async (route, { theme = 'dark', font = '', scripts = [], before = '', size = null, touch = false, firstVisit = false } = {}) => {
      const { targetId } = await send('Target.createTarget', { url: before || size ? 'about:blank' : site + route });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      if (before || size) {
        await send('Page.enable', {}, sessionId);
        if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before }, sessionId);
        if (size) await send('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: touch }, sessionId);
        if (touch) await send('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId);
        await send('Page.navigate', { url: site + route }, sessionId);
      }
      const evaluate = async expression => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
      };
      // A question asked while the tab still changes to the page is lost, so it is asked again.
      const isReady = () => evaluate(`document.readyState === 'complete' && document.querySelector('main h1') !== null && !window.isOld`).catch(() => false);
      async function ready() {
        for (const end = Date.now() + TIMEOUT / 3; !(await isReady());) {
          if (Date.now() > end) throw new Error(`${route} did not open`);
          await new Promise(resolve => { setTimeout(resolve, 20); });
        }
        if (!firstVisit) await evaluate("document.querySelector('.tour')?.close()");
        for (const script of scripts) await evaluate(`${script}\n;0`);
      }
      if (SLOWDOWN > 1) await send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN }, sessionId);
      await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId); // tabs behind the first one work too
      await ready();
      await evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
      if (font) {
        const isKnown = await evaluate(`(() => {
          const brush = document.createElement('canvas').getContext('2d');
          const width = name => { brush.font = '40px ' + name; return brush.measureText('Агент 5.10 MWil').width; };
          return ['serif', 'monospace'].every(other => width(${JSON.stringify(`"${font}", `)} + other) !== width(other));
        })()`);
        if (!isKnown) return null;
        await evaluate(`for (const token of ['--font-text', '--font-code']) document.documentElement.style.setProperty(token, ${JSON.stringify(`"${font}"`)})`);
      }
      let hand = { time: 0, clicks: 0 }; // the last click
      return {
        evaluate,
        async reload() {
          await evaluate('window.isOld = true');
          await send('Page.reload', {}, sessionId);
          await ready();
        },
        async click(selector, { times = 1, pause = 100, after = 2000 } = {}) {
          const [x, y] = await evaluate(`(async () => {
            const el = document.querySelector(${JSON.stringify(selector)});
            el.scrollIntoView({ block: 'center' });
            for (let i = 0; i < 2; i += 1) await new Promise(resolve => { requestAnimationFrame(resolve); });
            const { left, top, width, height } = el.getBoundingClientRect();
            const place = [left + width / 2, top + height / 2];
            if (!el.contains(document.elementFromPoint(...place))) throw new Error('something lies over ' + ${JSON.stringify(selector)});
            return place;
          })()`);
          const start = hand.time ? hand.time + after : Date.now();
          const before = after < 500 ? hand.clicks : 0; // the browser counts clicks that follow each other
          hand = { time: start + (times - 1) * pause, clicks: before + times };
          for (let i = 0; i < times; i += 1) {
            const at = moment => (start + i * pause + moment) / 1000;
            if (touch) {
              await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp: at(0) }, sessionId);
              await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: at(30) }, sessionId);
            } else {
              const mouse = { x, y, button: 'left', clickCount: before + i + 1 };
              await send('Input.dispatchMouseEvent', { ...mouse, type: 'mousePressed', timestamp: at(0) }, sessionId);
              await send('Input.dispatchMouseEvent', { ...mouse, type: 'mouseReleased', timestamp: at(30) }, sessionId);
            }
          }
          await evaluate('new Promise(resolve => { requestAnimationFrame(() => requestAnimationFrame(() => resolve())); })');
        },
        async key(name) {
          const [key, text, windowsVirtualKeyCode] = { Enter: ['Enter', '\r', 13], Space: [' ', ' ', 32], ArrowLeft: ['ArrowLeft', '', 37], ArrowRight: ['ArrowRight', '', 39] }[name];
          for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: name, windowsVirtualKeyCode, ...(type === 'keyDown' && text ? { text } : {}) }, sessionId);
        },
        async choose(selector, file) {
          const { root } = await send('DOM.getDocument', {}, sessionId);
          const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector }, sessionId);
          await send('DOM.setFileInputFiles', { nodeId, files: [file] }, sessionId);
        },
        media: name => send('Emulation.setEmulatedMedia', { media: name }, sessionId),
        async print({ paper, margin }) {
          const [paperWidth, paperHeight] = PAPERS[paper];
          const margins = margin === undefined ? {} : { marginTop: margin, marginBottom: margin, marginLeft: margin, marginRight: margin };
          const { data } = await send('Page.printToPDF', { paperWidth, paperHeight, ...margins }, sessionId);
          return Buffer.from(data, 'base64');
        }
      };
    }, downloads);
  } finally {
    socket?.close();
    chrome.kill('SIGKILL');
    await gone;
    chrome.stderr.destroy();
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 15, retryDelay: 200 });
    } catch (error) {
      // On Windows a helper process of Chrome can hold its folder longer than Chrome lives. The site is not to blame for that.
      if (process.platform !== 'win32') throw error;
      console.warn(`left behind: ${profile} (${error.code})`);
    }
  }
}

const pageCount = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;

module.exports = { withChrome, pageCount };
