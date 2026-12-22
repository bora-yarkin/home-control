// SPDX-License-Identifier: GPL-3.0-or-later
// Everything off in a room: which devices, and the script Home Assistant keeps for it. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const plain = (value) => JSON.parse(JSON.stringify(value));
const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);

function page(devs, extra = {}) {
  const context = vm.createContext({
    roomDevs: (r) => context.withMasterDevs(r, devs.slice()),
    dom: (id) => id.split(".")[0],
    lightUnits: (ids) => ids.filter((id) => !id.endsWith("_member")),
    UI: { offx: extra.offx || {}, devs: { r_bed: extra.widgets || [] } },
    A: (id) => (extra.attrs || {})[id] || {},
    rmState: (x, k) => (k.startsWith("rm:") ? ((x.opt || {})[k] || {}).state || "" : k),
    rmName: (x, k) => "name of " + k,
    rmIcon: () => "tv",
    TITLES: { r_bed: "Bed room" },
    _T: (k) => k,
  });
  const domains = readFileSync(new URL("domains.js", APP), "utf8");
  vm.runInContext(domains.slice(domains.indexOf("/* The feature bits of the commands that switch a device"), domains.indexOf("function domCall(")), context);
  const scenes = readFileSync(new URL("scenes.js", APP), "utf8");
  vm.runInContext(scenes.slice(scenes.indexOf("/* The players of the room's remote masters"), scenes.indexOf("function roomDevs(")), context);
  vm.runInContext(readFileSync(new URL("roomoff.js", APP), "utf8"), context);
  return context;
}

const dev = (id) => ({ id, type: id.split(".")[0] });

test("every kind of device on the room's pages is switched off, lights first, a group and its lights once", () => {
  const p = page([dev("switch.plug"), dev("media_player.tv"), dev("light.a"), dev("light.a_member"), dev("climate.ac"), dev("fan.fan"), dev("light.b"), dev("light.a")]);
  assert.deepEqual(plain(p.roomOffActs("r_bed")), [
    { action: "light.turn_off", target: { entity_id: ["light.a", "light.b"] } },
    { action: "media_player.turn_off", target: { entity_id: ["media_player.tv"] } },
    { action: "climate.turn_off", target: { entity_id: ["climate.ac"] } },
    { action: "fan.turn_off", target: { entity_id: ["fan.fan"] } },
    { action: "switch.turn_off", target: { entity_id: ["switch.plug"] } },
  ]);
});

test("a device that cannot be switched off (a vacuum, a sensor, a camera) is never in it", () => {
  const p = page([dev("vacuum.robot"), dev("sensor.t"), dev("camera.c"), dev("lock.l"), dev("light.a")]);
  assert.deepEqual(plain(p.roomOffActs("r_bed")).map((a) => a.action), ["light.turn_off"]);
});

test("the script carries the dashboard's mark, a name from the room, and lets one failing device not stop the rest", () => {
  const p = page([dev("light.a"), dev("media_player.tv")]);
  const script = plain(p.roomOffScript("r_bed"));
  assert.equal(script.alias, "Bed room · everything_off");
  assert.ok(script.description.startsWith("home_control_room_off"));
  assert.deepEqual(script.sequence.map((s) => s.continue_on_error), [true, true]);
  assert.equal(script.mode, "single");
});

test("a room with nothing to switch off has no script, and a room's script id is a valid object id", () => {
  assert.equal(page([dev("sensor.t")]).roomOffScript("r_bed"), null);
  const p = page([]);
  assert.equal(p.roomOffScriptId("r_bed-2"), "home_control_r_bed_2_off");
  assert.match(p.roomOffScriptId("r_bed-2"), /^[a-z0-9_]+$/);
});

test("a device an administrator left alone is in neither the actions nor the script, but is still listed to be switched back", () => {
  const devs = [dev("light.a"), dev("fan.purifier"), dev("climate.ac")];
  const p = page(devs, { offx: { r_bed: ["fan.purifier"] } });
  assert.deepEqual(plain(p.roomOffDevices("r_bed")).map((d) => d.id), ["light.a", "climate.ac", "fan.purifier"]);
  assert.deepEqual(plain(p.roomOffActs("r_bed")).map((a) => a.action), ["light.turn_off", "climate.turn_off"]);
  assert.deepEqual(plain(p.roomOffScript("r_bed")).sequence.map((s) => s.action), ["light.turn_off", "climate.turn_off"]);
  const onlyOne = page([dev("fan.purifier")], { offx: { r_bed: ["fan.purifier"] } });
  assert.equal(onlyOne.roomOffScript("r_bed"), null, "when everything is left alone there is no script");
});

test("the players of a remote master are in it: the default, the supplementary ones and the speakers, once, and each can be left alone", () => {
  const wx = { def: "media_player.tv", subs: [{ id: "media_player.box", src: "HDMI 1" }, { id: "rm:own", src: "" }], spk: ["media_player.speaker"] };
  const master = { kind: "widget", w: "rmaster", id: "", wx };
  const p = page([dev("light.a"), dev("media_player.tv")], { widgets: [master] });
  assert.deepEqual(plain(p.roomOffActs("r_bed"))[1], { action: "media_player.turn_off", target: { entity_id: ["media_player.tv", "media_player.box", "media_player.speaker"] } });
  const only = page([], { widgets: [master], offx: { r_bed: ["media_player.box", "media_player.speaker"] } });
  assert.deepEqual(plain(only.roomOffActs("r_bed")), [{ action: "media_player.turn_off", target: { entity_id: ["media_player.tv"] } }]);
  assert.deepEqual(plain(only.roomOffDevices("r_bed")).map((d) => d.name), ["name of media_player.tv", "name of media_player.box", "name of media_player.speaker"]);
  assert.deepEqual(plain(page([], { widgets: [{ ...master, hide: 1 }] }).roomOffActs("r_bed")), [], "a hidden master is not in it");
});

test("an air conditioner that only has modes is switched off by its mode, also in the script", () => {
  const p = page([dev("climate.a"), dev("climate.b")], { attrs: { "climate.a": { supported_features: 41, hvac_modes: ["off", "heat"] }, "climate.b": { supported_features: 427, hvac_modes: ["off", "heat"] } } });
  assert.deepEqual(plain(p.roomOffActs("r_bed")), [
    { action: "climate.turn_off", target: { entity_id: ["climate.b"] } },
    { action: "climate.set_hvac_mode", target: { entity_id: ["climate.a"] }, data: { hvac_mode: "off" } },
  ]);
  assert.deepEqual(plain(p.roomOffScript("r_bed")).sequence[1].data, { hvac_mode: "off" });
});

test("a device without an off command is left out, so that it does not keep the others on", () => {
  const p = page([dev("media_player.tv"), dev("media_player.camera")], { attrs: { "media_player.tv": { supported_features: 256 }, "media_player.camera": { supported_features: 4 } } });
  assert.deepEqual(plain(p.roomOffActs("r_bed")), [{ action: "media_player.turn_off", target: { entity_id: ["media_player.tv"] } }]);
});
