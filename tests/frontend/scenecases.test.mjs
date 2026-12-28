// SPDX-License-Identifier: GPL-3.0-or-later
// What each scene of tests/scene_cases.json does when the dashboard plays it. Home Assistant's own way of running them (custom_components/home_control/scenes)
// is checked against the same file by tests/test_scene_steps.py. After a deliberate change: node tests/frontend/scenecases.test.mjs --write
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const FILE = new URL("../scene_cases.json", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const cases = JSON.parse(readFileSync(FILE, "utf8"));
const fn = (file, name) => {
  const s = read(file);
  const at = s.indexOf(`\nfunction ${name}(`);
  assert.ok(at >= 0, `${name} is in ${file}`);
  return s.slice(at, s.indexOf("\n}\n", at) + 3);
};

function world() {
  const calls = [];
  let now = 0;
  const state = (id) => (cases.states[id] || ["unavailable"])[0];
  const ctx = vm.createContext({
    UI: structuredClone(cases.dashboard.ui),
    STORE: cases.dashboard,
    ISADMIN: true,
    ACCESS_ME: null,
    A: (id) => (cases.states[id] || ["", {}])[1],
    V_: state,
    H: () => ({
      states: Object.fromEntries(Object.entries(cases.states).map(([k, v]) => [k, { state: v[0], attributes: v[1] }])),
      entities: Object.fromEntries(Object.entries(cases.registry).map(([k, v]) => [k, { platform: v[0], device_id: k }])),
      devices: Object.fromEntries(Object.entries(cases.registry).map(([k, v]) => [k, { model: v[1] }])),
    }),
    dom: (id) => String(id).split(".")[0],
    TITLES: { home: "Home" },
    ORDER: ["home"],
    UIROOM: {},
    ROOMLIGHTS: {},
    LMASTER: {},
    FXS: cases.sources,
    pluginSceneKind: () => null,
    gate: (ids, go) => go(),
    liveStopOn() {},
    toast() {},
    _T: (k) => k,
    call: (d, s, data) => calls.push([now, `${d}.${s}`, data]),
    callRaw: (d, s, data) => calls.push([now, `${d}.${s}`, data]),
    liveStart: (sc) => calls.push([now, "live.start", { scene_id: sc.id }]),
    setTimeout: (go, ms) => {
      now = ms;
      go();
      now = 0;
    },
  });
  const code = [
    "Math.random = function () { return 0.999999; };",
    fn("core.js", "isOn"),
    read("domains.js").slice(read("domains.js").indexOf("var ONOFF_BITS"), read("domains.js").indexOf("function domCall(")).replace(/\/\*[^*]*$/, ""),
    fn("model.js", "devIndex"),
    ...["lightIndividuals", "lightMembers", "lightUnits", "lightRaw", "lightCaps", "kelvinPos", "kelvinRgb", "lightsAll", "allLights"].map((n) => fn("lights.js", n)),
    read("lights.js").match(/var KELVIN_WARM.*\n/)[0],
    read("lights.js").match(/var KELVIN_WHEEL.*\n/)[0],
    read("store.js").match(/var SCENE_RUN_DOMS.*\n/)[0],
    "var FX = { sources: FXS, lights: [] };",
    ...["fxModels", "fxMatches", "fxForLights", "fxVaries", "fxFind", "lpFxCat", "lpFxLabel"].map((n) => fn("effects.js", n)),
    read("scenefx.js"),
    fn("access.js", "modeOf"),
    fn("mastersettings.js", "masterLightIds"),
    fn("lightsmasters.js", "allMasters"),
    fn("widgetkinds.js", "masterWidgets"),
    fn("widgetkinds.js", "masterView"),
    ...["scopeKey", "secOrder"].map((n) => fn("sections.js", n)),
    fn("access.js", "roomHidden"),
    ...["rmOpt", "rmIsCustom", "rmState"].map((n) => fn("remotemaster.js", n)),
    ...["roomMasterDevs", "withMasterDevs", "roomDevs", "applyPresetData", "execActs", "hsv2rgb"].map((n) => fn("scenes.js", n)),
    ...["sceneClimateActs", "compileScene"].map((n) => fn("conditions.js", n)),
    ...["autoPageLights", "autoScenePlay"].map((n) => fn("autoscenes.js", n)),
    "function sceneById(id) { return STORE.scenes.filter(function (s) { return s.id === id; })[0]; }",
    `devIndex(UI);
     UI.rooms.forEach(function (r) {
       if (r.hide) return;
       UIROOM[r.id] = r;
       ORDER.push(r.id);
       ROOMLIGHTS[r.id] = UI.devs[r.id].filter(function (d) { return !d.hide && d.kind === "light"; }).map(function (d) { return d.id; });
     });`,
  ];
  vm.runInContext(code.join("\n"), ctx);
  return { ctx, calls };
}

/* [milliseconds, action, entity id, the rest of the data] of every light and device, sorted. */
function does(sc) {
  const { ctx, calls } = world();
  const place = ctx.autoPageLights(sc.room);
  if (sc.auto) ctx.autoScenePlay(sc, place);
  else {
    ctx.execActs(ctx.compileScene(sc));
    ctx.sfxFollow(sc.id, sc.name, ctx.sfxClassicLights(sc), place);
  }
  const out = calls.flatMap(([ms, action, data]) => {
    const { entity_id, lights, ...rest } = JSON.parse(JSON.stringify(data));
    return [].concat(lights || entity_id || "").map((id) => [ms, action, id, rest]);
  });
  return out.map((x) => [JSON.stringify(x), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]);
}

const scenes = cases.dashboard.scenes.filter((s) => !s.live);
if (process.argv.includes("--write")) {
  cases.does = Object.fromEntries(scenes.map((s) => [s.id, does(s)]));
  writeFileSync(FILE, JSON.stringify(cases, null, 1) + "\n");
} else
  for (const sc of scenes)
    test(`the dashboard and Home Assistant agree on what a scene does: ${sc.id} ${sc.name}`, () => assert.deepEqual(does(sc).map((x) => JSON.stringify(x)).sort(), cases.does[sc.id].map((x) => JSON.stringify(x)).sort()));
