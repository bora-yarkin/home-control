// SPDX-License-Identifier: GPL-3.0-or-later
// The sky behind the header (decision D-66): the weather entity's readings, through the weather model, decide the scene; no weather, my choice off, or a room picture leave it out;
// the hourly forecast is kept only while the sky shows. The scene: each reading drawn on its own, so sun with rain, an overcast sky that hides the sun, a windy dry day and fog all
// differ. Every entity here is invented. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (f) => readFileSync(new URL(f, APP), "utf8");
const header = read("header.js");
const code = header.slice(header.indexOf("/* The hourly forecast of the sky's weather entity"), header.indexOf("function hdrLive()"));

function paint({ weather, attrs = {}, sun, prefs = {}, page = {}, picture = false, hour = 12, HA }) {
  const shown = [];
  const added = [];
  const layer = { classList: { add() {}, remove() {} } };
  const states = { "weather.home": weather && { state: weather, attributes: attrs }, "sun.sun": sun && { state: sun.state, attributes: { elevation: sun.elevation } } };
  const sandbox = {
    PREFS: prefs,
    UI: { meta: page },
    Math,
    window: { HA },
    Date: class extends Date {
      getHours() {
        return hour;
      }
      getMinutes() {
        return 0;
      }
    },
    document: {
      querySelector: () => ({ querySelector: () => layer, insertBefore() {} }),
      getElementById: (id) => added.find((n) => n.html.includes(`id="${id}"`)) || null,
      createElement: () => ({ setAttribute() {}, set innerHTML(v) { this.firstChild = { html: v }; } }),
      body: { classList: { contains: () => picture }, appendChild: (n) => added.push(n) },
    },
    mk: () => layer,
    firstWeather: () => "weather.home",
    H: () => ({ states, entities: {}, config: { unit_system: { temperature: "°C", wind_speed: "km/h" } } }),
    S: (id) => states[id],
    V_: (id) => (states[id] || {}).state,
    A: (id) => (states[id] || {}).attributes || {},
    skyShow: (_layer, scene) => shown.push(JSON.parse(JSON.stringify(scene))),
    skyStop: () => shown.push("stopped"),
  };
  vm.createContext(sandbox);
  vm.runInContext(read("weather.js"), sandbox);
  vm.runInContext(code, sandbox);
  sandbox.hdrSky();
  return { shown, sandbox, added };
}

test("while the sky shows, the header's text is made of glass: the two glass filters the stylesheet uses are added to the page, once", () => {
  const { sandbox, added } = paint({ weather: "snowy", sun: { elevation: 20 } });
  assert.equal(added.length, 1);
  for (const id of ["hcglass", "hcglass-s"]) assert.ok(added[0].html.includes(`<filter id="${id}"`), id);
  assert.ok(/feSpecularLighting/.test(added[0].html) && /flood-color="#fff"/.test(added[0].html), "a lit bevel and a white body and rim");
  sandbox.hdrSky();
  assert.equal(added.length, 1, "not again when the sky is drawn again");
  const css = readFileSync(new URL("../dashboard.css", APP), "utf8");
  for (const id of ["hcglass", "hcglass-s"]) assert.ok(css.includes(`url(#${id})`), `the stylesheet uses ${id}`);
});

test("the scene is the weather model of the entity's readings and the sun's own elevation", () => {
  const { shown } = paint({ weather: "rainy", attrs: { cloud_coverage: 30, wind_speed: 36, wind_bearing: 90 }, sun: { elevation: 20 } });
  assert.equal(shown.length, 1);
  assert.equal(shown[0].elev, 20);
  assert.equal(shown[0].m.cloud, 0.3, "a rainy word with 30% cover is drawn with 30%");
  assert.equal(shown[0].m.rain, 1.5);
  assert.equal(Math.round(shown[0].m.wind), 10);
  assert.equal(Math.round(shown[0].m.drift), -1, "a wind from the east blows to the left");
});

test("a clear night is night whatever the sun says; without a sun entity the clock gives the height", () => {
  assert.ok(paint({ weather: "clear-night", sun: { elevation: 40 } }).shown[0].elev <= -10);
  assert.ok(paint({ weather: "cloudy", hour: 12 }).shown[0].elev > 40);
  assert.ok(paint({ weather: "cloudy", hour: 0 }).shown[0].elev < -40);
});

test("no sky when the weather is unknown, when I turned it off, or when the room has a picture", () => {
  assert.deepEqual(paint({ weather: "unheard-of" }).shown, ["stopped"]);
  assert.deepEqual(paint({ weather: "sunny", prefs: { sky: false } }).shown, ["stopped"]);
  assert.deepEqual(paint({ weather: "sunny", page: { sky: false } }).shown, ["stopped"], "the page turned it off for everyone");
  assert.deepEqual(paint({ weather: "sunny", picture: true }).shown, ["stopped"]);
});

