// SPDX-License-Identifier: GPL-3.0-or-later
// The names a person gives the choices of a device's dropdowns (app/model.js, app/domains.js, app/customize.js; decision D-48). Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (name) => readFileSync(new URL(`../../custom_components/home_control/frontend/app/${name}`, import.meta.url), "utf8");
const fn = (src, name) => {
  const a = src.indexOf(`function ${name}(`);
  return src.slice(a, src.indexOf("\n}\n", a) + 3);
};

function clean(names) {
  const ctx = vm.createContext({});
  vm.runInContext(fn(read("model.js"), "cleanOptionNames"), ctx);
  return JSON.parse(JSON.stringify(ctx.cleanOptionNames(names)));
}

function domains(UI, states = {}, extra = {}) {
  const src = read("domains.js");
  const code = src.slice(src.indexOf("function optionSourceTv"), src.indexOf("/* The text of a choice in a dropdown"));
  const ctx = vm.createContext({
    UI,
    A: (id) => (states[id] || {}),
    dom: (id) => id.split(".")[0],
    _T: (k) => k,
    cap: (s) => s.charAt(0).toUpperCase() + s.slice(1),
    ...extra,
  });
  vm.runInContext(fn(read("editor.js"), "allSectionLists") + fn(read("customize.js"), "itemEntity") + code + fn(src, "optionFmt"), ctx);
  return ctx;
}

const UI = {
  layout: { home: [{ devs: [] }], rooms: { living: [{ devs: [{ id: "climate.ac", names: { fan_mode: { high: "Max" }, hvac_mode: { heat_cool: "Auto" } } }] }] } },
  devs: { master: [{ id: "select.mode", names: { option: { eco: "Saver" } } }, { id: "media_player.tv", names: { source: { HDMI1: "Console" } } }] },
};

test("a list is named by its id, a choice by a short text; at most 12 lists and 60 names for each", () => {
  assert.deepEqual(clean({ fan_mode: { high: "  Max  ", low: "" }, source: { HDMI1: "Console" } }), { fan_mode: { high: "Max" }, source: { HDMI1: "Console" } });
  assert.deepEqual(clean({ "Not A List": { a: "b" }, "../x": { a: "b" }, fan_mode: { high: "x".repeat(25), mid: 7, low: null } }), {});
  assert.deepEqual(clean({ fan_mode: ["a", "b"], swing_mode: "on" }), {});
  assert.deepEqual(clean(["fan_mode"]), {});
  assert.deepEqual(clean(null), {});
  assert.deepEqual(clean({ fan_mode: { ["k".repeat(81)]: "x" } }), {});
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`o${i}`, `n${i}`]));
  assert.equal(Object.keys(clean({ preset_mode: many }).preset_mode).length, 60);
  const lists = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`list_${String.fromCharCode(97 + i)}`, { a: "b" }]));
  assert.equal(Object.keys(clean(lists)).length, 12);
});

test("a choice is shown with the name given to it, from an item on any page, else as the dropdown showed it before", () => {
  const c = domains(UI);
  assert.equal(c.optionFmt("climate.ac", "fan_mode")("high"), "Max");
  assert.equal(c.optionFmt("climate.ac", "hvac_mode", (v) => `plain ${v}`)("heat_cool"), "Auto");
  assert.equal(c.optionFmt("select.mode", "option")("eco"), "Saver");
  assert.equal(c.optionFmt("media_player.tv", "source", String)("HDMI1"), "Console");
  assert.equal(c.optionFmt("climate.ac", "fan_mode")("medium"), "Medium");
  assert.equal(c.optionFmt("climate.ac", "hvac_mode", (v) => `plain ${v}`)("cool"), "plain cool");
});

test("a name belongs to its list and its entity: the same word in another list or on another device is not renamed", () => {
  const c = domains(UI);
  assert.equal(c.optionFmt("climate.ac", "preset_mode")("high"), "High");
  assert.equal(c.optionFmt("climate.other", "fan_mode")("high"), "High");
  assert.equal(c.optionFmt("select.other", "option")("eco"), "Eco");
});

