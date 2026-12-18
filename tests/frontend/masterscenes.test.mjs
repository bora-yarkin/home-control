// SPDX-License-Identifier: GPL-3.0-or-later
// Found while building a real dashboard on 0.25.0: every lights master has its Scenes tab, stored scenes are never cut short, and an effect offers a variant only where one can be played.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const piece = (file, from, to) => {
  const s = read(file);
  const a = s.indexOf(from);
  assert.ok(a >= 0, from);
  const b = s.indexOf(to, a);
  assert.ok(b >= 0, to);
  return s.slice(a, b);
};

test("a master that is not a Section's own, with lights chosen by hand, has its Scenes tab like any other", () => {
  const ctx = vm.createContext({});
  /* the view masterView gives a manual master: its widget's settings, with no `k` */
  vm.runInContext(piece("widgetkinds.js", "function masterView(host, d)", "/* The master of a page by its id"), ctx);
  const view = ctx.masterView({ devs: [] }, { wid: "w1", wx: { id: "w1", master: 1, mm: 1, scn: ["s1"], msrc: [] } });
  assert.equal(view.k, undefined);
  ctx.masterById = (scope, id) => (scope === "living" && id === "w1" ? view : null);
  vm.runInContext(piece("scenetab.js", "function mscSection(root)", "/* Where the scenes of a section come from"), ctx);
  const found = ctx.mscSection({ key: "m:living~w1" });
  assert.ok(found, "no Scenes tab without this");
  assert.equal(found.scope, "living");
  assert.equal(found.e, view);
  assert.equal(ctx.mscSection({ key: "living~gone" }), null);
  assert.equal(ctx.mscSection({ key: "light.group" }), null);
  assert.match(read("lightpanel.js"), /var syncId = !S\.maker && mscSection\(root\) \? masterSyncOf\(mscSection\(root\)\.e\) : null;/, "and the Sync tab follows from the same");
});

function store() {
  const said = [];
  const ctx = vm.createContext({ toast: (t) => said.push(t), _T: (k) => k, STORE: { scenes: [] } });
  vm.runInContext(piece("store.js", "/* The most scenes that can be made", "function cleanStore(v) {"), ctx);
  return { ctx, said };
}

test("every stored scene is loaded, however many there are", () => {
  const src = piece("store.js", "function cleanStore(v) {", "  if (v && Array.isArray(v.eareas))");
  assert.doesNotMatch(src, /v\.scenes\.slice/);
  const body = src.slice(src.indexOf("  /* Every scene that is stored is loaded"));
  const o = { scenes: [] };
  const v = { scenes: Array.from({ length: 261 }, (_, i) => ({ id: "s" + i })) };
  vm.runInContext(body, vm.createContext({ v, o, cleanScene: (s) => s, Array }));
  assert.equal(o.scenes.length, 261, "more than 60, and more than the limit on new ones: none is lost at the next save");
});

test("the 201st scene is refused with a message, and a scene already there can still be saved", () => {
  const { ctx, said } = store();
  assert.equal(ctx.SCENE_MAX, 200);
  ctx.STORE.scenes = Array.from({ length: 199 }, (_, i) => ({ id: "s" + i }));
  assert.equal(ctx.sceneFits("new"), true);
  ctx.STORE.scenes.push({ id: "s199" });
  assert.equal(ctx.sceneFits("new"), false);
  assert.deepEqual(said, ["scenes_full"]);
  assert.equal(ctx.sceneFits("s3"), true);
  for (const f of ["livemaker.js", "autoscenes.js", "staticmaker.js"]) assert.match(read(f), /if \(!sceneFits\(sc\.id\)\) return false;\s*STORE\.scenes = /, f);
});

test("a master and a section keep as many scenes as can be made", () => {
  const model = read("model.js");
  assert.doesNotMatch(piece("model.js", "function cleanMaster(", "\n  return o;\n}"), /o\.scn = [\s\S]*?\.slice\(0, 40\)/);
  assert.match(model, /\(Array\.isArray\(s\.devs\) \? s\.devs : \[\]\)\.slice\(0, 200\)/, "scenes can be devices of a section");
  assert.match(read("scenes.js"), /a\.length >= SCENE_MAX/);
});

