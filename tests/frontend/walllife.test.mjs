// SPDX-License-Identifier: GPL-3.0-or-later
// Wall mode's life on a device (decision D-79): driven by this device's settings, not the account's. After Start after the chosen screen shows, unless
// presence says someone is close; nobody there makes the whole page black (wall screen and dashboard), and a tap on black only wakes it; the brightness
// loop sends the level to the Home Assistant app and darkens the page; the brightness button's value holds until presence changes and never passes
// Maximum; switching wall mode off undoes the device's own settings and stops presence. The real walldevices.js, wallbright.js, wallscreens.js and wall.js
// on a pretend page with a pretend clock; presence is a stand-in. Every name here is invented. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r));
};

const ID = "abcdef0123456789abcdef01";
const DEFAULTS = {
  on: false, idle: 120, screen: "clock", weather: "", protect: true, auto: true, max: 80, level: 60, button: false, full: false,
  app: "", os: "", light: "", presence: false, sensor: "", off_after: 600, dim_night: true, calib: null,
};

function removeListener(o, type, fn, opt) {
  const capture = opt === true || !!(opt && opt.capture);
  const i = o.listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture);
  if (i >= 0) o.listeners.splice(i, 1);
}

/* The light popup's brightness button (app/lightpanel.js), for the tests that use the real one. */
const LIGHTPANEL = read("lightpanel.js");
const BRI_CONTROL = LIGHTPANEL.slice(LIGHTPANEL.indexOf("function briControl("), LIGHTPANEL.indexOf("/* The brightness button at the bottom right of the light popup"));

