#!/usr/bin/env node
// Opens every page of the course in headless Chrome and reports broken layout.
// Exit code: 0 no violations, 1 violations, 2 Chrome not found, 3 the audit itself could not be completed.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const USAGE = `node tools/layout_audit.mjs [--routes "#/,#/1/3"] [--widths 320,375,768,1024,1280,1366x640,1440,1920] [--themes dark,light]
    [--font NAME_OR_FILE] [--code-font NAME_OR_FILE] [--text 150] [--shard 1/3] [--shots DIR] [--state FILE] [--inject FILE]… [--url FILE_OR_URL]
Without --routes: all pages, all steps of all chapters, and the interactive states.
--widths: 1366x640 is a width with a height, here the window of a small laptop. Without a height the window is as high as usual.
--text 150: the reader has set the text of the browser to 150 %.
--font: measures the site with this font instead of the system one, for texts and for code: "Verdana", or a list of names
  like in CSS, or a file with a font. --code-font: another one for code. A font that is not there stops the audit with code 3.
--shard 2/3: only the second third of the pages and states. The parts can run at the same time, together they are everything.
--state FILE: JSON that is put into localStorage before the page loads.
--inject FILE: a script that runs in the page before app.js, for example a chapter that is not on the site. Can be repeated.
tools/audit_states.js, if it exists, is always injected last.
CHROME_TIMEOUT: seconds to wait for one answer of Chrome, 30 by default.
CHROME_SLOWDOWN: 6 makes the pages run six times slower, as on a busy machine: for tests that depend on time.
Output: route | width | theme | rule | selector | detail`;

const STORAGE_KEY = 'agent-said-done:v1';
const BROKEN_KEY = 'agent-said-done:broken'; // the site moves a state it cannot read here
const TABS = 6;
const TEXT = 16; // px, the text of a browser before the reader changes it
const TIMEOUT = (Number(process.env.CHROME_TIMEOUT) || 30) * 1000; // one answer of Chrome; slow machines raise it
const SLOWDOWN = Number(process.env.CHROME_SLOWDOWN) || 1;
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
const STATES_FILE = path.join(import.meta.dirname, 'audit_states.js');
const WAIT_FILE = path.join(import.meta.dirname, 'audit_wait.js');

// ---------- Interactive states of the site shell ----------
// Pages can add their own: Course.auditStates = [{ route, name, run() }].
// run() works in the page, may be async, and returns false when the state does not exist at this width.
// A state that returns false at every width stops the audit with code 3, unless it says optional: true.

const SHELL_STATES = [
  {
    route: '#/',
    name: 'drawer',
    optional: true, // only the widths from 1100 px have no drawer, and --widths may ask for nothing else
    run() {
      if (matchMedia('(min-width: 68.75em)').matches) return false;
      const button = document.querySelector('[data-menu]');
      if (!button.checkVisibility()) throw new Error('the menu button is not visible');
      button.click();
      if (!document.querySelector('[data-drawer]').open) throw new Error('the drawer did not open');
    }
  },
  {
    route: '#/',
    name: 'reset',
    run() {
      document.querySelector('[data-reset]').click();
      if (!document.querySelector('dialog.dialog[open]')) throw new Error('the dialog did not open');
    }
  }
];

// ---------- Rules. This function is sent to the page, so it uses nothing from this file ----------

function auditPage(width) {
  const TOLERANCE = 1; // px past an edge
  const CROSSING = 1.5; // px of overlap in both directions; adjacent 1 px borders may lie on each other
  const TRIM = 0.12; // share of a line's height above and below the letters
  const MAX_STRIP = 24; // px: a gap this high shows whole lines of text
  const MIN_TEXT = 12;
  const LABEL_AIR = { side: 4, end: 1.5 }; // px between the letters of a label and an edge: beside them, above and below them
  const MIN_HEIGHT = 40;
  const MIN_WIDTH = 24;
  const LABEL_PARTS = 'defs, symbol, clipPath, mask, pattern, marker';

  const found = [];
  const reported = new Set();
  const height = window.innerHeight;
  const page = document.documentElement;
  const modal = [...document.querySelectorAll('dialog:modal')].pop() || null;
  const root = modal || document.body;
  const elements = [root, ...root.querySelectorAll('*')];
  const styles = new Map();
  const px = value => Math.round(value * 10) / 10;

  function style(el) {
    if (!styles.has(el)) styles.set(el, getComputedStyle(el));
    return styles.get(el);
  }

  // The shortest readable path that points to one element only.
  function selector(el) {
    const parts = [];
    for (let node = el; node && node !== page; node = node.parentElement) {
      let part = node.localName;
      if (node.id) part += `#${CSS.escape(node.id)}`;
      else part += [...node.classList].slice(0, 2).map(name => `.${CSS.escape(name)}`).join('');
      const twins = node.parentElement ? [...node.parentElement.children].filter(item => item.matches(part)) : [];
      if (twins.length > 1) part += `:nth-child(${[...node.parentElement.children].indexOf(node) + 1})`;
      parts.unshift(part);
      if (node.id || document.querySelectorAll(parts.join(' > ')).length === 1) break;
    }
    return parts.join(' > ');
  }

  function quote(text) {
    const short = text.replace(/\s+/g, ' ').trim();
    return `"${short.length > 40 ? `${short.slice(0, 39)}…` : short}"`;
  }

  function report(rule, el, detail) {
    const name = selector(el);
    if (reported.has(rule + name)) return;
    reported.add(rule + name);
    found.push({ rule, selector: name, detail });
  }

  // ---------- Geometry ----------

  const area = r => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const plain = r => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  const cut = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
  const crossing = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > CROSSING && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > CROSSING;
  const within = (inner, outer) => !past(inner, outer).length;

  // How far a rectangle sticks out of another one, for example ["right by 12 px"].
  function past(r, box, sides = ['left', 'right', 'top', 'bottom']) {
    const by = { left: box.left - r.left, right: r.right - box.right, top: box.top - r.top, bottom: r.bottom - box.bottom };
    return sides.filter(side => by[side] > TOLERANCE).map(side => `${side} by ${px(by[side])} px`);
  }

  function trimmed(r) {
    const trim = (r.bottom - r.top) * TRIM;
    return { left: r.left, right: r.right, top: r.top + trim, bottom: r.bottom - trim };
  }

  function paddingBox(el) {
    const r = el.getBoundingClientRect();
    const s = style(el);
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(s[`border${side}Width`]) || 0);
    return { left: r.left + left, top: r.top + top, right: r.right - right, bottom: r.bottom - bottom };
  }

  function contentBox(el) {
    const r = paddingBox(el);
    const s = style(el);
    return { left: r.left + parseFloat(s.paddingLeft), top: r.top + parseFloat(s.paddingTop), right: r.right - parseFloat(s.paddingRight), bottom: r.bottom - parseFloat(s.paddingBottom) };
  }

  // ---------- What an element is ----------

  // Text that is hidden from the eye but kept for screen readers.
  const hiddenCache = new Map();
  function forReadersOnly(el) {
    if (!el || el === page) return false;
    if (!hiddenCache.has(el)) {
      const s = style(el);
      const tiny = s.overflowX !== 'visible' && el.offsetWidth <= 1 && el.offsetHeight <= 1;
      hiddenCache.set(el, tiny || s.clipPath.startsWith('inset(50%') || forReadersOnly(el.parentElement));
    }
    return hiddenCache.get(el);
  }

  const visibleCache = new Map();
  function visible(el) {
    if (!visibleCache.has(el)) {
      visibleCache.set(el, el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !forReadersOnly(el) && !el.closest(LABEL_PARTS));
    }
    return visibleCache.get(el);
  }

  const inSvg = el => el instanceof SVGElement && Boolean(el.ownerSVGElement);
  const isInline = el => ['inline', 'contents'].includes(style(el).display);
  const isMedia = el => el.matches('svg, img, canvas, video, progress, meter') && !inSvg(el);
  const hasColour = value => !/^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/.test(value);

  const isFilled = el => hasColour(style(el).backgroundColor) || style(el).backgroundImage !== 'none';

  // One visible border is enough: a quote with a line on the left is a box too.
  function hasBox(el) {
    const s = style(el);
    return isFilled(el) || s.boxShadow !== 'none'
      || ['Top', 'Right', 'Bottom', 'Left'].some(side => parseFloat(s[`border${side}Width`]) > 0 && hasColour(s[`border${side}Color`]));
  }

  const isChoice = el => el.matches('input[type=checkbox], input[type=radio]');
  const isField = el => el.matches('input:not([type=hidden]), select, textarea');

  // Buttons, fields and links that look like buttons. A link inside a sentence is text.
  function isControl(el) {
    if (el.matches('button, summary, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=option], [role=menuitem], [role=slider]') || isField(el)) return true;
    if (el.matches('label')) return Boolean(el.control && isChoice(el.control));
    if (!el.matches('a[href]')) return false;
    if (inSvg(el)) return true;
    const s = style(el);
    const styled = hasBox(el) || parseFloat(s.paddingTop) > 0;
    return s.display === 'inline' || s.display === 'inline-block' ? styled && parseFloat(s.paddingLeft) > 0 : true;
  }

  const scrolls = (el, axis) => ['auto', 'scroll'].includes(style(el)[`overflow${axis}`]);
  const cuts = (el, axis) => ['hidden', 'clip'].includes(style(el)[`overflow${axis}`]);
  const isPageBox = el => el === document.body || el === page;

  // A box may slide sideways only when the reader can see it. Code in <pre> shows it by its cut lines, but a table that is cut
  // at the edge looks complete. So any other box needs a sign: data-scroll-x="id" names a visible element that says there is more.
  function maySlideSideways(el) {
    if (el.matches('pre')) return true;
    const sign = document.getElementById(el.dataset.scrollX);
    return Boolean(sign) && visible(sign);
  }

  // data-overlap-ok="reason" allows the marked element, with everything in it, to lie over what is outside it.
  function overlapAllowed(a, b) {
    const one = (inner, other) => {
      const marked = inner.closest('[data-overlap-ok]:not([data-overlap-ok=""])');
      return Boolean(marked) && !marked.contains(other);
    };
    return one(a, b) || one(b, a);
  }

  // ---------- Text ----------

  // One rectangle per rendered line of every text node.
  function textLines() {
    const lines = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const el = node.parentElement;
      const text = node.data;
      if (!text.trim() || el instanceof SVGElement || !visible(el)) continue;
      // Kept spaces may hang over the edge at the end of a wrapped line, so there only the words count.
      const pieces = style(el).whiteSpace.startsWith('pre') ? [...text.matchAll(/\S+/g)].map(match => [match.index, match.index + match[0].length])
        : [[text.length - text.trimStart().length, text.trimEnd().length]];
      for (const [start, end] of pieces) {
        range.setStart(node, start);
        range.setEnd(node, end);
        for (const r of range.getClientRects()) {
          if (r.width > 0.5 && r.height > 0.5) lines.push({ kind: 'text', el, text, rect: trimmed(r) });
        }
      }
    }
    return lines;
  }

  // One four-corner outline per line of an SVG label, exact for rotated and isometric text.
  function labelLines(el) {
    const matrix = el.getScreenCTM();
    if (!matrix) return [];
    const boxes = [];
    if (el.querySelector('textPath')) boxes.push(plain(DOMRect.fromRect(el.getBBox())));
    else {
      for (let i = 0; i < el.getNumberOfChars(); i += 1) {
        const char = plain(DOMRect.fromRect(el.getExtentOfChar(i)));
        const size = char.bottom - char.top;
        if (!size || char.right <= char.left) continue;
        const line = boxes.at(-1);
        const sameLine = line && Math.abs(line.top - char.top) < size / 2 && char.left > line.right - size && char.left < line.right + 2 * size;
        if (sameLine) Object.assign(line, { right: Math.max(line.right, char.right), top: Math.min(line.top, char.top), bottom: Math.max(line.bottom, char.bottom) });
        else boxes.push(char);
      }
    }
    return boxes.map(box => {
      const r = trimmed(box);
      const quad = [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]]
        .map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix));
      return { kind: 'text', el, text: el.textContent, quad, rect: around(quad) };
    });
  }

  function around(points) {
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  }

  // A point of the outline: u goes along the line, v across it, both from 0 to 1.
  function at([a, b, c, d], u, v) {
    const mix = key => (a[key] * (1 - u) + b[key] * u) * (1 - v) + (d[key] * (1 - u) + c[key] * u) * v;
    return { x: mix('x'), y: mix('y') };
  }

  // Do two outlines cross by more than the allowed distance? (Separating axis test.)
  function quadsCross(first, second) {
    for (const quad of [first, second]) {
      for (let i = 0; i < 2; i += 1) {
        const dx = quad[i + 1].x - quad[i].x;
        const dy = quad[i + 1].y - quad[i].y;
        const size = Math.hypot(dx, dy) || 1;
        const span = points => points.map(p => (p.x * -dy + p.y * dx) / size);
        const [a, b] = [span(first), span(second)];
        if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= CROSSING) return false;
      }
    }
    return true;
  }

  // ---------- Scrolling ----------

  const scrollers = elements.filter(el => !isPageBox(el) && visible(el) && scrolls(el, 'Y') && el.scrollHeight > el.clientHeight + 1);

  function scrollAll(toEnd) {
    window.scrollTo({ top: toEnd ? page.scrollHeight : 0, behavior: 'instant' });
    for (const el of scrollers) el.scrollTo({ top: toEnd ? el.scrollHeight : 0, behavior: 'instant' });
  }

  // Runs a check while the element is in the window, then puts every scroll position back.
  function whileInView(el, check) {
    const before = [[page, page.scrollTop], ...scrollers.map(item => [item, item.scrollTop])];
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const result = check();
    for (const [item, top] of before) item.scrollTo({ top, behavior: 'instant' });
    return result;
  }

  // Elements painted over the given element at a point.
  function above(el, point) {
    const stack = document.elementsFromPoint(point.x, point.y);
    const index = stack.findIndex(item => item === el || el.contains(item));
    return stack.slice(0, Math.max(index, 0)).filter(item => !item.contains(el));
  }

  // ---------- Rules ----------

  function checkWindow() {
    const cutByPage = [page, document.body].some(el => cuts(el, 'X'));
    const wide = Math.max(page.scrollWidth, cutByPage ? document.body.scrollWidth : 0);
    if (wide <= width + TOLERANCE) return;
    let widest = null;
    for (const el of document.body.querySelectorAll('*')) {
      if (!visible(el) || inSvg(el)) continue;
      const { right } = el.getBoundingClientRect();
      if (right > width + TOLERANCE && right <= wide + TOLERANCE && (!widest || right >= widest.right)) widest = { el, right };
    }
    report('h-scroll', widest ? widest.el : document.body, `the page is ${px(wide)} px wide in a ${width} px window`);
  }

  const clippedText = new Set();

  function checkClipped(lines) {
    for (const { el, text, rect } of lines) {
      let r = rect;
      let own = true;
      for (let box = el; box && !isPageBox(box); box = box.parentElement) {
        if (isInline(box)) continue;
        const border = box.getBoundingClientRect();
        const inner = paddingBox(box);
        const sides = [];
        for (const [axis, pair] of [['X', ['left', 'right']], ['Y', ['top', 'bottom']]]) {
          if (scrolls(box, axis)) r = { ...r, ...Object.fromEntries(pair.map(side => [side, cut(r, inner)[side]])) };
          else if (cuts(box, axis)) sides.push(...past(r, inner, pair));
          else if (own || isControl(box)) sides.push(...past(r, border, pair));
        }
        if (sides.length) clippedText.add(el);
        if (sides.length) report('clipped', box, `text ${quote(text)} goes past ${sides.join(', ')}`);
        if (sides.length || r.right <= r.left || r.bottom <= r.top || box === root) break;
        own = false;
      }
    }

    for (const el of elements) {
      if (!visible(el) || el instanceof SVGElement || isPageBox(el) || isInline(el)) continue;
      const s = style(el);
      const wide = el.scrollWidth > el.clientWidth + TOLERANCE;
      const high = el.scrollHeight > el.clientHeight + TOLERANCE;
      const sizes = `content ${el.scrollWidth}x${el.scrollHeight} in a box of ${el.clientWidth}x${el.clientHeight} px`;
      if (isField(el)) checkField(el, s);
      else if (el.matches('.rail, h1, h2, h3, h4, h5, h6, button, .button, [role=button]')) {
        if ((wide && s.overflowX !== 'visible') || (high && s.overflowY !== 'visible')) report('clipped', el, sizes);
      } else if (cuts(el, 'X') && el.textContent.trim() && ((wide && s.textOverflow !== 'clip') || (high && s.webkitLineClamp !== 'none'))) {
        report('clipped', el, `text is shortened: ${sizes}`);
      } else if (wide && scrolls(el, 'X') && !maySlideSideways(el)) {
        report('clipped', el, `scrolls sideways: ${sizes}; if this is intended, use pre, or data-scroll-x with the id of a visible sign`);
      }
    }
  }

  // The hint of an empty field, the chosen option and a read-only value have to fit; typed text may scroll.
  function checkField(el, s) {
    const text = el.matches('select') ? (el.selectedOptions[0] || {}).text
      : el.value ? (el.readOnly || el.matches('[type=button], [type=submit], [type=reset]') ? el.value : '') : el.placeholder;
    if (!text) return;
    const room = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (el.matches('textarea')) {
      if (el.scrollHeight > el.clientHeight + TOLERANCE) report('clipped', el, `${quote(text)} needs ${el.scrollHeight} px of height, the field has ${el.clientHeight}`);
      return;
    }
    const brush = document.createElement('canvas').getContext('2d');
    brush.font = s.font;
    const needed = brush.measureText(text).width;
    if (needed > room + TOLERANCE) report('clipped', el, `${quote(text)} needs ${px(needed)} px, the field has ${px(room)}`);
  }

  function checkOutside(lines) {
    const textOwners = new Set(lines.map(line => line.el).filter(el => !clippedText.has(el))); // one report per text is enough
    const flagged = new Set();
    const pageCuts = [page, document.body].some(el => cuts(el, 'X'));

    for (const el of elements) {
      if (!visible(el) || inSvg(el) || isPageBox(el)) continue;
      const scroller = scrolls(el, 'X') || scrolls(el, 'Y');
      if (!(textOwners.has(el) || scroller || isMedia(el) || isControl(el) || (!isInline(el) && hasBox(el)))) continue;
      const r = el.getBoundingClientRect();
      if (!area(r)) continue;
      const { position } = style(el);
      const free = { X: true, Y: true }; // false once a scrolling parent takes care of the axis
      let box = el === root || position === 'fixed' ? null : el.parentElement;
      let ancestorFlagged = false;
      for (; box && !isPageBox(box); box = box === root ? null : box.parentElement) {
        if (flagged.has(box)) ancestorFlagged = true;
        if (ancestorFlagged) break;
        const cutsAny = cuts(box, 'X') || cuts(box, 'Y');
        if (!isInline(box) && (cutsAny || hasBox(box) || box.matches('dialog, .card, .lesson__stage, .rail'))) {
          const sides = past(r, box.getBoundingClientRect(), [...(free.X && !scrolls(box, 'X') ? ['left', 'right'] : []), ...(free.Y && !scrolls(box, 'Y') ? ['top', 'bottom'] : [])]);
          if (sides.length && !overlapAllowed(el, box)) {
            flagged.add(el);
            report('outside', el, `goes past ${selector(box)}: ${sides.join(', ')}`);
          }
          free.X &&= !scrolls(box, 'X');
          free.Y &&= !scrolls(box, 'Y');
          break;
        }
        if (scrolls(box, 'X')) free.X = false;
        if (scrolls(box, 'Y')) free.Y = false;
        if (style(box).position === 'fixed') break;
      }
      if (ancestorFlagged || flagged.has(el)) continue;

      // The window: sideways always, up and down for what cannot be scrolled to.
      const pinned = el === modal || position === 'fixed' || el.matches(':popover-open');
      const sides = [];
      if (free.X) sides.push('left', ...(pinned || pageCuts ? ['right'] : []));
      if (pinned) sides.push('top', 'bottom');
      const view = { left: 0, top: 0, right: width, bottom: height };
      const over = past(r, view, sides);
      if (!pinned && free.Y && !modal && r.top + window.scrollY < -TOLERANCE) over.push(`top by ${px(-r.top - window.scrollY)} px`);
      if (over.length) {
        flagged.add(el);
        report('outside', el, `goes past the window: ${over.join(', ')}`);
      }
    }

    for (const svg of elements.filter(el => el.matches('svg') && !inSvg(el) && visible(el))) {
      const frame = svg.getBoundingClientRect();
      for (const shape of svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, image, use')) {
        if (!visible(shape) || !isPainted(shape) || isClipped(shape, svg) || overlapAllowed(shape, svg)) continue;
        let r = shape.getBoundingClientRect();
        if (within(r, frame)) continue;
        if (shape instanceof SVGGeometryElement) r = outline(shape); // the first box is too big for slanted shapes
        const sides = past(r, frame);
        if (sides.length) report('outside', shape, `is cut by the edge of the drawing: ${sides.join(', ')}`);
      }
    }
  }

  function isPainted(shape) {
    if (!(shape instanceof SVGGeometryElement)) return true;
    const s = style(shape);
    return ['fill', 'stroke'].some(paint => s[paint] !== 'none' && hasColour(s[paint]) && Number(s[`${paint}Opacity`]) > 0);
  }

  function isClipped(shape, svg) {
    for (let el = shape; el !== svg; el = el.parentElement) {
      if (style(el).clipPath !== 'none' || style(el).maskImage !== 'none') return true;
    }
    return false;
  }

  function outline(shape) {
    const matrix = shape.getScreenCTM();
    const length = shape.getTotalLength();
    return around(Array.from({ length: 201 }, (_, i) => shape.getPointAtLength(length * i / 200).matrixTransform(matrix)));
  }

  // Everything that must not lie on something else: lines of text, controls, and boxes with a visible edge or a picture.
  function overlapItems() {
    const labels = elements.filter(el => el.matches('text') && visible(el)).flatMap(labelLines);
    const items = [...textLines(), ...labels];
    for (const el of elements) {
      if (el === root || !visible(el) || (inSvg(el) && !isControl(el))) continue;
      const control = isControl(el);
      if (!control && !isMedia(el) && (isInline(el) || !hasBox(el))) continue;
      const rect = plain(el.getBoundingClientRect());
      if (area(rect)) items.push({ kind: control ? 'control' : 'box', el, text: el.textContent, rect });
    }
    for (const item of items) {
      item.pin = pinOf(item.el);
      item.layer = item.el.closest('dialog:modal, :popover-open');
    }
    return items;
  }

  // A sticky bar with a top edge stands in the text like everything else until the page has scrolled it to that edge.
  function waitsInText(node) {
    const { position, top, bottom } = style(node);
    return position === 'sticky' && top !== 'auto' && bottom === 'auto' && node.getBoundingClientRect().top > parseFloat(top) + 1;
  }

  // The nearest parent that stays in place while the page scrolls.
  function pinOf(el) {
    for (let node = el; node && node !== root && node !== page; node = node.parentElement) {
      if (['sticky', 'fixed'].includes(style(node).position) && !waitsInText(node)) return node;
    }
    return null;
  }

  // A pinned bar may cover the middle of a long page, but not its beginning (a top bar) or its end (a bottom bar).
  function pinMatters(pin, atEnd) {
    const s = style(pin);
    if (s.position === 'sticky') return atEnd ? s.bottom !== 'auto' : s.top !== 'auto';
    const r = pin.getBoundingClientRect();
    if (r.bottom - r.top > height / 2) return true;
    return atEnd === (r.top + r.bottom > height);
  }

  // The part of an item that is not scrolled away or cut off by parents the other item does not have.
  function shown(item, other) {
    let r = item.rect;
    for (let box = item.el.parentElement; box && !box.contains(other.el); box = box.parentElement) {
      if (isPageBox(box) || isInline(box)) continue;
      const inner = paddingBox(box);
      if (style(box).overflowX !== 'visible') r = cut(r, { ...inner, top: -Infinity, bottom: Infinity });
      if (style(box).overflowY !== 'visible') r = cut(r, { ...inner, left: -Infinity, right: Infinity });
      if (style(box).position === 'fixed') break;
    }
    return r;
  }

  function isOver(top, under) {
    return whileInView(under.el, () => {
      const lines = under.el instanceof SVGElement || under.kind !== 'text' ? [under.el.getBoundingClientRect()] : [...under.el.getClientRects()];
      return lines.some(r => [0.1, 0.3, 0.5, 0.7, 0.9].some(share => above(under.el, { x: r.left + (r.right - r.left) * share, y: (r.top + r.bottom) / 2 })
        .some(el => top.el.contains(el) && (inSvg(el) || el.matches('img, canvas, video') || (!el.matches('svg') && isFilled(el))))));
    });
  }

  // A caption may lie on a picture, but a filled box or button must not hide most of it.
  function hidesPicture(top, under) {
    return isMedia(under.el) && !isMedia(top.el) && area(cut(top.rect, under.rect)) > area(under.rect) / 2 && isOver(top, under);
  }

  function collide(a, b) {
    const text = a.kind === 'text' && b.kind === 'text';
    if (a.el === b.el && Math.abs(a.rect.top - b.rect.top) < 1) return false; // pieces of one line
    if (text && a.quad && b.quad) return false; // two labels: see svg-text
    if (!text && (a.el.contains(b.el) || b.el.contains(a.el))) return false;
    if (!crossing(a.rect, b.rect) || !crossing(shown(a, b), shown(b, a))) return false;
    if (a.kind !== 'box' && b.kind !== 'box') return true;
    // Something that lies completely on a box is fine unless the box hides it.
    const [box, item] = a.kind === 'box' && (b.kind !== 'box' || area(a.rect) >= area(b.rect)) ? [a, b] : [b, a];
    if (item.kind === 'control' && within(box.rect, item.rect)) {
      return (isField(item.el) && crossing(box.rect, contentBox(item.el))) || hidesPicture(item, box); // an icon in a field is fine
    }
    if (!within(item.rect, box.rect)) return true;
    return item.kind === 'box' ? hidesPicture(a, b) || hidesPicture(b, a) : isOver(box, item);
  }

  function checkOverlap(items, atEnd) {
    items.forEach((a, index) => {
      for (const b of items.slice(index + 1)) {
        if (a.layer !== b.layer) continue;
        if (a.pin === b.pin) {
          if (atEnd) continue;
        } else if (a.pin && b.pin ? false : !pinMatters(a.pin || b.pin, atEnd)) continue;
        if (!collide(a, b) || overlapAllowed(a.el, b.el)) continue;
        const what = item => `${item.kind}${item.text.trim() ? ` ${quote(item.text)}` : ''}`;
        const where = atEnd ? ' at the end of the page' : '';
        report('overlap', b.el, `${what(b)} and ${what(a)} (${selector(a.el)}) lie on each other${where}`);
      }
    });
  }

  // A bar that sticks to an edge, checked in the middle of a scroll. The text that goes by has to be covered by the bar,
  // and no strip of cut-off letters may show between the bar and the edge or another bar.
  function checkStuckBars(lines) {
    for (const bar of elements) {
      if (style(bar).position !== 'sticky' || !visible(bar) || !bar.checkVisibility()) continue;
      const side = ['top', 'bottom'].find(name => style(bar)[name] !== 'auto');
      if (!side) continue;
      let box = bar.parentElement;
      while (!isPageBox(box) && !scrolls(box, 'Y')) box = box.parentElement;
      if (isPageBox(box)) box = page;
      const end = box.scrollHeight - box.clientHeight;
      if (end <= TOLERANCE) continue;

      // Somewhere in the middle of the scroll the bar stays where it is while the text moves on.
      const goTo = top => box.scrollTo({ top, behavior: 'instant' });
      const before = box.scrollTop;
      const place = () => bar.getBoundingClientRect()[side];
      const middle = [0.5, 0.7, 0.3, 0.85, 0.15, 0.95].map(share => end * share).find(top => {
        goTo(top - 2);
        const first = place();
        goTo(top + 2);
        return Math.abs(place() - first) < 1;
      });
      if (middle === undefined) {
        goTo(before);
        continue;
      }
      const stuck = plain(bar.getBoundingClientRect());
      const isStuck = () => Math.abs(place() - stuck[side]) < 1;

      const passing = lines.filter(({ el, rect }) => box.contains(el) && !pinOf(el) && Math.min(rect.right, stuck.right) - Math.max(rect.left, stuck.left) > CROSSING);
      for (const target of [stripBeside(bar, stuck, side, box), ...(isFilled(bar) ? [] : ownText(bar))].filter(Boolean)) {
        const seen = passing.find(line => showsAt(line, target, { box, end, before, goTo, isStuck }));
        if (!seen) continue;
        report('overlap', bar, target.strip ? `letters of ${quote(seen.text)} show in a strip of ${px(target.bottom - target.top)} px beside the bar while it is stuck`
          : `${quote(seen.text)} shows through the bar under ${quote(target.text)} while it is stuck`);
        break;
      }
      goTo(before);
    }
  }

  // The gap between a stuck bar and the edge it sticks to, when it is too low for a whole line of text.
  function stripBeside(bar, stuck, side, box) {
    const view = box === page ? { left: 0, top: 0, right: width, bottom: height } : cut(paddingBox(box), { left: 0, top: 0, right: width, bottom: height });
    const x = (stuck.left + stuck.right) / 2;
    const away = side === 'top' ? -1 : 1;
    let size = 0;
    for (; size < MAX_STRIP; size += 1) {
      const y = stuck[side] + away * (size + 0.5);
      const isOpen = y > view.top && y < view.bottom && !document.elementsFromPoint(x, y).some(el => !el.contains(bar) && ['sticky', 'fixed'].includes(style(el).position));
      if (!isOpen) break;
    }
    if (size <= TOLERANCE || size === MAX_STRIP) return null;
    const [top, bottom] = side === 'top' ? [stuck.top - size, stuck.top] : [stuck.bottom, stuck.bottom + size];
    return { left: stuck.left, right: stuck.right, top, bottom, strip: true };
  }

  const ownText = bar => textLines().filter(({ el }) => bar.contains(el)).map(({ rect, text }) => ({ ...rect, text }));

  // Scrolls a line of text to the target and looks whether it can be seen there. `line` was measured at the beginning of the scroll.
  function showsAt({ el, rect }, target, { box, end, before, goTo, isStuck }) {
    const left = Math.max(rect.left, target.left);
    const right = Math.min(rect.right, target.right);
    if (right - left <= CROSSING) return false;
    const y = (target.top + target.bottom) / 2;
    const top = before + (rect.top + rect.bottom) / 2 - y;
    if (top <= 0 || top >= end) return false;
    goTo(top);
    const point = { x: (left + right) / 2, y };
    return isStuck() && document.elementsFromPoint(point.x, point.y).includes(el) && !above(el, point).some(isFilled);
  }

  function checkLabels() {
    const labels = elements.filter(el => el.matches('text') && visible(el));
    const lines = labels.flatMap(labelLines);
    const plates = elements.filter(el => el.matches('svg [data-plate]') && visible(el));

    lines.forEach((line, index) => {
      const { el, quad, rect, text } = line;
      const name = quote(text);
      for (let svg = el.ownerSVGElement; svg; svg = svg.ownerSVGElement) {
        const { baseVal } = svg.viewBox;
        const matrix = svg.getScreenCTM();
        let frame = svg.getBoundingClientRect();
        if (baseVal && baseVal.width && matrix) {
          const { x, y, width: w, height: h } = baseVal;
          frame = cut(frame, around([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => new DOMPoint(a, b).matrixTransform(matrix))));
        }
        const sides = past(rect, frame);
        if (sides.length) report('svg-text', el, `${name} goes past the viewBox: ${sides.join(', ')}`);
      }

      const plate = plateOf(el, quad);
      if (plate && !overlapAllowed(el, plate) && !fits(quad, plate)) {
        const box = plate.getBoundingClientRect();
        report('svg-text', el, `${name} (${px(rect.right - rect.left)}x${px(rect.bottom - rect.top)} px) does not fit its plate ${selector(plate)} (${px(box.width)}x${px(box.height)} px)`);
      } else if (plate && !overlapAllowed(el, plate) && !fits(grown(quad), plate)) {
        report('svg-text', el, `${name} stands closer than ${LABEL_AIR.side} px to the edge of its plate ${selector(plate)}`);
      }
      for (const other of plates) {
        if (other !== plate && !overlapAllowed(el, other) && crossesEdge(quad, other)) report('svg-text', el, `${name} crosses the edge of another plate ${selector(other)}`);
        // Words without a plate, for example on an arrow, need air on all sides.
        else if (!plate && !overlapAllowed(el, other) && crossesEdge(grown(quad), other)) report('svg-text', el, `${name} stands closer than ${LABEL_AIR.side} px to ${selector(other)}`);
      }
      for (const other of lines.slice(index + 1)) {
        if (!overlapAllowed(el, other.el) && quadsCross(quad, other.quad)) report('svg-text', other.el, `${quote(other.text)} crosses ${name} (${selector(el)})`);
      }
      const cover = coverOf(line);
      if (cover) report('svg-text', el, `${name} is covered by ${selector(cover)}`);
      const under = plate ? null : lineUnder(line);
      if (under) report('svg-text', el, `the line ${selector(under)} runs through ${name}`);
    });

    for (const use of elements.filter(el => el.matches('use') && visible(el))) {
      const source = document.querySelector(use.getAttribute('href') || use.getAttribute('xlink:href') || 'none');
      if (source && (source.matches('text') || source.querySelector('text'))) report('svg-text', use, 'text inside <use> cannot be measured; put the label directly into the drawing');
    }
  }

  // A plate is a shape with data-plate in the same group as the label (or in a parent group),
  // or an unmarked <rect> next to the label that holds its centre.
  function plateOf(label, quad) {
    const centre = at(quad, 0.5, 0.5);
    const holds = shape => holdsPoint(shape, centre);
    const smallest = shapes => shapes.sort((a, b) => area(a.getBoundingClientRect()) - area(b.getBoundingClientRect()))[0];
    for (let group = label.parentElement; group && group instanceof SVGElement; group = group.parentElement) {
      const marked = [...group.children].filter(el => el.matches('[data-plate]') && visible(el));
      const holding = marked.filter(holds);
      if (holding.length) return smallest(holding);
      if (marked.length === 1 && group.matches('g')) return marked[0];
      if (!inSvg(group)) break;
    }
    return smallest([...label.parentElement.children].filter(el => el.matches('rect') && visible(el) && isPainted(el) && holds(el))) || null;
  }

  function holdsPoint(shape, point) {
    if (!(shape instanceof SVGGeometryElement)) {
      const r = shape.getBoundingClientRect();
      return point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom;
    }
    return shape.isPointInFill(new DOMPoint(point.x, point.y).matrixTransform(shape.getScreenCTM().inverse()));
  }

  function samples(quad, across, down) {
    const points = [];
    for (let v = 0; v < down; v += 1) for (let u = 0; u < across; u += 1) points.push(at(quad, u / (across - 1), v / (down - 1)));
    return points;
  }

  function fits(quad, plate) {
    const centre = at(quad, 0.5, 0.5);
    return samples(quad, 3, 3).every(p => {
      const far = Math.hypot(centre.x - p.x, centre.y - p.y) || 1;
      const step = Math.min(TOLERANCE, far) / far;
      return holdsPoint(plate, { x: p.x + (centre.x - p.x) * step, y: p.y + (centre.y - p.y) * step });
    });
  }

  // The outline of a label with the air it needs around it. Words on a slanting face are a part of the picture and need none.
  function grown(quad) {
    const [a, b, , d] = quad;
    if (Math.abs(b.y - a.y) > 0.5) return quad;
    const wide = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const high = Math.hypot(d.x - a.x, d.y - a.y) || 1;
    const [u, v] = [LABEL_AIR.side / wide, LABEL_AIR.end / high];
    return [at(quad, -u, -v), at(quad, 1 + u, -v), at(quad, 1 + u, 1 + v), at(quad, -u, 1 + v)];
  }

  // Finds a line that lies directly under the letters of a label, with nothing filled between them.
  function lineUnder({ el, quad, rect }) {
    const isLine = shape => shape.matches('path, line, polyline') && style(shape).fill === 'none' && isPainted(shape);
    const near = shape => { const r = shape.getBoundingClientRect(); return r.right + 1 > rect.left && r.left - 1 < rect.right && r.bottom + 1 > rect.top && r.top - 1 < rect.bottom; };
    const lines = [...el.ownerSVGElement.querySelectorAll('path, line, polyline')]
      .filter(shape => el.compareDocumentPosition(shape) & Node.DOCUMENT_POSITION_PRECEDING && visible(shape) && isLine(shape) && near(shape) && !overlapAllowed(el, shape));
    if (!lines.length) return null;
    return whileInView(el, () => {
      const [first] = labelLines(el).filter(one => Math.abs((one.rect.right - one.rect.left) - (rect.right - rect.left)) < 1 && Math.abs(one.rect.left - rect.left) < 1) || [];
      if (!first) return null;
      const across = Math.ceil(rect.right - rect.left);
      for (let i = 1; i < across; i += 1) {
        const point = at(first.quad, i / across, 0.5);
        const next = document.elementsFromPoint(point.x, point.y).find(item => item !== el && !el.contains(item) && item instanceof SVGElement);
        if (lines.includes(next)) return next;
      }
      return null;
    });
  }

  function crossesEdge(quad, plate) {
    if (!crossing(around(quad), plate.getBoundingClientRect())) return false;
    const inside = samples(quad, 21, 3).filter(p => holdsPoint(plate, p)).length;
    return inside > 0 && !fits(quad, plate);
  }

  // Finds a shape painted over a label. Only shapes that come later in the drawing can be.
  function coverOf({ el, rect }) {
    const svg = el.ownerSVGElement;
    const later = [...svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon, image, use, foreignObject')]
      .filter(shape => el.compareDocumentPosition(shape) & Node.DOCUMENT_POSITION_FOLLOWING && visible(shape) && !overlapAllowed(el, shape));
    // Straight lines have an empty box, so the box is widened a little.
    const near = shape => { const r = shape.getBoundingClientRect(); return r.right + 1 > rect.left && r.left - 1 < rect.right && r.bottom + 1 > rect.top && r.top - 1 < rect.bottom; };
    if (!later.some(near)) return null;
    return whileInView(el, () => {
      for (const { quad } of labelLines(el)) {
        const across = Math.ceil(Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y)) + 1;
        for (const v of [0.2, 0.5, 0.8]) {
          for (let i = 1; i < across; i += 1) {
            const cover = above(el, at(quad, i / across, v)).find(item => later.some(shape => shape.contains(item)));
            if (cover) return cover;
          }
        }
      }
      return null;
    });
  }

  function checkSmallText() {
    const scaleOf = el => {
      const m = el.getScreenCTM();
      return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    };
    for (const el of elements) {
      const hasText = [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
      if (!hasText || !visible(el)) continue;
      const holder = el.closest('foreignObject') || (el.matches('text, text *') ? el.closest('text') : null);
      if (!holder) continue;
      const size = parseFloat(style(el).fontSize) * scaleOf(holder);
      if (size < MIN_TEXT - 0.05) report('small-text', el, `${quote(el.textContent)} is ${px(size)} px high on the screen, at least ${MIN_TEXT} needed`);
    }
  }

  function checkRows() {
    for (const grid of elements.filter(el => el.matches('[data-equal]') && visible(el))) {
      const rows = [];
      for (let cell of grid.children) {
        if (!visible(cell)) continue;
        // <li><div class="card">: the reader sees the card, not the list item.
        while (!hasBox(cell) && cell.children.length === 1 && !isInline(cell.firstElementChild)) cell = cell.firstElementChild;
        const r = cell.getBoundingClientRect();
        if (!area(r)) continue;
        const row = rows.find(items => items.every(item => Math.min(item.r.bottom, r.bottom) - Math.max(item.r.top, r.top) > CROSSING && (item.r.right <= r.left + TOLERANCE || r.right <= item.r.left + TOLERANCE)));
        if (row) row.push({ cell, r });
        else rows.push([{ cell, r }]);
      }
      for (const row of rows) {
        const sizes = row.map(item => item.r.height);
        if (Math.max(...sizes) - Math.min(...sizes) > TOLERANCE) report('row-height', row[sizes.indexOf(Math.max(...sizes))].cell, `heights in one row: ${sizes.map(px).join(', ')} px`);
      }
    }
  }

  // A fade at an edge (data-above, data-below) says that there is more behind it. Checked before anything is scrolled here.
  function checkFades() {
    const more = {
      above: el => el.scrollTop > TOLERANCE,
      below: el => el.scrollTop + el.clientHeight < el.scrollHeight - TOLERANCE
    };
    for (const el of elements) {
      if (!visible(el) || isPageBox(el) || inSvg(el)) continue;
      const canScroll = scrolls(el, 'Y');
      const signed = el.matches('.edges, [data-above], [data-below]');
      if (!signed && (!canScroll || isField(el))) continue;
      for (const [side, isMore] of Object.entries(more)) {
        const marked = el.hasAttribute(`data-${side}`);
        const expected = canScroll && isMore(el);
        const sizes = `content ${el.scrollHeight} px, box ${el.clientHeight} px, scrolled by ${px(el.scrollTop)} px`;
        if (marked && !expected) report('fade', el, `a fade ${side}, but there is nothing more: ${sizes}`);
        if (!marked && expected) report('fade', el, `there is more ${side} without a sign: ${sizes}`);
      }
    }
  }

  function checkTargets() {
    if (width > 768) return;
    for (const el of elements) {
      if (!visible(el) || !isControl(el) || el.matches('[type=file]')) continue;
      const labels = isChoice(el) ? [...el.labels] : [];
      if (labels.some(label => label.contains(el) || visible(label))) continue; // the label is the target
      const r = el.getBoundingClientRect();
      if (!area(r)) continue;
      if (r.height < MIN_HEIGHT - 0.5 || r.width < MIN_WIDTH - 0.5) report('target', el, `${px(r.width)}x${px(r.height)} px, at least ${MIN_WIDTH}x${MIN_HEIGHT} needed`);
    }
  }

  // Hit tests have to see elements that let clicks through.
  const probe = document.createElement('style');
  probe.textContent = '* { pointer-events: auto !important; scroll-behavior: auto !important; }';
  document.head.append(probe);
  try {
    checkFades();
    scrollAll(false);
    const items = overlapItems();
    if (!items.length) return { empty: true, found };
    const lines = items.filter(item => item.kind === 'text' && !item.quad);
    checkWindow();
    checkClipped(lines);
    checkOutside(lines);
    checkOverlap(items, false);
    checkLabels();
    checkSmallText();
    checkRows();
    checkTargets();
    if (items.some(item => item.pin)) {
      scrollAll(true);
      checkOverlap(overlapItems(), true);
    }
    scrollAll(false);
    checkStuckBars(lines);
    return { empty: false, found };
  } finally {
    scrollAll(false);
    probe.remove();
  }
}

