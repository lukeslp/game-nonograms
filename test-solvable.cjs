/* node test-solvable.cjs [--seeds N] [--out failures.json]
 * Every picture the game ships must have an answer, the page must call the
 * puzzle solved for every grid that matches the clues and for nothing else,
 * and Today's Puzzle must be the same puzzle for everyone on the same
 * calendar date. Checked here by a solver and a rules checker written from
 * the rules in the README and the page header, sharing no code with app.js.
 * app.js itself runs unchanged inside a node:vm context, against a small
 * stand-in for the page built from index.html, with a clock and timers the
 * test controls. Every move goes through the page's own listeners (picker,
 * tool buttons, Enter on a cell, Reset, Get Hint, Today's Puzzle).
 *
 *   - my line solver first: on every line of up to 7 squares, with each
 *     square open, filled or empty, and every clue that fits that length,
 *     it must agree with trying every way to fill the line;
 *   - the 12 stored pictures: rows of equal length, a size label that
 *     matches, and clues on the page equal to the clues I work out myself;
 *   - my solver counts the answers to each picture's clues. The README does
 *     not promise one answer, so a picture with several is printed and
 *     counted, not failed. A picture with none, or whose stored picture is
 *     not an answer, fails. I also print whether line logic alone finishes
 *     each one;
 *   - the win: every answer my solver finds (up to 60 per picture) is
 *     painted on the page and must be called solved, with every clue green,
 *     with the solve recorded once, and with the empty squares left blank,
 *     marked empty, or auto-marked;
 *   - near misses: after every single paint the page's verdict must equal my
 *     checker's, and the painted grid must end up equal to the grid I asked
 *     for. From each answer I flip every square, swap a seeded sample of
 *     filled and empty squares, and repaint a seeded sample of near misses
 *     from a blank grid in random order;
 *   - green clues and pink flags: on seeded random grids a clue is green
 *     exactly when its line matches, and a line flagged as a contradiction
 *     really cannot be finished by filling more squares;
 *   - the clue maker: N seeded random pictures at 5, 10, 12 and 15 go
 *     through the page's own preparePuzzles and must come back with my
 *     clues, and the page must accept each picture as an answer to them;
 *   - hints: every hinted square is filled in the stored picture, and hints
 *     alone finish each picture;
 *   - a hint left pending by a puzzle change or by Reset never paints a
 *     square of the new grid;
 *   - a first solve with no hints is a new best time, and a slower second
 *     solve is not;
 *   - a solve with a difficulty filter set celebrates the puzzle that was
 *     solved and leaves it on the board;
 *   - Today's Puzzle: for every calendar date from 2026 through 2028, at
 *     eight times of day including the seconds around midnight, and at every
 *     minute of each day whose length is not 24 hours (measured, so the
 *     clock changes at midnight in Santiago count too), the page must pick
 *     the puzzle I work out from the calendar date alone. The table of the
 *     puzzles the page loaded is built in child processes under
 *     TZ=Pacific/Kiritimati, UTC, America/Los_Angeles and America/Santiago,
 *     twice each, and must be complete and identical in all of them. "Today"
 *     in app.js is the device's local calendar date
 *     (new Date().toDateString()), so the puzzle changes at local midnight;
 *   - the daily streak: opening Today's Puzzle on consecutive local dates
 *     adds one, the same date changes nothing, a missed date goes back to
 *     one. Checked for all of 2026 through 2028 at nine times of day in each
 *     time zone, plus alternating late and early opens, gaps and double
 *     opens, and, on every day whose length is not 24 hours and the day
 *     after it, an open every ten minutes after an open the day before;
 *   - the streak shown on the page must be the number stored.
 *
 * The default N is 300. The full audit ran --seeds 5000. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFile } = require('node:child_process');

const HERE = __dirname;
const APP_SRC = fs.readFileSync(path.join(HERE, 'app.js'), 'utf8');
const HTML_SRC = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
const ZONES = ['Pacific/Kiritimati', 'UTC', 'America/Los_Angeles', 'America/Santiago'];
const YEARS = [2026, 2027, 2028];

// Named cases that always run. Each is [time zone, instant (UTC), the local
// date of that instant, why]: Today's Puzzle is opened at noon on the local
// date before and then at this instant, and the streak must go from 1 to 2.
const STREAK_REGRESSION = [
  ['America/Los_Angeles', '2026-03-09T07:30:00Z', [2026, 3, 9], '00:30 on the day after the clocks go forward'],
  ['America/Los_Angeles', '2026-11-02T07:30:00Z', [2026, 11, 1], '23:30 on the day the clocks go back'],
  ['America/Santiago', '2026-09-07T03:30:00Z', [2026, 9, 7], '00:30 on the day after the clocks go forward at midnight'],
  ['America/Santiago', '2026-04-05T03:30:00Z', [2026, 4, 4], '23:30 the second time, on the day the clocks go back at midnight'],
];

function argValue(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
}

/* ---------- a seeded random source for the test's own choices ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the rules, my own way ---------- */
// "Each number describes a group of consecutive filled cells; separate groups
// need at least one empty cell between them. A zero clue means the line has
// no filled cells." A line is an array of 1 (filled) and 0 (not filled).
function groupsOf(line) {
  const out = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run) { out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out;
}
const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// The page shows a line with no groups as a single 0.
const shown = (groups) => (groups.length ? groups : [0]);
const plain = (clue) => (clue.length === 1 && clue[0] === 0 ? [] : clue);
function cluesOf(grid) {
  const h = grid.length, w = grid[0].length;
  return {
    rows: grid.map((row) => groupsOf(row)),
    cols: Array.from({ length: w }, (_, c) => groupsOf(Array.from({ length: h }, (_, r) => grid[r][c]))),
  };
}
// Does this grid of 1 and 0 answer these clues?
function answers(grid, rows, cols) {
  const h = rows.length, w = cols.length;
  for (let r = 0; r < h; r++) if (!sameList(groupsOf(grid[r]), rows[r])) return false;
  for (let c = 0; c < w; c++) if (!sameList(groupsOf(Array.from({ length: h }, (_, r) => grid[r][c])), cols[c])) return false;
  return true;
}

