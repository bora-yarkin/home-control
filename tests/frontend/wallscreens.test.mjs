// SPDX-License-Identifier: GPL-3.0-or-later
// The five wall screens (decision D-79): which screen is drawn when photos or a weather entity are missing, which weather entity is used when the chosen
// one is deleted or unavailable, the parts each screen draws (clock, date, forecast strip, photos, the sky under the key "wall"), the forecasts and the
// sky ended with the screen, and screen protection: the content changes spot every 4 minutes and is drawn grey, and stays still without it. The real
// weather.js, weatherpop.js and walldevices.js on a pretend page; every entity here is invented. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
};

/* A small element: children, classes, style with custom properties, dataset, text; enough for what the screens build. */
class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.attrs = {};
    this.listeners = {};
    this.hidden = false;
    this.cls = new Set();
    this.text = "";
    this.html = "";
    const props = {};
    this.style = {
      setProperty: (k, v) => (props[k] = String(v)),
      getPropertyValue: (k) => props[k] || "",
      removeProperty: (k) => delete props[k],
      props,
    };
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
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i < 0) this.children.push(c);
    else this.children.splice(i, 0, c);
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
  get firstChild() {
    return this.children[0] || null;
  }
  get textContent() {
    return this.text + this.children.map((c) => c.textContent).join("");
  }
  set textContent(v) {
    this.children = [];
    this.html = "";
    this.text = String(v);
  }
  get innerHTML() {
    return this.html;
  }
  set innerHTML(v) {
    this.children = [];
    this.text = "";
    this.html = String(v);
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  addEventListener(n, fn) {
    (this.listeners[n] ||= []).push(fn);
  }
  /* every element under this one that has the class */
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

const NOW = Date.parse("2030-01-10T12:20:00");
const day = (n, hi, lo, condition = "sunny") => ({ datetime: new Date(Date.parse("2030-01-10T12:00:00") + n * 86400000).toISOString(), temperature: hi, templow: lo, condition });
const hour = (n, t) => ({ datetime: new Date(Date.parse("2030-01-10T12:00:00") + n * 3600000).toISOString(), temperature: t, condition: "cloudy" });
const DAILY = [day(0, 9, 2), day(1, 10, 3, "rainy"), day(2, 8, 1), day(3, 7, 0), day(4, 6, -1), day(5, 5, -2)];
const HOURLY = Array.from({ length: 30 }, (_, i) => hour(i, 5 + (i % 4)));

const wx = (state, attributes = {}) => ({ state, attributes: { temperature: 6.4, supported_features: 3, ...attributes }, last_changed: new Date(NOW - 600000).toISOString() });

/* app/wallscreens.js with the real weather pieces on a pretend page: a pretend Home Assistant whose forecasts are pushed by the test, a sky that is
   only recorded, timers run by the test, and the gallery's photos that are on. */
function page({ states = { "weather.home": wx("cloudy") }, photos = [], night = false, prefs = {}, meta = {} } = {}) {
  const log = { skyShow: [], skyStop: [], opened: [], timers: [] };
  const HA = {
    forecast(id, type, cb) {
      const s = { id, type, cb, ended: false };
      log.opened.push(s);
      return Promise.resolve(() => (s.ended = true));
    },
  };
  const sandbox = {
    window: { HA },
    document: { createElement: (t) => new El(t) },
    Math, Date, JSON, Object, Array, Number, String, isFinite, Promise,
    POPUP_DEFS: {},
    PREFS: prefs,
    UI: { meta },
    HCOND: { cloudy: ["Cloudy", "info"], sunny: ["Sunny", "bright"], rainy: ["Rain", "drop"] },
    _T: (k, o) => (o ? k + JSON.stringify(o) : k),
    cap: (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1),
    svg: () => "",
    LOC: () => "en-GB",
    tfmt: (d, o) => (o && o.minute ? String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : String(d.getHours())),
    isNight: () => night,
    wallActive: () => photos.slice(),
    skyShow: (layer, scene, o) => log.skyShow.push({ layer, scene, o }),
    skyStop: (k) => log.skyStop.push(k),
    setTimeout: (fn, ms) => {
      const t = { fn, ms, done: false, cleared: false };
      log.timers.push(t);
      return t;
    },
    clearTimeout: (t) => {
      if (t) t.cleared = true;
    },
  };
  sandbox.H = () => ({ states, entities: {}, config: { unit_system: { temperature: "°C" } } });
  sandbox.S = (id) => states[id];
  sandbox.A = (id) => (states[id] && states[id].attributes) || {};
  sandbox.V_ = (id) => (states[id] ? states[id].state : "unavailable");
  sandbox.mk = (t, c, h) => {
    const e = new El(t);
    if (c) e.className = c;
    if (h !== undefined) e.innerHTML = h;
    return e;
  };
  vm.createContext(sandbox);
  for (const f of ["walldevices.js", "weather.js", "weatherpop.js", "wallscreens.js"]) vm.runInContext(read(f), sandbox, { filename: f });
  /* the timers due now run; a cleared one does not */
  const runTimers = () => {
    for (const t of log.timers) if (!t.done && !t.cleared) {
      t.done = true;
      t.fn();
    }
  };
  const push = (type, list) => log.opened.filter((s) => s.type === type).forEach((s) => s.cb(list));
  return { sandbox, log, states, runTimers, push };
}

const settings = (over = {}) => ({ ...JSON.parse(JSON.stringify({ on: true, idle: 120, screen: "clock", weather: "", protect: true })), ...over });

function build(p, screen, over = {}) {
  const el = p.sandbox.mk("div", "wall");
  const w = p.sandbox.wallBuild(el, screen, p.sandbox.wallClean(settings({ screen, ...over })));
  return { el, w };
}

test("a photo screen with no photos is the clock; the weather screen with no weather is the clock; the forecast strip goes without weather", () => {
  const { sandbox } = page();
  const pick = (screen, photos, weather) => sandbox.wallScreenFor(sandbox.wallClean({ screen }), photos, weather);
  for (const s of ["photos", "photos_clock", "photos_clock_forecast"]) assert.equal(pick(s, 0, "weather.home"), "clock", s);
  assert.equal(pick("photos", 3, null), "photos");
  assert.equal(pick("photos_clock", 3, null), "photos_clock");
  assert.equal(pick("photos_clock_forecast", 3, "weather.home"), "photos_clock_forecast");
  assert.equal(pick("photos_clock_forecast", 3, null), "photos_clock", "no weather: photos and the clock, no strip");
  assert.equal(pick("weather", 0, "weather.home"), "weather");
  assert.equal(pick("weather", 5, null), "clock");
  assert.equal(pick("clock", 0, null), "clock");
  assert.equal(sandbox.wallScreenFor({ screen: "disco" }, 3, "weather.home"), "clock", "a screen it does not know is the clock");
  assert.equal(sandbox.wallScreenFor(null, 0, null), "clock");
});

test("the chosen weather entity is used while it works; deleted or unavailable, the first other one that works; none, no weather", () => {
  const states = { "weather.a": wx("unavailable"), "weather.b": wx("sunny"), "weather.c": wx("rainy"), "sensor.x": { state: "1", attributes: {} } };
  const { sandbox } = page({ states });
  const id = (weather) => sandbox.wallWeatherId(sandbox.wallClean({ weather }));
  assert.equal(id("weather.c"), "weather.c");
  assert.equal(id(""), "weather.b", "no choice: the first that works (weather.a is unavailable)");
  assert.equal(id("weather.gone"), "weather.b", "deleted");
  assert.equal(id("weather.a"), "weather.b", "unavailable");
  states["weather.b"] = wx("unknown");
  assert.equal(id("weather.a"), "weather.c");
  delete states["weather.b"];
  delete states["weather.c"];
  assert.equal(id("weather.a"), null);
  assert.equal(page({ states: {} }).sandbox.wallWeatherId(null), null);
});

test("the clock screen: the time, the date and today's weather line on black; no sky, no photos, no forecast", () => {
  const p = page();
  const { el, w } = build(p, "clock");
  w.tick(NOW);
  assert.equal(el.one("wall-t").textContent, "12:20");
  assert.match(el.one("wall-d").textContent, /10 January/);
  assert.equal(el.one("wall-w").textContent, "6° · Cloudy");
  assert.equal(el.one("wall-sky"), null);
  assert.equal(el.one("wall-ph"), null);
  assert.equal(el.one("wall-fc"), null);
  assert.equal(p.log.opened.length, 0, "no forecast is asked for");
  assert.ok(el.classList.contains("wall-clock"));
  p.states["weather.home"] = wx("unavailable");
  w.tick(NOW + 60000);
  assert.equal(el.one("wall-w").textContent, "", "the weather went away while it shows: the line is empty, nothing throws");
  assert.equal(el.one("wall-t").textContent, "12:21");
});

test("a 12-hour clock keeps the time on one line: the AM or PM (before or after the time) is drawn small beside it, not wrapped under it", () => {
  for (const [shown, time, period] of [["10:35 PM", "10:35", "PM"], ["오후 10:35", "10:35", "오후"], ["22:35", "22:35", ""]]) {
    const p = page();
    p.sandbox.tfmt = (d, o) => (o && o.minute ? shown : "10");
    const { el, w } = build(p, "clock");
    w.tick(NOW);
    assert.equal(el.one("wall-t").textContent, time, shown);
    assert.equal(el.one("wall-ap").textContent, period, shown);
    assert.equal(el.one("wall-ap").hidden, !period, shown);
  }
});

test("the weather screen: the sky under its own key across the screen, the clock, now, the next hours and the next days; stop ends the sky and both forecasts", async () => {
  const p = page();
  const { el, w } = build(p, "weather");
  w.tick(NOW);
  p.push("hourly", HOURLY);
  p.push("daily", DAILY);
  w.tick(NOW + 1000);
  const sky = el.one("wall-sky");
  assert.ok(sky, "a sky layer");
  const shown = p.log.skyShow.at(-1);
  assert.equal(shown.layer, sky);
  assert.equal(shown.o.key, "wall");
  assert.equal(shown.o.el, el);
  assert.equal(shown.o.front, el.one("wall-front"));
  assert.equal(shown.scene.m.cond, "cloudy");
  assert.ok(sky.classList.contains("on"));
  assert.equal(el.one("wall-t").textContent, "12:20");
  assert.ok(el.one("wall-d").textContent.length > 0);
  const now = el.one("wall-now");
  assert.equal(now.one("wxc").textContent, "Cloudy");
  assert.match(now.textContent, /6°/);
  const hours = el.one("wall-hours");
  assert.equal(hours.hidden, false);
  assert.ok(hours.all("wxh").length >= 6, "the next hours");
  assert.equal(hours.all("wxh")[0].one("wxht").textContent, "wx_now");
  const days = el.one("wall-days");
  assert.equal(days.all("wxday").length, 6, "the next days");
  assert.equal(days.all("wxday")[0].one("wxdn").textContent, "wx_today");
  assert.deepEqual(p.log.opened.map((s) => s.type).sort(), ["daily", "hourly"]);
  await settle();
  w.stop();
  assert.deepEqual(p.log.skyStop, ["wall"]);
  assert.ok(p.log.opened.every((s) => s.ended), "both forecasts unsubscribed");
  const n = p.log.skyShow.length;
  w.tick(NOW + 5000);
  p.push("daily", DAILY);
  assert.equal(p.log.skyShow.length, n, "nothing is drawn after stop");
});

test("the weather screen draws no sky when the sky is switched off, and stops it when the weather goes away", () => {
  const off = page({ prefs: { sky: false } });
  build(off, "weather").w.tick(NOW);
  assert.equal(off.log.skyShow.length, 0);
  const p = page();
  const { el, w } = build(p, "weather");
  w.tick(NOW);
  assert.ok(p.log.skyShow.length >= 1, "drawn when it is built and at its first tick");
  assert.deepEqual(p.log.skyStop, []);
  p.states["weather.home"] = wx("unavailable");
  w.tick(NOW + 60000);
  assert.equal(el.one("wall-sky").classList.contains("on"), false);
  assert.ok(p.log.skyStop.includes("wall"));
});

test("the photo screens: the photos that are on, one every 30 s with a fade; Photos has no clock, Photos + clock has no strip", () => {
  const photos = ["https://x/1.jpg", "https://x/2.jpg", "https://x/3.jpg"];
  const p = page({ photos });
  const { el, w } = build(p, "photos");
  const t0 = Math.floor(NOW / 30000) * 30000;
  w.tick(t0);
  p.runTimers();
  const img = el.one("wall-ph").children[0];
  assert.equal(img.tagName, "IMG");
  const first = img.src;
  assert.ok(photos.includes(first));
  img.onload();
  assert.ok(img.classList.contains("in"));
  w.tick(t0 + 10000);
  p.runTimers();
  assert.equal(img.src, first, "the same photo for 30 s");
  w.tick(t0 + 30000);
  assert.ok(img.classList.contains("out"), "it fades out first");
  assert.equal(img.src, first);
  assert.equal(p.log.timers.at(-1).ms, 1500, "the next one comes once the fade is over");
  p.runTimers();
  assert.notEqual(img.src, first, "then the next photo");
  assert.equal(img.classList.contains("out") || img.classList.contains("in"), false, "shown once it has loaded");
  img.onload();
  assert.ok(img.classList.contains("in"));
  assert.equal(el.one("wall-t"), null, "Photos: no clock");
  w.tick(t0 + 60000);
  w.stop();
  assert.ok(p.log.timers.at(-1).cleared, "a photo still to come is not put in after stop");

  const pc = page({ photos });
  const b = build(pc, "photos_clock");
  b.w.tick(NOW);
  assert.ok(b.el.one("wall-ph") && b.el.one("wall-t") && b.el.one("wall-d"));
  assert.equal(b.el.one("wall-fc"), null);
  assert.equal(pc.log.opened.length, 0);
});

test("photos + clock + forecast: the current temperature and the next days beside the clock; stop unsubscribes the forecast", async () => {
  const p = page({ photos: ["https://x/1.jpg"] });
  const { el, w } = build(p, "photos_clock_forecast");
  w.tick(NOW);
  p.push("daily", DAILY);
  w.tick(NOW + 1000);
  const strip = el.one("wall-fc");
  assert.ok(strip && !strip.hidden);
  assert.match(strip.one("wall-fnow").textContent, /6°/);
  const days = strip.all("wall-fd").filter((d) => !d.cls.has("wall-fnow"));
  assert.ok(days.length >= 3 && days.length <= 4, "a few days: " + days.length);
  assert.doesNotMatch(strip.textContent, /wx_today/, "the next days, not today again");
  assert.deepEqual(p.log.opened.map((s) => s.type), ["daily"]);
  await settle();
  w.stop();
  assert.ok(p.log.opened.every((s) => s.ended));
  assert.equal(p.log.skyStop.length, 0, "no sky on this screen");
});

test("with protection the content changes spot every 4 minutes, drifts each minute and is drawn grey, greyer at night", () => {
  for (const screen of ["clock", "weather", "photos_clock", "photos_clock_forecast"]) {
    const p = page({ photos: ["https://x/1.jpg"] });
    const { el, w } = build(p, screen);
    const box = el.one("wall-c");
    const t = Math.floor(NOW / 240000) * 240000;
    w.tick(t);
    const a = { spot: box.dataset.spot, left: box.style.left, top: box.style.top, transform: box.style.transform };
    w.tick(t + 60000);
    assert.notEqual(box.style.transform, a.transform, screen + ": drifted after a minute");
    assert.equal(box.dataset.spot, a.spot);
    w.tick(t + 240000);
    assert.notEqual(box.dataset.spot, a.spot, screen + ": another spot after 4 minutes");
    assert.ok(box.style.left !== a.left || box.style.top !== a.top, screen + ": placed elsewhere");
    assert.equal(el.style.getPropertyValue("--wall-ink"), "#9a9a9a");
    assert.ok(el.classList.contains("wall-protect"));
  }
  const p = page({ night: true, photos: ["https://x/1.jpg"] });
  const { el, w } = build(p, "weather");
  w.tick(NOW);
  assert.equal(el.style.getPropertyValue("--wall-ink"), "#6e6e6e");
  assert.equal(el.style.getPropertyValue("--wall-photo"), "0.35");
  assert.equal(el.one("wall-sky").style.filter, "brightness(0.7)");
});

test("every spot keeps the content on the screen: placed by fractions of the free space, so the block's own size is taken off", () => {
  const p = page();
  const { el, w } = build(p, "clock");
  const box = el.one("wall-c");
  const seen = {};
  for (let k = 0; k < 6; k++) {
    w.tick(k * 240000);
    seen[box.dataset.spot] = [box.style.left, box.style.top, box.style.transform];
  }
  assert.deepEqual(Object.keys(seen).sort(), ["bc", "bl", "br", "tc", "tl", "tr"]);
  assert.deepEqual(seen.tl.slice(0, 2), ["0%", "0%"]);
  assert.deepEqual(seen.br.slice(0, 2), ["100%", "100%"]);
  assert.match(seen.br[2], /translate\(calc\(-100% \+ -?\d+px\), calc\(-100% \+ -?\d+px\)\)/);
  assert.deepEqual(seen.bc.slice(0, 2), ["50%", "100%"]);
});

test("without protection nothing moves and nothing is greyed", () => {
  for (const screen of ["clock", "weather", "photos_clock_forecast"]) {
    const p = page({ photos: ["https://x/1.jpg"] });
    const { el, w } = build(p, screen, { protect: false });
    const box = el.one("wall-c");
    w.tick(0);
    const still = plain({ spot: box.dataset.spot, left: box.style.left, top: box.style.top, transform: box.style.transform });
    for (let t = 0; t < 6 * 3600000; t += 37000) {
      w.tick(t);
      assert.deepEqual(plain({ spot: box.dataset.spot, left: box.style.left, top: box.style.top, transform: box.style.transform }), still, screen);
    }
    assert.equal(still.left, "50%");
    assert.equal(el.style.getPropertyValue("--wall-ink"), "");
    assert.equal(el.classList.contains("wall-protect"), false);
    if (screen === "weather") assert.equal(el.one("wall-sky").style.filter || "", "");
  }
});

test("with one photo on and protection on, the photo keeps moving: a new zoom point every 30 s; without protection it stays still", () => {
  const p = page({ photos: ["https://x/1.jpg"] });
  const { el, w } = build(p, "photos");
  const img = el.one("wall-ph").children[0];
  const t0 = Math.floor(NOW / 30000) * 30000;
  const origins = [];
  for (let k = 0; k < 4; k++) {
    w.tick(t0 + k * 30000);
    if (k) assert.ok(img.classList.contains("out"), "it fades out to start its next zoom, " + k);
    p.runTimers();
    assert.equal(img.src, "https://x/1.jpg");
    img.onload();
    assert.ok(img.classList.contains("in"));
    origins.push(img.style.transformOrigin);
  }
  assert.equal(new Set(origins).size, 4, "each 30 s towards another of the four points: " + origins.join(" | "));
  w.stop();

  const q = page({ photos: ["https://x/1.jpg"] });
  const still = build(q, "photos", { protect: false });
  still.w.tick(t0);
  q.runTimers();
  const one = still.el.one("wall-ph").children[0];
  one.onload();
  const timers = q.log.timers.length;
  still.w.tick(t0 + 30000);
  still.w.tick(t0 + 60000);
  assert.equal(q.log.timers.length, timers, "no protection: the one photo is left as it is");
  assert.ok(one.classList.contains("in"));
});