// Also runs in the page: waits for fonts and pictures, ends animations, then waits until the page stops changing.
async function settle() {
  const pause = ms => new Promise(resolve => { setTimeout(resolve, ms); });
  await document.fonts.ready;
  await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
  let changed = Date.now();
  const observer = new MutationObserver(() => { changed = Date.now(); });
  observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const deadline = Date.now() + 5000;
  do {
    for (const animation of document.getAnimations()) {
      try {
        animation.finish();
      } catch {
        animation.pause(); // endless animations have no end to jump to
      }
    }
    await window.auditWait.frames(); // on a slow machine a scroll or a new size is reported late, and only then the page changes
    await pause(20);
  } while (Date.now() - changed < 60 && Date.now() < deadline);
  observer.disconnect();
}

// Runs in the page before its own scripts: waits for the tag of app.js and runs the given scripts just before it.
// The parser waits for app.js there, so all other scripts of the site are ready and the site has not started.
function injectBeforeStart(scripts) {
  window.auditInjected = 0;
  const observer = new MutationObserver(() => {
    if (!document.querySelector('script[src$="/app.js"]')) return;
    observer.disconnect();
    for (const { name, code } of scripts) {
      (0, eval)(`${code}\n//# sourceURL=${name}`);
      window.auditInjected += 1;
    }
  });
  observer.observe(document, { subtree: true, childList: true });
}