test("the hourly forecast is subscribed to while the sky shows (when the entity offers it) and ended when the sky goes", async () => {
  const subs = [];
  const HA = {
    forecast(id, type, cb) {
      const s = { id, type, cb, ended: false };
      subs.push(s);
      return Promise.resolve(() => (s.ended = true));
    },
  };
  const { sandbox } = paint({ weather: "snowy", attrs: { supported_features: 3 }, sun: { elevation: 5 }, HA });
  assert.equal(subs.length, 1);
  assert.equal(subs[0].type, "hourly");
  await new Promise((r) => setTimeout(r, 0));
  sandbox.PREFS.sky = false;
  sandbox.hdrSky();
  assert.equal(subs[0].ended, true, "ended when the sky is turned off");
  const none = [];
  paint({ weather: "snowy", attrs: { supported_features: 1 }, sun: { elevation: 5 }, HA: { forecast: () => none.push(1) || Promise.resolve(() => {}) } });
  assert.equal(none.length, 0, "an entity with no hourly forecast is not asked for one");
});

function skyFns() {
  const sandbox = { Math, document: {}, window: {}, SKYS: undefined };
  vm.createContext(sandbox);
  for (const f of ["sky.js", "skyclouds.js", "skyfall.js", "skysurface.js"]) vm.runInContext(read(f), sandbox, { filename: f });
  return sandbox;
}

const model = (over) => ({ cond: "sunny", cloud: 0.05, wind: 2, gust: 3, from: 250, drift: 0.94, temp: 12, dew: 2, hum: 50, rain: 0, snow: 0, hail: 0, fog: 0, storm: false, since: null, ...over });

test("each reading is drawn on its own: sun with rain, an overcast sky that hides the sun and its rays, rays through broken cloud", () => {
  const { skyScene } = skyFns();
  const sunRain = skyScene(model({ cond: "rainy", cloud: 0.3, rain: 1.5 }), 25);
  assert.ok(sunRain.sunVis > 0.9 && sunRain.rain > 0, "the sun shows while it rains");
  const overcast = skyScene(model({ cond: "cloudy", cloud: 1 }), 25);
  assert.ok(overcast.sunVis < 0.05, "so dense that the sun does not show");
  assert.equal(overcast.rays, 0, "and no rays get through");
  assert.ok(skyScene(model({ cloud: 0.45 }), 25).rays > skyScene(model({ cloud: 0.05 }), 25).rays, "rays break through gaps in broken cloud");
  assert.ok(skyScene(model({ cond: "pouring", cloud: 1, rain: 8 }), 25).dark > skyScene(model({ cond: "snowy", cloud: 1, snow: 1 }), 25).dark, "rain clouds are darker than snow clouds");
});

test("wind shows on a dry day (wisps, dust, leaves), not on a calm one; no leaves while it snows; the scene blows the way the wind does", () => {
  const { skyScene } = skyFns();
  const windy = skyScene(model({ cond: "windy", wind: 13 }), 30);
  const calm = skyScene(model({ wind: 1 }), 30);
  assert.ok(windy.wisps > 0.5 && windy.dust > 0.5 && windy.leaves > 0.5);
  assert.equal(calm.dust, 0);
  assert.equal(calm.leaves, 0);
  assert.ok(windy.windPx > calm.windPx * 3);
  assert.equal(skyScene(model({ cond: "snowy", wind: 13, snow: 1, cloud: 0.9 }), 0).leaves, 0);
  assert.equal(skyScene(model({ cond: "rainy", wind: 13, rain: 2, cloud: 0.9 }), 0).dust, 0, "rain keeps the dust down");
  assert.equal(skyScene(model({ drift: -0.8 })).dir, -1);
  assert.equal(skyScene(model({ drift: 0 })).lateral, 0.35, "a wind toward the viewer still moves things a little to one side");
  const windyCloudy = skyScene(model({ cond: "cloudy", cloud: 0.9, wind: 13 }), 30);
  const calmCloudy = skyScene(model({ cond: "cloudy", cloud: 0.9, wind: 1 }), 30);
  assert.ok(windyCloudy.windPx > calmCloudy.windPx * 3, "a cloudy day can be windy or calm");
});

test("the sky is darker at night than by day, greyer under cloud than clear, and fog is a pale grey unlike a cloudy sky", () => {
  const { skyColours, skyScene } = skyFns();
  const lum = (c) => c[0] + c[1] + c[2];
  const clear = skyScene(model({}), 45);
  assert.ok(lum(skyColours(-30, clear)[1]) < lum(skyColours(45, clear)[1]));
  const day = skyColours(45, clear)[0];
  const overcast = skyColours(45, skyScene(model({ cloud: 1 }), 45))[0];
  assert.ok(Math.abs(overcast[0] - overcast[2]) < Math.abs(day[0] - day[2]), "less blue");
  const fog = skyScene(model({ cond: "fog", fog: 1, cloud: 0.6 }), 30);
  assert.ok(fog.sunVis < 0.3 && fog.rays === 0, "the sun is a pale disc in fog");
  assert.ok(lum(skyColours(30, fog)[1]) > lum(skyColours(30, skyScene(model({ cloud: 0.9 }), 30))[1]), "fog is paler than a cloudy sky");
});