/* A small element: children, classes, style, listeners with capture, and whether it is on the page. */
class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.attrs = {};
    this.listeners = [];
    this.hidden = false;
    this.cls = new Set();
    this.text = "";
    const props = {};
    this.style = { setProperty: (k, v) => (props[k] = String(v)), getPropertyValue: (k) => props[k] || "", props };
  }
  get className() {
    return [...this.cls].join(" ");
  }
  set className(v) {
    this.cls = new Set(String(v).split(/\s+/).filter(Boolean));
  }
  get classList() {
    const s = this.cls;
    return {
      add: (...c) => c.forEach((x) => s.add(x)),
      remove: (...c) => c.forEach((x) => s.delete(x)),
      toggle: (c, force) => {
        const on = force === undefined ? !s.has(c) : !!force;
        if (on) s.add(c);
        else s.delete(c);
        return on;
      },
      contains: (c) => s.has(c),
    };
  }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  removeChild(c) {
    const i = this.children.indexOf(c);
    if (i >= 0) this.children.splice(i, 1);
    c.parentNode = null;
    return c;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  contains(x) {
    for (let n = x; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  get firstChild() {
    return this.children[0] || null;
  }
  get textContent() {
    return this.text + this.children.map((c) => c.textContent).join("");
  }
  set textContent(v) {
    this.children = [];
    this.text = String(v);
  }
  set innerHTML(v) {
    this.children = [];
    this.text = "";
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  addEventListener(type, fn, opt) {
    this.listeners.push({ type, fn, capture: opt === true || !!(opt && opt.capture) });
  }
  removeEventListener(type, fn, opt) {
    removeListener(this, type, fn, opt);
  }
  all(cls) {
    const out = [];
    const walk = (e) => e.children.forEach((c) => {
      if (c.cls.has(cls)) out.push(c);
      walk(c);
    });
    walk(this);
    return out;
  }
  one(cls) {
    return this.all(cls)[0] || null;
  }
}

/* app/wall.js and the files it stands on, on a pretend page: this device (registered or not) in a pretend integration, a pretend Home Assistant app,
   pretend presence and a pretend clock that the test moves on. */
function page({ settings = null, others = [], prefs = {}, states = {}, presence = { state: "room", available: false, luma: null, reason: "off" }, realBri = false, host = null } = {}) {
  const clock = { t: Date.parse("2030-01-10T12:00:00") };
  const timers = [];
  let seq = 0;
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) {
      super(...(a.length ? a : [clock.t]));
    }
    static now() {
      return clock.t;
    }
  }
  const schedule = (fn, ms, every) => {
    const t = { id: ++seq, fn, at: clock.t + Math.max(0, ms || 0), every: every ? Math.max(1, ms) : 0, cleared: false };
    timers.push(t);
    return t.id;
  };
  const clear = (id) => timers.filter((t) => t.id === id).forEach((t) => (t.cleared = true));
  /* moves the clock on, running every timer that falls due on the way, in order */
  const advance = (ms) => {
    const end = clock.t + ms;
    for (;;) {
      const due = timers.filter((t) => !t.cleared && t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!due) break;
      clock.t = Math.max(clock.t, due.at);
      if (due.every) due.at += due.every;
      else due.cleared = true;
      due.fn();
    }
    clock.t = end;
  };

  const log = { calls: [], sets: [], registers: [], presence: [], presenceStarts: 0, bri: [], skyStop: [] };
  const store = { devices: [] };
  if (settings) store.devices.push({ id: ID, name: "Android tablet", kind: "tablet", os_hint: "android", last_seen: "2030-01-10T11:00:00Z", settings: { ...DEFAULTS, ...settings } });
  others.forEach((d) => store.devices.push(d));
  const subscribers = [];
  const push = () => subscribers.forEach((cb) => cb({ devices: plain(store.devices) }));
  const HA = {
    wall: {
      devices: () => Promise.resolve({ devices: plain(store.devices) }),
      subscribe: (cb) => {
        subscribers.push(cb);
        cb({ devices: plain(store.devices) });
        return Promise.resolve(() => {});
      },
      /* as the integration: a new device is added; one that is listed is only seen now; nothing comes back */
      register: (id, name, kind, os, seed) => {
        log.registers.push({ id, seed: plain(seed) });
        const known = store.devices.find((x) => x.id === id);
        if (known) known.last_seen = "now";
        else store.devices.push({ id, name, kind, os_hint: os, last_seen: "now", settings: { ...DEFAULTS, ...seed, on: false } });
        push();
        return Promise.resolve({});
      },
      set: (id, patch, ...extra) => {
        log.sets.push({ id, patch: plain(patch), extra });
        const d = store.devices.find((x) => x.id === id);
        Object.assign(d.settings, patch.settings || {});
        push();
        return Promise.resolve({ device: plain(d) });
      },
    },
    callService: (domain, service, data) => {
      log.calls.push({ domain, service, data: plain(data) });
      return Promise.resolve();
    },
  };
  const storage = new Map([["hc_wall_device", JSON.stringify({ id: ID })]]);
  const win = {
    HA,
    listeners: [],
    addEventListener(type, fn, opt) {
      this.listeners.push({ type, fn, capture: opt === true || !!(opt && opt.capture) });
    },
    removeEventListener(type, fn, opt) {
      removeListener(this, type, fn, opt);
    },
  };
  win.parent = host || win;
  const body = new El("body");
  const doc = { body, listeners: [], activeElement: null, addEventListener: win.addEventListener, removeEventListener: win.removeEventListener, createElement: (t) => new El(t) };
  body.parentNode = null;
  const pageButton = body.appendChild(new El("div"));
  pageButton.className = "pill";
  let pageClicks = 0;
  pageButton.addEventListener("click", () => pageClicks++);
  pageButton.addEventListener("pointerdown", () => pageClicks++);

  const sandbox = {
    window: win,
    document: doc,
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131 Safari/537.36", maxTouchPoints: 5 },
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) },
    crypto: { getRandomValues: (a) => a },
    Date: FakeDate,
    setTimeout: (fn, ms) => schedule(fn, ms, false),
    setInterval: (fn, ms) => schedule(fn, ms, true),
    clearTimeout: clear,
    clearInterval: clear,
    Math, JSON, Object, Array, Number, String, isFinite, isNaN, Promise, console,
    STORE: { cfg: {} },
    POPUP_DEFS: {},
    PREFS: { sky: true },
    UI: { meta: {} },
    WALL_OLDPREFS: prefs,
    ISADMIN: true,
    CUR: [],
    PRESENCE: { ...presence },
    _T: (k, o) => (o ? k + JSON.stringify(o) : k),
    LOC: () => "en-GB",
    tfmt: (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"),
    skyStop: (k) => log.skyStop.push(k),
    skyShow: () => {},
    backStep: () => {},
    sheetTrap: () => {},
    reg: (f) => sandbox.CUR.push(f),
    /* as the real one: a start while it runs only takes the new settings and callback */
    presenceStart: (s, cb) => {
      log.presenceStarts++;
      if (!sandbox.__presenceOn) log.presence.push("start");
      sandbox.__presenceOn = true;
      sandbox.__presenceCb = cb;
      return Promise.resolve();
    },
    presenceStop: () => {
      sandbox.__presenceOn = false;
      log.presence.push("stop");
    },
    briControl: (o) => {
      const e = new El("div");
      e.className = "lp-bri";
      e.o = o;
      e.refresh = () => {};
      e.destroy = () => {};
      log.bri.push(e);
      return e;
    },
    svg: () => "",
    getComputedStyle: () => ({ getPropertyValue: () => " #0d0f13" }),
    capturePointer: () => {},
    /* the weather words the clock screen's line uses */
    wxNum: (v) => (typeof v === "number" ? v : null),
    wxDeg: (t) => t + "°",
    wxWord: (s) => s,
  };
  sandbox.H = () => ({ states, entities: {}, devices: {}, services: {} });
  sandbox.S = (id) => states[id];
  sandbox.A = (id) => (states[id] && states[id].attributes) || {};
  sandbox.V_ = (id) => (states[id] ? states[id].state : "unavailable");
  sandbox.mk = (t, c) => {
    const e = new El(t);
    if (c) e.className = c;
    return e;
  };
  vm.createContext(sandbox);
  for (const f of ["walldevices.js", "wallbright.js", "wallscreens.js", "wallfull.js", "wall.js"]) vm.runInContext(read(f), sandbox, { filename: f });
  if (realBri) vm.runInContext(BRI_CONTROL, sandbox, { filename: "lightpanel.js" });

  /* an event through the window, the document and the element's ancestors (capture, then bubble), as the browser sends it */
  const fire = (target, type, extra = {}) => {
    const ev = {
      type, target, cancelable: true, defaultPrevented: false, stopped: false, ...extra,
      stopPropagation() { this.stopped = true; },
      preventDefault() { this.defaultPrevented = true; },
    };
    const path = [];
    for (let n = target; n; n = n.parentNode) path.unshift(n);
    const chain = [win, doc, ...path];
    for (const n of chain) {
      for (const l of n.listeners.filter((x) => x.type === type && x.capture)) l.fn(ev);
      if (ev.stopped) return ev;
    }
    for (const n of chain.slice().reverse()) {
      for (const l of n.listeners.filter((x) => x.type === type && !x.capture)) l.fn(ev);
      if (ev.stopped) return ev;
    }
    return ev;
  };
  const tap = (target) => ["pointerdown", "pointerup", "click"].map((t) => fire(target, t));
  const boot = async () => {
    sandbox.wallBoot();
    await settle();
  };
  const brightness = () => log.calls.filter((c) => c.data.message === "command_screen_brightness_level").map((c) => c.data.data.command);
  return { sandbox, log, store, push, clock, advance, fire, tap, boot, body, pageButton, pageClicks: () => pageClicks, brightness, settle };
}

