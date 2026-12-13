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
    document: { querySelector: () => ({ querySelector: () => layer, insertBefore() {} }), body: { classList: { contains: () => picture } } },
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
  return { shown, sandbox };
}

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
  assert.deepEqual(JSON.parse(JSON.stringify(skyTopAt(chip, 200))), { y: 36, slope: 0 }, "flat on top of a chip");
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
  assert.ok(cap.h[col] > 1.5 && cap.h[col] <= 2, "a 4 px flake makes a lump about 2 px high where it landed");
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
  assert.ok(s.skyCapRates({ ...p, temp: 1, sunVis: 1 }, 30).melt > s.skyCapRates({ ...p, temp: 1, sunVis: 1 }, -10).melt, "and so does the sun");
});

test("a pile steeper than fresh snow stands slumps onto its neighbours", () => {
  const { s, chip, cap, p } = snowWorld();
  const mid = Math.round(cap.n / 2);
  cap.h[mid] = 5;
  for (let f = 0; f < 60; f++) s.skyCapsStep(1 / 60, p, -10);
  let steep = 0;
  for (let i = 0; i < cap.n - 1; i++) steep = Math.max(steep, Math.abs(cap.h[i] - cap.h[i + 1]));
  assert.ok(steep <= 0.75, "after a second no step is steeper than about 35° (" + steep.toFixed(2) + ")");
  assert.ok(cap.h[mid + 2] > 0 && cap.h[mid - 2] > 0, "the snow went to both sides");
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