test("an effect offers its settings only where colour and speed are actually sent", () => {
  const hue = {
    set_effect: "set_effect",
    lights: { platforms: ["hue"] },
    effects: [{ id: "candle" }, { id: "builtin", fixed: true }],
  };
  const cat = { candle: { src: hue }, fromfile: { src: { lights: { platforms: ["hue"] }, effects: [{ id: "fromfile" }] } }, builtin: { src: hue } };
  const states = { "light.hue": { effect_list: ["candle", "fromfile", "unknown", "builtin"] }, "light.govee": { effect_list: ["candle", "fromfile"] } };
  const entities = { "light.hue": { platform: "hue" }, "light.govee": { platform: "govee" } };
  const ctx = vm.createContext({
    lpFxCat: (n) => cat[n] || null,
    zoneMembers: () => [],
    lightMembers: () => [],
    lpFxLight: (x) => x,
    A: (id) => states[id] || {},
    H: () => ({ entities, devices: {} }),
    Array,
  });
  for (const name of ["fxModels", "fxMatches", "fxForLights", "fxVaries"])
    vm.runInContext(piece("effects.js", `function ${name}(`, "\n}\n") + "\n}\n", ctx);
  vm.runInContext(piece("lightpanel.js", "function lpFxCanVary(S, effect)", "/* Starts a variant"), ctx);
  const on = (...ids) => ({ target: () => ({ cmd: ids }) });
  assert.equal(ctx.lpFxCanVary(on("light.hue"), "candle"), true);
  assert.equal(ctx.lpFxCanVary(on("light.govee", "light.hue"), "candle"), true);
  assert.equal(ctx.lpFxCanVary(on("light.govee"), "candle"), false, "its colour is never sent to this light");
  assert.equal(ctx.lpFxCanVary(on("light.hue"), "fromfile"), false, "a file's effects have nothing to send them with");
  assert.equal(ctx.lpFxCanVary(on("light.hue"), "unknown"), false);
  assert.equal(ctx.lpFxCanVary(on("light.hue"), "builtin"), false, "it plays only as it is");
  // a light made of zones is one light for effects: its zones list none
  ctx.zoneMembers = (id) => (id === "light.zoned" ? ["light.zoned_1"] : []);
  ctx.lightMembers = (id) => (id === "light.zoned" ? ["light.zoned_1"] : id === "light.pair" ? ["light.hue", "light.zoned"] : []);
  assert.deepEqual([...ctx.lpFxOwners(["light.pair", "light.zoned"])], ["light.hue", "light.zoned"]);
  assert.match(read("lightpanel.js"), /t\.pen\.style\.display = lpFxCanVary\(S, t\.effect\) \? "" : "none";/);
});

test("an effect chosen in a scene editor is sent with the light's own brightness", () => {
  const calls = [];
  const states = { "light.a": { effect_list: ["candle"], brightness: 128 } };
  const ctx = vm.createContext({
    lpFxEffectOf: (id) => id,
    lpFxLight: (x) => x,
    lpFxLook: () => ({}),
    lpFxCat: () => ({ bri: 26 }),
    lpFxBri: () => 26,
    lpFxSaveMore() {},
    liveStopOn() {},
    LPFXRUN: {},
    LPFXTMP: {},
    FX: {},
    A: (id) => states[id] || {},
    V_: () => "on",
    call: (domain, service, data) => calls.push(JSON.parse(JSON.stringify(data))),
    Array,
  });
  vm.runInContext(piece("lightpanel.js", "function lpFxRun(S, id, draft)", "/* The effects page of the live scene maker"), ctx);
  const S = (keepBri) => ({ keepBri, target: () => ({ cmd: ["light.a"] }) });
  ctx.lpFxRun(S(true), "candle");
  ctx.lpFxRun(S(false), "candle");
  assert.deepEqual(calls, [
    { entity_id: "light.a", effect: "candle", brightness: 128 },
    { entity_id: ["light.a"], effect: "candle", brightness_pct: 26 },
  ]);
});

function runCtx(cat, calls) {
  const states = { "light.a": { effect_list: ["neon"] } };
  const ctx = vm.createContext({
    lpFxEffectOf: (id) => id,
    lpFxLight: (x) => x,
    lpFxLook: () => ({}),
    lpFxCat: () => cat,
    lpFxBri: () => 0,
    lpFxBridgeSpeed: (n, step) => step / 12,
    lpFxOwners: (ids) => ids,
    fxVaries: (src, name, e) => !!src && !!src.set_effect && !cat.fixed && e !== "light.strip",
    lpFxSaveMore() {},
    liveStopOn() {},
    LPFXRUN: {},
    LPFXTMP: {},
    FX: {},
    A: (id) => states[id] || {},
    V_: () => "on",
    call: (domain, service, data) => calls.push([domain, service, JSON.parse(JSON.stringify(data))]),
    Array,
    JSON,
  });
  vm.runInContext(piece("lightpanel.js", "function lpFxRun(S, id, draft)", "/* The effects page of the live scene maker"), ctx);
  vm.runInContext(piece("lightpanel.js", "function lpFxHasColour(st)", "/* The brightness a look runs at"), ctx);
  return ctx;
}

test("several colours for an effect's own go to a plus integration that takes them, in order, as rgb_colors", () => {
  const calls = [];
  const src = { id: "govee_ultimate", set_effect: "set_effect" };
  const ctx = runCtx({ src, multi: 2 }, calls);
  const S = { target: () => ({ cmd: ["light.a"] }) };
  ctx.lpFxRun(S, "neon", { cols: [{ c: "#ff0000" }, { c: "#ffd9a0", k: 2700 }, { c: "#00ff00" }], speed: 6 });
  assert.deepEqual(calls, [
    ["govee_ultimate", "set_effect", { lights: ["light.a"], effect: "neon", rgb_colors: [[255, 0, 0], [255, 217, 160]], speed: 0.5 }],
  ], "no more colours than it takes; a white goes as the colour it was picked as");
});