test("every type of entity with choices lists them, and one without lists nothing", () => {
  const states = {
    "climate.ac": { hvac_modes: ["off", "cool"], fan_modes: ["auto", "high"], swing_modes: [], preset_modes: ["eco"] },
    "select.mode": { options: ["eco", "boost"], friendly_name: "Mode" },
    "fan.f": { preset_modes: ["auto"] },
    "vacuum.v": { fan_speed_list: ["quiet", "max"] },
    "media_player.tv": { source_list: ["HDMI1"], sound_mode_list: ["movie"] },
    "humidifier.h": { available_modes: ["sleep"] },
    "water_heater.w": { operation_list: ["eco"] },
    "siren.s": { available_tones: { loud: 1, soft: 2 } },
    "light.l": { effect_list: ["x"] },
  };
  const c = domains(UI, states);
  const lists = (id) => JSON.parse(JSON.stringify(c.optionLists(id))).map((x) => [x.list, x.choices]);
  assert.deepEqual(lists("climate.ac"), [["hvac_mode", ["off", "cool"]], ["fan_mode", ["auto", "high"]], ["preset_mode", ["eco"]]]);
  assert.deepEqual(lists("select.mode"), [["option", ["eco", "boost"]]]);
  assert.deepEqual(lists("fan.f"), [["preset_mode", ["auto"]]]);
  assert.deepEqual(lists("vacuum.v"), [["fan_speed", ["quiet", "max"]]]);
  assert.deepEqual(lists("media_player.tv"), [["source", ["HDMI1"]], ["sound_mode", ["movie"]]]);
  assert.deepEqual(lists("humidifier.h"), [["mode", ["sleep"]]]);
  assert.deepEqual(lists("water_heater.w"), [["operation_mode", ["eco"]]]);
  assert.deepEqual(lists("siren.s"), [["tone", ["loud", "soft"]]]);
  assert.deepEqual(lists("light.l"), []);
  assert.equal(c.optionLists("select.mode")[0].title, "Mode");
});

test("the rooms of a vacuum are the rooms its appliances' maps name, a list to name, and the names of a vacuum appliance belong to its vacuum", () => {
  const ui = { layout: { home: [], rooms: { r: [{ devs: [{ id: "", kind: "appliance", ap: { type: "vacuum", slots: { vacuum: "vacuum.v", map: "image.m" } }, names: { room: { 7: "Kitchen" } } }] }] } }, devs: {} };
  const rooms = { 3: { number: 3, name: "" }, 7: { number: 7, name: "Mutfak" } };
  const c = domains(ui, { "vacuum.v": { fan_speed_list: ["quiet"] }, "image.m": { rooms } }, { apHas: () => true });
  assert.deepEqual(JSON.parse(JSON.stringify(c.optionLists("vacuum.v").map((x) => [x.list, x.choices]))), [["fan_speed", ["quiet"]], ["room", ["3", "7"]]]);
  assert.equal(c.optionFmt("vacuum.v", "room")("7"), "Kitchen");
  assert.equal(c.optionFmt("vacuum.v", "room")("3"), "3");
  assert.deepEqual(JSON.parse(JSON.stringify(c.vacRoomsOf("vacuum.other"))), [], "a vacuum with no appliance has no rooms to name");
});

test("a TV's apps are the list the dashboard itself offers, not the raw source list", () => {
  const c = domains(UI, { "media_player.tv": { source_list: ["a", "b"] } }, { tvSourceList: () => ["a"] });
  assert.deepEqual(JSON.parse(JSON.stringify(c.optionLists("media_player.tv")[0].choices)), ["a"]);
});

test("every dropdown that takes its choices from a device shows them through optionFmt", () => {
  const sites = {
    "climate.js": ['optionFmt(id, list, acWordPlain)', 'optionFmt(id, "preset_mode", modeWordPlain)'],
    "domains.js": ["optionFmt(id, key, domWord)", 'optionFmt(id, "tone", domWord)'],
    "media.js": ['optionFmt(media, "source", String)', 'optionFmt(id, "source", String)', 'optionFmt(id, "sound_mode", String)'],
    "vacuum.js": ['optionFmt(id, "fan_speed")'],
    "appliancevac.js": ['optionFmt(vacuum, "fan_speed")'],
    "devices.js": ['optionFmt(id, "option")'],
    "remotebuttons.js": ['optionFmt(cfg.e, "option", String)'],
  };
  for (const [file, calls] of Object.entries(sites)) for (const call of calls) assert.ok(read(file).includes(call), `${file} lost ${call}`);
});