// Runs in the page before everything else: the site gets other fonts before it measures its first text.
// A name that the browser does not know would be measured with a fallback, so the page says which fonts are real.
function useFonts(fonts) {
  for (const { family, data } of fonts) {
    if (data) document.fonts.add(new FontFace(family, Uint8Array.from(atob(data), char => char.charCodeAt(0))));
  }
  const apply = () => {
    if (!document.documentElement) return false;
    for (const { token, css } of fonts) document.documentElement.style.setProperty(token, css);
    return true;
  };
  if (apply()) return;
  const observer = new MutationObserver(() => { if (apply()) observer.disconnect(); });
  observer.observe(document, { childList: true });
}

// Also in the page: the first name of the list that this browser can draw, or null.
function knownFont(list) {
  const brush = document.createElement('canvas').getContext('2d');
  const width = font => {
    brush.font = `40px ${font}`;
    return brush.measureText('Агент сказал «Готово» 5.10 MWil').width;
  };
  return list.split(',').map(name => name.trim()).find(name => !name.startsWith('"') || ['serif', 'monospace'].every(other => Math.abs(width(`${name}, ${other}`) - width(other)) > 0.01)) || null;
}

// ---------- Chrome ----------

function findChrome() {
  const { CHROME_PATH, PROGRAMFILES, LOCALAPPDATA } = process.env;
  if (CHROME_PATH) return existsSync(CHROME_PATH) ? CHROME_PATH : null;
  const windows = [PROGRAMFILES, process.env['PROGRAMFILES(X86)'], LOCALAPPDATA].filter(Boolean)
    .map(folder => path.join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  return [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    ...windows
  ].find(file => existsSync(file)) || null;
}

function limit(ms, promise, what) {
  let timer;
  const late = new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// Starts Chrome with an empty temporary profile. close() always stops it and deletes the profile.
async function startChrome(file, { text }) {
  // Before anything exists that would have to be cleaned up.
  for (const signal of SIGNALS) process.on(signal, stop);
  const profile = mkdtempSync(path.join(tmpdir(), 'layout-audit-'));
  const chrome = spawn(file, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-component-update',
    '--disable-background-networking', '--use-mock-keychain', '--password-store=basic', '--mute-audio', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--disable-features=MacAppCodeSignClone', ...(text === 100 ? [] : [`--blink-settings=defaultFontSize=${TEXT * text / 100},defaultFixedFontSize=${13 * text / 100}`]), 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const gone = new Promise(resolve => {
    chrome.once('exit', resolve);
    chrome.once('error', resolve);
  });
  const removeProfile = () => rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  const lastResort = () => {
    chrome.kill('SIGKILL');
    try {
      removeProfile();
    } catch {
      // the system cleans its temporary folder
    }
  };
  process.once('exit', lastResort);

  let connection;
  async function shutDown() {
    if (connection) {
      await limit(3000, connection.send('Browser.close'), 'Browser.close').catch(() => {});
      await limit(3000, gone, 'exit').catch(() => {});
    }
    chrome.kill('SIGKILL');
    await gone;
    chrome.stderr?.destroy(); // Google's updater may hold the other end for minutes and would keep this process alive
    removeProfile();
    process.off('exit', lastResort);
    for (const signal of SIGNALS) process.off(signal, stop);
  }
  let closing;
  const close = () => (closing ||= shutDown());

  // The first signal cleans up in order; a second one does not wait for that.
  let stopped = false;
  function stop(signal) {
    const code = 128 + constants.signals[signal];
    if (stopped) process.exit(code);
    stopped = true;
    close().finally(() => process.exit(code));
  }

  try {
    const address = await limit(TIMEOUT, new Promise((resolve, reject) => {
      let log = '';
      chrome.stderr.on('data', data => {
        log += data;
        const match = log.match(/ws:\/\/\S+/);
        if (match) resolve(match[0]);
      });
      gone.then(() => reject(new Error(`Chrome stopped at the start: ${log.trim().slice(-300)}`)));
    }), 'Chrome start');
    connection = await connect(address);
    return { ...connection, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function connect(address) {
  const socket = new WebSocket(address);
  await limit(TIMEOUT, new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('cannot connect to Chrome'));
  }), 'connection');
  const waiting = new Map();
  const listeners = new Map();
  let last = 0;
  let isLost = false;
  let lose;
  const lost = new Promise((resolve, reject) => { lose = reject; });
  lost.catch(() => {}); // it matters only to those who wait for something
  socket.onmessage = ({ data }) => {
    const { id, result, error, method, params, sessionId } = JSON.parse(data);
    if (!id) {
      listeners.get(sessionId)?.(method, params);
      return;
    }
    const call = waiting.get(id);
    waiting.delete(id);
    if (!call) return;
    if (error) call.reject(new Error(`${call.method}: ${error.message}`));
    else call.resolve(result);
  };
  socket.onclose = () => {
    isLost = true;
    lose(new Error('Chrome closed the connection'));
    waiting.clear();
  };
  return {
    lost, // rejects when Chrome is gone
    isLost: () => isLost,
    listen: (sessionId, listener) => listeners.set(sessionId, listener),
    send(method, params = {}, sessionId = undefined) {
      if (isLost) return lost;
      const answer = new Promise((resolve, reject) => {
        last += 1;
        waiting.set(last, { method, resolve, reject });
        socket.send(JSON.stringify({ id: last, method, params, sessionId }));
      });
      return limit(TIMEOUT, Promise.race([answer, lost]), method);
    }
  };
}

// ---------- One browser tab ----------

// Each tab has its own storage, so tabs do not disturb each other.
async function openTab(browser, options) {
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  let errors = [];
  let loaded = () => {};

  browser.listen(sessionId, (method, params) => {
    if (method === 'Page.loadEventFired') loaded();
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text, url } = params.exceptionDetails;
      errors.push({ where: url, text: exception?.description || exception?.value || text });
    }
    if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) {
      errors.push({ where: params.stackTrace?.callFrames[0]?.url, text: params.args.map(arg => arg.value ?? arg.description).join(' ') });
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push({ where: params.entry.url, text: params.entry.text });
  });
  for (const domain of ['Page', 'Runtime', 'Log']) await send(`${domain}.enable`);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (SLOWDOWN > 1) await send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(WAIT_FILE, 'utf8') });
  if (options.fonts.length) await send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol !== 'about:') (${useFonts})(${JSON.stringify(options.fonts)});` });
  let script;

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }

  async function visit(url) {
    const load = new Promise(resolve => { loaded = resolve; });
    const { errorText } = await send('Page.navigate', { url });
    if (errorText) throw new Error(`cannot open ${url}: ${errorText}`);
    await limit(TIMEOUT, Promise.race([load, browser.lost]), `loading ${url}`);
  }

  async function open({ route, width, height, theme }) {
    await visit('about:blank'); // otherwise a new #address would not reload the page
    errors = [];
    if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
    const state = JSON.stringify({ version: 1, tour: true, chapters: {}, ...options.state, theme }); // tour: the guide to the site stays closed
    ({ identifier: script } = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (location.protocol !== 'about:') { localStorage.clear(); localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, ${JSON.stringify(state)}); (${injectBeforeStart})(${JSON.stringify(options.inject)}); }`
    }));
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    // With animations, as most readers see it: settle() jumps to their end, and what they leave behind is checked too.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'prefers-color-scheme', value: theme }] });
    await visit(options.url + route);
    await evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
    await evaluate(`(${settle})()`);
    // The size set in the browser. The page itself is larger on a large screen (tokens.css), so its own size says nothing.
    const size = await evaluate(`(() => {
      const probe = Object.assign(document.createElement('i'), { style: 'position: fixed; font-size: medium' });
      document.body.append(probe);
      const { fontSize } = getComputedStyle(probe);
      probe.remove();
      return parseFloat(fontSize);
    })()`);
    if (options.isCourse && size !== TEXT * options.text / 100) throw new Error(`the text is ${size} px, --text ${options.text} did not work`);
    const injected = await evaluate('window.auditInjected');
    if (injected < options.inject.length && (options.isCourse || options.mustInject)) {
      throw new Error(`${options.inject[injected].name} did not run before app.js: ${errors.map(error => error.text).join('; ') || 'the page has no app.js'}`);
    }
    if (await evaluate(`localStorage.getItem(${JSON.stringify(BROKEN_KEY)}) !== null`)) throw new Error('the site did not accept the state from --state');
    const actual = await evaluate('location.hash');
    if (decodeURI(actual) !== decodeURI(route)) throw new Error(`no such page, the site opened ${actual || '#/'} instead`);
  }

  // The whole page in one picture. The window grows to the page, so a bottom bar stays at the bottom.
  async function shoot(file, { width, height: usual }) {
    const { cssContentSize } = await send('Page.getLayoutMetrics');
    const inDialog = await evaluate(`document.querySelector('dialog:modal') !== null`);
    const height = Math.max(usual, Math.ceil(cssContentSize.height));
    if (!inDialog) await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(data, 'base64'));
  }

  return { open, evaluate, shoot, errors: () => errors };
}