const wall = (p) => p.sandbox.WALL.el;
const dark = (p) => p.body.one("walldark");

test("after Start after without a touch the chosen screen shows; a touch counts the time again", async () => {
  const p = page({ settings: { on: true, idle: 60, screen: "clock" } });
  await p.boot();
  p.advance(30000);
  p.fire(p.pageButton, "pointerdown");
  p.advance(45000);
  assert.equal(wall(p), null, "75 s, but touched at 30 s");
  p.advance(16000);
  assert.ok(wall(p), "60 s after the touch");
  assert.ok(wall(p).cls.has("wall-clock"), "the clock screen");
  assert.ok(wall(p).one("wall-t"), "with its time");
});

test("with presence on and someone close the wall screen does not come over the dashboard; it comes when they leave", async () => {
  const p = page({ settings: { on: true, idle: 60, presence: true }, presence: { state: "close", available: true, luma: 90, reason: "" } });
  await p.boot();
  assert.deepEqual(p.log.presence, ["start"]);
  p.advance(5 * 60000);
  assert.equal(wall(p), null, "five minutes close: still the dashboard");
  p.sandbox.PRESENCE.state = "room";
  p.sandbox.__presenceCb("room");
  assert.ok(wall(p), "they left: the wall screen");
});

test("with presence on but no camera, Start after works as without presence and the screen is never black", async () => {
  const p = page({ settings: { on: true, idle: 60, presence: true, off_after: 300 }, presence: { state: "nobody", available: false, luma: null, reason: "denied" } });
  await p.boot();
  p.advance(61000);
  assert.ok(wall(p));
  p.advance(3600000);
  assert.equal(p.sandbox.WALL.black, false);
  assert.ok(p.sandbox.WALL.level > 0);
});

test("nobody there makes the wall screen and the dashboard black; a tap on black wakes it and does not reach the page", async () => {
  const p = page({ settings: { on: true, idle: 600, presence: true, off_after: 300 }, presence: { state: "room", available: true, luma: 90, reason: "" } });
  await p.boot();
  p.advance(301000);
  p.sandbox.PRESENCE.state = "nobody";
  p.sandbox.__presenceCb("nobody");
  assert.equal(wall(p), null, "the wall screen has not come yet (Start after is 10 minutes)");
  assert.equal(p.sandbox.WALL.black, true, "black over the dashboard");
  assert.ok(dark(p).cls.has("black"));
  assert.equal(dark(p).style.opacity, "1");
  const before = p.pageClicks();
  const events = p.tap(p.pageButton);
  assert.equal(p.pageClicks(), before, "the tap did not reach the button under the black screen");
  assert.ok(events.every((e) => e.stopped));
  assert.equal(p.sandbox.WALL.black, false, "awake");
  assert.ok(!dark(p).cls.has("black"));
  assert.ok(p.sandbox.WALL.level > 0);
  p.advance(1000);
  p.tap(p.pageButton);
  assert.equal(p.pageClicks(), before + 2, "the next tap acts on the page again");

  p.advance(600000);
  assert.ok(wall(p), "the wall screen");
  p.advance(300000);
  assert.equal(p.sandbox.WALL.black, true, "nobody for Turn off after since the last touch: black over the wall screen too");
  assert.ok(wall(p), "the wall screen is still under it");
  const ev = p.fire(dark(p), "pointerdown");
  assert.ok(ev.stopped);
  assert.equal(p.sandbox.WALL.black, false);
  assert.ok(wall(p), "a tap on black wakes the wall screen; it does not close it");
});

