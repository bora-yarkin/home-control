// SPDX-License-Identifier: GPL-3.0-or-later
// The weather model (app/weather.js, decisions D-65 and D-66): a weather entity's readings in fixed units, what a service does not give taken from its condition, the wind's direction
// across the header, this hour's precipitation, fog and mist, and the forecast subscription that ends with its last user. Every entity here is invented. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const NOW = Date.parse("2030-01-10T12:20:00Z");

function world(states, opts = {}) {
  const sandbox = {
    _T: (k) => k,
    cap: (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1),
    window: { HA: opts.HA },
    __h: { states, entities: opts.entities || {}, config: { unit_system: opts.units || { temperature: "°C", wind_speed: "km/h", pressure: "hPa", accumulated_precipitation: "mm", length: "km" } } },
  };
  sandbox.H = () => sandbox.__h;
  sandbox.A = (id) => (states[id] && states[id].attributes) || {};
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("weather.js", APP), "utf8"), sandbox, { filename: "weather.js" });
  return sandbox;
}

const w1 = (state, attributes = {}) => ({ "weather.home": { state, attributes, last_changed: new Date(NOW - 600000).toISOString() } });
const plain = (v) => JSON.parse(JSON.stringify(v));

test("readings in any of Home Assistant's units become °C, m/s, mm and km", () => {
  const w = world(w1("rainy", { temperature: 50, temperature_unit: "°F", dew_point: 41, wind_speed: 20, wind_speed_unit: "mph", visibility: 1, visibility_unit: "mi" }));
  const m = w.wxModel("weather.home", null, NOW);
  assert.equal(Math.round(m.temp * 10) / 10, 10);
  assert.equal(Math.round(m.dew * 10) / 10, 5);
  assert.equal(Math.round(m.wind * 100) / 100, 8.94);
  assert.equal(Math.round(w.wxToMs(10, "kn") * 100) / 100, 5.14);
  assert.equal(Math.round(w.wxToMs(36, "km/h")), 10);
  assert.equal(Math.round(w.wxToMs(6, "Beaufort")), 12, "Beaufort 6 is a strong breeze, about 12 m/s");
  assert.equal(w.wxToMm(0.5, "in"), 12.7);
  assert.equal(w.wxToC(300, "K"), 300 - 273.15);
});

test("a unit the entity does not name comes from its registry entry, then from Home Assistant's unit system", () => {
  const states = w1("sunny", { temperature: 68, wind_speed: 10 });
  const w = world(states, { entities: { "weather.home": { capabilities: { temperature_unit: "°F" } } }, units: { temperature: "°C", wind_speed: "m/s" } });
  const m = w.wxModel("weather.home", null, NOW);
  assert.equal(Math.round(m.temp), 20, "the registry says °F");
  assert.equal(m.wind, 10, "the unit system says m/s");
});

test("a reading the service does not give comes from the condition; the entity's own reading wins", () => {
  const w = world({ ...w1("cloudy"), "weather.two": { state: "cloudy", attributes: { cloud_coverage: 30 } }, "weather.odd": { state: "unknown", attributes: {} } });
  assert.equal(w.wxModel("weather.home", null, NOW).cloud, 0.92);
  assert.equal(w.wxModel("weather.two", null, NOW).cloud, 0.3, "a cloudy word with 30% cover is drawn with 30%");
  assert.equal(w.wxModel("weather.odd", null, NOW), null, "an unknown condition draws no sky");
  assert.equal(w.wxModel("weather.none", null, NOW), null);
  const windy = world(w1("windy")).wxModel("weather.home", null, NOW);
  assert.ok(windy.wind >= 10 && windy.gust > windy.wind, "a windy word with no reading is a strong wind with gusts");
  assert.equal(world(w1("sunny", { wind_speed: 7.2, wind_gust_speed: 3.6 })).wxModel("weather.home", null, NOW).gust, 2, "a gust is never less than the wind");
});

test("the header faces north: a wind from the west blows right, from the east left, and a compass word works as well as degrees", () => {
  const drift = (b) => world(w1("sunny", { wind_bearing: b })).wxModel("weather.home", null, NOW).drift;
  assert.equal(Math.round(drift(270)), 1);
  assert.equal(Math.round(drift(90)), -1);
  assert.equal(Math.round(drift("W")), 1);
  assert.equal(Math.round(drift("ENE") * 100) / 100, -0.92);
  assert.equal(Math.abs(Math.round(drift(0))), 0, "a wind from the north blows toward the viewer");
  assert.equal(world(w1("sunny", { wind_bearing: "sideways" })).wxModel("weather.home", null, NOW).from, 250, "no direction: the usual west-south-west");
});

