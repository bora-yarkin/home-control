// SPDX-License-Identifier: GPL-3.0-or-later
// The brightness button with the slider that rises from it (`briControl`, app/lightpanel.js), as the light popup and the Spotify sync's popup use it:
// a tap opens the slider, a drag sets the value, it stays open until a tap outside closes it (that tap and the click after it go no further), and it
// never closes by itself. Wall mode's own options (closing after a while without a touch, taken away with the wall screen) change none of this.
// The real briControl on a pretend page with a pretend clock. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../../custom_components/home_control/frontend/app/lightpanel.js", import.meta.url), "utf8");
const code = source.slice(source.indexOf("function briControl("), source.indexOf("/* The brightness button at the bottom right of the light popup"));

class El {
  constructor() {
    this.children = [];
    this.parentNode = null;
    this.listeners = [];
    this.cls = new Set();
    this.style = {};
    this.textContent = "";
    this.clientHeight = 250;
  }
  get classList() {
    const s = this.cls;
    return {
      add: (...c) => c.forEach((x) => s.add(x)),
      remove: (...c) => c.forEach((x) => s.delete(x)),
      toggle: (c, force) => ((force === undefined ? !s.has(c) : force) ? s.add(c) : s.delete(c)),
      contains: (c) => s.has(c),
    };
  }
  appendChild(c) {
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  contains(x) {
    for (let n = x; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  get isConnected() {
    return true;
  }
}
const listen = (o) => ({
  addEventListener(type, fn, opt) {
    o.listeners.push({ type, fn, capture: opt === true || !!(opt && opt.capture) });
  },
  removeEventListener(type, fn, opt) {
    const capture = opt === true || !!(opt && opt.capture);
    const i = o.listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture);
    if (i >= 0) o.listeners.splice(i, 1);
  },
});
for (const k of ["addEventListener", "removeEventListener"]) El.prototype[k] = function (...a) {
  return listen(this)[k](...a);
};

/* briControl on a page with one other button, a clock the test moves on, and the values it sends */
function control(options = {}) {
  const clock = { t: 1_000_000 };
  const timers = [];
  let seq = 0;
  const doc = { listeners: [] };
  Object.assign(doc, listen(doc));
  const sent = [];
  let value = 40;
  const sandbox = {
    Math,
    document: doc,
    Date: class extends Date {
      static now() {
        return clock.t;
      }
    },
    setTimeout: (fn, ms) => (timers.push({ id: ++seq, fn, at: clock.t + (ms || 0) }), seq),
    clearTimeout: (id) => timers.filter((t) => t.id === id).forEach((t) => (t.cleared = true)),
    mk: (t, c) => {
      const e = new El();
      if (c) c.split(" ").forEach((x) => e.cls.add(x));
      return e;
    },
    svg: () => "",
    capturePointer: () => {},
    reg: () => {},
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const body = new El();
  const other = body.appendChild(new El());
  let otherHits = 0;
  other.addEventListener("pointerdown", () => otherHits++);
  other.addEventListener("click", () => otherHits++);
  const wrap = body.appendChild(
    sandbox.briControl({
      pct: () => value,
      lit: () => true,
      live: (v) => sent.push(["live", v]),
      commit: (v) => {
        value = v;
        sent.push(["commit", v]);
      },
      ...options,
    })
  );
  const advance = (ms) => {
    const end = clock.t + ms;
    for (;;) {
      const due = timers.filter((t) => !t.cleared && t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!due) break;
      clock.t = due.at;
      due.cleared = true;
      due.fn();
    }
    clock.t = end;
  };
  /* through the document (capture), then the target and its ancestors (bubble) */
  const fire = (target, type, extra = {}) => {
    const ev = { type, target, button: 0, clientY: 300, stopped: false, ...extra, stopPropagation() { this.stopped = true; }, preventDefault() {} };
    for (const l of doc.listeners.filter((x) => x.type === type && x.capture)) {
      l.fn(ev);
      if (ev.stopped) return ev;
    }
    for (let n = target; n && !ev.stopped; n = n.parentNode) for (const l of n.listeners.filter((x) => x.type === type)) l.fn(ev);
    return ev;
  };
  const part = (cls) => {
    const walk = (e) => (e.cls.has(cls) ? e : e.children.map(walk).find(Boolean) || null);
    return walk(wrap);
  };
  const tap = (target) => ["pointerdown", "pointerup", "click"].map((t) => fire(target, t));
  return { wrap, part, tap, fire, advance, sent, doc, other, otherHits: () => otherHits };
}

const isOpen = (c) => c.wrap.cls.has("open");

test("a tap opens the slider and it stays open, with no time limit, until a tap outside closes it", () => {
  const c = control();
  c.tap(c.part("lp-bri-btn"));
  assert.ok(isOpen(c));
  c.advance(3 * 3600 * 1000);
  assert.ok(isOpen(c), "it never closes by itself");
  const down = c.fire(c.other, "pointerdown");
  assert.ok(!isOpen(c), "a tap outside closes it");
  assert.ok(down.stopped, "that tap goes no further");
  c.fire(c.other, "pointerup");
  const click = c.fire(c.other, "click");
  assert.ok(click.stopped, "nor the click that follows it");
  assert.equal(c.otherHits(), 0);
  c.tap(c.other);
  assert.equal(c.otherHits(), 2, "the next tap acts again");
  assert.equal(c.doc.listeners.length, 0, "nothing is left listening on the page");
});

test("a drag on the slider sends the value as it moves and once when it is let go; a tap on the button closes it", () => {
  const c = control();
  c.tap(c.part("lp-bri-btn"));
  const sl = c.part("lp-bri-sl");
  c.fire(sl, "pointerdown", { clientY: 300 });
  c.fire(sl, "pointermove", { clientY: 250 });
  c.fire(sl, "pointerup", { clientY: 250 });
  assert.deepEqual(c.sent, [["live", 60], ["commit", 60]]);
  assert.ok(isOpen(c));
  c.tap(c.part("lp-bri-btn"));
  assert.ok(!isOpen(c));
});