test("a tap on the wall screen shows the dashboard; a tap or a drag on the brightness button does not", async () => {
  const p = page({ settings: { on: true, idle: 60, button: true, max: 50 } });
  await p.boot();
  p.advance(61000);
  const btn = wall(p).one("wall-bri");
  assert.ok(btn, "the button is on the wall screen");
  assert.equal(p.log.bri.length, 1, "it is the light popup's brightness button");
  p.tap(btn.firstChild);
  assert.ok(wall(p), "still the wall screen");
  p.tap(wall(p).one("wall-t"));
  assert.equal(wall(p), null, "the dashboard");
});

test("the brightness button moves within the bottom-right corner with screen protection, and stays still without it", async () => {
  const p = page({ settings: { on: true, idle: 60, button: true } });
  await p.boot();
  p.advance(61000);
  const seen = new Set();
  for (let i = 0; i < 8; i++) {
    seen.add(wall(p).one("wall-bri").style.transform);
    p.advance(240000);
  }
  assert.ok(seen.size >= 3, [...seen].join(" "));
  for (const t of seen) {
    const [x, y] = t.match(/-?\d+/g).map(Number);
    assert.ok(x <= 0 && y <= 0 && x >= -24 && y >= -24, t);
  }
  const still = page({ settings: { on: true, idle: 60, button: true, protect: false } });
  await still.boot();
  still.advance(61000);
  const first = wall(still).one("wall-bri").style.transform;
  still.advance(240000 * 3);
  assert.equal(wall(still).one("wall-bri").style.transform, first);
  assert.equal(first, "translate(0px,0px)");
});

test("the loop sends the level for presence and the room's light; the button's value holds until presence changes and never passes Maximum", async () => {
  const states = { "sensor.tab_light": { state: "999", attributes: { device_class: "illuminance" } }, "sun.sun": { state: "above_horizon", attributes: { elevation: 30 } } };
  const p = page({
    settings: { on: true, idle: 600, presence: true, max: 50, app: "mobile_app_tab", os: "android", light: "sensor.tab_light" },
    presence: { state: "close", available: true, luma: 200, reason: "" },
    states,
  });
  await p.boot();
  const s = () => p.sandbox.wallMine();
  const expect = (presence, manual) => Math.round(p.sandbox.wallLevel(s(), presence, p.sandbox.wallRoomLevel({ lux: 999 }), false, manual) * 255);
  assert.equal(p.brightness().at(-1), expect("close"), "close: the room's light, never above Maximum (50 %)");
  assert.equal(p.brightness().at(-1), 128);
  assert.equal(dark(p).style.opacity, "0", "with an app link the page is not darkened");

  /* no touch since the page loaded for Turn off after (600 s): the camera's word counts (a recent touch counts as close) */
  p.advance(601000);
  p.sandbox.PRESENCE.state = "room";
  p.sandbox.__presenceCb("room");
  assert.equal(p.brightness().at(-1), expect("room"), "in the room: dimmer");
  assert.equal(p.brightness().at(-1), Math.round(0.4 * 0.5 * 255));
  p.sandbox.wallManual(45);
  assert.equal(p.brightness().at(-1), Math.round(0.4 * 0.5 * 255), "a change is not sent within 5 s of the last");

  p.sandbox.wallManual(90);
  assert.equal(p.sandbox.WALL.manual, 50, "never above Maximum");
  p.sandbox.wallManual(0);
  assert.equal(p.sandbox.WALL.manual, 1, "never black from the button");
  p.sandbox.wallManual(30);
  p.advance(6000);
  assert.equal(p.brightness().at(-1), expect("room", 30), "the button's value, for the presence now");
  p.advance(60000);
  assert.equal(p.sandbox.WALL.manual, 30, "it holds while presence stays");
  p.sandbox.PRESENCE.state = "close";
  p.sandbox.__presenceCb("close");
  assert.equal(p.sandbox.WALL.manual, null, "presence changed: the button's value no longer holds");
  p.advance(6000);
  assert.equal(p.brightness().at(-1), expect("close"));
});

test("without an app link the dark layer does all the dimming, over the wall screen only, never over the dashboard someone uses", async () => {
  const p = page({ settings: { on: true, idle: 60, auto: false, level: 40, max: 80 } });
  await p.boot();
  p.advance(10000);
  assert.equal(p.brightness().length, 0, "no app link: nothing sent");
  assert.equal(dark(p).style.opacity, "0", "the dashboard is in use");
  p.advance(51000);
  assert.ok(wall(p));
  assert.equal(Number(dark(p).style.opacity).toFixed(3), (0.85 * (1 - 0.4)).toFixed(3), "at once with the wall screen");
  p.tap(wall(p));
  assert.equal(wall(p), null);
  assert.equal(dark(p).style.opacity, "0", "and gone with it");
});