test("this hour's precipitation sets how hard it falls, only while the condition says something falls, and shared as the condition shares it", () => {
  const hour = (mm, at = "2030-01-10T12:00:00Z") => [{ datetime: at, precipitation: mm }, { datetime: "2030-01-10T13:00:00Z", precipitation: 9 }];
  const w = world({ ...w1("rainy"), "weather.sun": { state: "sunny", attributes: {} }, "weather.mix": { state: "snowy-rainy", attributes: {} }, "weather.inch": { state: "pouring", attributes: { precipitation_unit: "in" } } });
  assert.equal(w.wxModel("weather.home", hour(4), NOW).rain, 4);
  assert.equal(w.wxModel("weather.home", hour(0), NOW).rain, 1.5, "rain now with a dry hour in the forecast: a typical rain");
  assert.equal(w.wxModel("weather.home", null, NOW).rain, 1.5);
  assert.equal(w.wxModel("weather.home", hour(4, "2030-01-10T10:00:00Z"), NOW).rain, 9, "an hour long past is not this hour; the next one, starting within the hour, stands in");
  assert.equal(w.wxModel("weather.home", [{ datetime: "2030-01-10T10:00:00Z", precipitation: 4 }, { datetime: "2030-01-10T15:00:00Z", precipitation: 9 }], NOW).rain, 1.5, "nothing near now: a typical rain");
  assert.equal(w.wxModel("weather.sun", hour(4), NOW).rain, 0, "a forecast of rain while it is sunny now draws no rain");
  const mix = w.wxModel("weather.mix", hour(2.8), NOW);
  assert.equal(Math.round(mix.rain * 10) / 10, 1.6);
  assert.equal(Math.round(mix.snow * 10) / 10, 1.2);
  assert.equal(w.wxModel("weather.inch", hour(0.2), NOW).rain, 5.08);
});

test("fog is the condition, a short visibility, or air at its dew point; dry air is clear", () => {
  const fog = (cond, a) => world(w1(cond, a)).wxModel("weather.home", null, NOW).fog;
  assert.equal(fog("fog", {}), 1);
  assert.equal(fog("cloudy", { visibility: 0.2 }), 1);
  assert.equal(fog("cloudy", { visibility: 20 }), 0);
  assert.ok(fog("cloudy", { temperature: 4, dew_point: 3.8, humidity: 98 }) > 0.4, "mist when the air is at its dew point");
  assert.equal(fog("cloudy", { temperature: 14, dew_point: 3, humidity: 50 }), 0);
});

test("compass and UV words, and the forecast kinds an entity offers", () => {
  const w = world(w1("sunny", { supported_features: 3 }));
  assert.equal(w.wxCompass(320), "wx_nw");
  assert.equal(w.wxCompass(359), "wx_n");
  assert.equal(w.wxCompass(-90), "wx_w");
  assert.equal(w.wxUvWord(1.4), "wx_uv_low");
  assert.equal(w.wxUvWord(6), "wx_uv_high");
  assert.equal(w.wxUvWord(12), "wx_uv_extreme");
  assert.equal(w.wxOffers("weather.home", "daily"), true);
  assert.equal(w.wxOffers("weather.home", "hourly"), true);
  assert.equal(w.wxOffers("weather.home", "twice_daily"), false);
});

test("one subscription per forecast, shared by everyone who wants it, ended when the last one stops; one stopped before it was answered is ended too", async () => {
  const opened = [];
  const HA = {
    forecast(id, type, cb) {
      const s = { id, type, cb, ended: false };
      opened.push(s);
      return Promise.resolve(() => (s.ended = true));
    },
  };
  const w = world(w1("sunny"), { HA });
  const seen = [];
  const stopA = w.wxForecast("weather.home", "daily", (l) => seen.push(["a", l && l.length]));
  const stopB = w.wxForecast("weather.home", "daily", (l) => seen.push(["b", l && l.length]));
  assert.equal(opened.length, 1, "one subscription for both");
  opened[0].cb([{ datetime: "x" }, { datetime: "y" }]);
  assert.deepEqual(plain(seen), [["a", 2], ["b", 2]]);
  await new Promise((r) => setTimeout(r, 0));
  stopA();
  assert.equal(opened[0].ended, false, "still wanted by b");
  const late = [];
  const stopC = w.wxForecast("weather.home", "daily", (l) => late.push(l.length));
  assert.deepEqual(late, [2], "a new user gets what is known at once");
  stopB();
  stopC();
  assert.equal(opened[0].ended, true, "ended with its last user");
  const stopD = w.wxForecast("weather.home", "hourly", () => {});
  stopD();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(opened[1].ended, true, "stopped before Home Assistant answered, it is ended when it answers");
});

