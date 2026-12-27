// SPDX-License-Identifier: GPL-3.0-or-later
// A scene's effect (app/scenefx.js, decision D-78): which effect a scene plays and on which lights.
// Run: node --test tests/frontend
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const APP = new URL("../../custom_components/home_control/frontend/app/", import.meta.url);
const read = (name) => readFileSync(new URL(name, APP), "utf8");
const plain = (v) => JSON.parse(JSON.stringify(v));
const piece = (file, from, to) => {
  const s = read(file);
  const a = s.indexOf(from);
  return s.slice(a, to ? s.indexOf(to, a) : undefined);
};

/* A home: two Hue lights, Govee's ceiling light (a group of its centre and ring, which list no effects of their own) and a strip that spells Aurora its own way. */
const LIGHTS = {
  "light.hue_a": { effect_list: ["None", "candle", "Aurora"] },
  "light.hue_b": { effect_list: ["None"] },
  "light.ceiling": { effect_list: ["Aurora", "Spring", "Blossom", "Sunset", "ultimate_aurora"], members: ["light.centre", "light.ring"] },
  "light.centre": {},
  "light.ring": {},
  "light.strip": { effect_list: ["off", "AURORA", "Forest"] },
};

function sandbox(extra = {}) {
  const calls = [];
  const ctx = vm.createContext({
    STORE: { cfg: { sfx: {} } },
    A: (id) => LIGHTS[id] || {},
    dom: (id) => id.split(".")[0],
    lightIndividuals: (ids) => ids.flatMap((id) => (LIGHTS[id] && LIGHTS[id].members) || [id]),
    lpFxLabel: (n) => ({ Blossom: "Bahar çiçeği", Sunset: "Gün batımı" })[n] || n,
    call: (d, s, data) => calls.push([d + "." + s, plain(data)]),
    pluginSceneKind: () => null,
    FX: { sources: [] },
    fxVaries: () => false,
    kelvinRgb: () => [255, 180, 110],
    hsv2rgb: (h, s) => (h === 200 ? [51, 204.4, 255] : [255, 0, 0]),
    ...extra,
  });
  vm.runInContext(read("scenefx.js"), ctx);
  return { ctx, calls };
}

test("a scene's name finds the effect it contains: whole words, any case or accent, the longest match, labels too", () => {
  const { ctx } = sandbox();
  const all = ["light.ceiling", "light.strip"];
  assert.equal(ctx.sfxMatch("Arctic aurora", all), "Aurora");
  assert.equal(ctx.sfxMatch("Auroras", all), null, "a word that only starts with the name is not it");
  assert.equal(ctx.sfxMatch("Spring blossom", all), "Blossom", "the longer of two matches");
  assert.equal(ctx.sfxMatch("GÜN BATIMI", all), "Sunset", "the catalogue's label, with the Turkish dotless i and accents folded");
  assert.equal(ctx.sfxMatch("None", ["light.hue_a"]), null, "an entry that means no effect is never matched");
  assert.equal(ctx.sfxMatch("Arctic", all), null);
});

test("the administrator's choice wins over the name: an effect, or none", () => {
  const { ctx } = sandbox();
  const all = ["light.ceiling"];
  assert.equal(ctx.sfxFor("auber1", "Arctic", all), null);
  ctx.STORE.cfg.sfx.auber1 = "Aurora";
  assert.deepEqual(plain(ctx.sfxFor("auber1", "Arctic", all)), ["Aurora"]);
  ctx.STORE.cfg.sfx["scene.room_sunset"] = "";
  assert.equal(ctx.sfxFor("scene.room_sunset", "Savanna sunset", all), null, "none stops the match");
  ctx.STORE.cfg.sfx.empty = [];
  assert.equal(ctx.sfxFor("empty", "Savanna sunset", all), null);
  assert.deepEqual(plain(ctx.sfxFor("other", "Savanna sunset", all)), ["Sunset"]);
});