test("a particle is on a button, chip or tile when it is inside its rounded shape; the top edge is flat on a chip and curves away at its ends", () => {
  const { skyInside, skyHalfWidth, skyTopAt } = skyFns();
  const circle = { cx: 100, cy: 50, w: 40, h: 40, r: 20 };
  const chip = { cx: 200, cy: 50, w: 100, h: 28, r: 14 };
  const tile = { cx: 300, cy: 50, w: 80, h: 70, r: 14 };
  assert.equal(skyInside(circle, 100, 50), true);
  assert.equal(skyInside(circle, 119, 66), false, "outside the curve of the circle");
  assert.equal(skyInside(chip, 245, 50), true);
  assert.equal(skyInside(chip, 255, 50), false);
  assert.equal(skyInside(tile, 330, 80), true, "a tile is a rectangle with rounded corners");
  assert.equal(skyInside(tile, 339, 84.5), false);
  assert.equal(skyHalfWidth(chip, 50), 50, "a chip is its full width in the middle");
  assert.ok(skyHalfWidth(circle, 68) < 10, "the circle narrows toward its bottom");
  assert.deepEqual(JSON.parse(JSON.stringify(skyTopAt(chip, 200))), { y: 36, slope: 0, dy: 0 }, "flat on top of a chip");
  assert.ok(skyTopAt(chip, 248).dy > 0 && skyTopAt(chip, 152).dy < 0, "falling away to the right at its right end, to the left at its left");
  assert.ok(skyTopAt(chip, 248).slope > 1, "steep near the end");
  assert.equal(skyTopAt(chip, 251), null);
});

/* A world for the snow on the controls: one chip, a fixed sequence of random numbers. */
function snowWorld(seed = 1) {
  const s = skyFns();
  let x = seed;
  s.Math = Object.create(Math);
  s.Math.random = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  vm.runInContext("Math = this.Math", s);
  s.SKYS.tt = 0;
  const chip = { cx: 200, cy: 50, w: 100, h: 28, r: 14 };
  const p = s.skyScene(model({ cond: "snowy", cloud: 0.9, snow: 1, temp: -3 }), -10);
  const cap = s.skyCapNew(chip, { ...p, snow: 0 }, -10, Date.now());
  s.SKYSF.caps = [cap];
  return { s, chip, cap, p };
}

test("snow on a control is only the flakes that landed on it: each stays where it hit, about its own size, and nothing else changes", () => {
  const { s, chip, cap } = snowWorld();
  assert.equal(Math.max(...cap.h), 0, "a control starts bare when it was not snowing");
  assert.equal(s.skyLandSnow(chip, 190, { s: 4 }), true);
  const col = Math.round(190 - cap.x0 - 0.5);
  assert.ok(cap.h[col] > 1.2 && cap.h[col] <= 1.45, "a 4 px flake makes a lump about 1.4 px high where it landed");
  assert.equal(cap.h[col - 6], 0, "a few pixels away, nothing");
  assert.equal(cap.h[col + 6], 0);
  for (let i = 0; i < 400; i++) s.skyLandSnow(chip, 160 + (i % 80), { s: 4 });
  const max = s.skyCapMax(chip);
  assert.ok(Math.max(...cap.h) <= max * 1.2 + 1e-6, "never deeper than snow can lie (a limit a little uneven along the control)");
  for (let i = 0; i < cap.n; i++) assert.ok(cap.h[i] <= cap.lim[i] + 1e-6, "nor deeper than the limit of its own column");
  assert.ok(cap.h[Math.round(cap.n / 2)] > cap.h[8], "a pile on a narrow top is a dome: deeper in the middle than near the ends");
});

test("on the curved end of a control a flake slides off instead of staying", () => {
  const { s, chip, cap } = snowWorld();
  let stayed = 0;
  for (let i = 0; i < 50; i++) if (s.skyLandSnow(chip, 250.6, { s: 3 })) stayed++;
  assert.equal(stayed, 0);
  assert.equal(Math.max(...cap.h), 0);
});

test("snow melts with warmth, sun and rain; above freezing it builds and melts at once", () => {
  const { s, chip, cap, p } = snowWorld();
  for (let i = 0; i < 200; i++) s.skyLandSnow(chip, 170 + (i % 60), { s: 4 });
  const total = () => cap.h.reduce((a, b) => a + b, 0);
  const before = total();
  s.skyCapsStep(1, p, -10);
  assert.ok(Math.abs(total() - before) < before * 0.05, "at -3 °C at night it does not melt");
  const warm = { ...p, temp: 1 };
  assert.ok(s.skyCapRates(warm, -10).melt > 0, "at +1 °C it melts");
  const t0 = total();
  s.skyCapsStep(1, warm, -10);
  assert.ok(total() < t0, "and loses snow over a second");
  s.skyLandSnow(chip, 200, { s: 5 });
  assert.ok(total() > t0 - 50 && cap.h[Math.round(200 - cap.x0 - 0.5)] > 0, "while flakes landing above freezing still add to it");
  assert.ok(s.skyCapRates({ ...p, temp: 1, rain: 2 }, -10).melt > s.skyCapRates(warm, -10).melt, "rain melts it faster");
  const full = s.skyCapMax(chip);
  assert.ok(full / s.skyCapRates({ ...p, temp: 3 }, -10).melt > 15, "a full pile lasts more than a quarter of an hour at +3 °C, as snow does");
  assert.ok(full / s.skyCapRates({ ...p, temp: 9, rain: 4 }, 20).melt > 4, "and minutes, not seconds, in a warm rain");
  assert.ok(s.skyCapRates({ ...p, temp: 1, sunVis: 1 }, 30).melt > s.skyCapRates({ ...p, temp: 1, sunVis: 1 }, -10).melt, "and so does the sun");
});

