// SPDX-License-Identifier: GPL-3.0-or-later
// Switching an air conditioner on and off, also one without on and off commands (acPower in app/climate.js, toggleEnt in app/core.js). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/app/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  assert.ok(a >= 0, name);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};
const MODES = ["off", "auto", "cool", "dry", "heat", "fan_only"];

/* A pretend home: one unit and the other entities, all on device "d1" unless they say otherwise. Returns what a tap on the icon does. */
function tap({ state = "off", features = 41, others = {} }) {
  const states = { "climate.ac": { state, attributes: { hvac_modes: MODES, supported_features: features } }, ...others };
  const entities = Object.fromEntries(Object.keys(states).map((id) => [id, { device_id: states[id].device || "d1" }]));
  const log = [];
  const ctx = vm.createContext({
    A: (id) => (states[id] && states[id].attributes) || {},
    V_: (id) => (states[id] ? states[id].state : ""),
    H: () => ({ entities }),
    entName: (id) => id,
    _T: (k) => k,
    toast: (t) => log.push(["toast", t]),
    showPopup: (k) => log.push(["popup", k]),
    call: (d, s, data) => log.push([d + "." + s, data.hvac_mode]),
  });
  const climate = read("climate.js"),
    core = read("core.js");
  vm.runInContext(fn(core, "dom") + fn(core, "toggleEnt") + fn(read("domains.js"), "domBits") + fn(climate, "acLastMode") + fn(climate, "acPower"), ctx);
  ctx.toggleEnt("climate.ac");
  return JSON.parse(JSON.stringify(log.map((x) => x.filter((v) => v !== undefined))));
}
const list = (state, options, device) => ({ state, device, attributes: { options } });
const UNIT = ["Auto", "Cool", "Dry", "Heat", "Fanonly"];

test("a unit without on and off commands comes back in the mode it keeps", () => {
  assert.deepEqual(tap({ others: { "select.mode": list("Heat", UNIT) } }), [["climate.set_hvac_mode", "heat"]]);
  assert.deepEqual(tap({ others: { "select.mode": list("Fanonly", UNIT) } }), [["climate.set_hvac_mode", "fan_only"]], "another spelling of the same mode");
});

test("it is switched off by its mode", () => {
  assert.deepEqual(tap({ state: "heat", others: { "select.mode": list("Heat", UNIT) } }), [["climate.set_hvac_mode", "off"]]);
});

test("a unit with on and off commands is switched with them", () => {
  assert.deepEqual(tap({ features: 427 }), [["climate.turn_on"]]);
  assert.deepEqual(tap({ features: 427, state: "cool" }), [["climate.turn_off"]]);
});

test("without a known last mode the popup opens and nothing is switched", () => {
  const popup = [["popup", "dev:climate.ac"]];
  assert.deepEqual(tap({}), popup);
  assert.deepEqual(tap({ others: { "select.fan": list("Auto", ["Auto", "Low", "High"]) } }), popup, "a fan speed list is not a list of modes");
  assert.deepEqual(tap({ others: { "select.other": list("Cool", UNIT, "d2") } }), popup, "another device's list");
  assert.deepEqual(tap({ others: { "select.mode": list("unavailable", UNIT) } }), popup);
});

test("an unavailable unit gets no command", () => {
  assert.deepEqual(tap({ state: "unavailable", others: { "select.mode": list("Heat", UNIT) } }), [["toast", "is_unavailable"]]);
});