// «1280» or «1366x640»
function readSize(name) {
  const [width, height] = name.split('x').map(Number);
  return { size: name, width, height: height || (width >= 1024 ? 800 : width >= 720 ? 1024 : 812) };
}

// ---------- What to check ----------

// Reads pages, chapters and states from the site itself.
async function plan(tab, options) {
  await tab.open({ route: '', ...readSize('1280'), theme: options.themes[0] });
  const site = await tab.evaluate(`(() => {
    const course = globalThis.Course || {};
    return {
      pages: course.router ? course.router.views.filter(view => view !== 'step').map(view => course.router.href({ view })) : [''],
      steps: course.router ? [...(course.chapters || [])].sort((a, b) => a.number - b.number)
        .flatMap(chapter => chapter.steps.map((step, index) => course.router.href({ view: 'step', chapter: chapter.number, step: index + 1 }))) : [],
      outline: (course.outline || []).length,
      promised: document.querySelectorAll('script[src*="content/chapters/"]').length,
      hasShell: Boolean(course.shell),
      states: (course.auditStates || []).map(({ route, name, optional }, index) => ({ route, name, optional: Boolean(optional), run: 'Course.auditStates[' + index + '].run()' }))
    };
  })()`);
  if (options.isCourse && !site.pages[0]) throw new Error(`the course did not start: ${tab.errors().map(error => error.text).join('; ')}`);
  if (!options.routes && site.outline && !site.steps.length) {
    if (site.promised) throw new Error(`the page loads ${site.promised} chapter files, but the course has no steps`);
    console.error('warning: the course has no steps yet, only the other pages are checked');
  }
  for (const { css } of options.fonts) {
    const known = await tab.evaluate(`(${knownFont})(${JSON.stringify(css)})`);
    if (!known) throw new Error(`Chrome has no font ${css}`);
    console.error(`measured with ${known}`);
  }
  const states = [
    ...(site.hasShell ? SHELL_STATES.map(({ route, name, optional, run }) => ({ route, name, optional, run: `({ ${run} }).run()` })) : []),
    ...site.states
  ];
  const routes = options.routes || [...site.pages, ...site.steps];
  const places = [
    ...routes.map(route => ({ route })),
    ...states.filter(state => !options.routes || options.routes.includes(state.route))
  ];
  const { part, parts } = options.shard;
  return places.filter((place, index) => index % parts === part - 1);
}