test("fresh snow settles: a single tall lump spreads into its neighbours, never deeper than a full pile can be", () => {
  const { s, cap, p } = snowWorld();
  const mid = Math.round(cap.n / 2);
  cap.h[mid] = Math.min(5, cap.lim[mid]);
  const peak = cap.h[mid];
  for (let f = 0; f < 60; f++) s.skyCapsStep(1 / 60, p, -10);
  assert.ok(cap.h[mid] < peak * 0.6, "the lump has spread");
  assert.ok(cap.h[mid + 3] > 0 && cap.h[mid - 3] > 0, "to both sides");
  for (let i = 0; i < cap.n; i++) assert.ok(cap.h[i] <= cap.lim[i] + 1e-6);
});

test("the snow drawn is the shape a full pile takes, filled as far as the landed snow goes: thickest in the middle and thinning round the ends, uneven, never a spike of single lumps", () => {
  const { s, chip, cap } = snowWorld();
  for (let i = 0; i < 60; i++) s.skyLandSnow(chip, 160 + s.Math.random() * 80, { s: 2.5 + s.Math.random() * 2.5 });
  const drawn = [...s.skyCapSmooth(cap)];
  const mid = Math.round(cap.n / 2);
  /* along the top (not the rounded ends, which are steep as the end of a slab of snow is) */
  const along = (i) => cap.lim[i] > Math.max(...cap.lim) * 0.6 && cap.lim[i + 1] > Math.max(...cap.lim) * 0.6;
  let jump = 0;
  for (let i = 0; i < cap.n - 1; i++) if (along(i)) jump = Math.max(jump, Math.abs(drawn[i] - drawn[i + 1]));
  assert.ok(jump < 0.5, "flakes landed at random are drawn as one smooth layer, no column standing out (" + jump.toFixed(2) + ")");
  assert.ok(drawn[mid - 25] > drawn[mid] * 0.6, "spread along the top as the pile's shape is");
  const button = { cx: 100, cy: 50, w: 42, h: 42, r: 21 };
  const round = s.skyCapNew(button, { ...s.skyScene(model({}), 0), snow: 0 }, -10, Date.now());
  const lim = [...round.lim];
  const top = lim.indexOf(Math.max(...lim));
  assert.ok(Math.abs(top - round.n / 2) < 6, "a round button's full pile is highest in its middle");
  assert.ok(lim[Math.round(round.n / 2) + 14] < Math.max(...lim) * 0.7, "and rounds off: a dome");
  assert.ok(lim[Math.round(round.n / 2) + 14] > 0, "that wraps a good way round the button");
  const at = (f) => cap.lim[Math.round(cap.n * f)];
  assert.ok(at(0.5) > at(0.25) && at(0.25) > at(0.08), "a chip's full pile is thickest in the middle, thinner toward its ends");
  assert.ok(at(0.03) > 0, "and wraps round the curve of its ends");
});

test("a page opened while it has been snowing finds snow already lying, at random places; one opened when it was not finds the controls bare", () => {
  const a = snowWorld(3),
    b = snowWorld(7);
  const now = Date.now();
  const p = { ...a.p, since: now - 20 * 60000 };
  const capA = a.s.skyCapNew(a.chip, p, -10, now),
    capB = b.s.skyCapNew(b.chip, p, -10, now);
  assert.ok(Math.max(...capA.h) > 1, "snow lies there");
  assert.notDeepEqual([...capA.h], [...capB.h], "differently on each, as landed snow does");
  assert.equal(Math.max(...a.s.skyCapNew(a.chip, { ...p, snow: 0 }, -10, now).h), 0);
});

