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
  on: false, idle: 120, screen: "clock", weather: "", protect: true, auto: true, max: 80, level: 60, button: false,
  app: "", os: "", light: "", presence: false, off_after: 600, dim_night: true, calib: null,
};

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
function page({ settings = null, others = [], prefs = {}, states = {}, presence = { state: "room", available: false, luma: null, reason: "off" } } = {}) {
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

  const log = { calls: [], sets: [], registers: [], presence: [], bri: [], skyStop: [] };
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
      register: (id, name, kind, os, seed) => {
        log.registers.push({ id, seed: plain(seed) });
        store.devices.push({ id, name, kind, os_hint: os, last_seen: "now", settings: { ...DEFAULTS, ...seed, on: false } });
        push();
        return Promise.resolve({ secret: "secret-1" });
      },
      set: (id, patch, secret) => {
        log.sets.push({ id, patch: plain(patch), secret });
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
  const storage = new Map([["hc_wall_device", JSON.stringify({ id: ID, secret: settings ? "secret-1" : "" })]]);
  const win = { HA, listeners: [], addEventListener(type, fn, opt) { this.listeners.push({ type, fn, capture: opt === true || !!(opt && opt.capture) }); } };
  const body = new El("body");
  const doc = { body, listeners: [], activeElement: null, addEventListener: win.addEventListener, createElement: (t) => new El(t) };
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
      log.bri.push(e);
      return e;
    },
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
  for (const f of ["walldevices.js", "wallbright.js", "wallscreens.js", "wall.js"]) vm.runInContext(read(f), sandbox, { filename: f });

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

  p.sandbox.PRESENCE.state = "room";
  p.sandbox.__presenceCb("room");
  assert.equal(p.brightness().at(-1), 128, "a change is not sent within 5 s of the last");
  p.advance(6000);
  assert.equal(p.brightness().at(-1), expect("room"), "in the room: dimmer");
  assert.equal(p.brightness().at(-1), Math.round(0.4 * 0.5 * 255));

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

test("without an app link the page darkening does all the dimming", async () => {
  const p = page({ settings: { on: true, idle: 600, auto: false, level: 40, max: 80 } });
  await p.boot();
  assert.equal(p.brightness().length, 0, "no app link: nothing sent");
  assert.equal(Number(dark(p).style.opacity).toFixed(3), (0.85 * (1 - 0.4)).toFixed(3));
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