test("a motion sensor in place of the camera: black once nobody was there for Turn off after, awake again with motion, and the camera stays closed", async () => {
  const at = Date.parse("2030-01-10T12:00:00");
  const states = { "binary_sensor.hall": { state: "on", last_changed: new Date(at).toISOString(), attributes: { device_class: "motion" } } };
  const p = page({ settings: { on: true, idle: 60, presence: true, sensor: "binary_sensor.hall", off_after: 300 }, states });
  await p.boot();
  assert.equal(p.log.presenceStarts, 0, "no camera is opened");
  p.advance(61000);
  assert.ok(wall(p), "motion does not keep the wall screen away: a sensor cannot tell how close someone is");
  p.advance(600000);
  assert.ok(!dark(p).cls.has("black"), "motion all along");
  const say = (state) => (states["binary_sensor.hall"] = { state, last_changed: new Date(p.clock.t).toISOString(), attributes: {} });
  say("off");
  p.advance(290000);
  assert.ok(!dark(p).cls.has("black"));
  p.advance(14000);
  assert.ok(dark(p).cls.has("black"), "300 s after the last motion");
  say("on");
  p.advance(2000);
  assert.ok(!dark(p).cls.has("black"), "motion wakes it");
  say("off");
  p.advance(310000);
  assert.ok(dark(p).cls.has("black"));
  p.fire(dark(p), "pointerdown");
  assert.ok(!dark(p).cls.has("black"), "so does a touch");
});

test("a sensor that is gone or says nothing never turns the screen black", async () => {
  for (const state of [undefined, { state: "unavailable", last_changed: "2030-01-01T00:00:00Z", attributes: {} }, { state: "off", attributes: {} }]) {
    const p = page({ settings: { on: true, idle: 60, presence: true, sensor: "binary_sensor.hall", off_after: 60 }, states: state ? { "binary_sensor.hall": state } : {} });
    await p.boot();
    p.advance(3600000);
    assert.ok(!dark(p).cls.has("black"), JSON.stringify(state));
  }
});

test("switching wall mode off undoes Android's own settings, stops presence and takes everything away; a door call closes the wall screen", async () => {
  const p = page({
    settings: { on: true, idle: 60, presence: true, app: "mobile_app_tab", os: "android" },
    presence: { state: "room", available: true, luma: 90, reason: "" },
  });
  await p.boot();
  const setup = () => p.log.calls.filter((c) => c.data.message !== "command_screen_brightness_level").map((c) => c.data);
  assert.deepEqual(setup(), [
    { message: "command_auto_screen_brightness", data: { command: "turn_off" } },
    { message: "command_screen_on", data: { command: "keep_screen_on" } },
  ]);
  p.advance(61000);
  assert.ok(wall(p));
  p.sandbox.wallHide();
  assert.equal(wall(p), null, "a door call (wallHide) closes it");

  p.store.devices[0].settings.on = false;
  p.push();
  assert.deepEqual(setup().slice(2), [
    { message: "command_auto_screen_brightness", data: { command: "turn_on" } },
    { message: "command_screen_on" },
  ]);
  assert.deepEqual(p.log.presence, ["start", "stop"]);
  assert.equal(dark(p), null, "no darkening left");
  const timersBefore = p.log.calls.length;
  p.advance(3600000);
  assert.equal(wall(p), null, "no wall screen");
  assert.equal(p.log.calls.length, timersBefore, "nothing sent any more");
});

test("a door call wakes a black screen", async () => {
  const p = page({ settings: { on: true, idle: 600, presence: true, off_after: 300 }, presence: { state: "room", available: true, luma: 90, reason: "" } });
  await p.boot();
  p.advance(300000);
  p.sandbox.PRESENCE.state = "nobody";
  p.sandbox.__presenceCb("nobody");
  assert.equal(p.sandbox.WALL.black, true);
  p.sandbox.wallHide();
  assert.equal(p.sandbox.WALL.black, false);
});

test("the header's sky waits while the wall screen has its own", () => {
  const sky = read("sky.js");
  assert.match(sky, /SKYI\.wall \? "wall"/, "the wall sky is drawn alone, as the weather popup's is over the header's");
});

test("wall mode does not come from the account: nothing registers on boot, and the old account choices are only a new device's first settings", async () => {
  const p = page({ prefs: { wallIdle: 300, wallMode: "photo", wallDim: false } });
  await p.boot();
  assert.equal(p.log.registers.length, 0, "not registered on boot");
  assert.equal(p.sandbox.wallMine().on, false);
  p.advance(3600000);
  assert.equal(wall(p), null, "no wall screen on an unregistered device, whatever the account said");
  await p.sandbox.wallRegister(p.sandbox.WALL_OLDPREFS);
  assert.deepEqual(
    [p.log.registers[0].seed.idle, p.log.registers[0].seed.screen, p.log.registers[0].seed.dim_night, p.log.registers[0].seed.on],
    [300, "photos_clock", false, false]
  );
});