test("the lights the scene leaves out that list the effect play it, each in its own spelling; the scene's lights are left to it", () => {
  const { ctx, calls } = sandbox();
  ctx.sfxFollow("scene.arctic_aurora", "Arctic aurora", ["light.hue_a", "light.hue_b"], ["light.hue_a", "light.hue_b", "light.ceiling", "light.strip"]);
  assert.deepEqual(calls, [
    ["light.turn_on", { entity_id: ["light.ceiling"], effect: "Aurora" }],
    ["light.turn_on", { entity_id: ["light.strip"], effect: "AURORA" }],
  ]);
});

test("with a list of effects each light plays the first it lists: the ceiling its own smooth Aurora, the strip Govee's, the Hue lights none", () => {
  const { ctx, calls } = sandbox();
  ctx.STORE.cfg.sfx.auber1 = ["ultimate_aurora", "aurora"];
  ctx.sfxFollow("auber1", "Arctic", [], ["light.hue_b", "light.ceiling", "light.strip"]);
  assert.deepEqual(calls, [
    ["light.turn_on", { entity_id: ["light.ceiling"], effect: "ultimate_aurora" }],
    ["light.turn_on", { entity_id: ["light.strip"], effect: "AURORA" }],
  ]);
});

test("a light in a group the scene sets is left to the scene, and nothing plays when no effect is found", () => {
  const { ctx, calls } = sandbox();
  ctx.sfxFollow("x", "Arctic aurora", ["light.ring"], ["light.ceiling", "light.strip"]);
  assert.deepEqual(calls, [["light.turn_on", { entity_id: ["light.strip"], effect: "AURORA" }]], "the ceiling's ring is in the scene, so the ceiling is too");
  calls.length = 0;
  ctx.sfxFollow("y", "Reading", [], ["light.ceiling", "light.strip"]);
  assert.deepEqual(calls, []);
});

/* An auto scene with a blue and a white, played on a Hue light, the ceiling light and the strip. */
function playAuto(sc, extra) {
  const { ctx, calls } = sandbox({
    V_: () => "on",
    gate: (ids, go) => go(),
    liveStopOn() {},
    lightCaps: () => ({ color: true, white: true }),
    toast() {},
    _T: (k) => k,
    ...extra,
  });
  vm.runInContext(piece("autoscenes.js", "function autoScenePlay", "/* ---- the editor ---- */"), ctx);
  return (chosen) => {
    calls.length = 0;
    if (chosen !== undefined) ctx.STORE.cfg.sfx[sc.id] = chosen;
    ctx.autoScenePlay({ ...sc, auto: { colors: [{ h: 200, s: 80, b: 70 }, { k: 4000, b: 50 }] } }, ["light.hue_b", "light.ceiling", "light.strip"]);
    const still = calls.filter((c) => c[0] === "light.turn_on" && !c[1].effect).flatMap((c) => c[1].entity_id).sort();
    return { still, effects: calls.filter((c) => c[0] !== "light.turn_on" || c[1].effect) };
  };
}
const EVERY = ["light.centre", "light.hue_b", "light.ring", "light.strip"];
const govee = { id: "govee_ultimate", set_effect: "set_effect", set_effect_colors: 2 };
const ceilingVaries = { FX: { sources: [govee] }, fxVaries: (src, name, id) => id === "light.ceiling" && (name === "Aurora" || name === "ultimate_aurora") };

test("an auto scene gives every light a still colour, also when its name is that of an effect they list", () => {
  const play = playAuto({ id: "a", name: "Arctic aurora" }, ceilingVaries);
  assert.deepEqual(play(), { still: EVERY, effects: [] });
  assert.deepEqual(play(""), { still: EVERY, effects: [] });
});

