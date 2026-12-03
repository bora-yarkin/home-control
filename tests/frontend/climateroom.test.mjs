// SPDX-License-Identifier: GPL-3.0-or-later
// The room temperature of an air conditioner: its own, else a temperature reading chosen for it on its set-up page, and never "null" (app/climate.js, app/widgets.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/app/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};

/* A pretend home: the entities (state and attributes), the unit the dashboard shows, and the links of the air conditioner's item. */
function home({ ac = {}, entities = {}, links = [], unit = "°C", item = true }) {
  const states = { "climate.ac": { state: "cool", attributes: ac }, ...entities };
  let row = null;
  const ctx = vm.createContext({
    A: (id) => (states[id] ? states[id].attributes : {}),
    V_: (id) => (states[id] ? states[id].state : ""),
    svOk: (id) => !!states[id] && !["unavailable", "unknown"].includes(states[id].state),
    TEMPU: () => unit,
    _T: (k) => ({ set_2: "set", room: "Room" })[k] || k,
    sliderRow: (o) => (row = o),
    itemsFor: (id) => (id === "climate.ac" && item ? [{ id: "climate.ac", links }] : []),
  });
  const src = read("climate.js");
  vm.runInContext(fn(src, "acNum") + fn(src, "acRoomTemp") + fn(src, "acSlider"), ctx);
  ctx.acSlider("climate.ac", "Air conditioner");
  return { room: () => ctx.acRoomTemp("climate.ac"), sub: () => row.sub() };
}

const sensor = (state, unit = "°C", deviceClass = "temperature") => ({ state: String(state), attributes: { unit_of_measurement: unit, device_class: deviceClass } });

test("a room temperature the unit reports is used, and shown after the set temperature", () => {
  const h = home({ ac: { temperature: 24, current_temperature: 22.5 }, entities: { "sensor.t": sensor(30) }, links: ["sensor.t"] });
  assert.equal(h.room(), 22.5, "the unit's own number wins over a linked reading");
  assert.equal(h.sub(), "24°C set · 22.5°C room");
  assert.equal(home({ ac: { temperature: 24, current_temperature: 0 } }).sub(), "24°C set · 0°C room");
});

test("a unit that cannot read the room uses the temperature reading linked on its set-up page", () => {
  const h = home({ ac: { temperature: 32, current_temperature: null }, entities: { "sensor.living_room_ir_temperature": sensor(22.4) }, links: ["sensor.living_room_ir_temperature"] });
  assert.equal(h.room(), 22.4);
  assert.equal(h.sub(), "32°C set · 22.4°C room");
});

test("only a temperature reading counts: not a humidity sensor, a binary sensor, an unavailable one or a word", () => {
  const entities = {
    "sensor.humidity": sensor(44, "%", "humidity"),
    "binary_sensor.window": { state: "on", attributes: {} },
    "sensor.off": sensor("unavailable"),
    "sensor.word": sensor("warm"),
    "sensor.good": sensor(21.26),
  };
  const links = ["sensor.humidity", "binary_sensor.window", "sensor.off", "sensor.word", "sensor.good"];
  assert.equal(home({ ac: { temperature: 24 }, entities, links }).room(), 21.3, "the first usable temperature reading, to a tenth");
  assert.equal(home({ ac: { temperature: 24 }, entities, links: links.slice(0, 4) }).room(), null);
  assert.equal(home({ ac: { temperature: 24 }, entities: { "sensor.t": sensor(22) }, links: [] }).room(), null, "a reading that is not linked to this unit is not its reading");
});

test("a reading in the other unit is converted to the one the dashboard shows", () => {
  assert.equal(home({ ac: {}, entities: { "sensor.f": sensor(72, "°F") }, links: ["sensor.f"], unit: "°C" }).room(), 22.2);
  assert.equal(home({ ac: {}, entities: { "sensor.c": sensor(22) }, links: ["sensor.c"], unit: "°F" }).room(), 71.6);
});

test("with no room temperature at all, the line shows only what is set, and a set temperature that is null is a dash, never null", () => {
  assert.equal(home({ ac: { temperature: 32, current_temperature: null } }).sub(), "32°C set");
  assert.equal(home({ ac: { temperature: 32 } }).sub(), "32°C set");
  assert.equal(home({ ac: { temperature: 32, current_temperature: "unknown" } }).sub(), "32°C set");
  assert.equal(home({ ac: { temperature: null, current_temperature: null } }).sub(), "—°C set");
  assert.equal(home({ ac: { current_temperature: 21 } }).sub(), "—°C set · 21°C room");
});

test("the popup's slider, the dial, and the tile all ask for the same room temperature", () => {
  assert.ok(read("climate.js").includes('acRoomTemp(id) !== null ? _T("c_room_2"'));
  assert.ok(read("widgets.js").includes("var c = acRoomTemp(id);"));
  assert.ok(read("domains.js").includes('typeof a.current_temperature === "number"'));
  assert.ok(!/current_temperature !== undefined/.test(read("climate.js") + read("domains.js") + read("widgets.js")), "a null is not undefined");
});