test("the account's old wall choices are no longer choices of the account but are kept for the seed", () => {
  const saved = [];
  const sandbox = {
    Object, Math, JSON,
    deviceSet: (k, v) => saved.push([k, plain(v)]),
    deviceGet: () => null,
  };
  vm.createContext(sandbox);
  vm.runInContext(read("appearance.js"), sandbox);
  for (const k of ["wall", "wallIdle", "wallMode", "wallDim"]) assert.ok(!(k in sandbox.PREFS), k);
  sandbox.mergePrefs({ theme: "light", wall: true, wallIdle: 300, wallMode: "photo", wallDim: false });
  assert.equal(sandbox.PREFS.theme, "light");
  for (const k of ["wall", "wallIdle", "wallMode", "wallDim"]) assert.ok(!(k in sandbox.PREFS), k);
  assert.deepEqual(plain(sandbox.WALL_OLDPREFS), { wallIdle: 300, wallMode: "photo", wallDim: false });
  sandbox.savePrefsLocal();
  assert.equal(saved[0][1].wallIdle, 300, "carried in what is saved, so a later save does not lose them");
  assert.equal(saved[0][1].wall, undefined, "wall mode itself is not");
});

/* ---- the whole-branch review's findings ---- */

test("the brightness button's value also ends when night or day comes, when the room's light moves by 0.15 or more, and after 30 minutes", async () => {
  const states = { "sensor.tab_light": { state: "100", attributes: {} }, "sun.sun": { state: "above_horizon", attributes: { elevation: 30 } } };
  const p = page({ settings: { on: true, idle: 600, light: "sensor.tab_light", max: 100 }, states });
  await p.boot();
  const W = p.sandbox.WALL;
  p.sandbox.wallManual(30);
  p.advance(60000);
  assert.equal(W.manual, 30, "presence off: it holds while nothing changes");
  states["sun.sun"] = { state: "below_horizon", attributes: { elevation: -10 } };
  p.advance(2000);
  assert.equal(W.manual, null, "night came: Dim at night applies again");

  p.sandbox.wallManual(30);
  states["sensor.tab_light"] = { state: "110", attributes: {} };
  p.advance(2000);
  assert.equal(W.manual, 30, "a small change of the room's light: it holds");
  states["sensor.tab_light"] = { state: "1000", attributes: {} };
  p.advance(2000);
  assert.equal(W.manual, null, "the room's light moved by more than 0.15");

  p.sandbox.wallManual(30);
  p.advance(29 * 60000);
  assert.equal(W.manual, 30);
  p.advance(62000);
  assert.equal(W.manual, null, "30 minutes at most");
  assert.equal(p.sandbox.WALL.level, p.sandbox.wallLevel(p.sandbox.wallMine(), "close", 1, true, undefined), "back to the level for now");
});

test("a recent touch counts as close: someone tapping the dashboard is not dimmed to the room's level, nor is the button's value", async () => {
  const p = page({
    settings: { on: true, idle: 600, presence: true, auto: false, level: 50, max: 100, dim_night: false, off_after: 600 },
    presence: { state: "room", available: true, luma: 90, reason: "" },
  });
  await p.boot();
  p.advance(601000);
  const W = p.sandbox.WALL;
  assert.ok(Math.abs(W.level - 0.2) < 1e-9, "no touch for Turn off after, the camera says the room: dimmed");
  p.fire(p.pageButton, "pointerdown");
  p.advance(2000);
  assert.ok(Math.abs(W.level - 0.5) < 1e-9, "a touch: close, though the camera does not see the face");
  p.sandbox.wallManual(30);
  assert.ok(Math.abs(W.level - 0.3) < 1e-9, "the button's value as it was set, not 0.4 of it");
  p.advance(600000);
  assert.ok(Math.abs(W.level - 0.12) < 1e-9, "Turn off after without a touch: the room again");
});

test("on the Weather screens, a chosen weather entity that goes away is replaced by the next one that works while the screen shows", async () => {
  const states = {
    "weather.a": { state: "cloudy", attributes: { temperature: 5 } },
    "weather.b": { state: "sunny", attributes: { temperature: 9 } },
  };
  const p = page({ settings: { on: true, idle: 60, screen: "clock", weather: "weather.a" }, states });
  await p.boot();
  p.advance(61000);
  assert.equal(wall(p).one("wall-w").textContent, "5° · cloudy");
  states["weather.a"] = { state: "unavailable", attributes: {} };
  p.advance(1000);
  assert.equal(wall(p).one("wall-w").textContent, "9° · sunny", "the next weather entity that works");
  delete states["weather.a"];
  states["weather.a"] = { state: "rainy", attributes: { temperature: 3 } };
  p.advance(1000);
  assert.equal(wall(p).one("wall-w").textContent, "3° · rainy", "and the chosen one again once it works");
});