/* ---------- an independent solver ---------- */
// cells: -1 open, 0 empty, 1 filled. Can the groups still be laid on it?
// can[p] for group j: groups j onward fit into cells p onward.
function canFit(cells, clue) {
  const n = cells.length;
  let after = new Uint8Array(n + 2);
  after[n] = 1;
  for (let p = n - 1; p >= 0; p--) after[p] = cells[p] !== 1 && after[p + 1] ? 1 : 0;
  for (let j = clue.length - 1; j >= 0; j--) {
    const len = clue[j], now = new Uint8Array(n + 2);
    for (let p = n - 1; p >= 0; p--) {
      if (cells[p] !== 1 && now[p + 1]) { now[p] = 1; continue; }
      if (p + len > n) continue;
      let clear = true;
      for (let i = p; i < p + len; i++) if (cells[i] === 0) { clear = false; break; }
      if (!clear) continue;
      if (p + len === n) now[p] = after[n];
      else if (cells[p + len] !== 1 && after[p + len + 1]) now[p] = 1;
    }
    after = now;
  }
  return after[0] === 1;
}
// Everything one line can tell: each open square tried both ways.
function settleLine(cells, clue) {
  if (!canFit(cells, clue)) return null;
  const out = cells.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== -1) continue;
    out[i] = 1; const filled = canFit(out, clue);
    out[i] = 0; const empty = canFit(out, clue);
    out[i] = filled && empty ? -1 : filled ? 1 : 0;
  }
  return out;
}
function settle(rows, cols, g) {
  const h = rows.length, w = cols.length;
  g = Int8Array.from(g);
  for (let changed = true; changed;) {
    changed = false;
    for (let k = 0; k < h + w; k++) {
      const isRow = k < h, at = isRow ? (t) => k * w + t : (t) => t * w + (k - h);
      const n = isRow ? w : h, clue = isRow ? rows[k] : cols[k - h];
      const cells = new Int8Array(n);
      for (let t = 0; t < n; t++) cells[t] = g[at(t)];
      const res = settleLine(cells, clue);
      if (!res) return null;
      for (let t = 0; t < n; t++) if (res[t] !== cells[t]) { g[at(t)] = res[t]; changed = true; }
    }
  }
  return g;
}
// Every answer, up to cap. Returns { found: [grids as Int8Array], capped }.
function allAnswers(rows, cols, cap) {
  const h = rows.length, w = cols.length, found = [];
  let capped = false;
  (function search(g) {
    if (capped) return;
    g = settle(rows, cols, g);
    if (!g) return;
    const i = g.indexOf(-1);
    if (i < 0) {
      if (found.length >= cap) { capped = true; return; }
      found.push(g);
      return;
    }
    for (const v of [1, 0]) { const t = Int8Array.from(g); t[i] = v; search(t); }
  })(new Int8Array(w * h).fill(-1));
  return { found, capped };
}
const toGrid = (flat, w, h) => Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => flat[r * w + c]));

