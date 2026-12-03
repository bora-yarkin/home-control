// SPDX-License-Identifier: GPL-3.0-or-later
// An air conditioner that cannot read the room (one driven by infrared) reports a current temperature of null; the popup must not print it (app/climate.js, app/domains.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/app/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};

/* The slider row of the popup: what it says under its name for the attributes the unit reports. */
function sliderSub(attrs) {
  let row = null;
  const ctx = vm.createContext({
    A: () => attrs,
    V_: () => "cool",
    TEMPU: () => "°C",
    _T: (k) => ({ set_2: "set", room: "Room" })[k] || k,
    sliderRow: (o) => (row = o),
  });
  const src = read("climate.js");
  vm.runInContext(fn(src, "acNum") + fn(src, "acSlider"), ctx);
  ctx.acSlider("climate.ac", "Air conditioner");
  return row.sub();
}

test("a room temperature the unit reports is shown after the set temperature", () => {
  assert.equal(sliderSub({ temperature: 24, current_temperature: 22.5 }), "24°C set · 22.5°C room");
  assert.equal(sliderSub({ temperature: 24, current_temperature: 0 }), "24°C set · 0°C room");
});

test("a unit that reports no room temperature (null, missing or not a number) shows only what is set", () => {
  assert.equal(sliderSub({ temperature: 32, current_temperature: null }), "32°C set");
  assert.equal(sliderSub({ temperature: 32 }), "32°C set");
  assert.equal(sliderSub({ temperature: 32, current_temperature: "unknown" }), "32°C set");
  assert.equal(sliderSub({ temperature: 32, current_temperature: NaN }), "32°C set");
});

test("a set temperature that is null is shown as a dash, never as null", () => {
  assert.equal(sliderSub({ temperature: null, current_temperature: null }), "—°C set");
  assert.equal(sliderSub({ current_temperature: 21 }), "—°C set · 21°C room");
});

test("the dial and the generic climate information row ask for a number before showing the room temperature", () => {
  assert.ok(read("climate.js").includes('acNum(a.current_temperature) !== null ? _T("c_room_2"'));
  assert.ok(read("domains.js").includes('typeof a.current_temperature === "number"'));
  assert.ok(!/current_temperature !== undefined/.test(read("climate.js") + read("domains.js")), "a null is not undefined");
});