test("when the camera stops for a reason that may pass, presence is started again every 30 s; never when it was refused or is missing", async () => {
  for (const reason of ["ended", "paused", "failed", "load"]) {
    const p = page({ settings: { on: true, idle: 600, presence: true }, presence: { state: "room", available: false, luma: null, reason } });
    await p.boot();
    const after = p.log.presenceStarts;
    p.advance(28000);
    assert.equal(p.log.presenceStarts, after, reason + ": not at once");
    p.advance(4000);
    assert.equal(p.log.presenceStarts, after + 1, reason + ": again after 30 s");
    p.advance(30000);
    assert.equal(p.log.presenceStarts, after + 2, reason + ": and every 30 s");
    p.sandbox.PRESENCE.available = true;
    p.sandbox.PRESENCE.reason = "";
    p.advance(120000);
    assert.equal(p.log.presenceStarts, after + 2, reason + ": not while the camera works");
    assert.equal(p.sandbox.WALL.black, false);
  }
  for (const reason of ["denied", "unsupported", "no_camera"]) {
    const p = page({ settings: { on: true, idle: 600, presence: true }, presence: { state: "nobody", available: false, luma: null, reason } });
    await p.boot();
    const after = p.log.presenceStarts;
    p.advance(600000);
    assert.equal(p.log.presenceStarts, after, reason + ": not tried again");
    assert.equal(p.sandbox.WALL.black, false, reason + ": never black without a working camera");
  }
  const off = page({ settings: { on: true, idle: 600, presence: false }, presence: { state: "room", available: false, luma: null, reason: "off" } });
  await off.boot();
  off.advance(600000);
  assert.equal(off.log.presenceStarts, 0, "presence off: never");
});

test("a long press on the black screen wakes it and goes no further, however long it is held", async () => {
  const p = page({ settings: { on: true, idle: 600, presence: true, off_after: 300 }, presence: { state: "room", available: true, luma: 90, reason: "" } });
  await p.boot();
  p.advance(301000);
  p.sandbox.PRESENCE.state = "nobody";
  p.sandbox.__presenceCb("nobody");
  assert.equal(p.sandbox.WALL.black, true);
  const before = p.pageClicks();
  assert.ok(p.fire(p.pageButton, "pointerdown").stopped);
  assert.equal(p.sandbox.WALL.black, false, "awake");
  p.advance(2500);
  assert.ok(p.fire(p.pageButton, "pointerup").stopped, "the lift of a press held 2.5 s");
  assert.ok(p.fire(p.pageButton, "click").stopped, "and its click");
  assert.equal(p.pageClicks(), before);
  p.advance(100);
  p.tap(p.pageButton);
  assert.equal(p.pageClicks(), before + 2, "the next tap acts on the page");

  /* a press whose lift never comes does not keep the page from taps for ever */
  p.advance(302000);
  assert.equal(p.sandbox.WALL.black, true);
  p.fire(p.pageButton, "pointerdown");
  p.advance(15000);
  p.tap(p.pageButton);
  assert.equal(p.pageClicks(), before + 4);
});

test("on iOS, stopping wall mode, removing the device or changing its app link sends the device's Maximum, so an iPad is not left dark", async () => {
  const ios = { on: true, idle: 600, presence: true, off_after: 300, app: "mobile_app_hall_ipad", os: "ios", max: 70 };
  const kiosk = (p) => p.log.calls.filter((c) => c.data.message === "kiosk_set_brightness").map((c) => [c.service, c.data.data.level]);
  const black = async () => {
    const p = page({ settings: ios, presence: { state: "room", available: true, luma: 90, reason: "" } });
    await p.boot();
    p.advance(301000);
    p.sandbox.PRESENCE.state = "nobody";
    p.sandbox.__presenceCb("nobody");
    assert.deepEqual(kiosk(p).at(-1), ["mobile_app_hall_ipad", 0], "black: the lowest brightness");
    return p;
  };
  const stopped = await black();
  stopped.store.devices[0].settings.on = false;
  stopped.push();
  assert.deepEqual(kiosk(stopped).at(-1), ["mobile_app_hall_ipad", 70], "wall mode switched off");

  const unlinked = await black();
  unlinked.store.devices[0].settings.app = "";
  unlinked.push();
  assert.deepEqual(kiosk(unlinked).at(-1), ["mobile_app_hall_ipad", 70], "app link cleared");

  const moved = await black();
  moved.store.devices[0].settings.app = "mobile_app_kitchen_ipad";
  moved.push();
  assert.ok(kiosk(moved).some((k) => k[0] === "mobile_app_hall_ipad" && k[1] === 70), "the app it was linked to is given its Maximum");

  const removed = await black();
  removed.store.devices.length = 0;
  removed.push();
  assert.deepEqual(kiosk(removed).at(-1), ["mobile_app_hall_ipad", 70], "removed (or restored away)");
});

test("the wall's brightness slider closes by itself after 5 s without a touch", async () => {
  const p = page({ settings: { on: true, idle: 60, button: true }, realBri: true });
  await p.boot();
  p.advance(61000);
  const bri = wall(p).one("lp-bri");
  p.tap(bri.one("lp-bri-btn"));
  assert.ok(bri.cls.has("open"), "a tap opens it");
  assert.ok(wall(p), "and leaves the wall screen");
  p.advance(4000);
  p.tap(bri.one("lp-bri-sl"));
  p.advance(4000);
  assert.ok(bri.cls.has("open"), "a touch on it keeps it open");
  p.advance(1500);
  assert.ok(!bri.cls.has("open"), "5 s without a touch: closed");
  assert.ok(wall(p), "the wall screen stays");
});