test("snow and drops stay with their control when the header is redrawn, and go with it when it goes; they never move onto the control that slides into its place", () => {
  const { s } = snowWorld();
  const shape = (el, key, cx) => ({ el, key, cx, cy: 50, w: 42, h: 42, r: 21 });
  const power = { id: "power" },
    search = { id: "search" };
  s.SKYSF.caps = [];
  s.SKYSF.shapes = null;
  s.SKYS.shapes = [shape(power, "n:Turn everything off", 100), shape(search, "n:Search", 150)];
  const p = s.skyScene(model({ cond: "snowy", cloud: 0.9, snow: 1, temp: -3 }), -10);
  s.skyCapsSync({ ...p, snow: 0 }, -10);
  const [capPower, capSearch] = s.SKYSF.caps;
  for (let i = 0; i < 30; i++) s.skyLandSnow(s.SKYS.shapes[0], 100, { s: 4 });
  s.skyRunner(s.SKYS.shapes[0], 95, 40, 0.6);
  assert.ok(Math.max(...capPower.h) > 1 && Math.max(...capSearch.h) === 0);
  /* a page without the power button: the search button slides into its place, as a new element of a redrawn header */
  s.SKYS.shapes = [shape({ id: "search, redrawn" }, "n:Search", 100)];
  s.skyCapsSync({ ...p, snow: 0 }, -10);
  assert.equal(s.SKYSF.caps.length, 1);
  assert.equal(s.SKYSF.caps[0], capSearch, "the search button keeps its own (bare) top");
  assert.equal(Math.max(...s.SKYSF.caps[0].h), 0, "the power button's snow did not move onto it");
  assert.equal(s.SKYSF.runners.length, 0, "its drops went with it");
});


/* A canvas that draws nothing, and sprites that are only there, for stepping what slides and falls. */
const noCanvas = { drawImage() {}, beginPath() {}, moveTo() {}, arc() {}, fill() {}, fillRect() {}, globalAlpha: 1, fillStyle: "" };
function overflowWorld(seed) {
  const w = snowWorld(seed);
  w.s.skySprites = () => ({ flake: Array.from({ length: 10 }, () => ({})), blot: [{}] });
  w.s.SKYS.h = 300;
  w.s.SKYS.shapes = [w.chip];
  return w;
}
const volume = (cap) => cap.h.reduce((a, b) => a + b, 0);

test("a full pile grows no deeper: a flake that lands on it slides down the pile, over the edge, and falls", () => {
  const { s, chip, cap } = overflowWorld(5);
  for (let i = 0; i < cap.n; i++) cap.h[i] = cap.lim[i];
  const full = volume(cap);
  assert.equal(s.skyLandSnow(chip, 200, { s: 4 }), true, "it is taken by the control");
  assert.equal(volume(cap), full, "but the pile does not get deeper");
  assert.equal(s.SKYSF.sliders.length, 1, "it slides");
  for (let f = 0; f < 120 && s.SKYSF.sliders.length; f++) s.skySlidersStep(noCanvas, 1 / 60);
  assert.equal(s.SKYSF.sliders.length, 0, "and leaves the pile within two seconds");
  assert.equal(s.SKYSF.falling.length, 1, "over the edge");
  const drop = s.SKYSF.falling[0];
  const x0 = drop.x;
  for (let f = 0; f < 30; f++) s.skyFallingStep(noCanvas, 1 / 60);
  assert.ok(drop.y > 50 && Math.abs(drop.x - x0) > 1, "falling, and moving away from the control");
  for (let f = 0; f < 240 && s.SKYSF.falling.length; f++) s.skyFallingStep(noCanvas, 1 / 60);
  assert.equal(s.SKYSF.falling.length, 0, "until it has fallen out of the sky");
});

test("a nearly full pile sheds a chunk from its end now and then, more often when it melts; a pile that is not full does not", () => {
  const { s, cap, p } = overflowWorld(9);
  assert.equal(s.skyShedRate(cap, p, 0), 0, "an empty pile sheds nothing");
  for (let i = 0; i < cap.n; i++) cap.h[i] = cap.lim[i] * 0.5;
  assert.equal(s.skyShedRate(cap, p, 0), 0, "nor does a half-full one");
  for (let i = 0; i < cap.n; i++) cap.h[i] = cap.lim[i];
  const cold = s.skyShedRate(cap, { ...p, snow: 0 }, 0),
    snowing = s.skyShedRate(cap, p, 0),
    melting = s.skyShedRate(cap, { ...p, snow: 0 }, 0.5);
  assert.ok(cold > 0 && snowing > cold && melting > snowing, "now and then; more while it snows; most while it melts");
  const before = volume(cap);
  assert.equal(s.skyCapShed(cap, 1), true);
  assert.ok(volume(cap) < before, "the chunk leaves the pile");
  assert.ok(cap.h[cap.n - 1 - 20] === cap.lim[cap.n - 1 - 20], "from its end only");
  assert.ok(s.SKYSF.falling.length >= 3, "as a clump and a few grains");
  assert.ok(s.SKYSF.falling.every((f) => f.vx > 0), "falling away on the side it broke from");
});

test("snow that falls off one control settles on a control below it", () => {
  const { s, chip, cap, p } = overflowWorld(11);
  const below = { el: { id: "below" }, key: "n:Below", cx: 260, cy: 140, w: 100, h: 28, r: 14 };
  s.SKYS.shapes = [chip, below];
  s.SKYSF.shapes = null;
  s.skyCapsSync({ ...p, snow: 0 }, -10);
  const low = s.skyCapOf(below);
  s.skyDrop(chip, 250, 40, 0, 5);
  for (let f = 0; f < 120 && s.SKYSF.falling.length; f++) s.skyFallingStep(noCanvas, 1 / 60);
  assert.ok(volume(low) > 0, "the lower control has its snow");
});

