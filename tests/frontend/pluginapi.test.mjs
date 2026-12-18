// SPDX-License-Identifier: GPL-3.0-or-later
// The plugin API (app/pluginapi.js): what docs/plugin-api.md documents is what window.HomeControl has, every function is looked up when it is called, and registering
// puts pages, settings categories, area hooks and texts where the dashboard reads them. Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const plain = (value) => JSON.parse(JSON.stringify(value));
const DOCS = readFileSync(new URL("../../docs/plugin-api.md", import.meta.url), "utf8");

function page(extra = {}) {
  const log = [];
  const sandbox = {
    window: {},
    EN: { existing: "kept" },
    CATS: [["appearance"], ["data"]],
    STG_INDEX: [],
    _T: (k) => `T:${k}`,
    EAD: null,
    ISADMIN: true,
    SHEET: "sheet-1",
    POPGUARD: null,
    ...extra,
  };
  sandbox.window = sandbox; // a browser's window is its global scope
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(new URL("pluginapi.js", APP), "utf8"), sandbox);
  return { sandbox, log, HC: sandbox.window.HomeControl };
}

const documented = ["version", "hass", "attrs", "state", "isOn", "registry", "isAdmin", "call", "callRaw", "toggle", "toast", "refresh", "el", "icon", "row", "count", "confirm", "open", "back", "closeLayer", "guard", "popGuard", "sheet", "syncActions", "t", "addStrings", "registerPage", "registerSettings", "registerAreaHooks", "editing", "room", "serviceResponse", "addStyles", "registerSceneKind", "registerSceneMaker", "registerSceneImport", "registerDeviceKind", "registerGroupCheck", "registerPlayback", "registerLightStyle", "registerWidget", "registerIcons"];
const documentedUi = ["attachSlide", "briControl", "callLive", "cap", "closeSheet", "colorButton", "cssRgb", "cssToRgb", "deviceGet", "deviceSet", "dom", "dropRow", "ic", "inkRow", "kelvinRgb", "lightMembers", "liveStopOn", "liveXyRgb", "openMenu", "pinPop", "pop", "sep", "sliderRow", "switchPill", "pageFill"];
const documentedScenes = ["hidden", "setHidden", "importFrom", "editLights"];
const documentedAreas = ["open", "openExternal", "editor", "rebuild", "roomLights", "clamp", "identifyOff"];

test("the API has what the documentation lists, and nothing it does not", () => {
  const { HC } = page();
  assert.deepEqual(Object.keys(HC).filter((k) => !["areas", "ui", "scenes"].includes(k)).sort(), [...documented].sort());
  assert.deepEqual(Object.keys(HC.areas).sort(), [...documentedAreas].sort());
  assert.deepEqual(Object.keys(HC.ui).sort(), [...documentedUi].sort());
  assert.deepEqual(Object.keys(HC.scenes).sort(), [...documentedScenes].sort());
  for (const name of [...documented, ...documentedAreas, ...documentedUi, ...documentedScenes]) assert.ok(DOCS.includes(name), `${name} is not in docs/plugin-api.md`);
  assert.equal(HC.version, 1);
});

test("a function is looked up when it is called, so the order the files load in does not matter", () => {
  const { sandbox, HC } = page();
  assert.doesNotThrow(() => HC.toast); // reading it before the dashboard defines `toast` is fine
  const calls = [];
  sandbox.toast = (text) => calls.push(text);
  HC.toast("later");
  assert.deepEqual(calls, ["later"]);
});

test("what the dashboard keeps in variables is read when it is asked, and the guard can be set", () => {
  const { sandbox, HC } = page();
  assert.equal(HC.isAdmin, true);
  sandbox.ISADMIN = false;
  assert.equal(HC.isAdmin, false);
  assert.equal(HC.sheet, "sheet-1");
  HC.popGuard = { x: 1 };
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.POPGUARD)), { x: 1 });
});

test("registering a page, a settings category, an area plugin and texts puts them where the dashboard reads them", () => {
  const { sandbox, HC } = page();
  const build = () => {};
  HC.registerPage("gv-home", "gv_title", "lights", build);
  assert.equal(sandbox.PLUGIN_PAGES["gv-home"][0], "gv_title");
  assert.equal(sandbox.PLUGIN_PAGES["gv-home"][2], build);
  HC.registerSettings({ id: "govee", title: "gv_title", icon: "lights", page: "gv-home", keywords: "govee strips" });
  assert.deepEqual(plain(sandbox.CATS.map((c) => c[0])), ["appearance", "govee", "data"], "before Backup and about, which stays last");
  assert.deepEqual(plain(sandbox.CATS[1].slice(0, 4)), ["govee", "T:gv_title", "gv-home", "lights"]);
  assert.equal(sandbox.STG_INDEX[0][1], "govee strips");
  HC.registerAreaHooks("govee_plus", { lights: () => [] });
  assert.deepEqual(plain(Object.keys(sandbox.PLUGIN_AREA)), ["govee_plus"]);
  HC.addStrings({ gv_title: "Govee Plus", existing: "replaced?" });
  assert.equal(sandbox.EN.gv_title, "Govee Plus");
  assert.equal(sandbox.EN.existing, "kept", "a text that exists is not replaced");
});

