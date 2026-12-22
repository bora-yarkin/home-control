// SPDX-License-Identifier: GPL-3.0-or-later
// What a scene of the dashboard can do: the steps it keeps, the Home Assistant calls they become, when it counts as on. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const between = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));
const plain = (v) => JSON.parse(JSON.stringify(v));

function world(states = {}) {
  const ctx = vm.createContext({
    _T: (k) => k,
    dom: (id) => id.split(".")[0],
    V_: (id) => states[id]?.state ?? "",
    A: (id) => states[id]?.attributes ?? {},
    isOn: (id) => ["on", "playing", "open"].includes(states[id]?.state),
    svOk: (id) => !!states[id] && !["unavailable", "unknown"].includes(states[id].state),
    cleanPreset: () => null,
    cleanTags: () => [],
    ORDER: [],
    UIROOM: {},
    ROOMLIGHTS: {},
    applyPresetData() {},
    liveRun: () => false,
    TEMPU: () => "°C",
  });
  vm.runInContext(between(read("domains.js"), "/* The feature bits of the commands that switch a device", "function domCall("), ctx);
  const store = read("store.js");
  const start = store.indexOf("function cleanScene(");
  vm.runInContext(between(store, "/* What a step of a scene can be.", "function cleanScene(") + store.slice(start, store.indexOf("\n}\n", start) + 3), ctx);
  vm.runInContext("function cleanActs(acts) { var out = cleanScene({ id: 'x', name: 'n', room: 'r', acts: acts }); return out ? out.acts : null; }", ctx);
  return ctx;
}

test("a scene keeps its new steps and drops what is not a step: a script, a cover, a list, a number, an air conditioner with its extras, a wait", () => {
  const w = world();
  const clean = (acts) => plain(vm.runInContext("cleanActs", w)(acts));
  assert.deepEqual(clean([{ id: "script.curtain_down" }, { id: "button.press_me", run: 5 }, { id: "scene.movie" }]), [
    { id: "script.curtain_down", run: 1 },
    { id: "button.press_me", run: 1 },
    { id: "scene.movie", run: 1 },
  ]);
  assert.deepEqual(clean([{ id: "cover.curtain", cov: "pos", pos: 140 }, { id: "cover.b", cov: "stop" }, { id: "cover.c", cov: "pos" }]), [
    { id: "cover.curtain", cov: "pos", pos: 100 },
    { id: "cover.b", cov: "stop" },
    { id: "cover.c", cov: "open" },
  ]);
  assert.deepEqual(clean([{ id: "select.fx", opt: "Aurora" }, { id: "select.none" }, { id: "number.lvl", val: 3.14159 }, { id: "number.bad", val: "x" }]), [
    { id: "select.fx", opt: "Aurora" },
    { id: "number.lvl", val: 3.142 },
  ]);
  assert.deepEqual(clean([{ id: "climate.ac", mode: "heat_cool", temp: 99, pre: "wind_free", fan: "low", sw: "both", swh: "x\u0001" }, { id: "climate.b", mode: "bogus", pre: "sleep" }, { id: "climate.c", mode: "off", temp: 20 }]), [
    { id: "climate.ac", mode: "heat_cool", temp: 35, pre: "wind_free", fan: "low", sw: "both" },
    { id: "climate.b", mode: "off" },
    { id: "climate.c", mode: "off" },
  ]);
  assert.deepEqual(clean([{ wait: 0 }, { wait: 9999 }, { wait: 2.6 }, { id: "media_player.tv", on: true, src: "HDMI 1", vol: 140 }, { id: "media_player.off", on: false, src: "x", vol: 5 }]), [
    { wait: 1 },
    { wait: 300 },
    { wait: 3 },
    { id: "media_player.tv", on: true, src: "HDMI 1", vol: 100 },
    { id: "media_player.off", on: false },
  ]);
  assert.deepEqual(clean([{ id: "lock.door", on: true }, { id: "sensor.t" }]), [], "a lock or a sensor is not a step");
  assert.equal(clean(Array.from({ length: 60 }, (_, i) => ({ id: "switch.s" + i }))).length, 40, "at most forty steps");
});