test("a line of text is a shape snow settles on: each letter's top holds its own little pile, the gaps between letters none, and snow left where a changed letter no longer holds it falls off", () => {
  const { s } = overflowWorld(13);
  /* two letters, 10 px wide, 4 px apart: a flat top on the first, a rounded top on the second */
  const top = new Float32Array(30).fill(-1),
    bot = new Float32Array(30).fill(-1);
  for (let x = 2; x < 12; x++) [top[x], bot[x]] = [4, 30];
  for (let x = 16; x < 26; x++) [top[x], bot[x]] = [4 + Math.pow((x - 20.5) / 2.5, 2), 30];
  const text = { el: { id: "clk" }, key: "t:clk", text: { w: 30, top, bot }, x0: 100, y0: 40, cx: 115, cy: 57, w: 30, h: 34, r: 1 };
  s.SKYS.shapes = [text];
  s.SKYSF.shapes = null;
  s.skyCapsSync({ ...s.skyScene(model({}), 0), snow: 0 }, -10);
  const cap = s.skyCapOf(text);
  assert.equal(s.skyInside(text, 106, 50), true, "inside a letter");
  assert.equal(s.skyInside(text, 113, 50), false, "not between letters");
  assert.equal(s.skyTopAt(text, 113), null);
  /* a column of the shape is the pixel from its left edge to the next: x 111 to 112 is the first letter's last, x 101 to 102 lies before it */
  assert.equal(s.skyTopAt(text, 111.5).y, 44, "the middle of the first letter's last column is its top");
  assert.equal(s.skyTopAt(text, 101.5), null, "the middle of the column before the letter is not on it");
  assert.ok(cap.lim[6] > 0 && cap.lim[13] === 0 && cap.lim[20] > 0, "each letter holds snow, the gap none");
  assert.ok(cap.lim[6] > cap.lim[3], "thickest in the middle of each letter");
  for (let i = 0; i < 300; i++) s.skyLandSnow(text, 100 + Math.random() * 30, { s: 3 });
  assert.ok(cap.h[6] > 0.5 && cap.h[13] === 0, "snow lies on the letters only");
  /* the second letter changes into one that is lower and flat: its snow no longer rests on anything up there and falls */
  const top2 = Float32Array.from(top);
  for (let x = 16; x < 26; x++) top2[x] = -1;
  s.SKYS.shapes = [{ ...text, text: { w: 30, top: top2, bot } }];
  s.SKYSF.shapes = null;
  const before = s.SKYSF.falling.length;
  s.skyCapsSync({ ...s.skyScene(model({}), 0), snow: 0 }, -10);
  assert.equal(cap.h[20], 0, "the changed letter's snow is gone");
  assert.ok(s.SKYSF.falling.length > before, "fallen off");
  assert.ok(cap.h[6] > 0.5, "the other letter keeps its snow");
});


test("a card a popup has scrolled out of view keeps its snow, and snow keeps settling on it at the rate it settles on what is in view", () => {
  const { s, chip, p } = overflowWorld(17);
  const below = { ...chip, el: {}, key: "n:below", cy: 900 };
  s.SKYS.shapes = [chip, below];
  s.SKYSF.shapes = null;
  s.skyCapsSync(p, -10);
  const seen = s.skyCapOf(chip),
    unseen = s.skyCapOf(below);
  seen.h.fill(0);
  unseen.h.fill(0);
  /* no snow settling in view: none out of view either */
  for (let f = 0; f < 60; f++) s.skyCapsStep(1 / 60, p, -10, 300);
  assert.equal(volume(unseen), 0);
  /* flakes land on the chip in view for ten seconds */
  for (let f = 0; f < 600; f++) {
    if (f % 6 === 0) s.skyLandSnow(chip, chip.cx - chip.w / 2 + 10 + Math.random() * (chip.w - 20), { s: 3.5 });
    s.skyCapsStep(1 / 60, p, -10, 300);
  }
  assert.ok(volume(unseen) > volume(seen) * 0.4 && volume(unseen) < volume(seen) * 1.6, `about as much out of view (${volume(unseen).toFixed(0)}) as in view (${volume(seen).toFixed(0)})`);
  assert.ok(unseen.h.every((v, i) => v <= unseen.lim[i] + 1e-6), "never deeper than snow can lie");
});