test("an effect chosen for an auto scene plays only on the lights that play it in the scene's colours, as many as they take; the others get a still colour", () => {
  const play = playAuto({ id: "a", name: "Arctic" }, ceilingVaries);
  const coloured = (effect) => [["govee_ultimate.set_effect", { lights: ["light.ceiling"], effect, rgb_colors: [[51, 204, 255], [255, 180, 110]] }]];
  const others = ["light.hue_b", "light.strip"];
  assert.deepEqual(play(["ultimate_aurora"]), { still: others, effects: coloured("ultimate_aurora") });
  assert.deepEqual(play("aurora"), { still: others, effects: coloured("Aurora") }, "the strip lists it too, but only in the effect's own colours");
  assert.deepEqual(play(["Sunset", "aurora"]), { still: others, effects: coloured("Aurora") }, "one it plays only as it is is passed over for a later one");
  assert.deepEqual(play("Forest"), { still: EVERY, effects: [] }, "one no light plays in chosen colours starts nowhere");
});

test("the three dots of an auto scene offer None and the effects a light there plays in the scene's colours, and no match by name", () => {
  const sheets = [];
  const { ctx } = sandbox({ ...ceilingVaries, askSheet: (title, items) => sheets.push(items.map((x) => x.label)), _T: (k) => k, storeSave() {} });
  const place = ["light.hue_a", "light.ceiling", "light.strip"];
  ctx.sfxChoose("a", "Arctic aurora", place, null, true);
  assert.deepEqual(plain(sheets.pop()), ["scene_effect_none", "Aurora", "ultimate_aurora"]);
  ctx.sfxChoose("b", "Arctic aurora", place, null, false);
  assert.equal(sheets.pop()[0], "scene_effect_matched", "another scene still offers the match by its name");
});

test("a classic scene's lights are its light steps and the lights of the scenes it runs", () => {
  const { ctx } = sandbox({ pluginSceneKind: (id) => (id === "scene.hue" ? { lights: () => ["light.hue_a"] } : null) });
  assert.deepEqual(plain(ctx.sfxClassicLights({ acts: [{ id: "light.strip", on: true }, { id: "scene.hue", run: 1 }, { id: "switch.fan", on: true }, { wait: 5 }] })), ["light.strip", "light.hue_a"]);
});

test("the choices are kept in the shared settings, and what is not a scene key or an effect name is dropped", () => {
  const store = read("store.js");
  const box = vm.createContext({ ENTRE: /^[a-z_]+\.[a-z0-9_]+$/, ALERT_KEYS: [], cleanCond: () => null });
  vm.runInContext(store.slice(store.indexOf("function cleanCfg"), store.indexOf("function seedStore")), box);
  const out = plain(box.cleanCfg({ sfx: { auber1: "Aurora", "scene.room_relax": "", "Bad Key": "Aurora", auber2: "<b>", auber3: 5, auber4: ["ultimate_aurora", "Aurora"], auber5: ["a", "b", "c", "d", "e"], auber6: ["a", ""], auber7: [] } }));
  assert.deepEqual(out.sfx, { auber1: "Aurora", "scene.room_relax": "", auber4: ["ultimate_aurora", "Aurora"] });
  assert.deepEqual(plain(box.cleanCfg(null)).sfx, {});
});

test("scenes started from a master or a page bring their effect; a plugin's scene in a classic scene starts as its tile does", () => {
  const tab = read("scenetab.js");
  assert.match(tab, /sfxFollow\(it\.id, it\.name, sfxEntityLights\(it\.id\), place\);\n\}/, "a plugin's or Home Assistant's scene");
  assert.match(tab, /return runScene\(it\.sc, null, place\);/, "a classic scene on the master's lights");
  assert.match(tab, /label: _T\("scene_effect"\)/, "the three dots choose the effect");
  const scenes = read("scenes.js");
  assert.match(scenes, /sfxFollow\(sc\.id, sc\.name, sfxClassicLights\(sc\), place\);/);
  assert.match(scenes, /if \(kind && kind\.dynamic\(data\.entity_id\) !== false\) kind\.start\(data\.entity_id\);/);
  assert.match(read("staticmaker.js"), /SCD\.draft\.acts\.push\(\{ id: id, run: 1 \}\);/, "the Add list offers a plugin's scenes");
  assert.ok(JSON.parse(readFileSync(new URL("../version.json", APP), "utf8")).files.includes("app/scenefx.js"));
});