function compile(w, acts, extra = {}) {
  vm.runInContext(between(read("conditions.js"), "/* The steps of an air conditioner in a scene", "function timeRow("), w);
  return plain(vm.runInContext("compileScene", w)({ room: "r", others: "keep", acts, ...extra }));
}

test("a scene runs its steps as Home Assistant calls: a script, a cover, a list, a number, an air conditioner's extras after its mode, a wait, a source after the player is on", () => {
  const w = world({ "media_player.tv": { state: "off", attributes: {} }, "media_player.on": { state: "playing", attributes: {} } });
  const out = compile(w, [
    { id: "script.curtain_down", run: 1 },
    { id: "button.b", run: 1 },
    { id: "scene.movie", run: 1 },
    { id: "cover.c", cov: "close" },
    { id: "cover.d", cov: "pos", pos: 30 },
    { id: "select.fx", opt: "Aurora" },
    { id: "number.lvl", val: 7 },
    { wait: 4 },
    { id: "climate.ac", mode: "heat_cool", pre: "wind_free", fan: "low" },
    { id: "climate.old", mode: "cool", temp: 22 },
    { id: "climate.off", mode: "off" },
    { id: "media_player.tv", on: true, src: "HDMI 1", vol: 30 },
    { id: "media_player.on", on: true, src: "HDMI 2" },
  ]);
  const t = (id) => ({ entity_id: id });
  assert.deepEqual(out, [
    { action: "script.turn_on", target: t("script.curtain_down") },
    { action: "button.press", target: t("button.b") },
    { action: "scene.turn_on", target: t("scene.movie") },
    { action: "cover.close_cover", target: t("cover.c") },
    { action: "cover.set_cover_position", target: t("cover.d"), data: { position: 30 } },
    { action: "select.select_option", target: t("select.fx"), data: { option: "Aurora" } },
    { action: "number.set_value", target: t("number.lvl"), data: { value: 7 } },
    { delay: { milliseconds: 4000 } },
    { action: "climate.set_hvac_mode", target: t("climate.ac"), data: { hvac_mode: "heat_cool" } },
    { action: "climate.set_preset_mode", target: t("climate.ac"), data: { preset_mode: "wind_free" }, after: 800 },
    { action: "climate.set_fan_mode", target: t("climate.ac"), data: { fan_mode: "low" }, after: 800 },
    { action: "climate.set_temperature", target: t("climate.old"), data: { hvac_mode: "cool", temperature: 22 } },
    { action: "climate.turn_off", target: t(["climate.off"]) },
    { action: "media_player.turn_on", target: t("media_player.tv") },
    { action: "media_player.select_source", target: t("media_player.tv"), data: { source: "HDMI 1" }, after: 3000 },
    { action: "media_player.volume_set", target: t("media_player.tv"), data: { volume_level: 0.3 }, after: 3600 },
    { action: "media_player.turn_on", target: t("media_player.on") },
    { action: "media_player.select_source", target: t("media_player.on"), data: { source: "HDMI 2" }, after: 300 },
  ]);
});

test("a scene switches off an air conditioner that only has modes by its mode, and gives no command a device lacks", () => {
  const modes = { state: "cool", attributes: { hvac_modes: ["off", "cool"], supported_features: 41 } },
    full = { state: "cool", attributes: { hvac_modes: ["off", "cool"], supported_features: 427 } },
    speaker = { state: "idle", attributes: { supported_features: 136708 } };
  const states = { "climate.modes": modes, "climate.full": full, "media_player.speaker": speaker };
  const off = { action: "climate.set_hvac_mode", target: { entity_id: ["climate.modes"] }, data: { hvac_mode: "off" } };
  assert.deepEqual(plain(compile(world(states), [{ id: "climate.modes", mode: "off" }])).map((a) => ({ ...a, target: { entity_id: [].concat(a.target.entity_id) } })), [off]);
  assert.deepEqual(
    compile(world(states), [{ id: "media_player.speaker", on: true, vol: 20 }, { id: "media_player.speaker", on: false }]).map((a) => a.action),
    ["media_player.volume_set"],
  );
  /* everything else off: one unit without the command must not keep the others on */
  const w = world(states);
  w.ROOMLIGHTS = {};
  w.roomDevs = () => Object.keys(states).map((id) => ({ id, type: id.split(".")[0] }));
  assert.deepEqual(compile(w, [], { others: "all" }), [{ action: "climate.turn_off", target: { entity_id: ["climate.full"] } }, off]);
});