test("the sky measures its controls again as soon as its host changes (a button hidden, a chip's text, a digit), not when only its own layers change; it stops watching when it stops", () => {
  const s = skyFns();
  const watchers = [];
  s.MutationObserver = class {
    constructor(fn) {
      this.fn = fn;
      this.on = false;
      watchers.push(this);
    }
    observe(el, opts) {
      this.on = true;
      this.el = el;
      this.opts = opts;
    }
    disconnect() {
      this.on = false;
    }
  };
  s.skyUse(s.skyInstance("hdr"));
  const host = { addEventListener() {}, removeEventListener() {} };
  s.skyWatch(host);
  const w = watchers[0];
  assert.ok(w && w.on && w.el === host && w.opts.subtree && w.opts.childList && w.opts.characterData, "the whole host is watched");
  const el = (inSky) => ({ nodeType: 1, closest: (sel) => (inSky && /hsky/.test(sel) ? {} : null) });
  s.SKYS.shapesStale = false;
  w.fn([{ target: el(true) }]);
  assert.equal(s.SKYS.shapesStale, false, "a change to the sky's own layer is not a change of the controls");
  w.fn([{ target: el(false) }]);
  assert.equal(s.SKYS.shapesStale, true, "a change to a control is: measured again in the next frame");
  s.SKYS.shapesStale = false;
  w.fn([{ target: { nodeType: 3, parentElement: el(false) } }]);
  assert.equal(s.SKYS.shapesStale, true, "so is a change of text (the clock's digits)");
  s.skyWatch(host);
  assert.equal(watchers.length, 1, "the same host is watched once");
  s.skyUnwatch();
  assert.equal(w.on, false, "and no longer once the sky stops");
});

test("a splash belongs to the control it splashed on: it moves with it and goes with it", () => {
  const { s, chip } = snowWorld(21);
  const p = s.skyScene(model({ cond: "rainy", cloud: 0.9, rain: 2, temp: 8 }), 20);
  const other = { ...chip, key: "n:other", el: {}, cx: 400 };
  chip.key = "n:chip";
  chip.el = {};
  s.SKYS.shapes = [chip, other];
  s.SKYSF.shapes = null;
  s.skyCapsSync(p, 20);
  s.skyLandRain(chip, 200, 36, p);
  s.skyLandRain(other, 400, 36, p);
  assert.equal(s.SKYSF.bursts.length, 2);
  /* the chip moves 30 px; the other control is hidden */
  s.SKYS.shapes = [{ ...chip, cx: 230 }];
  s.skyCapsSync(p, 20);
  assert.equal(s.SKYSF.bursts.length, 1, "the hidden control's splash is gone with it");
  assert.ok(s.SKYSF.bursts[0].parts.every((q) => Math.abs(q.x - 230) < 1e-9), "the chip's splash moved with the chip");
});

test("the weather popup's sky starts with the clouds the header's sky has made: shown at once, not made again a few rows a frame and faded in", () => {
  const s = skyFns();
  const p = s.skyScene(model({ cond: "cloudy", cloud: 0.7 }), 20);
  const hdr = s.skyInstance("hdr");
  const near = { cv: {}, sig: s.skyCloudSig(s.SKYCL.near, p, 20) },
    older = { cv: {}, sig: "older" },
    far = { cv: {}, sig: s.skyCloudSig(s.SKYCL.far, p, 20) };
  hdr.cs.near = { cur: older, done: near, next: { row: 3 }, fade: 0.4, ox: 33, z: 7, at: 50 };
  hdr.cs.far = { cur: far, done: null, next: null, fade: 1, ox: 10, z: 2, at: 12 };
  const pop = s.skyInstance("pop");
  assert.equal(pop.cs.near.cur, near, "the header's newest strip is shown");
  assert.equal(pop.cs.near.fade, 1, "at once, not faded in");
  assert.equal(pop.cs.near.done, null);
  assert.equal(pop.cs.near.next, null, "the strip the header is still making stays the header's");
  assert.equal(pop.cs.near.ox, 33, "the clouds are where the header's are");
  assert.equal(pop.cs.far.cur, far);
  assert.notEqual(pop.cs.near, hdr.cs.near, "each sky moves its own clouds");
  assert.equal(hdr.cs.near.cur, older, "the header's sky is left as it was");
  s.skyUse(pop);
  s.SKYS.t = 0;
  s.SKYS.q = 1;
  const S = s.skyCloudLayer("near", p, 20, 3000);
  assert.equal(S.next, null, "nothing is made again for the same weather");
  assert.equal(S.cur, near);
  assert.deepEqual(Object.keys(s.skyInstance("pop").cs).sort(), ["far", "near"], "the same sky asked for again is the one there is");
  delete s.SKYI.pop;
  delete s.SKYI.hdr;
  assert.deepEqual(Object.keys(s.skyInstance("pop").cs), [], "without the header's sky the popup makes its own");
});

test("a sky that starts over (the weather popup's) has no snow on its controls at first, while a page opened during a snowfall shows what has settled since it began", () => {
  const { s } = snowWorld(5);
  const p = s.skyScene(model({ cond: "snowy", cloud: 0.9, snow: 1, temp: -3, since: Date.now() - 90 * 60000 }), -10);
  const chip = { cx: 200, cy: 50, w: 100, h: 28, r: 14, el: {}, key: "n:chip" };
  const sum = (c) => c.h.reduce((a, b) => a + b, 0);
  s.SKYS.host = { el: {}, fresh: false };
  s.SKYS.shapes = [chip];
  s.SKYSF.caps = [];
  s.SKYSF.shapes = null;
  s.skyCapsSync(p, -10);
  assert.ok(sum(s.SKYSF.caps[0]) > 20, "the header: snow that would have settled in an hour and a half");
  s.SKYS.host = { el: {}, fresh: true };
  s.SKYS.shapes = [{ ...chip, el: {} }];
  s.SKYSF.caps = [];
  s.SKYSF.shapes = null;
  s.skyCapsSync(p, -10);
  assert.equal(sum(s.SKYSF.caps[0]), 0, "the popup: its snow starts from nothing");
});