test("a forecast the entity does not offer is told to its user as an error", async () => {
  const w = world(w1("sunny"), { HA: { forecast: () => Promise.reject({ code: "forecast_not_supported" }) } });
  const got = [];
  w.wxForecast("weather.home", "daily", (l, e) => got.push([l, e && e.code]));
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(plain(got), [[null, "forecast_not_supported"]]);
});

/* The popup (app/weatherpop.js, decision D-65) on the same pretend entity. */
function popupWorld(states, opts = {}) {
  const w = world(states, opts);
  Object.assign(w, { POPUP_DEFS: {}, LOC: () => opts.lang || "en", editing: () => !!opts.editing, firstWeather: () => "weather.home", S: (id) => states[id], shown: [], showPopup: (k) => w.shown.push(k) });
  vm.runInContext(readFileSync(new URL("weatherpop.js", APP), "utf8"), w, { filename: "weatherpop.js" });
  return w;
}

test("the popup shows only the details the entity gives, in its own units, wind with its compass point and gusts", () => {
  const w = popupWorld(w1("cloudy", { humidity: 62, pressure: 1022.8, pressure_unit: "hPa", wind_speed: 12.2, wind_speed_unit: "km/h", wind_bearing: 320.6, wind_gust_speed: 25, uv_index: 1.4 }));
  const d = plain(w.wxDetails("weather.home"));
  assert.deepEqual(
    d.map((r) => r[0]),
    ["wx_humidity", "wx_pressure", "wx_wind", "wx_uv"],
    "no dew point, cloud cover, visibility or ozone: the entity gives none"
  );
  assert.equal(d[0][1], "62%");
  assert.equal(d[1][1], "1023 hPa", "no thousands separator");
  assert.equal(d[2][1], "12 km/h wx_nw");
  assert.equal(d[2][2], "wx_gusts");
  assert.equal(d[3][1], "1 · wx_uv_low");
  const tr = popupWorld(w1("cloudy", { humidity: 62, visibility: 9.5, visibility_unit: "km" }), { lang: "tr" });
  assert.equal(plain(tr.wxDetails("weather.home"))[0][1], "%62", "a percentage in Turkish");
  assert.equal(plain(tr.wxDetails("weather.home"))[1][1], "9,5 km");
});

test("the next days are today and the 5 after it, at most 6, and each low-to-high bar lies inside the week's range", () => {
  const w = popupWorld(w1("sunny"));
  const day = (i, hi, lo) => ({ datetime: new Date(Date.UTC(2030, 0, 9 + i, 12)).toISOString(), temperature: hi, templow: lo, condition: "sunny" });
  const list = [day(0, 9, 1), day(1, 10, 2), day(2, 7, -3), day(3, 12, 4), day(4, 8, 0), day(5, 11, 3), day(6, 6, 6), day(7, 9, 1), day(8, 9, 1), day(9, 9, 1)];
  const days = plain(w.wxDays(list, Date.UTC(2030, 0, 10, 8)));
  assert.equal(days.length, 6, "yesterday is left out; today and five more");
  assert.equal(days[0].hi, 10);
  assert.equal(days[5].t, Date.UTC(2030, 0, 15, 12), "the last is five days after today");
  for (const d of days) assert.ok(d.from >= 0 && d.to <= 1 && d.from <= d.to);
  assert.equal(days.find((d) => d.lo === -3).from, 0, "the coldest low starts the range");
  assert.equal(days.find((d) => d.hi === 12).to, 1, "the warmest high ends it");
  assert.equal(plain(w.wxDays([{ datetime: list[2].datetime, temperature: 5 }], Date.UTC(2030, 0, 11)))[0].lo, 5, "a day without a low is its high");
  assert.deepEqual(plain(w.wxDays([{ datetime: "not a time", temperature: 5 }, null, { datetime: list[3].datetime }], Date.UTC(2030, 0, 11))), [], "nothing unreadable is drawn");
});

test("the header's weather item opens the popup of its entity, but not while the page is edited", () => {
  const make = (editing) => {
    const w = popupWorld(w1("sunny"), { editing });
    const el = { classList: { add() {} }, setAttribute() {}, on: {}, addEventListener(t, f) { this.on[t] = f; } };
    w.weatherTap(el, { k: "weather" });
    el.on.click({ preventDefault() {}, stopPropagation() {} });
    el.on.keydown({ key: "Enter", preventDefault() {}, stopPropagation() {} });
    return w.shown;
  };
  assert.deepEqual(plain(make(false)), ["weather:weather.home", "weather:weather.home"]);
  assert.deepEqual(plain(make(true)), []);
});