test("an area a plugin owns is edited with its hooks, and the hooks of every plugin are asked for the rest", () => {
  const { sandbox, HC } = page({ showPopup: () => {} });
  const seen = [];
  HC.registerAreaHooks("a", { importRow: (box, room) => seen.push(["a", box, room]), save: () => "saved by a" });
  HC.registerAreaHooks("b", { importRow: (box, room) => seen.push(["b", box, room]) });
  sandbox.pluginAreaEach("importRow", "BOX", "living");
  assert.deepEqual(plain(seen), [["a", "BOX", "living"], ["b", "BOX", "living"]]);
  HC.areas.openExternal("a", { id: "x", lights: [] }, { id: "x", note: "n" });
  assert.equal(sandbox.EAD.external.plugin, "a");
  assert.equal(sandbox.EAD.external.note, "n");
  assert.equal(sandbox.pluginAreaOwner().save(), "saved by a");
  sandbox.EAD = null;
  assert.deepEqual(plain(sandbox.pluginAreaOwner()), {}, "no area, no owner");
});

test("a plugin's script is loaded once, for administrators, only from its own static folder, and the page can wait until each has loaded or failed", async () => {
  const added = [];
  let admin = true;
  const { sandbox } = page({
    H: () => ({ user: { is_admin: admin } }),
    BOOTED: false,
    rerender: () => added.push("rerender"),
    HA: { plugins: () => Promise.resolve([{ id: "hue_plus", menu: "/hue_plus_static/menu.js", version: "1.2" }, { id: "evil", menu: "https://evil.example/x.js" }, { id: "up", menu: "/up_static/../x.js" }, { id: "hue_plus", menu: "/hue_plus_static/menu.js" }, { id: "slow", menu: "/slow_static/menu.js" }]) },
    document: { createElement: () => ({}), head: { appendChild: (s) => added.push(s) } },
  });
  let done = false;
  const waiting = sandbox.pluginsLoad().then(() => (done = true));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(added.map((s) => s.src), ["/hue_plus_static/menu.js?v=1.2", "/slow_static/menu.js"]);
  assert.equal(done, false, "not done while a script is still on its way");
  added[0].onload();
  await new Promise((r) => setImmediate(r));
  assert.equal(done, false);
  added[1].onerror();
  await waiting;
  assert.equal(done, true, "a script that failed does not hold the page");
  assert.equal(added.includes("rerender"), false, "before the first drawing there is nothing to draw again");
  admin = false;
  sandbox.PLUGINS_LOADED = {};
  await sandbox.pluginsLoad();
  assert.equal(added.length, 2, "nothing is loaded for someone who is not an administrator");
});

test("a scene kind, a device kind, a playback and a style a plugin registered are found for the entities they match, and for no others", () => {
  const { sandbox, HC } = page();
  const kind = { match: (id) => id === "scene.a", icon: "palette", popup: "p", active: () => true, toggle() {}, start() {}, dynamic: () => true, palette() {} };
  HC.registerSceneKind(kind);
  HC.registerDeviceKind({ match: (id) => id === "switch.s", pop: "sp", icon: "i", search: "light", row() {} });
  HC.registerPlayback({ plays: (id) => (id === "light.l" ? { entity: "switch.s", label: "Sync", pct: () => 50 } : null) });
  HC.registerLightStyle({ applies: (id) => id === "light.tube", icon: () => "<svg/>", popup() {} });
  const run = (code) => plain(vm.runInContext(code, sandbox));
  assert.equal(run('pluginSceneKind("scene.a").popup'), "p");
  assert.equal(run('pluginSceneKind("scene.b")'), null);
  assert.equal(run('pluginDeviceKind("switch.s").pop'), "sp");
  assert.equal(run('pluginDeviceKind("switch.x")'), null);
  assert.equal(run('pluginDeviceKind("")'), null);
  assert.equal(run('pluginPlays("light.l").entity'), "switch.s");
  assert.equal(run('pluginPlays("light.m")'), null);
  assert.equal(run('pluginStyle("light.tube").icon()'), "<svg/>");
  assert.equal(run('pluginStyle("light.plain")'), null);
});

test("a plugin's own styles are added to the page", () => {
  const added = [];
  const { HC } = page({ document: { createElement: () => ({}), head: { appendChild: (el) => added.push(el) } } });
  HC.addStyles(".x{color:red}");
  assert.equal(added.length, 1);
  assert.equal(added[0].textContent, ".x{color:red}");
});