test("a door call or a redraw while the wall's slider is open leaves nothing behind: the next tap reaches the page", async () => {
  const p = page({ settings: { on: true, idle: 60, button: true }, realBri: true });
  await p.boot();
  p.advance(61000);
  p.tap(wall(p).one("lp-bri-btn"));
  assert.ok(wall(p).one("lp-bri").cls.has("open"));
  p.sandbox.wallHide();
  assert.equal(wall(p), null, "a door call closes the wall screen");
  p.advance(1000);
  const before = p.pageClicks();
  const events = p.tap(p.pageButton);
  assert.ok(events.every((e) => !e.stopped), "nothing swallows the tap");
  assert.equal(p.pageClicks(), before + 2, "the door call's Answer would get it");

  p.advance(61000);
  p.tap(wall(p).one("lp-bri-btn"));
  p.store.devices[0].settings.protect = false;
  p.push();
  assert.ok(wall(p) && !wall(p).one("lp-bri").cls.has("open"), "drawn again, the slider closed");
  p.sandbox.wallHide();
  p.advance(1000);
  p.tap(p.pageButton);
  assert.equal(p.pageClicks(), before + 4);
});

/* Home Assistant's page around the dashboard: its element, its theme colour, its sidebar switch and, in its app, the messages to the app. */
function homeAssistant({ kiosk = false, app = true } = {}) {
  const props = { "--app-theme-color": "#03a9f4" };
  const meta = { content: "#03a9f4", getAttribute: () => meta.content, setAttribute: (k, v) => (meta.content = v) };
  const root = { hass: { kioskMode: kiosk, auth: app ? { external: { fireMessage: (m) => log.push(m.type) } } : {} } };
  const log = [];
  const style = { getPropertyValue: (k) => props[k] || "", setProperty: (k, v) => (props[k] = v), removeProperty: (k) => delete props[k] };
  return {
    log, props, meta, root,
    document: { documentElement: { style }, querySelector: (q) => (q === "home-assistant" ? root : meta) },
    CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o.detail; } },
    dispatchEvent(ev) {
      assert.equal(ev.type, "hass-kiosk-mode");
      root.hass = { ...root.hass, kioskMode: ev.detail.enable };
      log.push("sidebar " + (ev.detail.enable ? "hidden" : "back"));
    },
  };
}

test("full screen hides Home Assistant's sidebar and colours the bar at the top, black with the wall screen, and puts both back", async () => {
  const host = homeAssistant();
  const p = page({ settings: { on: true, idle: 60, full: true }, host });
  await p.boot();
  assert.deepEqual(host.log, ["sidebar hidden", "theme-update"]);
  assert.equal(host.props["--app-theme-color"], "#0d0f13");
  p.advance(30000);
  assert.equal(host.log.length, 2, "only a change says something");
  p.advance(31000);
  assert.ok(wall(p));
  assert.equal(host.props["--app-theme-color"], "#000000");
  assert.equal(host.meta.content, "#000000");
  p.tap(wall(p));
  assert.equal(host.props["--app-theme-color"], "#0d0f13");
  host.props["--app-theme-color"] = "#ff0000"; // another theme was chosen meanwhile
  p.advance(2000);
  assert.equal(host.props["--app-theme-color"], "#0d0f13");
  p.store.devices[0].settings.full = false;
  p.push();
  assert.equal(host.root.hass.kioskMode, false);
  assert.equal(host.props["--app-theme-color"], "#ff0000", "the theme's own colour as it is now");
  assert.equal(host.meta.content, "#03a9f4");
});

test("the sidebar comes back when wall mode is switched off or the dashboard is left, and one that was hidden before stays hidden", async () => {
  for (const leave of [(p) => { p.store.devices[0].settings.on = false; p.push(); }, (p) => p.sandbox.window.listeners.filter((l) => l.type === "pagehide").forEach((l) => l.fn({}))]) {
    const host = homeAssistant({ app: false });
    const p = page({ settings: { on: true, full: true }, host });
    await p.boot();
    assert.equal(host.root.hass.kioskMode, true);
    leave(p);
    assert.equal(host.root.hass.kioskMode, false);
    assert.equal(host.props["--app-theme-color"], "#03a9f4");
  }
  const mine = homeAssistant({ kiosk: true });
  const q = page({ settings: { on: true, full: true }, host: mine });
  await q.boot();
  q.store.devices[0].settings.full = false;
  q.push();
  assert.equal(mine.root.hass.kioskMode, true, "the app's own kiosk mode had hidden it");
});

test("without full screen, or outside Home Assistant, nothing around the dashboard is touched", async () => {
  const host = homeAssistant();
  const p = page({ settings: { on: true, idle: 60 }, host });
  await p.boot();
  p.advance(120000);
  assert.deepEqual(host.log, []);
  const alone = page({ settings: { on: true, idle: 60, full: true } });
  await alone.boot();
  alone.advance(61000);
  assert.ok(wall(alone));
});
