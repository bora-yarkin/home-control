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
const domains = read("domains.js");
const shared = domains.slice(domains.indexOf("/* The feature bits of the commands that switch a device"), domains.indexOf("function domCall("));
const MODES = ["off", "auto", "cool", "dry", "heat", "fan_only"];

/* A tap on the icon of a unit. `history` is what Home Assistant kept: [days ago, state], oldest first. Returns the commands it gives. */
async function tap({ state = "off", features = 41, history = [], fails = false }) {
  const log = [];
  const ctx = vm.createContext({
    A: () => ({ hvac_modes: MODES, supported_features: features }),
    V_: () => state,
    entName: (id) => id,
    _T: (k) => k,
    toast: (t) => log.push(["toast", t]),
    showPopup: (k) => log.push(["popup", k]),
    call: (d, s, data) => log.push([d + "." + s, data.hvac_mode]),
    window: {
      HA: {
        history: (p) => {
          const from = (Date.now() - Date.parse(p.start_time)) / 864e5;
          return fails ? Promise.reject(new Error("no")) : Promise.resolve({ [p.entity_ids[0]]: history.filter((x) => x[0] <= from).map((x) => ({ s: x[1] })) });
        },
      },
    },
  });
  const climate = read("climate.js"),
    core = read("core.js");
  vm.runInContext(fn(core, "dom") + fn(core, "toggleEnt") + fn(read("domains.js"), "domBits") + shared + fn(climate, "acLastMode") + fn(climate, "acPower"), ctx);
  ctx.toggleEnt("climate.ac");
  await new Promise((r) => setTimeout(r, 5));
  return JSON.parse(JSON.stringify(log.map((x) => x.filter((v) => v !== undefined))));
}

test("a unit without on and off commands comes back in the mode it was last used in", async () => {
  assert.deepEqual(await tap({ history: [[0.9, "heat"], [0.5, "cool"], [0.4, "off"], [0.1, "unavailable"], [0.1, "off"]] }), [["climate.set_hvac_mode", "cool"]]);
  assert.deepEqual(await tap({ history: [[40, "cool"], [30, "heat"], [29, "off"]] }), [["climate.set_hvac_mode", "heat"]], "weeks ago");
});

test("it is switched off by its mode", async () => {
  assert.deepEqual(await tap({ state: "heat" }), [["climate.set_hvac_mode", "off"]]);
});

test("a unit with on and off commands is switched with them", async () => {
  assert.deepEqual(await tap({ features: 427 }), [["climate.turn_on"]]);
  assert.deepEqual(await tap({ features: 427, state: "cool" }), [["climate.turn_off"]]);
});

test("without a known last mode the popup opens and nothing is switched", async () => {
  const popup = [["popup", "dev:climate.ac"]];
  assert.deepEqual(await tap({}), popup);
  assert.deepEqual(await tap({ history: [[1, "off"], [0.5, "unknown"]] }), popup);
  assert.deepEqual(await tap({ fails: true }), popup, "the history cannot be read");
});

test("an unavailable unit gets no command", async () => {
  assert.deepEqual(await tap({ state: "unavailable", history: [[0.5, "heat"]] }), [["toast", "is_unavailable"]]);
});

/* A tap on the icon of any other device. */
function press(id, state, features) {
  const log = [];
  const ctx = vm.createContext({
    A: () => ({ supported_features: features }),
    V_: () => state,
    showPopup: (k) => log.push("popup " + k),
    call: (d, s) => log.push(d + "." + s),
  });
  vm.runInContext(fn(read("core.js"), "dom") + fn(read("core.js"), "toggleEnt") + shared, ctx);
  ctx.toggleEnt(id);
  return log.join();
}

test("a device gets only the commands it has; one that cannot be switched opens its popup", () => {
  assert.equal(press("media_player.tv", "off", 384), "media_player.toggle");
  assert.equal(press("media_player.speaker", "idle", 136708), "popup dev:media_player.speaker");
  assert.equal(press("media_player.box", "playing", 256), "media_player.turn_off");
  assert.equal(press("media_player.box", "off", 256), "popup dev:media_player.box");
  assert.equal(press("fan.f", "off", 48), "fan.toggle");
  assert.equal(press("fan.f", "off", 33), "fan.turn_on");
  assert.equal(press("cover.c", "closed", 3), "cover.toggle");
  assert.equal(press("cover.c", "closed", 1), "cover.open_cover");
  assert.equal(press("cover.c", "open", 2), "cover.close_cover");
  assert.equal(press("switch.s", "on", undefined), "switch.toggle");
});