/* The cloud strips of a sky made without a screen: a canvas that only holds its pixels. */
function cloudWorld() {
  const s = skyFns();
  s.document.createElement = () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
  s.skyUse(s.skyInstance("hdr"));
  s.SKYS.t = 0;
  s.SKYS.q = 1;
  return s;
}

test("a sky's first clouds come in together, once every layer the weather has is made, each at full strength: not one layer after another, each fading in over seconds and then snapping to full", () => {
  const s = cloudWorld();
  const p = s.skyScene(model({ cond: "cloudy", cloud: 0.85, wind: 8 }), 25);
  const want = s.skyCloudWanted(p);
  assert.ok(want.length >= 3, `an overcast windy sky has several layers (${want})`);
  let frame = 0,
    shown = -1,
    into = 0;
  for (; frame < 300 && into < 1; frame++) {
    for (const n of want) s.skyCloudLayer(n, p, 25, 3000);
    into = s.skyCloudsIn(want, 0.032);
    if (into > 0 && shown < 0) {
      shown = frame;
      for (const n of want) assert.ok(s.SKYCS[n].cur, `${n} is made when the clouds start to show`);
    }
  }
  assert.ok(shown > 0, "no cloud shows while the first ones are being made");
  assert.ok((frame - shown) * 0.032 <= 0.7, `then they come in together, in about half a second (${((frame - shown) * 0.032).toFixed(2)} s)`);
  assert.ok(shown <= 12, `and soon: the first strips are made faster than later ones (${shown} frames)`);
  for (const n of want) {
    const S = s.SKYCS[n];
    assert.ok(S.cur && !S.done && !S.next, `${n}: its first strip is the one shown, at full strength, and no second one is made at once`);
  }
});

test("a cloud layer that appears later (the weather changed) fades in from nothing, and a strip fading in is not replaced half-way, which snapped the one before it to full", () => {
  const s = cloudWorld();
  s.SKYS.cloudsIn = 1;
  const p = s.skyScene(model({ cond: "cloudy", cloud: 0.85, wind: 8 }), 25);
  let S;
  for (let i = 0; i < 100 && !(S && (S.done || S.cur)); i++) S = s.skyCloudLayer("near", p, 25, 3000);
  assert.ok(S.done && !S.cur && S.fade === 0, "the new layer fades in from nothing");
  const strip = S.done;
  for (let i = 0; i < 60; i++) {
    s.skyCloudLayer("near", p, 25, 3000);
    assert.equal(S.next, null, `nothing new is made while it fades in (frame ${i})`);
    assert.ok(S.done === strip && !S.cur, `and it is not snapped to full by a newer strip (frame ${i})`);
  }
});

test("while something in the host moves by an animation or a transition (a popup's content rising into place), its controls are measured again every frame; a fade, a colour or an endless shimmer does not count, and what leaves the page stops counting", () => {
  const s = skyFns();
  const on = {};
  const host = { addEventListener: (type, fn) => (on[type] = fn), removeEventListener: (type) => delete on[type] };
  s.getComputedStyle = (el) => ({ animationIterationCount: el.endless ? "infinite" : "1" });
  s.skyUse(s.skyInstance("hdr"));
  s.skyWatch(host);
  const card = { nodeType: 1, isConnected: true, closest: () => null },
    shimmer = { nodeType: 1, isConnected: true, closest: () => null, endless: true },
    layer = { nodeType: 1, isConnected: true, closest: (sel) => (/wxpin/.test(sel) ? {} : null) };
  assert.ok(on.animationstart && on.animationend && on.transitionrun && on.transitionend, "animations and transitions in the host are listened to");
  on.animationstart({ type: "animationstart", target: card, animationName: "rise" });
  assert.equal(s.skyMoving(), true, "a card rising into place moves");
  on.animationend({ type: "animationend", target: card, animationName: "rise" });
  assert.equal(s.skyMoving(), false, "and stops when its animation ends");
  assert.equal(s.SKYS.shapesStale, true, "where it ended is measured");
  on.animationstart({ type: "animationstart", target: shimmer, animationName: "slsh" });
  on.transitionrun({ type: "transitionrun", target: card, propertyName: "opacity" });
  on.transitionrun({ type: "transitionrun", target: card, propertyName: "background-color" });
  on.animationstart({ type: "animationstart", target: layer, animationName: "fade" });
  assert.equal(s.skyMoving(), false, "an endless shimmer, a fade, a colour and the sky's own layer do not move controls");
  on.transitionrun({ type: "transitionrun", target: card, propertyName: "transform" });
  assert.equal(s.skyMoving(), true, "a transform does");
  card.isConnected = false;
  assert.equal(s.skyMoving(), false, "a card that left the page mid-way no longer counts");
  s.skyUnwatch();
  assert.equal(on.animationstart, undefined, "nothing is listened to once the sky stops");
});