test("an integration that takes one colour is never sent a list", () => {
  const calls = [];
  const ctx = runCtx({ src: { id: "hue_plus", set_effect: "set_effect" }, multi: 0 }, calls);
  const S = { target: () => ({ cmd: ["light.a"] }) };
  ctx.lpFxRun(S, "neon", { hs: [30, 100], cols: [{ c: "#ff0000" }] });
  assert.deepEqual(calls, [["hue_plus", "set_effect", { lights: ["light.a"], effect: "neon", hs_color: [30, 100] }]]);
});

test("an effect that plays only as it is is started as it is, whatever colours were kept for it", () => {
  const calls = [];
  const ctx = runCtx({ src: { id: "govee_ultimate", set_effect: "set_effect" }, multi: 5, fixed: true }, calls);
  ctx.lpFxRun({ target: () => ({ cmd: ["light.a"] }) }, "neon", { cols: [{ c: "#ff0000" }] });
  assert.deepEqual(calls, [["light", "turn_on", { entity_id: ["light.a"], effect: "neon" }]]);
});

test("with no light picked, the lights that cannot take the colours start the effect as it is", () => {
  const calls = [];
  const ctx = runCtx({ src: { id: "govee_ultimate", set_effect: "set_effect" }, multi: 5 }, calls);
  ctx.A = (id) => ({ effect_list: ["neon"] });
  ctx.lpFxRun({ target: () => ({ cmd: ["light.a", "light.strip"] }) }, "neon", { cols: [{ c: "#ff0000" }] });
  assert.deepEqual(calls, [
    ["govee_ultimate", "set_effect", { lights: ["light.a"], effect: "neon", rgb_colors: [[255, 0, 0]] }],
    ["light", "turn_on", { entity_id: ["light.strip"], effect: "neon" }],
  ]);
  calls.length = 0;
  ctx.lpFxRun({ target: () => ({ cmd: ["light.a"] }) }, "neon", { cols: [{ c: "#ff0000" }] });
  assert.equal(calls.length, 1, "a light picked alone: only it");
});

test("a tile is synced when a sync plays on every light of it that is on", () => {
  const on = { "light.a": true, "light.b": true, "light.c": false };
  const playing = { "light.a": true, "light.b": true };
  const ctx = vm.createContext({
    lpLeaves: (n) => n.kids,
    lightShowsOn: (id) => !!(on[id] || playing[id]),
    pluginPlays: (id) => playing[id] || null,
  });
  vm.runInContext(piece("lightpanel.js", "function lpTileSyncing(n)", "/* The same for a tile"), ctx);
  const tile = (...ids) => ({ kids: ids.map((id) => ({ cmd: [id] })) });
  assert.equal(ctx.lpTileSyncing(tile("light.a", "light.b")), true);
  assert.equal(ctx.lpTileSyncing(tile("light.a", "light.c")), true, "a light that is off does not count");
  assert.equal(ctx.lpTileSyncing(tile("light.c")), false, "nothing is on");
  playing["light.c"] = true;
  assert.equal(ctx.lpTileSyncing(tile("light.c")), true, "a light a sync plays on counts as on although it says off");
  playing["light.c"] = false;
  playing["light.b"] = false;
  assert.equal(ctx.lpTileSyncing(tile("light.a", "light.b")), false, "one light that is on plays something else");
});

test("every function the tray's tile painting calls is defined somewhere in the app", () => {
  const src = read("lightpanel.js");
  const everything = readdirSync(APP)
    .filter((f) => f.endsWith(".js"))
    .map(read)
    .join("\n");
  const paint = src.slice(src.indexOf("function lpTray(S)"), src.indexOf("var curSig = null;"));
  const called = new Set([...paint.matchAll(/\b(lp[A-Z][A-Za-z]+)\(/g)].map((m) => m[1]));
  const missing = [...called].filter((name) => !new RegExp(`function ${name}\\(`).test(everything) && !new RegExp(`\\b${name}\\s*=`).test(everything));
  assert.deepEqual(missing, []);
});

test("pressing and holding a tile makes it a brightness slider that commits on release and swallows the tap", () => {
  const src = read("lightpanel.js");
  const hold = src.slice(src.indexOf("function lpTileHold("), src.indexOf("function lpTileSyncing("));
  assert.match(src, /lpTileHold\(S, n, el\);\s*el\.addEventListener\("click"/);
  assert.match(hold, /else if \(v > 0 && !pluginSceneDim\(ids, v, false\)\) callLive\("lph:" \+ n\.key/);
  assert.match(hold, /pointerup[\s\S]*stop\(e, true\)/);
  assert.match(hold, /pointercancel[\s\S]*stop\(e, false\)/);
  assert.match(hold, /e\.target\.closest\("\.lp-sw, \.lp-rm"\)/);
  assert.match(hold, /"click",\s*function \(e\) \{\s*if \(!swallow\) return;[\s\S]*e\.stopPropagation\(\)/);
});