/* ---------- the calendar, my own way (no Date) ---------- */
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
// Days since 1970-01-01 for a calendar date.
function dayNumber(y, m, d) {
  const yy = m <= 2 ? y - 1 : y, era = Math.floor(yy / 400), yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
const weekday = (y, m, d) => (((dayNumber(y, m, d) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
// What app.js does with the date, restated: add up the character codes of
// "Thu Dec 03 2026" and take the remainder by the number of puzzles.
function dailyIndex(y, m, d, count) {
  const text = `${DAY_NAMES[weekday(y, m, d)]} ${MONTH_NAMES[m - 1]} ${String(d).padStart(2, '0')} ${String(y).padStart(4, '0')}`;
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum += text.charCodeAt(i);
  return sum % count;
}
function* datesOf(years) {
  for (const y of years) for (let m = 1; m <= 12; m++) for (let d = 1; d <= daysIn(y, m); d++) yield [y, m, d];
}
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/* ---------- a stand-in for the page ---------- */
class FakeStyle { setProperty(k, v) { this[k] = v; } }
class FakeClassList {
  constructor(set) { this.set = set; }
  add(...names) { for (const n of names) this.set.add(n); }
  remove(...names) { for (const n of names) this.set.delete(n); }
  contains(n) { return this.set.has(n); }
  toggle(n, on) { const want = on === undefined ? !this.set.has(n) : Boolean(on); if (want) this.set.add(n); else this.set.delete(n); return want; }
}
class FakeNode {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.doc = doc; this.parent = null; this.children = [];
    this.attrs = {}; this.dataset = {}; this.listeners = {};
    this.classes = new Set();
    this.style = new FakeStyle();
    this.id = ''; this.textContent = ''; this.html = ''; this.value = '';
    this.tabIndex = -1; this.checked = false; this.disabled = false; this.inert = false; this.type = '';
    this.classList = new FakeClassList(this.classes);
  }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => this.classes.add(x)); }
  get innerHTML() { return this.html; }
  set innerHTML(v) { this.children.forEach((c) => { c.parent = null; }); this.children = []; this.html = String(v); }
  get isConnected() { return true; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(child) {
    if (child.tagName === '#FRAGMENT') { child.children.splice(0).forEach((c) => { c.parent = null; this.appendChild(c); }); return child; }
    if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1);
    child.parent = this; this.children.push(child);
    return child;
  }
  remove() { if (this.parent) { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; } }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  fire(type, extra) {
    const event = Object.assign({ type, target: this, preventDefault() {}, key: undefined }, extra);
    (this.listeners[type] || []).forEach((fn) => fn(event));
    return event;
  }
  // The only selectors app.js uses on nodes: ".cell" and '.cell[tabindex="0"]'.
  matches(sel) {
    const m = /^\.([\w-]+)(\[tabindex="0"\])?$/.exec(sel);
    if (!m) throw new Error('selector not supported by the stand-in page: ' + sel);
    return this.classes.has(m[1]) && (!m[2] || this.tabIndex === 0);
  }
  closest(sel) { for (let n = this; n; n = n.parent) if (n.matches(sel)) return n; return null; }
  querySelector(sel) {
    for (const c of this.children) { if (c.matches(sel)) return c; const deep = c.querySelector(sel); if (deep) return deep; }
    return null;
  }
  focus() { this.doc.activeElement = this; }
  setPointerCapture() {}
  hasPointerCapture() { return false; }
  releasePointerCapture() {}
}

// Open the page: index.html's elements, app.js run as shipped, the clock at
// `now` (milliseconds), storage as given. `random` feeds the page's
// Math.random (Shuffle, the hint picker, confetti).
function openPage({ now = Date.UTC(2026, 11, 3, 12), storage = {}, random = rng(1) } = {}) {
  const doc = { activeElement: null };
  const nodes = [];
  const html = HTML_SRC.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of html.matchAll(/<([a-zA-Z][\w-]*)((?:\s+[\w-]+(?:\s*=\s*"[^"]*")?)*)\s*\/?>/g)) {
    const node = new FakeNode(m[1], doc);
    for (const a of m[2].matchAll(/([\w-]+)(?:\s*=\s*"([^"]*)")?/g)) {
      const [, key, val = ''] = a;
      if (key === 'id') node.id = val;
      else if (key === 'class') node.className = val;
      else if (key === 'checked') node.checked = true;
      else if (key === 'type') node.type = val;
      else if (key === 'style') { const d = /display:\s*([\w-]+)/.exec(val); if (d) node.style.display = d[1]; }
      else if (key.startsWith('data-')) node.dataset[key.slice(5)] = val;
      else node.attrs[key] = val;
    }
    nodes.push(node);
  }
  doc.body = nodes.find((n) => n.tagName === 'BODY');
  doc.activeElement = doc.body;
  const byClass = (sel) => { const m = /^\.([\w-]+)$/.exec(sel); if (!m) throw new Error('selector not supported: ' + sel); return nodes.filter((n) => n.classes.has(m[1])); };
  doc.getElementById = (id) => nodes.find((n) => n.id === id) || null;
  doc.querySelector = (sel) => byClass(sel)[0] || null;
  doc.querySelectorAll = (sel) => byClass(sel);
  doc.createElement = (tag) => new FakeNode(tag, doc);
  doc.createDocumentFragment = () => new FakeNode('#fragment', doc);
  doc.elementFromPoint = () => null;

  const clock = { now, timers: [], nextId: 1 };
  const store = { ...storage };
  const sandbox = {
    document: doc,
    console: { log() {}, error() {}, warn() {} },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    setTimeout: (fn, ms = 0) => { const id = clock.nextId++; clock.timers.push({ id, at: clock.now + ms, fn }); return id; },
    setInterval: (fn, ms) => { const id = clock.nextId++; clock.timers.push({ id, at: clock.now + ms, fn, every: ms }); return id; },
    clearTimeout: (id) => { clock.timers = clock.timers.filter((t) => t.id !== id); },
    clearInterval: (id) => { clock.timers = clock.timers.filter((t) => t.id !== id); },
    __now: () => clock.now,
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = () => {};
  const ctx = vm.createContext(sandbox);
  // The page's Date reads the test's clock; its time zone is the process's.
  vm.runInContext(`(() => {
    const Real = Date;
    class Clock extends Real {
      constructor(...a) { if (a.length === 0) super(__now()); else super(...a); }
      static now() { return __now(); }
    }
    globalThis.Date = Clock;
  })()`, ctx);
  vm.runInContext('Math', ctx).random = random;
  vm.runInContext(APP_SRC, ctx, { filename: path.join(HERE, 'app.js') });

  const page = {
    ctx, doc, clock, store, nodes,
    get: (expr) => vm.runInContext(expr, ctx),
    el: (id) => doc.getElementById(id),
    setNow(t) { clock.now = t; },
    // Let time pass, running the page's timers in order.
    wait(ms) {
      const end = clock.now + ms;
      for (;;) {
        const due = clock.timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        // A timer that fell due while the clock was set forward runs now; the clock never goes back.
        clock.now = Math.max(clock.now, due.at);
        if (due.every) due.at = Math.max(due.at, clock.now) + due.every; else clock.timers = clock.timers.filter((t) => t !== due);
        due.fn();
      }
      clock.now = end;
    },
    pick(id) { const p = page.el('puzzlePicker'); p.value = id; p.fire('change'); },
    reset() { page.el('resetPuzzle').fire('click'); },
    tool(name) { doc.querySelectorAll('.tool').find((b) => b.dataset.tool === name).fire('click'); },
    cell(r, c) { return page.get('state.cells')[r][c]; },
    // One paint, the way a keyboard player does it: choose the tool, Enter on the square.
    paint(r, c, tool) { page.tool(tool); page.el('grid').fire('keydown', { target: page.cell(r, c), key: 'Enter' }); },
    // The same paint with a pointer press on the square.
    press(r, c, tool) { page.tool(tool); const cell = page.cell(r, c); page.el('grid').fire('pointerdown', { target: cell, button: 0, pointerId: 1 }); page.el('grid').fire('pointerup', { target: cell, pointerId: 1 }); },
    saysSolved: () => page.el('statusLine').textContent.startsWith('Solved '),
    recorded: () => page.get('state.completionRecorded'),
    progress: () => JSON.parse(store.nonograms_progress || 'null'),
    closeCelebration() { page.el('celebrationClose').fire('click'); },
    filled() { return page.get('state.board').map((row) => row.map((v) => (v === 1 ? 1 : 0))); },
  };
  return page;
}

/* ---------- Today's Puzzle and the streak, in one time zone ---------- */
// Run in a child process with TZ set. Prints one JSON object.
function dailyReport() {
  const out = { tz: process.env.TZ || '', table: {}, bad: [], instants: 0, clockChangeDays: [], streakOpens: 0, skipped: 0 };
  const bad = (msg) => { if (out.bad.length < 200) out.bad.push(msg); else out.badMore = (out.badMore || 0) + 1; };
  const page = openPage();
  const ids = page.get('state.puzzles.map((p) => p.id)');
  const local = (y, m, d, hh, mm, ss, ms) => new Date(y, m - 1, d, hh, mm, ss || 0, ms || 0);
  const onDate = (t, y, m, d) => t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
  const TIMES = [[0, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [3, 30, 0, 0], [12, 0, 0, 0], [23, 58, 0, 0], [23, 59, 0, 0], [23, 59, 59, 999]];
  const ask = (t) => {
    page.setNow(t.getTime());
    const seed = page.get('GameProgress.getDailyPuzzle()');
    page.el('dailyPuzzleBtn').fire('click');
    out.instants++;
    return { byIndex: ids[seed % ids.length], loaded: page.get('state.puzzle.id') };
  };
  // A day is not 24 hours long when the clocks change on it, even at midnight.
  const oddLength = (y, m, d) => local(y, m, d + 1, 0, 0) - local(y, m, d, 0, 0) !== 86400000;
  for (const [y, m, d] of datesOf(YEARS)) {
    const want = ids[dailyIndex(y, m, d, ids.length)];
    out.table[iso(y, m, d)] = ask(local(y, m, d, 12, 0)).loaded;
    const times = TIMES.map((t) => local(y, m, d, ...t));
    // Such a day gets every minute checked, from 14 hours before noon to 14 hours after.
    if (oddLength(y, m, d)) {
      out.clockChangeDays.push(iso(y, m, d));
      const start = local(y, m, d, 12, 0).getTime();
      for (let k = -14 * 60; k <= 14 * 60; k++) times.push(new Date(start + k * 60000));
    }
    for (const t of times) {
      // A time the clocks skip lands on the same date; one that does not is not this date's business.
      if (!onDate(t, y, m, d)) { out.skipped++; continue; }
      const got = ask(t);
      if (got.byIndex !== want || got.loaded !== want) bad(`daily ${iso(y, m, d)} at ${t.toTimeString().slice(0, 8)}: expected ${want}, the page picked ${got.loaded} (seed gives ${got.byIndex})`);
    }
  }

  // The streak. Each plan is a list of opens [y, m, d, hh, mm, ss] in order.
  const all = [...datesOf(YEARS)];
  const plans = [];
  for (const [hh, mm, ss] of [[0, 0, 0], [0, 0, 30], [0, 30, 0], [1, 30, 0], [2, 30, 0], [12, 0, 0], [23, 0, 0], [23, 30, 0], [23, 59, 30]]) {
    plans.push([`every day at ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, all.map((x) => [...x, hh, mm, ss])]);
  }
  plans.push(['late one day, early the next', all.map((x, i) => [...x, ...(i % 2 ? [0, 0, 30] : [23, 59, 30])])]);
  plans.push(['early one day, late the next', all.map((x, i) => [...x, ...(i % 2 ? [23, 59, 30] : [0, 0, 30])])]);
  plans.push(['a missed day now and then', all.filter((x, i) => i % 5 !== 3 && i % 17 !== 9).map((x) => [...x, 9, 15, 0])]);
  plans.push(['twice a day', all.flatMap((x) => [[...x, 7, 0, 0], [...x, 22, 45, 0]])]);
  for (const [name, opens] of plans) {
    const p = openPage({ now: local(2025, 12, 31, 12, 0).getTime() });
    let want = 0, last = null, shownWrong = 0;
    for (const [y, m, d, hh, mm, ss] of opens) {
      const t = local(y, m, d, hh, mm, ss);
      if (!onDate(t, y, m, d)) { out.skipped++; continue; }
      const n = dayNumber(y, m, d);
      want = last === null ? 1 : n === last ? want : n === last + 1 ? want + 1 : 1;
      last = n;
      p.setNow(t.getTime());
      p.el('dailyPuzzleBtn').fire('click');
      out.streakOpens++;
      const stored = p.progress().dailyStreak, text = p.el('dailyStreak').textContent;
      if (stored !== want) { bad(`streak (${name}) ${iso(y, m, d)} at ${t.toTimeString().slice(0, 8)}: expected ${want}, stored ${stored}`); want = stored; }
      if (!String(text).startsWith(`${stored} `) && !shownWrong++) bad(`streak shown (${name}) ${iso(y, m, d)}: stored ${stored} but the page shows "${text}"`);
    }
    if (shownWrong > 1) bad(`streak shown (${name}): the page showed a number other than the stored streak after ${shownWrong} of ${opens.length} opens`);
  }
  // Open at noon on the local date before [y, m, d], then at instant t (which
  // falls on [y, m, d]): the streak must be 1 and then 2.
  const twoDays = (y, m, d, t, label) => {
    const prev = dayNumber(y, m, d) - 1;
    const pd = [...datesOf([y - 1, y])].find(([a, b, c]) => dayNumber(a, b, c) === prev);
    const p = openPage({ now: local(2025, 12, 31, 12, 0).getTime() });
    p.setNow(local(pd[0], pd[1], pd[2], 12, 0).getTime());
    p.el('dailyPuzzleBtn').fire('click');
    const first = p.progress().dailyStreak;
    p.setNow(t);
    if (!onDate(new Date(t), y, m, d)) { bad(`${label}: ${new Date(t).toString()} is not on ${iso(y, m, d)} here; the case is wrong`); return; }
    p.el('dailyPuzzleBtn').fire('click');
    out.streakOpens += 2;
    const second = p.progress().dailyStreak;
    if (first !== 1 || second !== 2) bad(`${label}: after an open at noon on ${iso(...pd)} the streak is ${first}, then ${second} after an open at ${new Date(t).toTimeString().slice(0, 8)} on ${iso(y, m, d)}; expected 1, then 2`);
  };
  // Every day that is not 24 hours long, and the day after it, every ten minutes.
  for (const day of out.clockChangeDays) {
    const [y, m, d] = day.split('-').map(Number);
    for (const [yy, mm2, dd] of [[y, m, d], [y, m, d + 1]].map(([a, b, c]) => { const t = local(a, b, c, 12, 0); return [t.getFullYear(), t.getMonth() + 1, t.getDate()]; })) {
      const start = local(yy, mm2, dd, 0, 0).getTime(), stop = local(yy, mm2, dd + 1, 0, 0).getTime();
      for (let t = start; t < stop; t += 600000) twoDays(yy, mm2, dd, t, `streak across a clock change, ${iso(yy, mm2, dd)}`);
    }
  }
  for (const [tz, instant, [y, m, d], why] of STREAK_REGRESSION) {
    if (tz !== out.tz) continue;
    twoDays(y, m, d, Date.parse(instant), `streak regression ${instant} (${why})`);
  }
  process.stdout.write(JSON.stringify(out));
}
if (process.argv.includes('--daily-report')) { dailyReport(); process.exit(0); }

/* ---------- the run ---------- */
const N = Number(argValue('--seeds', 300));
const OUT = argValue('--out', null);
const failures = [];
let checked = 0;
const fail = (where, why, extra) => { failures.push({ where, why, ...extra }); console.log(`  FAIL ${where}: ${why}`); };
const started = Date.now();
const daily = startDaily();

const first = openPage();
const stored = first.get('rawPuzzles');
const prepared = first.get('state.puzzles');
console.log(`Promises: README "Match the clues for every row and column." / "Green clues indicate solved lines."`);
console.log(`          No file promises one answer per picture; pictures with several are listed, not failed.`);

// Paint a whole answer from the current board, checking the verdict after every paint.
function paintTo(page, target, rows, cols, where, order, how = 'paint') {
  const h = rows.length, w = cols.length;
  const cells = order || Array.from({ length: w * h }, (_, i) => i);
  for (const i of cells) {
    const r = Math.floor(i / w), c = i % w;
    const have = page.get('state.board')[r][c];
    if ((have === 1) === (target[r][c] === 1)) continue;
    page[how](r, c, target[r][c] === 1 ? 'fill' : 'clear');
    const now = page.filled(), mine = answers(now, rows, cols);
    if (page.saysSolved() !== mine) { fail(where, `after painting row ${r + 1}, column ${c + 1} the page says ${page.saysSolved() ? 'solved' : 'not solved'} and my checker says ${mine ? 'answer' : 'not an answer'}`, { board: now.map((x) => x.join('')) }); return false; }
  }
  const got = page.filled();
  if (!got.every((row, r) => row.every((v, c) => v === (target[r][c] ? 1 : 0)))) { fail(where, 'the painted grid is not the grid I painted', { board: got.map((x) => x.join('')) }); return false; }
  return true;
}
function greenMatches(page, rows, cols, where) {
  const now = page.filled(), h = rows.length, w = cols.length;
  const rowEls = page.get('state.rowHintEls'), colEls = page.get('state.columnHintEls');
  for (let r = 0; r < h; r++) {
    const want = sameList(groupsOf(now[r]), rows[r]);
    if (rowEls[r].classList.contains('complete') !== want) { fail(where, `row ${r + 1} clue is ${want ? 'not green but its line matches' : 'green but its line does not match'}`); return false; }
  }
  for (let c = 0; c < w; c++) {
    const want = sameList(groupsOf(Array.from({ length: h }, (_, r) => now[r][c])), cols[c]);
    if (colEls[c].classList.contains('complete') !== want) { fail(where, `column ${c + 1} clue is ${want ? 'not green but its line matches' : 'green but its line does not match'}`); return false; }
  }
  return true;
}

// My line solver against trying every way to fill the line.
{
  let lines = 0;
  for (let n = 1; n <= 7; n++) {
    const fills = Array.from({ length: 1 << n }, (_, b) => Array.from({ length: n }, (_, i) => (b >> i) & 1));
    const clues = new Map();
    for (const f of fills) clues.set(groupsOf(f).join(','), groupsOf(f));
    for (let code = 0; code < 3 ** n; code++) {
      const cells = new Int8Array(n);
      for (let i = 0, c = code; i < n; i++, c = Math.floor(c / 3)) cells[i] = c % 3 - 1;
      const fits = fills.filter((f) => f.every((v, i) => cells[i] === -1 || cells[i] === v));
      for (const clue of clues.values()) {
        lines++;
        const ok = fits.filter((f) => sameList(groupsOf(f), clue));
        const settled = settleLine(cells, clue);
        const want = ok.length ? Array.from(cells, (v, i) => (v !== -1 ? v : ok.every((f) => f[i]) ? 1 : ok.every((f) => !f[i]) ? 0 : -1)) : null;
        if (canFit(cells, clue) !== ok.length > 0 || String(settled && [...settled]) !== String(want)) { fail('line solver', `line ${[...cells].join(' ')} with clue ${clue.join(',') || 'none'} disagrees with trying every fill`); n = 8; break; }
      }
      if (n > 7) break;
    }
  }
  checked++;
  console.log(`  line solver: agrees with trying every fill on ${lines} lines of up to 7 squares`);
}

let severalAnswers = 0;
stored.forEach((raw, index) => {
  const where = `picture ${raw.id}`;
  checked++;
  // shape
  const h = raw.lines.length, w = raw.lines[0].length;
  if (!raw.lines.every((l) => l.length === w && /^[#.]+$/.test(l))) return fail(where, 'rows are not all the same length of # and .');
  if (raw.size !== `${w}×${h}`) fail(where, `size label ${raw.size} but the picture is ${w}×${h}`);
  if (stored.filter((p) => p.id === raw.id).length !== 1) fail(where, 'id is not unique');
  const picture = raw.lines.map((l) => [...l].map((ch) => (ch === '#' ? 1 : 0)));
  const { rows, cols } = cluesOf(picture);
  // the page's clues
  const p = prepared[index];
  if (!p.rowHints.every((cl, r) => sameList(plain(cl), rows[r])) || p.rowHints.length !== h) fail(where, 'the page\'s row clues differ from mine');
  if (!p.columnHints.every((cl, c) => sameList(plain(cl), cols[c])) || p.columnHints.length !== w) fail(where, 'the page\'s column clues differ from mine');
  // answers
  const CAP = 100000;
  const { found, capped } = allAnswers(rows, cols, CAP);
  const logic = settle(rows, cols, new Int8Array(w * h).fill(-1));
  const byLogic = Boolean(logic) && !logic.includes(-1);
  if (!found.length) return fail(where, 'the clues have no answer');
  for (const g of found) if (!answers(toGrid(g, w, h), rows, cols)) return fail(where, 'my solver returned a grid my checker rejects');
  const flatPicture = picture.flat();
  if (!found.some((g) => g.every((v, i) => v === flatPicture[i])) && !capped) fail(where, 'the stored picture is not among the answers');
  if (!answers(picture, rows, cols)) fail(where, 'the stored picture does not match its own clues');
  if (found.length > 1) severalAnswers++;
  console.log(`  ${raw.id.padEnd(10)} ${String(w).padStart(2)}x${String(h).padEnd(2)} answers: ${capped ? 'more than ' + CAP : found.length}${found.length > 1 ? '  (more than one)' : ''}  line logic alone ${byLogic ? 'finishes it' : 'stalls'}`);

  // the win, for every answer (the stored picture first)
  const list = [flatPicture, ...found.filter((g) => !g.every((v, i) => v === flatPicture[i]))].slice(0, 60).map((g) => toGrid(g, w, h));
  const rnd = rng(1000 + index);
  list.forEach((answer, ai) => {
    const tag = `${where} answer ${ai + 1}${ai === 0 ? ' (stored)' : ''}`;
    for (const mode of ['auto-mark on', 'auto-mark off', 'empties marked', 'pointer']) {
      if (ai > 2 && mode !== 'auto-mark on') continue;
      const page = openPage({ random: rng(7 + index) });
      if (mode !== 'auto-mark on' && mode !== 'pointer') { page.el('autoMark').checked = false; page.el('autoMark').fire('change'); }
      page.pick(raw.id);
      if (page.get('state.puzzle.id') !== raw.id) return fail(tag, 'the picker did not load it');
      if (page.saysSolved() || page.recorded()) return fail(tag, 'the blank grid counts as solved');
      if (mode === 'empties marked') for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!answer[r][c]) page.paint(r, c, 'mark');
      page.wait(42000);
      if (!paintTo(page, answer, rows, cols, `${tag}, ${mode}`, null, mode === 'pointer' ? 'press' : 'paint')) return;
      if (!page.saysSolved()) return fail(tag, `${mode}: the page does not call a matching grid solved`, { board: answer.map((x) => x.join('')) });
      if (!page.recorded() || page.el('celebrationOverlay').style.display !== 'flex') return fail(tag, `${mode}: solved, but the solve was not recorded or the celebration did not open`);
      const prog = page.progress();
      if (!prog || prog.stats.totalSolved !== 1 || !prog.completed.includes(raw.id) || prog.stats.fastestTimes[raw.id] !== 42) return fail(tag, `${mode}: saved progress is wrong: ${JSON.stringify(prog && prog.stats)}`);
      if (!greenMatches(page, rows, cols, tag)) return;
      if (![...page.get('state.rowHintEls'), ...page.get('state.columnHintEls')].every((e) => e.classList.contains('complete'))) return fail(tag, 'solved, but not every clue is green');
      if (mode === 'auto-mark on' && page.get('state.board').flat().includes(0)) return fail(tag, 'auto-mark left unknown squares in solved lines');
      // a second look at the same solved grid must not count twice
      page.closeCelebration();
      page.paint(0, 0, answer[0][0] ? 'clear' : 'fill');
      page.paint(0, 0, answer[0][0] ? 'fill' : 'clear');
      if (page.progress().stats.totalSolved !== 1) return fail(tag, 'the same solve was recorded twice');
      if (mode !== 'auto-mark on') continue;

      // near misses from the solved grid: every square flipped
      for (let i = 0; i < w * h; i++) {
        const r = Math.floor(i / w), c = i % w;
        page.paint(r, c, answer[r][c] ? 'clear' : 'fill');
        const now = page.filled(), mine = answers(now, rows, cols);
        if (page.saysSolved() !== mine) return fail(tag, `one square flipped (row ${r + 1}, column ${c + 1}): page says ${page.saysSolved() ? 'solved' : 'not solved'}, my checker says ${mine ? 'answer' : 'not an answer'}`, { board: now.map((x) => x.join('')) });
        if (mine) return fail(tag, 'a single flipped square cannot be another answer; my checker is wrong');
        if (!greenMatches(page, rows, cols, tag)) return;
        page.paint(r, c, answer[r][c] ? 'fill' : 'clear');
        if (!page.saysSolved()) return fail(tag, `the answer is not solved again after undoing a flip at row ${r + 1}, column ${c + 1}`);
      }
      // a filled and an empty square swapped
      const ones = [], zeros = [];
      answer.flat().forEach((v, i) => (v ? ones : zeros).push(i));
      for (let k = 0; k < 40 && ones.length && zeros.length; k++) {
        const a = ones[Math.floor(rnd() * ones.length)], b = zeros[Math.floor(rnd() * zeros.length)];
        page.paint(Math.floor(a / w), a % w, 'clear');
        page.paint(Math.floor(b / w), b % w, 'fill');
        const now = page.filled(), mine = answers(now, rows, cols);
        if (page.saysSolved() !== mine) return fail(tag, `two squares swapped (${a}, ${b}): page says ${page.saysSolved() ? 'solved' : 'not solved'}, my checker says ${mine ? 'answer' : 'not an answer'}`, { board: now.map((x) => x.join('')) });
        page.paint(Math.floor(b / w), b % w, 'clear');
        page.paint(Math.floor(a / w), a % w, 'fill');
      }
    }
    // near misses painted from a blank grid in random order
    for (let k = 0; k < (ai === 0 ? 20 : 2); k++) {
      const page = openPage({ random: rng(90 + k) });
      page.pick(raw.id);
      const miss = answer.map((row) => row.slice());
      const kind = k % 3;
      if (kind === 0 || !ones(miss).length || !zeros(miss).length) { const i = Math.floor(rnd() * w * h); miss[Math.floor(i / w)][i % w] ^= 1; }
      else if (kind === 1) { const a = pickOf(ones(miss), rnd), b = pickOf(zeros(miss), rnd); miss[Math.floor(a / w)][a % w] = 0; miss[Math.floor(b / w)][b % w] = 1; }
      else { for (let t = 0; t < 3; t++) { const i = Math.floor(rnd() * w * h); miss[Math.floor(i / w)][i % w] ^= 1; } }
      const order = Array.from({ length: w * h }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      if (!paintTo(page, miss, rows, cols, `${tag} near miss ${k + 1}`, order)) return;
      // the page records a solve the first time any answer shows; my checker says when that is allowed
      const mine = answers(miss, rows, cols);
      if (page.saysSolved() !== mine) return fail(tag, `near miss ${k + 1} from blank: page says ${page.saysSolved() ? 'solved' : 'not solved'}`, { board: miss.map((x) => x.join('')) });
    }
  });

  // hints: each reveals a filled square of the stored picture, and hints alone finish it
  {
    const page = openPage({ random: rng(500 + index) });
    page.pick(raw.id);
    const total = flatPicture.reduce((a, b) => a + b, 0);
    for (let k = 0; k < total + 5 && !page.saysSolved(); k++) { page.el('hintButton').fire('click'); page.wait(1100); }
    const now = page.filled();
    if (now.some((row, r) => row.some((v, c) => v && !picture[r][c]))) fail(where, 'a hint filled a square that is empty in the stored picture');
    else if (!page.saysSolved()) fail(where, 'hints alone did not finish the picture');
    else if (page.get('state.hintsUsed') !== total) fail(where, `hints used ${page.get('state.hintsUsed')}, expected ${total}`);
    else if (page.progress().stats.perfectSolves !== 0) fail(where, 'a solve made with hints was saved as a perfect solve');
  }
});
function ones(g) { const o = []; g.flat().forEach((v, i) => { if (v) o.push(i); }); return o; }
function zeros(g) { const o = []; g.flat().forEach((v, i) => { if (!v) o.push(i); }); return o; }
function pickOf(list, rnd) { return list[Math.floor(rnd() * list.length)]; }

// A hint asked for on one puzzle must not paint the next puzzle.
{
  checked++;
  const page = openPage({ random: rng(3) });
  page.pick('castle');
  page.el('hintButton').fire('click');
  page.pick('heart');
  let threw = null;
  try { page.wait(1500); } catch (e) { threw = e; }
  const stray = page.filled().flat().reduce((a, b) => a + b, 0);
  if (threw) fail('hint then switch puzzle (castle to heart)', `the pending hint threw on the new puzzle: ${threw.message}`);
  else if (stray) fail('hint then switch puzzle (castle to heart)', `the pending hint filled ${stray} square(s) of the new puzzle`, { board: page.filled().map((x) => x.join('')) });
  // The same for Reset: the hint was asked for on the old grid, so it must not land, uncounted, on the fresh one.
  const again = openPage({ random: rng(4) });
  again.pick('castle');
  again.el('hintButton').fire('click');
  again.reset();
  again.wait(1500);
  const strayAfterReset = again.filled().flat().reduce((a, b) => a + b, 0);
  if (strayAfterReset) fail('hint then Reset (castle)', `the hint asked for before Reset filled ${strayAfterReset} square(s) of the fresh grid (hint count now ${again.get('state.hintsUsed')})`);
}

// A first solve is a new best time and says so.
{
  checked++;
  const page = openPage();
  page.pick('heart');
  const pic = stored.find((p) => p.id === 'heart').lines.map((l) => [...l].map((ch) => (ch === '#' ? 1 : 0)));
  const cl = cluesOf(pic);
  page.wait(30000);
  paintTo(page, pic, cl.rows, cl.cols, 'first solve of heart');
  const title = page.el('celebrationTitle').textContent;
  if (!/Perfect Solve/.test(title)) fail('first solve of heart, no hints', `a first solve with no hints is a perfect solve and a new best time, but the title is "${title}"`);
  page.closeCelebration(); page.reset(); page.wait(50000);
  paintTo(page, pic, cl.rows, cl.cols, 'slower second solve of heart');
  const title2 = page.el('celebrationTitle').textContent;
  if (!/Flawless Victory/.test(title2)) fail('slower second solve of heart, no hints', `a slower solve with no hints is not a new best time, but the title is "${title2}"`);
  if (page.progress().stats.fastestTimes.heart !== 30) fail('slower second solve of heart', `best time should stay 30, saved ${page.progress().stats.fastestTimes.heart}`);
}

// With a difficulty filter set, solving a puzzle outside the filter must celebrate that puzzle.
{
  checked++;
  const page = openPage();
  page.doc.querySelectorAll('.filter-btn').find((b) => b.dataset.filter === 'easy').fire('click');
  // Today's Puzzle ignores the filter; pick a date whose puzzle is not an easy one.
  let date = null;
  for (const [y, m, d] of datesOf([2026])) if (dailyIndex(y, m, d, stored.length) >= 3) { date = [y, m, d]; break; }
  page.setNow(new Date(date[0], date[1] - 1, date[2], 12).getTime());
  page.el('dailyPuzzleBtn').fire('click');
  const id = page.get('state.puzzle.id'), raw = stored.find((p) => p.id === id);
  if (raw.difficulty === 'easy') fail('Easy filter case', `Today's Puzzle on ${iso(...date)} is ${id}, an easy one; the case needs a puzzle the filter hides`);
  const pic = raw.lines.map((l) => [...l].map((ch) => (ch === '#' ? 1 : 0)));
  const cl = cluesOf(pic);
  const where = `solve ${id} with the Easy filter on (Today's Puzzle on ${iso(...date)})`;
  let threw = null;
  try { for (let r = 0; r < pic.length; r++) for (let c = 0; c < pic[0].length; c++) if (pic[r][c]) page.paint(r, c, 'fill'); } catch (e) { threw = e; }
  const text = page.el('celebrationStats').innerHTML, moves = pic.flat().reduce((a, b) => a + b, 0);
  if (threw) fail(where, `the last paint threw: ${threw.message}`);
  if (!page.progress().completed.includes(id)) fail(where, 'the solve was not saved');
  if (!text.includes(`<strong>${raw.name}</strong>`)) fail(where, `the celebration names the wrong puzzle: ${text.replace(/\s+/g, ' ').trim()}`);
  else if (!text.includes(`Moves: ${moves}<`)) fail(where, `the celebration shows the wrong move count: ${text.replace(/\s+/g, ' ').trim()}`);
  if (page.get('state.puzzle.id') !== id) fail(where, `the board jumped to ${page.get('state.puzzle.id')} at the moment of the solve`);
  else if (!answers(page.filled(), cl.rows, cl.cols)) fail(where, 'the solved grid was wiped at the moment of the solve');
}

// Random pictures through the page's own clue maker and win test; random grids for green and pink.
{
  const rnd = rng(20261203);
  const page = openPage();
  let greens = 0, flags = 0;
  for (let k = 0; k < N; k++) {
    const n = [5, 10, 12, 15][k % 4], density = 0.15 + 0.7 * rnd();
    const lines = Array.from({ length: n }, () => Array.from({ length: n }, () => (rnd() < density ? '#' : '.')).join(''));
    if (k % 50 === 7) lines[Math.floor(rnd() * n)] = '.'.repeat(n);
    const pic = lines.map((l) => [...l].map((ch) => (ch === '#' ? 1 : 0)));
    const { rows, cols } = cluesOf(pic), where = `random picture ${n}x${n} #${k} (seed 20261203)`;
    checked++;
    page.ctx.__lines = lines;
    page.get('state.puzzles = preparePuzzles([{ id: "t", name: "T", difficulty: "easy", size: "", description: "", lines: __lines }]); loadPuzzle("t")');
    const p = page.get('state.puzzle');
    if (!p.rowHints.every((cl, r) => sameList(cl, shown(rows[r]))) || !p.columnHints.every((cl, c) => sameList(cl, shown(cols[c])))) { fail(where, 'the page\'s clues differ from mine', { lines }); continue; }
    // a random partial grid first: green clues and contradiction flags
    for (let i = 0; i < n * n; i++) if (rnd() < 0.45) page.get('state.board')[Math.floor(i / n)][i % n] = rnd() < 0.8 ? 1 : 2;
    page.el('autoMark').checked = false;
    page.el('autoMark').fire('change');
    if (!greenMatches(page, rows, cols, where)) continue;
    greens++;
    const now = page.filled(), rowEls = page.get('state.rowHintEls'), colEls = page.get('state.columnHintEls');
    let sound = true;
    for (let t = 0; t < 2 * n && sound; t++) {
      const isRow = t < n, k2 = isRow ? t : t - n;
      const line = isRow ? now[k2] : now.map((row) => row[k2]);
      const flagged = (isRow ? rowEls : colEls)[k2].classList.contains('contradiction');
      if (flagged) { flags++; if (canFit(Int8Array.from(line.map((v) => (v ? 1 : -1))), isRow ? rows[k2] : cols[k2])) { sound = false; fail(where, `${isRow ? 'row' : 'column'} ${k2 + 1} is flagged as a contradiction but can still be finished`, { lines, board: now.map((x) => x.join('')) }); } }
    }
    if (!sound) continue;
    if (page.saysSolved() !== answers(now, rows, cols)) { fail(where, 'verdict on a random partial grid differs from my checker', { lines }); continue; }
    page.el('autoMark').checked = true;
    page.reset();
    if (!paintTo(page, pic, rows, cols, where)) continue;
    if (!page.saysSolved()) { fail(where, 'the page does not accept the picture as an answer to its own clues', { lines }); continue; }
    page.closeCelebration();
  }
  console.log(`  random pictures: ${N} through the page's clue maker and win test; ${greens} random grids checked for green clues, ${flags} contradiction flags all sound`);
}

// Today's Puzzle and the streak, in each time zone, twice. The child
// processes run one at a time, beside the picture checks, and are read at
// the end.
function startDaily() {
  const jobs = ZONES.flatMap((tz) => [0, 1].map((run) => ({ tz, run })));
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      results.push(await new Promise((resolve) => {
        execFile(process.execPath, [__filename, '--daily-report'], { env: { ...process.env, TZ: job.tz }, encoding: 'utf8', maxBuffer: 1 << 26 },
          (error, stdout, stderr) => resolve({ ...job, error, stdout, stderr }));
      }));
    }
  };
  return worker().then(() => results);
}
function readDaily(results) {
  const reports = {};
  for (const tz of ZONES) {
    const runs = results.filter((r) => r.tz === tz);
    const broken = runs.find((r) => r.error);
    if (broken) { fail(`daily TZ=${tz}`, `child process failed: ${String(broken.stderr || broken.error).slice(0, 400)}`); continue; }
    if (runs[0].stdout !== runs[1].stdout) fail(`daily TZ=${tz}`, 'a second process gave a different table');
    const rep = JSON.parse(runs[0].stdout);
    reports[tz] = rep;
    const days = YEARS.length * 365 + YEARS.filter(isLeap).length;
    if (Object.keys(rep.table).length !== days || rep.instants < days * 8) fail(`daily TZ=${tz}`, `only ${Object.keys(rep.table).length} dates and ${rep.instants} instants were checked, expected ${days} dates and at least ${days * 8} instants`);
    rep.bad.forEach((b) => fail(`TZ=${tz}`, b));
    if (rep.badMore) fail(`TZ=${tz}`, `${rep.badMore} more daily or streak mismatches not listed`);
    checked += Object.keys(rep.table).length;
    console.log(`  TZ=${tz}: ${Object.keys(rep.table).length} dates, ${rep.instants} instants, ${rep.clockChangeDays.length} clock-change days checked minute by minute, ${rep.streakOpens} streak opens`);
  }
  const base = reports[ZONES[0]];
  for (const tz of ZONES.slice(1)) {
    if (!base || !reports[tz]) continue;
    for (const day of Object.keys(base.table)) if (base.table[day] !== reports[tz].table[day]) { fail(`daily ${day}`, `${ZONES[0]} gives ${base.table[day]} but ${tz} gives ${reports[tz].table[day]}`); break; }
  }
  if (base) {
    const days = Object.keys(base.table), counts = {};
    let repeats = 0;
    days.forEach((d, i) => { counts[base.table[d]] = (counts[base.table[d]] || 0) + 1; if (i && base.table[d] === base.table[days[i - 1]]) repeats++; });
    const ids = stored.map((p) => p.id);
    console.log(`  Today's Puzzle over ${days.length} dates: ${ids.map((id) => `${id} ${counts[id] || 0}`).join(', ')}; the same puzzle two days running ${repeats} times`);
    const never = ids.filter((id) => !counts[id]);
    if (never.length) console.log(`  note: never Today's Puzzle in ${YEARS[0]} to ${YEARS[YEARS.length - 1]}: ${never.join(', ')}`);
  }
}

daily.then((results) => {
  readDaily(results);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(failures, null, 2) + '\n');
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(failures.length
    ? `${failures.length} failure(s) in ${checked} checks (${stored.length} pictures, ${severalAnswers} with more than one answer) in ${secs}s`
    : `solvable: all ${checked} checks passed (${stored.length} pictures, ${severalAnswers} with more than one answer, ${N} random pictures, ${YEARS.length * 365 + YEARS.filter(isLeap).length} dates in ${ZONES.length} time zones) in ${secs}s`);
  process.exit(failures.length ? 1 : 0);
});
