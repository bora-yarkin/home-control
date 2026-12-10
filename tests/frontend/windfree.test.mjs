// SPDX-License-Identifier: GPL-3.0-or-later
// What a Samsung WindFree air conditioner and a smart plug need from the dashboard: the words of WindFree's modes, states read as words, the extra entities of an AC found, and a plug's wattage on a status tile. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));

test("the modes WindFree reports have words in both languages, and a state with no word is read as words", () => {
  const ctx = vm.createContext({});
  vm.runInContext(read("strings.js"), ctx);
  vm.runInContext(read("lang/tr.js"), ctx);
  vm.runInContext(between(read("core.js"), "function valueWord(", "function isOn("), ctx);
  const modes = ["wind_free", "wind_free_sleep", "long_wind", "smart", "motion_indirect", "motion_direct", "dry_comfort", "sleep", "boost", "quiet"];
  ctx.langUse("en");
  assert.deepEqual(modes.map((m) => ctx.cap(m)), ["WindFree", "WindFree sleep", "Long wind", "Smart", "Indirect wind", "Direct wind", "Dry comfort", "Sleep", "Boost", "Quiet"]);
  ctx.langUse("tr");
  assert.deepEqual(modes.map((m) => ctx.cap(m)).slice(0, 4), ["WindFree", "WindFree uyku", "Uzun üfleme", "Akıllı"]);
  ctx.langUse("en");
  assert.equal(ctx.cap("some_new_mode"), "Some new mode", "an unknown state is words, not a code");
  assert.equal(ctx.cap("Salon_Lambası"), "Salon_Lambası", "a name that is not a state is left alone");
});

test("the guided setup of an air conditioner finds the extra entities of a WindFree: mute, odor controller, sound, auto clean, filter, energy saved, running time", () => {
  const ctx = vm.createContext({});
  vm.runInContext(read("kinds.js").slice(0, read("kinds.js").indexOf("\n  vacuum: {")) + "};", ctx);
  const slots = Object.fromEntries(ctx.DEVSETUP.ac.slots.map((s) => [s.key, s.re]));
  for (const n of ["Display light", "Beep", "Air purification", "Auto clean", "Mute once", "Odor controller", "Sound effect"]) assert.match(n, slots.controls, n);
  for (const n of ["Filter usage", "Energy saved", "Running time", "Odor controller progress", "Auto clean progress", "Current limit level", "Alarm code", "Humidity", "Energy"]) assert.match(n, slots.readings, n);
});

test("a switch, a light or a fan that measures its power gets its wattage beside its state when it is added as a status tile", () => {
  const status = read("status.js");
  const tiles = {};
  const states = { "switch.plug": "off", "sensor.plug_power": "0.0", "switch.bare": "on", "sensor.temp": "21" };
  const ctx = vm.createContext({
    _T: (k) => k,
    UI: { stat: tiles },
    uiChanged() {},
    dom: (id) => id.split(".")[0],
    V_: (id) => states[id],
    A: (id) => (id === "sensor.plug_power" ? { unit_of_measurement: "W" } : {}),
    powerSib: (id) => (id === "switch.plug" ? "sensor.plug_power" : null),
    statLabel: (id) => id,
    pickEntity: (title, doms, dc, cb) => cb(ctx.__pick),
  });
  vm.runInContext(between(status, "/* What a status tile can show", "/* The climate tiles of the Home page"), ctx);
  const add = (id) => {
    ctx.__pick = id;
    tiles.home = [];
    ctx.addStatTile("home");
    return JSON.parse(JSON.stringify(tiles.home[0]));
  };
  assert.deepEqual(add("switch.plug"), { l: "switch.plug", id: "switch.plug", text: 1, h: "sensor.plug_power", hu: " W", hd: 1 });
  assert.deepEqual(add("switch.bare"), { l: "switch.bare", id: "switch.bare", text: 1 }, "no power reading: no second reading");
  assert.equal(add("sensor.temp").h, undefined, "a sensor is a reading itself");
});