async function check(tab, job, options) {
  await tab.open(job);
  const failures = [];
  if (job.run) {
    try {
      if (await tab.evaluate(job.run) === false) return null; // this state does not exist at this width
    } catch (error) {
      failures.push({ rule: 'console', selector: '-', detail: `the state did not open: ${error.message}` });
    }
    await tab.evaluate(`(${settle})()`);
  }
  const { empty, found } = await tab.evaluate(`(${auditPage})(${job.width})`);
  if (options.shots) await tab.shoot(path.join(options.shots, `${fileName(job)}.png`), job); // last: it resizes the window
  if (empty) throw new Error('the page is empty');
  for (const { where, text } of tab.errors()) failures.push({ rule: 'console', selector: where ? path.basename(where) : '-', detail: text });
  return [...found, ...failures];
}

function label({ route, name }) {
  return `${route || '(page)'}${name ? ` [${name}]` : ''}`;
}

function fileName({ route, name, size, theme }) {
  const place = [route.replace(/^#\/?/, '') || 'home', name].filter(Boolean).join('-');
  return `${place.replace(/[^\p{L}\p{N}]+/gu, '-')}-${size}-${theme}`;
}

const GENERIC = /^(?:serif|sans-serif|monospace|system-ui)$/; // every browser has a font for these names

// [{ token, family, css, data }]: a name is used as it is, a file is read and gets a name of its own.
function readFonts({ font, 'code-font': codeFont = font }) {
  return Object.entries({ '--font-text': font, '--font-code': codeFont }).filter(([, value]) => value).map(([token, value]) => {
    const quoted = name => (GENERIC.test(name) ? name : `"${name.replace(/^["']|["']$/g, '')}"`);
    if (!/\.(?:ttf|otf|woff2?)$/i.test(value)) return { token, css: value.split(',').map(name => quoted(name.trim())).join(', ') };
    const family = path.parse(value).name;
    return { token, family, css: `"${family}"`, data: readFileSync(value).toString('base64') };
  });
}

function readShard(text = '1/1') {
  const [, part, parts] = (text.match(/^(\d+)\/(\d+)$/) || []).map(Number);
  if (!part || part > parts) throw new Error('--shard takes the number of the part and how many there are, for example 2/3');
  return { part, parts };
}

function readOptions() {
  const { values } = parseArgs({
    options: {
      ...Object.fromEntries(['routes', 'widths', 'themes', 'shots', 'state', 'url', 'font', 'code-font', 'text', 'shard'].map(name => [name, { type: 'string' }])),
      inject: { type: 'string', multiple: true, default: [] }
    }
  });
  const list = text => text.split(',').map(item => item.trim()).filter(Boolean);
  const site = values.url || path.join(import.meta.dirname, '..', 'index.html');
  const options = {
    routes: values.routes === undefined ? null : list(values.routes),
    sizes: list(values.widths || '320,375,768,1024,1280,1366x640,1440,1920').map(readSize),
    text: Number(values.text || 100),
    themes: list(values.themes || 'dark,light'),
    shots: values.shots,
    fonts: readFonts(values),
    shard: readShard(values.shard),
    state: values.state ? JSON.parse(readFileSync(values.state, 'utf8')) : {},
    inject: [...values.inject, ...(existsSync(STATES_FILE) ? [STATES_FILE] : [])].map(file => ({ name: path.basename(file), code: readFileSync(file, 'utf8') })),
    mustInject: values.inject.length > 0,
    isCourse: !values.url,
    url: /^(https?|file):/.test(site) ? site : pathToFileURL(path.resolve(site)).href
  };
  if (options.routes && !options.routes.length) throw new Error('--routes is empty');
  if (!options.sizes.length || options.sizes.some(({ size, width, height }) => !/^\d+(x\d+)?$/.test(size) || width < 200 || height < 200)) throw new Error('--widths needs whole numbers from 200, or 1366x640');
  if (!Number.isInteger(options.text) || options.text < 50 || options.text > 300) throw new Error('--text needs a whole number of percent from 50 to 300');
  if (!options.themes.length || options.themes.some(theme => !['dark', 'light'].includes(theme))) throw new Error('--themes takes dark and light');
  return options;
}

async function main() {
  const started = Date.now();
  let options;
  try {
    options = readOptions();
  } catch (error) {
    console.error(`${error.message}\n\n${USAGE}`);
    return 3;
  }
  const file = findChrome();
  if (!file) {
    console.error('Google Chrome not found. Install it or set CHROME_PATH.');
    return 2;
  }
  if (options.shots) mkdirSync(options.shots, { recursive: true });

  const browser = await startChrome(file, options);
  try {
    const firstTab = await openTab(browser, options);
    const places = await plan(firstTab, options);
    if (!places.length) throw new Error('nothing to check in this shard');
    const jobs = places.flatMap(place => options.sizes.flatMap(size => options.themes.map(theme => ({ ...place, place, ...size, theme }))));
    const results = [];
    const broken = [];
    let next = 0;
    const work = async tab => {
      while (next < jobs.length) {
        const index = next;
        next += 1;
        const job = jobs[index];
        try {
          results[index] = await check(tab, job, options);
        } catch (error) {
          if (browser.isLost()) return; // reported once below
          broken.push(`${label(job)} | ${job.size} | ${job.theme}: ${error.message}`);
        }
      }
    };
    const workInNewTab = async () => {
      try {
        await work(await openTab(browser, options));
      } catch (error) {
        if (!browser.isLost()) throw error;
      }
    };
    const others = Math.min(TABS, jobs.length) - 1;
    await Promise.all([work(firstTab), ...Array.from({ length: others }, workInNewTab)]);

    if (browser.isLost()) broken.push(`${jobs.length - results.filter(result => result !== undefined).length} views, because Chrome stopped`);
    for (const place of places.filter(item => item.run && !item.optional)) {
      const views = jobs.flatMap((job, index) => (job.place === place ? [results[index]] : []));
      if (views.every(result => result === null)) broken.push(`never opened: ${label(place)}`);
    }

    let violations = 0;
    results.forEach((result, index) => {
      const { size, theme } = jobs[index];
      for (const { rule, selector, detail } of result || []) {
        violations += 1;
        console.log([label(jobs[index]), size, theme, rule, selector, detail].map(part => String(part).replace(/\s+/g, ' ').replaceAll('|', '/')).join(' | '));
      }
    });
    for (const line of broken) console.error(`not checked: ${line}`);
    const checked = results.filter(Boolean).length;
    console.error(`${violations} violations, ${checked} views checked (${places.length} pages and states), ${Math.round((Date.now() - started) / 1000)} s`);
    if (broken.length) return 3;
    return violations ? 1 : 0;
  } finally {
    await browser.close();
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 3;
}