test("a brightness slider dims an active scene as a whole when the scene's lit lights are all the lights it is for, and sets plain brightness otherwise", () => {
  const dims = [];
  const kind = { dim: (id, v, now) => dims.push([id, v, now]), lights: () => ["light.a", "light.b"], active: (id) => id === "scene.on" };
  const states = { "scene.on": {}, "scene.off": {}, "light.a": { state: "on" }, "light.b": { state: "on" }, "light.c": { state: "on" }, "light.z1": { state: "on" }, "light.z2": { state: "on" }, "light.strip": { state: "on" } };
  const sent = [];
  const { sandbox } = page({
    H: () => ({ states }),
    isOn: (id) => states[id].state === "on",
    lightIndividuals: (ids) => ids.flatMap((id) => (id === "light.strip" ? ["light.z1", "light.z2"] : [id])),
    lightUnits: (ids) => ids,
    call: (d, s, data) => sent.push(["call", d, s, JSON.parse(JSON.stringify(data))]),
    callLive: (key, d, s, data) => sent.push(["live", d, s, JSON.parse(JSON.stringify(data))]),
  });
  sandbox.pluginSceneKind = () => kind;
  const dim = vm.runInContext("pluginSceneDim", sandbox);
  assert.equal(dim(["light.a", "light.b"], 20, true), true);
  assert.deepEqual(dims.pop(), ["scene.on", 20, true]);
  assert.deepEqual(sent, [], "every light shown is in the scene");
  assert.equal(dim(["light.a", "light.b", "light.c"], 20, true), true);
  assert.deepEqual(dims.pop(), ["scene.on", 20, true]);
  assert.deepEqual(sent.pop(), ["call", "light", "turn_on", { entity_id: ["light.c"], brightness_pct: 20 }], "a light shown that is not in the scene is set as any light");
  states["light.c"].state = "off";
  dim(["light.a", "light.b", "light.c"], 30, false);
  assert.deepEqual(sent, [], "a light that is off stays off");
  states["light.c"].state = "on";
  dim(["light.a", "light.b", "light.c"], 30, false);
  assert.deepEqual(sent.pop(), ["live", "light", "turn_on", { entity_id: ["light.c"], brightness_pct: 30 }], "while the slider moves, as the scene is");
  dims.length = 0;
  kind.lights = () => ["light.a", "light.strip"];
  assert.equal(dim(["light.a", "light.z1", "light.z2"], 20, true), true, "a group among the scene's lights is its parts, as the lights shown are");
  dims.pop();
  // A gradient light shown as itself: Hue's scene names it by itself (light.strip), so it is among the lights the scene may be dimmed on, with its zones.
  let only = null;
  kind.dim = (id, v, now, lights) => (only = JSON.parse(JSON.stringify(lights)));
  assert.equal(dim(["light.a", "light.strip"], 40, true), true);
  assert.deepEqual(only.sort(), ["light.a", "light.strip", "light.z1", "light.z2"]);
  assert.deepEqual(sent, [], "the strip is the scene's: it is not set again as a light outside it");
  kind.dim = (id, v, now) => dims.push([id, v, now]);
  kind.lights = () => ["light.a", "light.b"];
  assert.equal(dim(["light.a"], 20, true), false, "the lights left out would be changed by recalling the scene");
  states["light.b"].state = "off";
  assert.equal(dim(["light.a"], 20, false), true, "a light that is off is not part of what plays");
  assert.deepEqual(dims.pop(), ["scene.on", 20, false]);
  kind.active = () => false;
  assert.equal(dim(["light.a", "light.b"], 20, true), false, "no active scene: plain brightness");
});

// The names of plugin API version 1 as published. A plus integration is built against them and released on its own, so within version 1 none is ever removed or renamed: add names freely,
// but never delete a line here. A change that cannot keep them is version 2.
const VERSION_1 = [
  "version hass t attrs state isOn registry isAdmin call callRaw toggle toast refresh el icon row count confirm open back closeLayer guard sheet popGuard editing room serviceResponse",
  "addStrings registerPage addStyles registerSettings registerSceneKind registerSceneMaker registerSceneImport registerWidget registerDeviceKind registerGroupCheck registerPlayback registerLightStyle registerAreaHooks",
  "ui.attachSlide ui.briControl ui.callLive ui.cap ui.closeSheet ui.colorButton ui.cssRgb ui.cssToRgb ui.deviceGet ui.deviceSet ui.dom ui.dropRow ui.ic ui.inkRow ui.kelvinRgb ui.lightMembers ui.liveStopOn ui.liveXyRgb ui.pinPop ui.pop ui.sep ui.sliderRow ui.switchPill ui.pageFill",
  "scenes.hidden scenes.setHidden scenes.importFrom scenes.editLights areas.roomLights areas.open areas.clamp areas.identifyOff areas.rebuild areas.editor areas.openExternal",
].join(" ").split(" ");

test("every name of plugin API version 1 is still there", () => {
  const { HC } = page();
  const gone = VERSION_1.filter((name) => {
    const [first, second] = name.split(".");
    return !(second ? second in HC[first] : first in HC);
  });
  assert.deepEqual(gone, []);
});
