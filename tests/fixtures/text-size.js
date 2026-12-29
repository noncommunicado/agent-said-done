// A state that opens only in a window of 1366x640 with text of 200 %. Injected by layout-audit.test.js.
globalThis.Course.auditStates = [{
  route: globalThis.Course.stepHref('ch01', 'rule'),
  name: 'window and text',
  run() {
    const seen = [innerWidth, innerHeight, parseFloat(getComputedStyle(document.documentElement).fontSize), matchMedia('(max-width: 43em)').matches].join();
    if (seen !== '1366,640,32,true') throw new Error(`the page sees ${seen}`);
  }
}];
