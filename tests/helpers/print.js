'use strict';

// Prints pages of the site in headless Chrome. Returns null when Chrome is not installed.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const PAPERS = { A4: [8.27, 11.69], Letter: [8.5, 11] }; // inches
const TIMEOUT = (Number(process.env.CHROME_TIMEOUT) || 30) * 1000; // the same variable as in tools/layout_audit.mjs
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

// Calls work(open): open(route, theme) returns { evaluate(code), media(name), print({ paper, margin }) }; print returns the PDF.
// The margin is in inches, without it Chrome takes its own.
async function withChrome(work) {
  const file = findChrome();
  if (!file) return null;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'memo-print-'));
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

    return await work(async (route, theme = 'dark') => {
      const { targetId } = await send('Target.createTarget', { url: site + route });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const evaluate = async expression => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
        return result.value;
      };
      // A question asked while the tab still changes to the page is lost, so it is asked again.
      const isReady = () => evaluate(`document.readyState === 'complete' && document.querySelector('main h1') !== null`).catch(() => false);
      for (const end = Date.now() + TIMEOUT / 3; !(await isReady());) {
        if (Date.now() > end) throw new Error(`${route} did not open`);
        await new Promise(resolve => { setTimeout(resolve, 50); });
      }
      await evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
      return {
        evaluate,
        media: name => send('Emulation.setEmulatedMedia', { media: name }, sessionId),
        async print({ paper, margin }) {
          const [paperWidth, paperHeight] = PAPERS[paper];
          const margins = margin === undefined ? {} : { marginTop: margin, marginBottom: margin, marginLeft: margin, marginRight: margin };
          const { data } = await send('Page.printToPDF', { paperWidth, paperHeight, ...margins }, sessionId);
          return Buffer.from(data, 'base64');
        }
      };
    });
  } finally {
    socket?.close();
    chrome.kill('SIGKILL');
    await gone;
    chrome.stderr.destroy();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

const pageCount = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;

module.exports = { withChrome, pageCount };