test("a scene counts as on when its devices are as it leaves them; a script or a button that is only run says nothing", () => {
  const w = world({
    "select.fx": { state: "Aurora", attributes: {} },
    "number.lvl": { state: "7.0", attributes: {} },
    "climate.ac": { state: "heat_cool", attributes: { preset_mode: "wind_free", fan_mode: "low" } },
    "cover.c": { state: "closed", attributes: {} },
    "media_player.tv": { state: "on", attributes: { source: "HDMI 1", volume_level: 0.31 } },
  });
  vm.runInContext(between(read("scenes.js"), "/* Whether one entity is as a step", "function sceneRow("), w);
  vm.runInContext(between(read("scenes.js"), "function sceneById(", "function roomDevs("), w);
  w.STORE = { scenes: [] };
  const active = (acts) => {
    vm.runInContext(between(read("conditions.js"), "/* The steps of an air conditioner in a scene", "function timeRow("), w);
    return vm.runInContext("sceneActive", w)({ room: "r", others: "keep", acts });
  };
  const done = [
    { id: "script.s", run: 1 },
    { id: "select.fx", opt: "Aurora" },
    { id: "number.lvl", val: 7 },
    { id: "climate.ac", mode: "heat_cool", pre: "wind_free", fan: "low" },
    { id: "cover.c", cov: "close" },
    { id: "media_player.tv", on: true, src: "HDMI 1", vol: 30 },
  ];
  assert.equal(active(done), true);
  assert.equal(active([...done, { id: "select.fx", opt: "Tokyo" }]), false, "a list on another choice");
  assert.equal(active([{ id: "climate.ac", mode: "heat_cool", pre: "sleep" }]), false, "an air conditioner on another preset");
  assert.equal(active([{ id: "script.s", run: 1 }]), false, "only a script: nothing to see, so the scene is not shown as on");
});

test("a wait and the steps the editor offers are in the editor and the picker", () => {
  const src = read("staticmaker.js");
  assert.match(src, /function staticWaitRow\(/);
  assert.match(src, /SCD\.draft\.acts\.push\(\{ wait: 5 \}\)/);
  assert.match(src, /pickEntity\(\s*_T\("choose_an_entity"\),\s*SCENE_STEP_DOMS/);
  assert.match(read("scenes.js"), /\}, t \+ \(a\.after \|\| 0\)\);/);
});

test("the players of a room's remote master can be steps of a scene, and everything else off takes them but not the speakers", () => {
  const w = world();
  Object.assign(w, {
    SCENE_STEP_DOMS: ["light", "media_player"],
    UI: { devs: { r: [{ kind: "media", id: "media_player.own", name: "Own", icon: "tv" }, { kind: "widget", w: "rmaster", wx: { def: "media_player.tv", subs: [{ id: "media_player.box" }, { id: "media_player.own" }], spk: ["media_player.speaker"] } }] } },
    rmState: (x, k) => k,
    rmName: (x, k) => k,
    rmIcon: () => "tv",
    sceneStepIcon: () => "plug",
  });
  const src = read("scenes.js");
  vm.runInContext(between(src, "/* The players of the room's remote masters", "/* The icon of a step that is not") + between(src, "function sceneStepDevs(", "/* A new step for a device"), w);
  const ids = ["media_player.own", "media_player.tv", "media_player.box", "media_player.speaker"];
  assert.deepEqual(plain(w.roomDevs("r")).map((d) => d.id), ids);
  assert.deepEqual(plain(w.sceneStepDevs("r")).map((d) => d.id), ids);
  assert.deepEqual(compile(w, [], { others: "all" }), [{ action: "media_player.turn_off", target: { entity_id: ids.slice(0, 3) } }]);
});
